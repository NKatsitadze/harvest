// =============================================================================
//  ENTRY POINT — create the PIXI application, load assets, start the game.
//  Nothing else belongs here.
// =============================================================================

const app = new PIXI.Application({
    width:           CONFIG.app.width,
    height:          CONFIG.app.height,
    backgroundColor: CONFIG.app.background,
    antialias:       CONFIG.app.antialias,
});

document.querySelector('.game-div').appendChild(app.view);

// Register every asset from the manifest then boot the game
const loader = PIXI.Loader.shared;
ASSET_MANIFEST.forEach(({ key, url }) => loader.add(key, url));

loader.load((_loader, resources) => {
    const game = new Game(app, resources);
    game.init();
});
