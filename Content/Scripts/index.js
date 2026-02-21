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

// Scale-to-fit: the canvas stays at its design resolution; we scale the DOM
// element so it fills the viewport while preserving the aspect ratio.
function resize() {
    const { width, height } = CONFIG.app;
    const scale = Math.min(window.innerWidth / width, window.innerHeight / height);
    const left  = Math.round((window.innerWidth  - width  * scale) / 2);
    const top   = Math.round((window.innerHeight - height * scale) / 2);

    app.view.style.transform = `scale(${scale})`;
    app.view.style.left      = left + 'px';
    app.view.style.top       = top  + 'px';
}

window.addEventListener('resize', resize);
resize();

// Register every asset from the manifest then boot the game
const loader = PIXI.Loader.shared;
ASSET_MANIFEST.forEach(({ key, url }) => loader.add(key, url));

loader.load((_loader, resources) => {
    const game = new Game(app, resources);
    game.init();
});
