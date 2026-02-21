// =============================================================================
//  GAME — top-level orchestrator.
//
//  Owns all subsystems and coordinates the spin lifecycle:
//    _startSpin → API call → _beginReelStop → _onSpinComplete
//
//  Display logic lives in its subsystems.
//  Game is responsible only for timing and state transitions.
// =============================================================================
class Game {

    /**
     * @param {PIXI.Application} app
     * @param {object}           resources - PIXI loader resources map
     */
    constructor(app, resources) {
        this._app   = app;
        this._stage = app.stage;
        this._cfg   = CONFIG;

        // ── Spin state ────────────────────────────────────────────────────────
        this._spinning        = false;
        this._pendingResult   = null;
        this._pendingTimeouts = [];
        this._balance         = 0;

        // ── Subsystems ────────────────────────────────────────────────────────
        const res = resources;
        this._symbolPool      = new SymbolPool(res, this._cfg);
        this._reelSet         = new ReelSet(this._cfg, this._symbolPool);
        this._winEvaluator    = new WinEvaluator(this._cfg);
        this._winAnimations   = new WinAnimations(this._cfg, res, this._reelSet, app);
        this._multiplierWheel = new MultiplierWheel(this._cfg, res);
        this._winBanner       = new WinBanner(this._cfg, res);
        this._sceneBuilder    = new SceneBuilder(this._cfg, res);
        this._ui              = new UI(this._cfg, res);
    }

    // ── Lifecycle ─────────────────────────────────────────────────────────────

    /**
     * Build the scene in the correct z-order, wire callbacks, load initial board.
     * Call once after assets are ready.
     */
    init() {
        const { _stage: stage } = this;

        // Z-order: background → reels → frame (over reels) → anims → wheel → banner → UI
        this._sceneBuilder.buildBackground(stage);
        this._reelSet.init(stage);
        this._sceneBuilder.buildFrame(stage);
        this._winAnimations.init(stage);
        this._multiplierWheel.init(stage);
        this._winBanner.init(stage);
        this._ui.init(stage);

        // Wire UI events
        this._ui.onSpin      = () => this._handleSpinPress();
        this._ui.onBetChange = () => this._updateSpinAvailability();

        // Win banner re-enables spin when it finishes (still subject to balance check)
        this._winBanner.onDismiss = () => this._updateSpinAvailability();

        // Keyboard shortcut: Space or Enter triggers spin.
        // Allow during an active spin (turbo-stop), but block when spin is
        // disabled (e.g. while the win banner is on screen).
        window.addEventListener('keydown', e => {
            if (e.code === 'Space' || e.code === 'Enter') {
                e.preventDefault();
                if (this._spinning || this._ui.spinEnabled) {
                    this._handleSpinPress();
                }
            }
        });

        // Fetch initial board state (no bet — just for display)
        GetBoard().then(result => {
            this._balance = result.Balance;
            this._ui.setBalance(this._balance);
            this._reelSet.applyBoardInstant(result.Baraban);
            this._updateSpinAvailability();
        }).catch(() => {
            this._ui.showError('Failed to load game. Please refresh.');
        });

        // Start the game loop
        this._app.ticker.add(delta => this._update(delta));
    }

    // ── Game loop ─────────────────────────────────────────────────────────────

    _update(delta) {
        this._reelSet.update(delta);
        this._multiplierWheel.update(delta);
        this._ui.update(delta);
    }

    // ── Spin lifecycle ────────────────────────────────────────────────────────

    _handleSpinPress() {
        if (this._spinning) {
            // Second press while spinning: force-stop if result is ready
            if (this._pendingResult) this._stopAllReelsNow();
            return;
        }
        this._startSpin();
    }

    _startSpin() {
        this._ui.clearError();

        // Clear any leftover win visuals from the previous round
        this._winAnimations.clearAll();

        this._spinning        = true;
        this._pendingResult   = null;
        this._pendingTimeouts = [];

        this._ui.resetWin();
        this._ui.setSpinHighlight(true);   // orange = "click to stop"
        this._reelSet.spinAll();
        this._multiplierWheel.startSpin();

        // Optimistic balance deduction (corrected by server value in _onSpinComplete)
        const bet = this._ui.currentBet;
        this._balance -= bet;
        this._ui.setBalance(this._balance);

        const spinStartTime = Date.now();
        const { minDurationMs } = this._cfg.spin;

        GetBoard(bet).then(result => {
            if (result.ErrorMessage) {
                this._onSpinError(bet, result.ErrorMessage);
                return;
            }

            // Store targets immediately so forced-stop works
            this._reelSet.setTargets(result.Baraban);
            this._pendingResult = result;

            const waitMore = Math.max(0, minDurationMs - (Date.now() - spinStartTime));
            const t0 = setTimeout(() => {
                this._multiplierWheel.stopAt(result.Multiplier);
                this._beginReelStop(result);
            }, waitMore);

            this._pendingTimeouts.push(t0);
        }).catch(() => {
            this._onSpinError(bet, 'Connection error. Please try again.');
        });
    }

    _beginReelStop(result) {
        const { count: reelCount }              = this._cfg.reels;
        const { reelStopGapMs, finishDelayMs }  = this._cfg.spin;

        for (let col = 0; col < reelCount; col++) {
            const t = setTimeout(() => this._reelSet.stopReel(col), col * reelStopGapMs);
            this._pendingTimeouts.push(t);
        }

        const t = setTimeout(() => {
            this._pendingTimeouts = [];
            this._pendingResult   = null;
            this._onSpinComplete(result);
        }, (reelCount - 1) * reelStopGapMs + finishDelayMs);

        this._pendingTimeouts.push(t);
    }

    _stopAllReelsNow() {
        this._pendingTimeouts.forEach(id => clearTimeout(id));
        this._pendingTimeouts = [];

        const result        = this._pendingResult;
        this._pendingResult = null;

        this._reelSet.turboAll();
        this._multiplierWheel.stopAt(result.Multiplier);

        const { count: reelCount }                          = this._cfg.reels;
        const { turboStopGapMs, turboFinishDelayMs }        = this._cfg.spin;

        for (let col = 0; col < reelCount; col++) {
            const t = setTimeout(() => this._reelSet.stopReel(col, true),
                150 + col * turboStopGapMs);
            this._pendingTimeouts.push(t);
        }

        const t = setTimeout(() => {
            this._pendingTimeouts = [];
            this._onSpinComplete(result);
        }, 150 + (reelCount - 1) * turboStopGapMs + turboFinishDelayMs);

        this._pendingTimeouts.push(t);
    }

    // ── Result handling (display logic delegated to subsystems) ───────────────

    /**
     * Called on any API failure (network error or server ErrorMessage).
     * Turbo-stops the reels with a random board, restores the deducted bet,
     * and shows the error message so the player can spin again.
     */
    _onSpinError(bet, msg) {
        this._pendingTimeouts.forEach(id => clearTimeout(id));
        this._pendingTimeouts = [];
        this._pendingResult   = null;

        // Give reels a random safe board so they can snap cleanly
        const { count: reelCount, rows: rowCount } = this._cfg.reels;
        const dummyBaraban = Array.from(
            { length: reelCount * rowCount },
            () => Math.floor(Math.random() * 8) + 1   // symbols 1-8, no wild/scatter
        );
        this._reelSet.setTargets(dummyBaraban);
        this._reelSet.turboAll();

        const { turboStopGapMs, turboFinishDelayMs } = this._cfg.spin;

        for (let col = 0; col < reelCount; col++) {
            const t = setTimeout(
                () => this._reelSet.stopReel(col, true),
                150 + col * turboStopGapMs
            );
            this._pendingTimeouts.push(t);
        }

        const t = setTimeout(() => {
            this._pendingTimeouts = [];
            this._spinning        = false;
            this._balance        += bet;   // restore the optimistic deduction
            this._ui.setBalance(this._balance);
            this._ui.setSpinHighlight(false);
            this._updateSpinAvailability();
            this._ui.showError(msg);
        }, 150 + (reelCount - 1) * turboStopGapMs + turboFinishDelayMs);

        this._pendingTimeouts.push(t);
        this._multiplierWheel.stopAt(1);
    }

    _onSpinComplete(result) {
        this._spinning = false;

        // Server balance is authoritative — overwrite optimistic value
        this._balance = result.Balance;
        this._ui.setBalance(this._balance);

        if (result.UserWin > 0) {
            this._ui.setWin(result.UserWin);
            this._multiplierWheel.showWinResult(result.UserWin, result.Multiplier);

            const winCells  = this._winEvaluator.evaluate(result.Baraban);
            const winLines  = this._winEvaluator.getWinningLines(result.Baraban);
            this._winAnimations.playPaylines(winLines);         // drawn first → behind symbol anims
            this._winAnimations.playSymbolWins(winCells, result.Baraban);
            this._winAnimations.playWildExpand(result.Baraban, winCells);

            // Lock spin until the banner dismisses (banner fires onDismiss → re-enable)
            this._ui.setSpinEnabled(false);
            setTimeout(() => this._winBanner.play(result.UserWin, this._ui.currentBet), 200);
        } else {
            this._updateSpinAvailability();
        }
    }

    /** Enable spin only when balance covers the current bet. */
    _updateSpinAvailability() {
        this._ui.setSpinEnabled(this._balance >= this._ui.currentBet);
    }
}
