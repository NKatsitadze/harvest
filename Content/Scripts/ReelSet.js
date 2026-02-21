// =============================================================================
//  REEL SET — manages all reel columns as a unit.
//
//  Provides a clean public interface so Game never touches individual Reel
//  internals directly.  All per-frame updates are delegated here.
// =============================================================================
class ReelSet {

    /**
     * @param {object}     config
     * @param {SymbolPool} symbolPool
     */
    constructor(config, symbolPool) {
        this._cfg     = config;
        this._pool    = symbolPool;
        this._reels   = [];
        this._container = new PIXI.Container();
    }

    // ── Lifecycle ─────────────────────────────────────────────────────────────

    /** Create all reels and attach them to the stage. */
    init(stage) {
        stage.addChild(this._container);
        const { count } = this._cfg.reels;
        for (let col = 0; col < count; col++) {
            this._reels.push(new Reel(col, this._cfg, this._pool, this._container));
        }
    }

    /** Apply a server board instantly (no animation) — used on page load. */
    applyBoardInstant(baraban) {
        this._reels.forEach(r => r.applyInstant(baraban));
    }

    // ── Spin control ──────────────────────────────────────────────────────────

    /** Start all reels spinning simultaneously. */
    spinAll() {
        this._reels.forEach(r => r.spin());
    }

    /**
     * Store the server result targets on each reel.
     * Must be called before stopReel() so the reel knows what to land on.
     */
    setTargets(baraban) {
        const { count } = this._cfg.reels;
        for (let col = 0; col < count; col++) {
            this._reels[col].targetSymbols = [
                baraban[0 * count + col],
                baraban[1 * count + col],
                baraban[2 * count + col],
            ];
        }
    }

    /**
     * Begin deceleration for one reel column.
     * @param {number}  col
     * @param {boolean} fast - true = turbo (shorter decel)
     */
    stopReel(col, fast = false) {
        this._reels[col].stop(fast);
    }

    /** Force all still-spinning reels into turbo speed. */
    turboAll() {
        this._reels.forEach(r => r.turbo());
    }

    // ── Per-frame update ──────────────────────────────────────────────────────

    update(delta) {
        this._reels.forEach(r => r.update(delta));
    }

    // ── Accessors used by WinAnimations ───────────────────────────────────────

    /** Return the PIXI sprite for a visible symbol at [col, row]. */
    getSymbolSprite(col, row) {
        return this._reels[col].getVisibleSymbol(row).sprite;
    }
}
