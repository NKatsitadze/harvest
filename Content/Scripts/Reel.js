// =============================================================================
//  REEL — a single reel column.
//
//  Owns its own PIXI container, strip, symbol list, and state machine.
//  The Game/ReelSet layer tells a reel what to do (spin, stop, turbo);
//  the reel handles all the frame-by-frame physics itself.
//
//  States:  IDLE → SPINNING → STOPPING → BOUNCING → STOPPED → IDLE
// =============================================================================
class Reel {

    static STATE = {
        IDLE:     'IDLE',
        SPINNING: 'SPINNING',
        STOPPING: 'STOPPING',
        BOUNCING: 'BOUNCING',
        STOPPED:  'STOPPED',
    };

    /**
     * @param {number}      col          - Column index (0 = leftmost)
     * @param {object}      config       - Global CONFIG object
     * @param {SymbolPool}  symbolPool
     * @param {PIXI.Container} parent    - Board container to attach to
     */
    constructor(col, config, symbolPool, parent) {
        this._col        = col;
        this._cfg        = config;
        this._pool       = symbolPool;

        this.state        = Reel.STATE.IDLE;
        this.targetSymbols = [];
        this._speed       = 0;
        this._stripY      = 0;
        this._stopTimer   = 0;
        this._bounceProgress = 0;
        this._fastStop    = false;
        this._rowSlots    = null;   // set after each snap; maps row → _symbols index

        this._buildDisplay(parent);
    }

    // ── Public API ────────────────────────────────────────────────────────────

    /** Start free spinning immediately. */
    spin() {
        this.state  = Reel.STATE.SPINNING;
        this._speed = this._cfg.spin.speed;
    }

    /**
     * Begin deceleration toward the already-set targetSymbols.
     * @param {boolean} fast - Use shorter decel (turbo-stop).
     */
    stop(fast = false) {
        this.state      = Reel.STATE.STOPPING;
        this._stopTimer = 0;
        this._fastStop  = fast;
    }

    /** Instantly boost speed for forced stop on user request. */
    turbo() {
        if (this.state === Reel.STATE.SPINNING || this.state === Reel.STATE.STOPPING) {
            this.state  = Reel.STATE.SPINNING;
            this._speed = this._cfg.spin.turboSpeed;
        }
    }

    /** Apply a baraban board instantly without animation (used on initial load). */
    applyInstant(baraban) {
        this._rowSlots = null;   // _stripY is 0; default index mapping is correct
        const { count, rows, stripExtra } = this._cfg.reels;
        for (let row = 0; row < rows; row++) {
            const symId = baraban[row * count + this._col];
            this._swapSymbol(stripExtra + row, symId);
        }
    }

    /** Called every ticker frame. */
    update(delta) {
        const S = Reel.STATE;
        if (this.state === S.IDLE || this.state === S.STOPPED) return;

        if (this.state === S.SPINNING) {
            this._scroll(this._speed * delta);
        }

        if (this.state === S.STOPPING) {
            this._updateStopping(delta);
        }

        if (this.state === S.BOUNCING) {
            this._updateBouncing(delta);
        }
    }

    /** Return the visible symbol entry { sprite, symId } at a given row. */
    getVisibleSymbol(row) {
        // After a spin, _rowSlots maps each visual row to the correct _symbols index.
        // Before any spin (_stripY === 0), the default stripExtra + row mapping is valid.
        if (this._rowSlots && this._rowSlots[row] !== -1) {
            return this._symbols[this._rowSlots[row]];
        }
        return this._symbols[this._cfg.reels.stripExtra + row];
    }

    // ── Private — display setup ───────────────────────────────────────────────

    _buildDisplay(parent) {
        const { cellW, cellH, rows, stripExtra } = this._cfg.reels;
        const { board } = this._cfg.layout;

        this._container = new PIXI.Container();
        this._container.x = board.x + this._col * cellW;
        this._container.y = board.y;
        parent.addChild(this._container);

        // Mask — clips symbols that scroll outside the visible row area
        const mask = new PIXI.Graphics();
        mask.beginFill(0xffffff);
        mask.drawRect(0, 0, cellW - 4, rows * cellH);
        mask.endFill();
        this._container.addChild(mask);
        this._container.mask = mask;

        // Scrolling strip container
        this._strip = new PIXI.Container();
        this._container.addChild(this._strip);

        // Populate symbols: stripExtra buffer rows above + visible rows
        this._symbols = [];
        const total = rows + stripExtra;
        for (let i = 0; i < total; i++) {
            const symId  = this._pool.randomId();
            const sprite = this._pool.acquire(symId);
            sprite.y     = (i - stripExtra) * cellH;
            this._strip.addChild(sprite);
            this._symbols.push({ sprite, symId });
        }
    }

    // ── Private — state machine updates ──────────────────────────────────────

    _updateStopping(delta) {
        const { decelFrames, turboDecelFrames, speed, turboSpeed } = this._cfg.spin;
        const frames   = this._fastStop ? turboDecelFrames : decelFrames;
        const topSpeed = this._fastStop ? turboSpeed : speed;

        this._stopTimer += delta;
        const progress = Math.min(this._stopTimer / frames, 1);
        this._scroll(topSpeed * (1 - Utils.easeOut(progress)) * delta);

        if (progress >= 1) {
            this._snap();
            this._fastStop      = false;
            this.state          = Reel.STATE.BOUNCING;
            this._bounceProgress = 0;
        }
    }

    _updateBouncing(delta) {
        const { bounceDist } = this._cfg.spin;
        this._bounceProgress += delta / 8;
        const bounce = Math.sin(this._bounceProgress * Math.PI) * bounceDist;
        this._strip.y = this._stripY + bounce;

        if (this._bounceProgress >= 1) {
            this._strip.y = this._stripY;
            this.state    = Reel.STATE.STOPPED;
        }
    }

    // ── Private — scrolling & snapping ───────────────────────────────────────

    _scroll(amount) {
        this._stripY  += amount;
        this._strip.y  = this._stripY;

        const { cellH, rows } = this._cfg.reels;
        const visibleBottom   = rows * cellH;

        for (let i = 0; i < this._symbols.length; i++) {
            const sym    = this._symbols[i];
            const worldY = sym.sprite.y + this._stripY;

            if (worldY > visibleBottom + cellH) {
                sym.sprite.y -= this._symbols.length * cellH;
                this._swapSymbol(i, this._pool.randomId());
            }
        }
    }

    /**
     * Snap the strip to the nearest CELL_H boundary so the landing position
     * has minimal jump (≤ half a cell).  Then replace the 3 visible symbol
     * textures with the target symbols — no forced sprite teleport.
     */
    _snap() {
        const { cellH, rows } = this._cfg.reels;
        const snappedY = Math.round(this._stripY / cellH) * cellH;
        this._stripY   = snappedY;
        this._strip.y  = snappedY;

        // Find which slot index sits at each visible row
        const rowSlots = new Array(rows).fill(-1);
        for (let i = 0; i < this._symbols.length; i++) {
            const worldY = this._symbols[i].sprite.y + snappedY;
            const row    = Math.round(worldY / cellH);
            if (row >= 0 && row < rows) rowSlots[row] = i;
        }

        // Replace only those 3 slots — positions remain unchanged
        for (let row = 0; row < rows; row++) {
            if (rowSlots[row] !== -1) {
                this._swapSymbol(rowSlots[row], this.targetSymbols[row]);
            }
        }

        // Persist the row→index mapping so getVisibleSymbol returns the correct sprite
        this._rowSlots = rowSlots;
    }

    /**
     * Swap the symbol at the given strip index for a new one.
     * Releases the old sprite to the pool and acquires a fresh one.
     */
    _swapSymbol(index, symId) {
        const old = this._symbols[index];
        const y   = old.sprite.y;

        this._strip.removeChild(old.sprite);
        this._pool.release(old.sprite);

        const newSprite = this._pool.acquire(symId);
        newSprite.y     = y;
        this._strip.addChildAt(newSprite, index);
        this._symbols[index] = { sprite: newSprite, symId };
    }
}
