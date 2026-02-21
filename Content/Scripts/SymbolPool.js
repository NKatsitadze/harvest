// =============================================================================
//  SYMBOL POOL — object pool for symbol sprites.
//
//  Instead of creating and destroying PIXI containers on every reel wrap,
//  we keep a pool per symbol ID.  acquire() grabs an existing sprite or
//  creates one; release() returns it to the pool invisibly.
//  This eliminates per-frame GC pressure during spinning.
// =============================================================================
class SymbolPool {

    constructor(resources, config) {
        this._resources = resources;
        this._config    = config;
        this._pools     = {};   // symId → PIXI.Container[]
    }

    // ── Public API ────────────────────────────────────────────────────────────

    /** Return a ready-to-use (visible) sprite for the given symbol ID. */
    acquire(symId) {
        const pool = this._getPool(symId);
        if (pool.length > 0) {
            const sprite = pool.pop();
            sprite.visible = true;
            return sprite;
        }
        return this._create(symId);
    }

    /** Return a sprite to the pool.  Caller must have removed it from stage. */
    release(sprite) {
        const pool = this._getPool(sprite._symId);
        sprite.visible = false;
        pool.push(sprite);
    }

    /** Pick a random symbol ID from the weighted pool defined in config. */
    randomId() {
        const pool = this._config.symbolPool;
        return pool[Math.floor(Math.random() * pool.length)];
    }

    // ── Private ───────────────────────────────────────────────────────────────

    _getPool(symId) {
        if (!this._pools[symId]) this._pools[symId] = [];
        return this._pools[symId];
    }

    _create(symId) {
        const { _resources: res, _config: cfg } = this;
        const { cellW, cellH } = cfg.reels;
        const container = new PIXI.Container();
        const texKey    = cfg.symbolTextures[symId];

        if (texKey && res[texKey]) {
            const sprite = new PIXI.Sprite(res[texKey].texture);
            sprite.anchor.set(0.5);
            sprite.x = (cellW - 4) / 2;
            sprite.y = cellH / 2;

            const maxW  = cellW - 16;
            const maxH  = cellH - 16;
            const scale = Math.min(maxW / sprite.width, maxH / sprite.height);
            sprite.scale.set(scale);
            container.addChild(sprite);
        } else {
            // Fallback coloured rectangle when texture is missing
            const bg = new PIXI.Graphics();
            bg.beginFill(0x555555, 0.7);
            bg.drawRoundedRect(4, 4, cellW - 12, cellH - 12, 6);
            bg.endFill();
            container.addChild(bg);
        }

        container._symId = symId;
        return container;
    }
}
