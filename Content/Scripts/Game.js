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
        this._ui.onSpin = () => this._handleSpinPress();

        // Win banner re-enables spin when it finishes
        this._winBanner.onDismiss = () => this._ui.setSpinEnabled(true);

        // Fetch initial board state (no bet — just for display)
        GetBoard().then(result => {
            this._balance = result.Balance;
            this._ui.setBalance(this._balance);
            this._reelSet.applyBoardInstant(result.Baraban);
        });

        // Start the game loop
        this._app.ticker.add(delta => this._update(delta));
    }

    // ── Game loop ─────────────────────────────────────────────────────────────

    _update(delta) {
        this._reelSet.update(delta);
        this._multiplierWheel.update(delta);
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
            // Store targets immediately so forced-stop works
            this._reelSet.setTargets(result.Baraban);
            this._pendingResult = result;

            const waitMore = Math.max(0, minDurationMs - (Date.now() - spinStartTime));
            const t0 = setTimeout(() => {
                this._multiplierWheel.stopAt(result.Multiplier);
                this._beginReelStop(result);
            }, waitMore);

            this._pendingTimeouts.push(t0);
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

    _onSpinComplete(result) {
        this._spinning = false;

        // Server balance is authoritative — overwrite optimistic value
        this._balance = result.Balance;
        this._ui.setBalance(this._balance);

        if (result.UserWin > 0) {
            this._ui.setWin(result.UserWin);
            this._multiplierWheel.showWinResult(result.UserWin, result.Multiplier);

            const winCells = this._winEvaluator.evaluate(result.Baraban);
            this._winAnimations.playSymbolWins(winCells, result.Baraban);
            this._winAnimations.playWildExpand(result.Baraban, winCells);

            // Lock spin until the banner dismisses (banner fires onDismiss → re-enable)
            this._ui.setSpinEnabled(false);
            setTimeout(() => this._winBanner.play(result.UserWin, this._ui.currentBet), 200);
        } else {
            this._ui.setSpinEnabled(true);
        }
    }
}
