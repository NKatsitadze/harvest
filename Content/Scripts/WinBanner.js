// =============================================================================
//  WIN BANNER — Spine banner shown for significant wins.
//
//  Only shown when win/bet ratio meets the minimum threshold in config.
//  Fires onDismiss() when done so the caller can re-enable the spin button.
// =============================================================================
class WinBanner {

    /**
     * @param {object} config
     * @param {object} resources - PIXI loader resources map
     */
    constructor(config, resources) {
        this._cfg          = config;
        this._res          = resources;
        this._spine        = null;
        this._stage        = null;
        this._dismissTimer = null;

        /** Set this callback; called when the banner finishes or is skipped. */
        this.onDismiss = null;
    }

    /** Attach to stage.  Call once during Game.init(). */
    init(stage) {
        this._stage = stage;
        const spineData = this._res.wins && this._res.wins.spineData;
        if (!spineData) return;

        this._spine         = new PIXI.spine.Spine(spineData);
        this._spine.visible = false;
        stage.addChild(this._spine);
    }

    // ── Public API ────────────────────────────────────────────────────────────

    /**
     * Play the appropriate banner animation (or skip silently for small wins).
     * @param {number} userWin
     * @param {number} bet
     */
    play(userWin, bet) {
        const animName = this._resolveAnimation(userWin, bet);

        if (!animName || !this._spine) {
            this.onDismiss && this.onDismiss();
            return;
        }

        this._bringToFront();
        this._playAnimation(animName);
    }

    // ── Private ───────────────────────────────────────────────────────────────

    _resolveAnimation(userWin, bet) {
        const ratio = userWin / bet;
        const { thresholds } = this._cfg.winBanner;
        if (ratio >= thresholds.fantastic) return 'fantastic start';
        if (ratio >= thresholds.super)     return 'super start';
        if (ratio >= thresholds.big)       return 'big start';
        return null;  // below threshold — do not show
    }

    _bringToFront() {
        this._stage.removeChild(this._spine);
        this._stage.addChild(this._spine);
    }

    _playAnimation(animName) {
        const { width: screenW, height: screenH } = this._cfg.app;
        const { autoDismissMs } = this._cfg.winBanner;

        this._spine.x = 0;
        this._spine.y = 0;
        this._spine.scale.set(1);
        this._spine.visible = true;
        this._spine.state.setAnimation(0, animName, false);
        this._spine.update(0);

        // Fit within 85 % of the canvas and centre
        const b = this._spine.getBounds();
        if (b.width > 0 && b.height > 0) {
            const scale = Math.min(
                (screenW * 0.85) / b.width,
                (screenH * 0.85) / b.height,
            );
            this._spine.scale.set(scale);
            this._spine.x = screenW / 2          - (b.x + b.width  / 2) * scale;
            this._spine.y = screenH * 0.85        - (b.y + b.height / 2) * scale;
        }

        const dismiss = () => {
            clearTimeout(this._dismissTimer);
            this._spine.visible = false;
            this._spine.state.clearListeners();
            this.onDismiss && this.onDismiss();
        };

        // Auto-dismiss in case the animation runs long
        this._dismissTimer = setTimeout(dismiss, autoDismissMs);
        this._spine.state.addListener({ complete: dismiss });
    }
}
