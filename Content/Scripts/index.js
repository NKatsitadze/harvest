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

// ── Loading screen ────────────────────────────────────────────────────────
const _loadFill    = document.getElementById('loading-fill');
const _loadPercent = document.getElementById('loading-percent');

function _setLoadProgress(pct) {
    _loadFill.style.width        = pct + '%';
    _loadPercent.textContent     = pct + '%';
}

function _hideLoadScreen() {
    const screen = document.getElementById('loading-screen');
    screen.classList.add('fade-out');
    screen.addEventListener('transitionend', () => screen.remove(), { once: true });
}

// Register every asset from the manifest then boot the game
const loader = PIXI.Loader.shared;
ASSET_MANIFEST.forEach(({ key, url }) => loader.add(key, url));

loader.onProgress.add(({ progress }) => _setLoadProgress(Math.round(progress)));

loader.load((_loader, resources) => {
    _setLoadProgress(100);
    setTimeout(() => {
        _hideLoadScreen();
        const game = new Game(app, resources);
        game.init();
    }, 400);   // brief pause at 100% so the full bar is visible before fading
});
