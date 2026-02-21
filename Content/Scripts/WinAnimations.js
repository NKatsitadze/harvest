// =============================================================================
//  WIN ANIMATIONS — symbol highlight and wild-expand Spine animations.
//
//  Tracks every active animation so they can all be cleared instantly when
//  a new spin starts, without leaving orphan sprites on stage.
// =============================================================================
class WinAnimations {

    /**
     * @param {object}    config
     * @param {object}    resources  - PIXI loader resources map
     * @param {ReelSet}   reelSet
     * @param {PIXI.Application} app
     */
    constructor(config, resources, reelSet, app) {
        this._cfg      = config;
        this._res      = resources;
        this._reelSet  = reelSet;
        this._app      = app;
        this._stage    = null;
        this._active   = [];   // [{ anim: PIXI.spine.Spine, sprites: PIXI.Container[] }]
        this._lines    = [];   // PIXI.Graphics objects for payline overlays
    }

    /** Attach to stage.  Call once during Game.init(). */
    init(stage) {
        this._stage = stage;
    }

    // ── Public API ────────────────────────────────────────────────────────────

    /**
     * Immediately cancel every running win animation and restore symbol
     * visibility.  Called at the start of each new spin.
     */
    clearAll() {
        for (const { anim, sprites } of this._active) {
            anim.state.clearListeners();
            anim.visible = false;
            if (anim.parent) anim.parent.removeChild(anim);
            if (sprites) sprites.forEach(s => s.visible = true);
        }
        this._active = [];

        for (const g of this._lines) {
            if (g.parent) g.parent.removeChild(g);
            g.destroy();
        }
        this._lines = [];
    }

    /**
     * Draw a glowing coloured line for each winning payline.
     * Each line has a wide soft glow layer, a crisp main stroke, and a
     * filled dot with a white centre at every matching cell.
     *
     * @param {{ index: number, payline: number[], count: number }[]} winningLines
     */
    playPaylines(winningLines) {
        if (!winningLines.length) return;

        const { _cfg: cfg, _stage: stage } = this;
        const { cellW, cellH }             = cfg.reels;
        const { board: { x: bx, y: by } } = cfg.layout;

        // One distinct colour per payline (10 paylines → 10 colours)
        const COLORS = [
            0xff3333, 0x3399ff, 0x33cc44, 0xffcc00, 0xff33ff,
            0x00dddd, 0xff8800, 0xff88bb, 0xaa44ff, 0xccff33,
        ];

        for (const { index, payline, count } of winningLines) {
            const color = COLORS[index % COLORS.length];
            const g     = new PIXI.Graphics();

            // Helper: pixel centre of a given (col, payline-row) cell
            const cx = col => bx + col * cellW + cellW / 2;
            const cy = col => by + payline[col] * cellH + cellH / 2;

            // ── Glow pass (thick, low alpha) ──────────────────────────────
            g.lineStyle(12, color, 0.2);
            for (let col = 0; col < count; col++) {
                col === 0 ? g.moveTo(cx(col), cy(col))
                          : g.lineTo(cx(col), cy(col));
            }

            // ── Main line ─────────────────────────────────────────────────
            g.lineStyle(3, color, 0.9);
            for (let col = 0; col < count; col++) {
                col === 0 ? g.moveTo(cx(col), cy(col))
                          : g.lineTo(cx(col), cy(col));
            }

            // ── Node dots with white centre ───────────────────────────────
            g.lineStyle(0);
            for (let col = 0; col < count; col++) {
                g.beginFill(color, 0.9);
                g.drawCircle(cx(col), cy(col), 7);
                g.endFill();

                g.beginFill(0xffffff, 1);
                g.drawCircle(cx(col), cy(col), 3);
                g.endFill();
            }

            stage.addChild(g);
            this._lines.push(g);
        }
    }

    /** Play per-symbol win Spine animations for every winning cell. */
    playSymbolWins(winCells, baraban) {
        const { _res: res, _cfg: cfg } = this;
        if (!res.chiken || !res.ferma) return;

        const { count: reelCount, cellW, cellH } = cfg.reels;
        const { board: { x: bx, y: by } }        = cfg.layout;

        for (const cellKey of winCells) {
            const [col, row] = cellKey.split(',').map(Number);
            const symId      = baraban[row * reelCount + col];
            const spineInfo  = cfg.symbolSpine[symId];
            if (!spineInfo) continue;

            const spineData = res[spineInfo.key] && res[spineInfo.key].spineData;
            if (!spineData) continue;

            const anim = new PIXI.spine.Spine(spineData);
            anim.state.setAnimation(0, spineInfo.anim, false);
            anim.update(0);

            // Centre the animation on its cell
            const cx = bx + col * cellW + cellW / 2;
            const cy = by + row * cellH + cellH / 2;
            this._fitAndCenter(anim, cx, cy, cellW, cellH, 1.35);

            const originalSprite = this._reelSet.getSymbolSprite(col, row);
            originalSprite.visible = false;

            this._stage.addChild(anim);
            this._active.push({ anim, sprites: [originalSprite] });

            anim.state.addListener({
                complete: () => this._removeAnim(anim, [originalSprite]),
            });
        }
    }

    /** Play the wild-expand animation for every reel that has a wild in a win. */
    playWildExpand(baraban, winCells) {
        const { _res: res, _cfg: cfg } = this;
        if (!res.chiken) return;

        const { count: reelCount, rows: rowCount, cellW, cellH } = cfg.reels;
        const { board: { x: bx, y: by } }                        = cfg.layout;
        const reelH = rowCount * cellH;

        // Collect unique reel columns that contain a wild in a winning cell
        const wildCols = new Set();
        for (const cellKey of winCells) {
            const [col, row] = cellKey.split(',').map(Number);
            if (baraban[row * reelCount + col] === 0) wildCols.add(col);
        }

        for (const col of wildCols) {
            const spineData = res.chiken.spineData;
            if (!spineData) continue;

            const anim = new PIXI.spine.Spine(spineData);
            anim.state.setAnimation(0, 'kaci', true);
            anim.state.addAnimation(0, 'kacis gashla', true, 0);
            anim.update(0);

            // Centre vertically over the full reel column
            const cx = bx + col * cellW + cellW / 2;
            const cy = by + reelH / 2;
            this._fitAndCenter(anim, cx, cy, cellW, reelH, 0.9);

            const colSprites = [0, 1, 2].map(r => this._reelSet.getSymbolSprite(col, r));
            colSprites.forEach(s => s.visible = false);

            this._stage.addChild(anim);
            this._active.push({ anim, sprites: colSprites });

            anim.state.addListener({
                complete: (entry) => {
                    if (entry.animation.name === 'kacis gashla') {
                        this._removeAnim(anim, colSprites);
                    }
                },
            });
        }
    }

    // ── Private ───────────────────────────────────────────────────────────────

    /**
     * Scale and position a Spine animation so its visual content is centred
     * at (cx, cy) and fits within (maxW × maxH) × scaleFactor.
     */
    _fitAndCenter(anim, cx, cy, maxW, maxH, scaleFactor) {
        const b = anim.getBounds();
        if (b.width > 0 && b.height > 0) {
            const scale = Math.min(maxW / b.width, maxH / b.height) * scaleFactor;
            anim.scale.set(scale);
            anim.x = cx - (b.x + b.width  / 2) * scale;
            anim.y = cy - (b.y + b.height / 2) * scale;
        } else {
            anim.x = cx;
            anim.y = cy;
        }
    }

    /** Clean up one finished animation and restore the symbols it was hiding. */
    _removeAnim(anim, sprites) {
        anim.state.clearListeners();
        anim.visible = false;
        if (sprites) sprites.forEach(s => s.visible = true);
        this._active = this._active.filter(e => e.anim !== anim);
        // Defer stage removal to the next frame to avoid mid-render mutations
        this._app.ticker.addOnce(() => {
            if (anim.parent) anim.parent.removeChild(anim);
        });
    }
}
