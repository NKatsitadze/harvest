// =============================================================================
//  MULTIPLIER WHEEL — two visual layers:
//    1. Spine animation  (multiplayer.json) — decorative fire/spin effect
//    2. Winners.png sprite — rotating ring that lands on the correct multiplier
//
//  States for the Winners sprite:  IDLE | SPINNING | STOPPING
// =============================================================================
class MultiplierWheel {

    /**
     * @param {object} config
     * @param {object} resources - PIXI loader resources map
     */
    constructor(config, resources) {
        this._cfg       = config;
        this._res       = resources;

        // Spine wheel
        this._spine     = null;

        // Text label (win amount + multiplier shown in the wheel centre)
        this._label     = null;

        // Winners.png rotating sprite
        this._sprite    = null;
        this._angle     = 0;
        this._state     = 'IDLE';   // 'IDLE' | 'SPINNING' | 'STOPPING'
        this._stopStart = 0;
        this._targetAngle = 0;
        this._stopTimer   = 0;
    }

    // ── Lifecycle ─────────────────────────────────────────────────────────────

    /** Build all display objects and attach to stage. */
    init(stage) {
        this._buildLabel(stage);
    }

    // ── Public API ────────────────────────────────────────────────────────────

    /** Begin spinning (called when a new spin starts). */
    startSpin() {
        if (this._spine) this._spine.state.setAnimation(0, 'charcho cecxli loop', true);
        this._label.text = '';
        this._state = 'SPINNING';
    }

    /**
     * Decelerate the Winners wheel to the position matching the multiplier.
     * Also settles the Spine animation.
     * @param {number} multiplier  1–5
     */
    stopAt(multiplier) {
        if (this._spine) this._spine.state.setAnimation(0, 'back fire loop', true);
        this._label.text = `x${multiplier}`;
        this._beginStop(multiplier);
    }

    /** Update the label to show the win amount alongside the multiplier. */
    showWinResult(userWin, multiplier) {
        this._label.text = `${userWin.toFixed(2)}\nx${multiplier}`;
    }

    /** Called every frame from the game loop. */
    update(delta) {
        if (!this._sprite) return;

        const { spinSpeed, stopFrames } = this._cfg.multiplierWheel;

        if (this._state === 'SPINNING') {
            this._angle += spinSpeed * delta;

        } else if (this._state === 'STOPPING') {
            this._stopTimer += delta;
            const progress = Math.min(this._stopTimer / stopFrames, 1);
            const total    = this._targetAngle - this._stopStart;
            this._angle    = this._stopStart + total * Utils.easeOut(progress);

            if (progress >= 1) {
                this._angle = this._targetAngle;
                this._state = 'IDLE';
            }
        }

        this._sprite.rotation = this._angle;
    }

    // ── Private ───────────────────────────────────────────────────────────────


    _buildLabel(stage) {
        const { x, y } = this._cfg.layout.multiplierLabel;
        this._label = new PIXI.Text('', {
            fontSize:        22,
            fill:            0xffd700,
            fontWeight:      'bold',
            stroke:          0x000000,
            strokeThickness: 4,
            align:           'center',
        });
        this._label.anchor.set(0.5);
        this._label.x = x;
        this._label.y = y;
        stage.addChild(this._label);
    }

    /**
     * Calculate the target rotation angle so the correct multiplier value
     * ends up at the 12-o'clock (indicator) position, then transition to STOPPING.
     */
    _beginStop(multiplier) {
        if (!this._sprite) return;

        const { angles, stopFrames } = this._cfg.multiplierWheel;
        const slotAngle = angles[multiplier] || 0;

        // Current normalised angle and the target normalised angle
        const currentMod = ((this._angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const targetMod  = ((-slotAngle)  % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
        let extra = targetMod - currentMod;
        if (extra < 0) extra += Math.PI * 2;

        // 3 full rotations + the remaining fraction to reach the exact slot
        this._stopStart   = this._angle;
        this._targetAngle = this._angle + Math.PI * 2 * 3 + extra;
        this._stopTimer   = 0;
        this._state       = 'STOPPING';
    }
}
