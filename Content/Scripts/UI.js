// =============================================================================
//  UI — balance / win / bet displays and the spin button.
//
//  Exposes callbacks (onSpin, onBetChange) so Game can react without UI
//  needing any reference back to Game.  All display state lives here;
//  Game calls setters and never reads raw PIXI objects.
// =============================================================================
class UI {

    /**
     * @param {object} config
     * @param {object} resources - PIXI loader resources map
     */
    constructor(config, resources) {
        this._cfg       = config;
        this._res       = resources;
        this._container = new PIXI.Container();

        this._balanceText = null;
        this._winText     = null;
        this._betText     = null;
        this._spinBtn     = null;
        this._spinBtnBg   = null;
        this._errorText   = null;
        this._betIndex    = config.defaultBetIndex;

        // Win counter animation state
        this._winTarget    = 0;
        this._winCurrent   = 0;
        this._winElapsed   = 0;
        this._winAnimating = false;
        this._winDuration  = 90;   // frames (~1.5 s at 60 fps)

        /** Fired when the player presses Spin. */
        this.onSpin = null;
        /** Fired when the player changes the bet, so Game can re-check spin availability. */
        this.onBetChange = null;
    }

    // ── Lifecycle ─────────────────────────────────────────────────────────────

    /** Build all UI elements and attach to stage. */
    init(stage) {
        stage.addChild(this._container);
        this._build();
    }

    // ── Public setters ────────────────────────────────────────────────────────

    setBalance(val) {
        this._balanceText.text = parseFloat(val).toFixed(2);
    }

    setWin(val) {
        this._winTarget    = val > 0 ? val : 0;
        this._winCurrent   = 0;
        this._winElapsed   = 0;
        this._winAnimating = val > 0;
        this._winText.style.fill = val > 0 ? 0xffd700 : 0xffffff;
        if (val <= 0) this._winText.text = '0.00';
    }

    resetWin() {
        this._winAnimating       = false;
        this._winCurrent         = 0;
        this._winText.text       = '0.00';
        this._winText.style.fill = 0xffffff;
    }

    /** Called every frame from the game loop to drive the win counter. */
    update(delta) {
        if (!this._winAnimating) return;
        this._winElapsed += delta;
        const progress = Math.min(this._winElapsed / this._winDuration, 1);
        this._winText.text = (this._winTarget * Utils.easeOut(progress)).toFixed(2);
        if (progress >= 1) {
            this._winText.text = this._winTarget.toFixed(2);
            this._winAnimating = false;
        }
    }

    showError(msg) {
        this._errorText.text    = msg;
        this._errorText.visible = true;
    }

    clearError() {
        this._errorText.visible = false;
        this._errorText.text    = '';
    }

    /** Enable / disable the spin button.  Also resets tint to white. */
    setSpinEnabled(enabled) {
        this._spinBtn.interactive = enabled;
        this._spinBtnBg.tint     = enabled ? 0xffffff : 0x888888;
    }

    /** Whether the spin button is currently interactive. */
    get spinEnabled() {
        return this._spinBtn ? this._spinBtn.interactive : false;
    }

    /** Highlight the spin button in orange ("click to stop" state). */
    setSpinHighlight(on) {
        this._spinBtnBg.tint = on ? 0xffaa00 : 0xffffff;
    }

    /** Current bet amount selected by the player. */
    get currentBet() {
        return this._cfg.bets[this._betIndex];
    }

    // ── Private — build ───────────────────────────────────────────────────────

    _build() {
        const { layout: { board }, reels: { cellH, rows } } = this._cfg;

        const panelY = board.y + rows * cellH + 44;

        // Three boxes fitted exactly between board left (x=200) and spin button (x=660).
        // 3 × 140 + 2 × 20 gap = 460 px  ✓
        const boxW = 120;
        const boxH = 65;
        const gap  = 20;

        const balBox = this._buildInfoBox(board.x,                   panelY, boxW, boxH, 'BALANCE');
        const winBox = this._buildInfoBox(board.x + boxW + gap,       panelY, boxW, boxH, 'WIN');
        const betBox = this._buildInfoBox(board.x + 2 * (boxW + gap), panelY, boxW, boxH, 'BET');

        this._balanceText = this._makeBoxValue('---',               balBox, boxW, boxH);
        this._winText     = this._makeBoxValue('0.00',              winBox, boxW, boxH);
        this._betText     = this._makeBoxValue(`${this.currentBet}`, betBox, boxW, boxH);

        this._buildBetArrows(betBox, boxW, boxH);
        this._buildSpinButton(panelY);
        this._buildErrorText(panelY);
    }

    /**
     * Create a rounded-rectangle box with a label at its top.
     * Returns the container so the caller can add value text inside.
     */
    _buildInfoBox(x, y, w, h, label) {
        const box = new PIXI.Container();
        box.x = x;
        box.y = y;
        this._container.addChild(box);

        const bg  = new PIXI.Sprite(this._res.rounded_rect.texture);
        bg.width  = w;
        bg.height = h;
        box.addChild(bg);

        const lbl = new PIXI.Text(label, {
            fontSize:      11,
            fill:          0xa8d832,   // lime green — matches box border colour
            fontWeight:    'bold',
            letterSpacing: 1,
        });
        lbl.anchor.set(0.5, 0);
        lbl.x = w / 2;
        lbl.y = 7;
        box.addChild(lbl);

        return box;
    }

    /** Value text centred in the lower half of the box. */
    _makeBoxValue(text, box, w, h) {
        const t = new PIXI.Text(text, {
            fontSize:   15,
            fill:       0xffffff,
            fontWeight: 'bold',
        });
        t.anchor.set(0.5);
        t.x = w / 2;
        t.y = h * 0.67;
        box.addChild(t);
        return t;
    }

    /** < / > arrow buttons flanking the bet value inside the BET box. */
    _buildBetArrows(box, w, h) {
        const y = h * 0.67;
        box.addChild(this._makeArrowBtn('<', 12,      y, () => this._changeBet(-1)));
        box.addChild(this._makeArrowBtn('>', w - 12,  y, () => this._changeBet(1)));
    }

    _makeArrowBtn(label, x, y, onClick) {
        const t = new PIXI.Text(label, {
            fontSize:   14,
            fill:       0xa8d832,
            fontWeight: 'bold',
        });
        t.anchor.set(0.5);
        t.x           = x;
        t.y           = y;
        t.interactive = true;
        t.cursor      = 'pointer';
        t.on('pointerdown', onClick);
        return t;
    }

    _buildSpinButton(panelY) {
        const { _res: res } = this;
        const SIZE = 90;

        const container       = new PIXI.Container();
        container.x           = 660;
        container.y           = panelY + 5;
        container.interactive = true;
        container.cursor      = 'pointer';

        const bg = new PIXI.Sprite(res.click_btn.texture);
        bg.anchor.set(0.5);
        bg.x = bg.y = SIZE / 2;
        bg.width = bg.height = SIZE;
        container.addChild(bg);

        const shape = new PIXI.Sprite(res.shape6785.texture);
        shape.anchor.set(0.5);
        shape.x = shape.y = SIZE / 2;
        shape.width = shape.height = SIZE * 0.72;
        container.addChild(shape);

        const label = new PIXI.Text('SPIN', { fontSize: 16, fill: 0xffffff, fontWeight: 'bold' });
        label.anchor.set(0.5);
        label.x = label.y = SIZE / 2;
        container.addChild(label);

        container.on('pointerdown', () => this.onSpin && this.onSpin());

        this._spinBtnBg = bg;
        this._spinBtn   = container;
        this._container.addChild(container);
    }

    // ── Private — helpers ─────────────────────────────────────────────────────

    _buildErrorText(panelY) {
        const { app: { width } } = this._cfg;
        const t = new PIXI.Text('', {
            fontSize:        13,
            fill:            0xff4444,
            fontWeight:      'bold',
            align:           'center',
            stroke:          0x000000,
            strokeThickness: 3,
        });
        t.anchor.set(0.5);
        t.x       = width / 2;
        t.y       = panelY - 18;
        t.visible = false;
        this._container.addChild(t);
        this._errorText = t;
    }

    _changeBet(dir) {
        const { bets } = this._cfg;
        this._betIndex     = Utils.clamp(this._betIndex + dir, 0, bets.length - 1);
        this._betText.text = `${this.currentBet}`;
        if (this.onBetChange) this.onBetChange();
    }
}
