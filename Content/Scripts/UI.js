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
        this._betIndex    = config.defaultBetIndex;

        /** Fired when the player presses Spin. */
        this.onSpin = null;
    }

    // ── Lifecycle ─────────────────────────────────────────────────────────────

    /** Build all UI elements and attach to stage. */
    init(stage) {
        stage.addChild(this._container);
        this._build();
    }

    // ── Public setters ────────────────────────────────────────────────────────

    setBalance(val) {
        this._balanceText.text = `Balance: ${parseFloat(val).toFixed(2)}`;
    }

    setWin(val) {
        this._winText.text       = val > 0 ? `Win: ${val.toFixed(2)}` : 'Win: 0';
        this._winText.style.fill = val > 0 ? 0xffd700 : 0x88ff88;
    }

    resetWin() {
        this._winText.text       = 'Win: 0';
        this._winText.style.fill = 0x88ff88;
    }

    /** Enable / disable the spin button.  Also resets tint to white. */
    setSpinEnabled(enabled) {
        this._spinBtn.interactive = enabled;
        this._spinBtnBg.tint     = enabled ? 0xffffff : 0x888888;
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
        const { reels: { count: reelCount, cellW, cellH, rows },
                layout: { board },
                bets } = this._cfg;

        const panelY = board.y + rows * cellH + 14;
        const panelW = reelCount * cellW + 4;

        // Dark semi-transparent panel background
        const panel = new PIXI.Graphics();
        panel.beginFill(0x000000, 0.6);
        panel.drawRoundedRect(board.x - 4, panelY, panelW, 90, 8);
        panel.endFill();
        this._container.addChild(panel);

        // Balance and win labels
        this._balanceText = this._makeLabel('Balance: ---', board.x + 10, panelY + 10, 0xffffff);
        this._winText     = this._makeLabel('Win: 0',       board.x + 10, panelY + 40, 0x88ff88);

        // Bet controls
        const betDown = this._makeButton('-', board.x + 220, panelY + 16, 30, 30, 0x334433,
            () => this._changeBet(-1));
        const betUp   = this._makeButton('+', board.x + 340, panelY + 16, 30, 30, 0x334433,
            () => this._changeBet(1));

        this._betText = new PIXI.Text(`Bet: ${this.currentBet}`,
            { fontSize: 16, fill: 0xffd700, fontWeight: 'bold' });
        this._betText.anchor.set(0.5);
        this._betText.x = board.x + 295;
        this._betText.y = panelY + 31;

        this._container.addChild(betDown);
        this._container.addChild(betUp);
        this._container.addChild(this._betText);

        this._buildSpinButton(panelY);
    }

    _buildSpinButton(panelY) {
        const { _res: res } = this;
        const SIZE = 90;

        const container     = new PIXI.Container();
        container.x         = 660;
        container.y         = panelY + 5;
        container.interactive = true;
        container.cursor    = 'pointer';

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

    _makeLabel(text, x, y, color) {
        const t = new PIXI.Text(text, { fontSize: 16, fill: color, fontWeight: 'bold' });
        t.x = x;
        t.y = y;
        this._container.addChild(t);
        return t;
    }

    _makeButton(label, x, y, w, h, color, onClick) {
        const c  = new PIXI.Container();
        c.x      = x;
        c.y      = y;
        c.interactive = true;
        c.cursor = 'pointer';

        const bg = new PIXI.Graphics();
        bg.beginFill(color);
        bg.drawRoundedRect(0, 0, w, h, 8);
        bg.endFill();
        c.addChild(bg);

        const text = new PIXI.Text(label, { fontSize: 16, fill: 0xffffff, fontWeight: 'bold' });
        text.anchor.set(0.5);
        text.x = w / 2;
        text.y = h / 2;
        c.addChild(text);

        c.on('pointerdown', onClick);
        return c;
    }

    _changeBet(dir) {
        const { bets } = this._cfg;
        this._betIndex = Utils.clamp(this._betIndex + dir, 0, bets.length - 1);
        this._betText.text = `Bet: ${this.currentBet}`;
    }
}
