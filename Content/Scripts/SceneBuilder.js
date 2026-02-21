// =============================================================================
//  SCENE BUILDER — static background and frame group.
//
//  The frame (charcho.png) and its top decoration (Layer 685.png) are placed
//  inside a single PIXI.Container so they always move together.
//  Adjust layout.frame.x / .y in config.js to reposition the whole unit.
// =============================================================================
class SceneBuilder {

    /**
     * @param {object} config
     * @param {object} resources - PIXI loader resources map
     */
    constructor(config, resources) {
        this._cfg = config;
        this._res = resources;
    }

    // ── Public API ────────────────────────────────────────────────────────────

    /** Draw background image + dark readability overlay. */
    buildBackground(stage) {
        const { width, height } = this._cfg.app;

        const bg = new PIXI.Sprite(this._res.bg.texture);
        bg.width  = width;
        bg.height = height;
        stage.addChild(bg);

        const overlay = new PIXI.Graphics();
        overlay.beginFill(0x000000, 0.35);
        overlay.drawRect(0, 0, width, height);
        overlay.endFill();
        stage.addChild(overlay);
    }

    /**
     * Build the wooden frame and its top decoration as one grouped container.
     * Both children use local coordinates so moving the group moves everything.
     */
    buildFrame(stage) {
        const { reels: { count: reelCount, rows: rowCount, cellW, cellH },
                layout: { frame: frameCfg, layer685: l685Cfg } } = this._cfg;

        const frameW = Math.round((reelCount * cellW) / frameCfg.openW);
        const frameH = Math.round((rowCount  * cellH) / frameCfg.openH);

        // ── Group container — move this to reposition frame + decoration together
        const group = new PIXI.Container();
        group.x = frameCfg.x;
        group.y = frameCfg.y;
        stage.addChild(group);

        // ── Wooden frame
        const frameSprite    = new PIXI.Sprite(this._res.charcho.texture);
        frameSprite.width    = frameW;
        frameSprite.height   = frameH;
        group.addChild(frameSprite);

        // ── Top decoration (Layer 685.png) — positioned relative to the group
        if (this._res.layer685) {
            const deco    = new PIXI.Sprite(this._res.layer685.texture);
            deco.scale.set(l685Cfg.scale);
            deco.x        = l685Cfg.x;
            deco.y        = l685Cfg.y;
            group.addChild(deco);
        }

        return group;  // caller may store it if dynamic repositioning is needed later
    }
}
