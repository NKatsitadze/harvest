// ─────────────────────────────────────────────
//  CONSTANTS & CONFIG
// ─────────────────────────────────────────────
const BETS = [0.5, 1, 5, 10, 20, 30, 40, 50, 100, 200];
let currentBetIndex = 1;

const REEL_COUNT   = 5;
const ROW_COUNT    = 3;
const CELL_W       = 80;
const CELL_H       = 112;
const BOARD_X      = 200;  // ← adjust to move reels left/right inside frame
const BOARD_Y      = 116;  // ← adjust to move reels up/down inside frame
const FRAME_X      = 8;   // ← adjust to move the frame itself
const FRAME_Y      = 66;  // ← adjust to move the frame itself
const STRIP_EXTRA  = 4;   // symbol rows above visible area (scroll buffer)

// Symbol ID → texture key
const SYM_TEXTURE = {
    0: 'sym_wild',
    1: 'sym_7',
    2: 'sym_k',
    3: 'sym_a',
    4: 'sym_q',
    5: 'sym_j',
    6: 'sym_sc2',
    7: 'sym_cow',
    8: 'sym_hen',
    9: 'sym_sheep',
    10: 'sym_sc',
};

// Symbol ID → Spine skeleton key + animation name
const SYM_SPINE = {
    0:  { key: 'chiken', anim: 'kaci'    },
    1:  { key: 'ferma',  anim: '7'       },
    2:  { key: 'ferma',  anim: 'k'       },
    3:  { key: 'ferma',  anim: 'a'       },
    4:  { key: 'ferma',  anim: 'q'       },
    5:  { key: 'ferma',  anim: 'j'       },
    6:  { key: 'ferma',  anim: 'morwyva'      },
    7:  { key: 'chiken', anim: 'dzroxa'  },
    8:  { key: 'chiken', anim: 'chiken'  },
    9:  { key: 'chiken', anim: 'cxvari'  },
    10: { key: 'ferma',  anim: 'kalata'  },
};

// 10 paylines — each is [row for reel0, row for reel1, ..., row for reel4]
const PAYLINES = [
    [1,1,1,1,1],
    [0,0,0,0,0],
    [2,2,2,2,2],
    [0,1,2,1,0],
    [2,1,0,1,2],
    [0,0,1,2,2],
    [2,2,1,0,0],
    [1,2,1,0,1],
    [1,0,1,2,1],
    [0,1,0,1,0],
];

// ─────────────────────────────────────────────
//  PIXI APPLICATION
// ─────────────────────────────────────────────
const app = new PIXI.Application({
    width: 800,
    height: 600,
    backgroundColor: 0x0d1b0e,
    antialias: true,
});
document.querySelector('.game-div').appendChild(app.view);

// ─────────────────────────────────────────────
//  ASSET LOADING
// ─────────────────────────────────────────────
PIXI.Loader.shared
    .add('bg',        'Content/Images/background.jpg')
    .add('sym_wild',  'Content/Images/wild_character_symbol 2.png')
    .add('sym_7',     'Content/Images/7.png')
    .add('sym_k',     'Content/Images/K.png')
    .add('sym_a',     'Content/Images/A.png')
    .add('sym_q',     'Content/Images/Q.png')
    .add('sym_j',     'Content/Images/J.png')
    .add('sym_cow',   'Content/Images/cow_final_symbol.png')
    .add('sym_hen',   'Content/Images/hen_final_symbol.png')
    .add('sym_sheep', 'Content/Images/sheep_final_symbol.png')
    .add('sym_sc',    'Content/Images/kalati- scatter 2.png')
    .add('sym_sc2',    'Content/Images/sarwyavi-scatter-1.png')
    .add('charcho',    'Content/Images/charcho.png')
    .add('layer685',   'Content/Images/Layer 685.png')
    .add('click_btn',  'Content/Images/click.png')
    .add('shape6785',  'Content/Images/Shape 6785.png')
    .add('multiplayer','Content/Images/Spines/Multiplayer/multiplayer.json')
    .add('wins',       'Content/Images/Spines/Win/wins.json')
    .add('chiken',     'Content/Images/Spines/Box/chiken.json')
    .add('ferma',      'Content/Images/Spines/Box/ferma.json')
    .load(setup);

// ─────────────────────────────────────────────
//  GAME STATE
// ─────────────────────────────────────────────
let spinning = false;
let resources = null;

// Reel objects: { container, strip, symbols[], state, speed, targetSymbols[], y }
const reels = [];

let balanceText, betText, winText, spinBtn, spinBtnBg;
let multiplierWheel = null;    // Spine instance
let multiplierLabel = null;    // PIXI.Text inside wheel
let winBannerSpine  = null;    // Spine instance

// ─────────────────────────────────────────────
//  SETUP (runs after all assets loaded)
// ─────────────────────────────────────────────
function setup(_loader, res) {
    resources = res;

    buildBackground();
    buildReels();
    buildMultiplierWheel();
    buildUI();
    buildWinBanner();

    // Initial board state from API
    GetBoard().then(result => {
        updateBalanceDisplay(result.Balance);
        applyBoardInstant(result.Baraban);
    });

    app.ticker.add(gameLoop);
}

// ─────────────────────────────────────────────
//  BACKGROUND
// ─────────────────────────────────────────────
function buildBackground() {
    const bg = new PIXI.Sprite(resources.bg.texture);
    bg.width  = app.screen.width;
    bg.height = app.screen.height;
    app.stage.addChild(bg);

    // Dark overlay to improve readability
    const overlay = new PIXI.Graphics();
    overlay.beginFill(0x000000, 0.35);
    overlay.drawRect(0, 0, app.screen.width, app.screen.height);
    overlay.endFill();
    app.stage.addChild(overlay);
}

// ─────────────────────────────────────────────
//  REELS
// ─────────────────────────────────────────────
function buildReels() {
    const boardContainer = new PIXI.Container();
    app.stage.addChild(boardContainer);

    for (let col = 0; col < REEL_COUNT; col++) {
        const reelX = BOARD_X + col * CELL_W;
        const reelY = BOARD_Y;

        // Container + mask
        const reelContainer = new PIXI.Container();
        reelContainer.x = reelX;
        reelContainer.y = reelY;
        boardContainer.addChild(reelContainer);

        const mask = new PIXI.Graphics();
        mask.beginFill(0xffffff);
        mask.drawRect(0, 0, CELL_W - 4, ROW_COUNT * CELL_H);
        mask.endFill();
        reelContainer.addChild(mask);
        reelContainer.mask = mask;

        // Strip that moves vertically
        const strip = new PIXI.Container();
        reelContainer.addChild(strip);

        // Symbol sprites (STRIP_EXTRA above + ROW_COUNT visible)
        const totalSymbols = ROW_COUNT + STRIP_EXTRA;
        const symbols = [];
        for (let i = 0; i < totalSymbols; i++) {
            const symId = randomSymbolId();
            const sprite = makeSymbolSprite(symId);
            // Position: row 0 of visible area starts at STRIP_EXTRA * CELL_H from top of strip
            sprite.y = (i - STRIP_EXTRA) * CELL_H;
            strip.addChild(sprite);
            symbols.push({ sprite, symId });
        }

        reels[col] = {
            container: reelContainer,
            strip,
            symbols,
            state: 'IDLE',   // IDLE | SPINNING | STOPPING | BOUNCING | STOPPED
            speed: 0,
            targetSymbols: [],
            stripY: 0,       // current strip y offset
            stopTimer: 0,
            bounceProgress: 0,
            bounceStart: 0,
        };
    }

    // Wooden frame (charcho.png) — drawn on top of reels
    // FRAME_X / FRAME_Y move the frame; BOARD_X / BOARD_Y move only the reels
    const OPEN_W = 0.614;   // inner opening is 81.4% of frame width
    const OPEN_H = 0.647;   // inner opening is 78.7% of frame height
    const frameW = Math.round((REEL_COUNT * CELL_W) / OPEN_W);
    const frameH = Math.round((ROW_COUNT  * CELL_H) / OPEN_H);
    const frame = new PIXI.Sprite(resources.charcho.texture);
    frame.anchor.set(0, 0);
    frame.x = FRAME_X;
    frame.y = FRAME_Y;
    frame.width  = frameW;
    frame.height = frameH;
    app.stage.addChild(frame);

    // Layer 685 — decorative strip across the top of the frame
    if (resources.layer685) {
        const layer685 = new PIXI.Sprite(resources.layer685.texture);
        layer685.anchor.set(0, 0);
        layer685.width = frameW;
        layer685.x = FRAME_X + 130;
        layer685.y = FRAME_Y - 100;
        layer685.scale.set(0.52)
        app.stage.addChild(layer685);
    }
}

function makeSymbolSprite(symId) {
    const container = new PIXI.Container();
    const texKey = SYM_TEXTURE[symId];

    if (texKey && resources[texKey]) {
        const sprite = new PIXI.Sprite(resources[texKey].texture);
        sprite.anchor.set(0.5);
        sprite.x = (CELL_W - 4) / 2;
        sprite.y = CELL_H / 2;

        const maxW = CELL_W - 16;
        const maxH = CELL_H - 16;
        const scale = Math.min(maxW / sprite.width, maxH / sprite.height);
        sprite.scale.set(scale);
        container.addChild(sprite);
    } else {
        // Fallback: colored text
        const bg = new PIXI.Graphics();
        bg.beginFill(symIdToColor(symId), 0.6);
        bg.drawRoundedRect(4, 4, CELL_W - 12, CELL_H - 12, 6);
        bg.endFill();
        container.addChild(bg);

        const label = new PIXI.Text(symIdToLabel(symId), {
            fontSize: 20, fill: 0xffffff, fontWeight: 'bold',
        });
        label.anchor.set(0.5);
        label.x = (CELL_W - 4) / 2;
        label.y = CELL_H / 2;
        container.addChild(label);
    }

    container._symId = symId;
    return container;
}

function randomSymbolId() {
    // Excludes id 6 ("10") as there's no image; uses a weighted pool
    const pool = [1,1,2,2,3,3,4,4,5,5,7,8,9,10];
    return pool[Math.floor(Math.random() * pool.length)];
}

function symIdToColor(id) {
    const map = {0:0xFFD700,1:0xFF4444,2:0x44FF44,3:0x4444FF,4:0xFF8800,
                 5:0xFF44FF,6:0x44FFFF,7:0xAA44FF,8:0xFF6666,9:0x88FF88,10:0xAAFFFF};
    return map[id] || 0x888888;
}

function symIdToLabel(id) {
    const map = {0:'W',1:'7',2:'K',3:'A',4:'Q',5:'J',6:'10',7:'COW',8:'HEN',9:'SHP',10:'SC'};
    return map[id] || String(id);
}

// Apply a Baraban board instantly (no animation)
function applyBoardInstant(baraban) {
    for (let col = 0; col < REEL_COUNT; col++) {
        const reel = reels[col];
        const visibleStart = STRIP_EXTRA; // symbols[STRIP_EXTRA..STRIP_EXTRA+2] are visible
        for (let row = 0; row < ROW_COUNT; row++) {
            const symId = baraban[row * REEL_COUNT + col];
            replaceSymbol(reel, visibleStart + row, symId);
        }
    }
}

function replaceSymbol(reel, index, symId) {
    const old = reel.symbols[index].sprite;
    const y   = old.y;
    reel.strip.removeChild(old);

    const newSprite = makeSymbolSprite(symId);
    newSprite.y = y;
    reel.strip.addChildAt(newSprite, index);
    reel.symbols[index] = { sprite: newSprite, symId };
}

// ─────────────────────────────────────────────
//  MULTIPLIER WHEEL (Spine)
// ─────────────────────────────────────────────
function buildMultiplierWheel() {
    if (!resources.multiplayer || !resources.multiplayer.spineData) return;

    multiplierWheel = new PIXI.spine.Spine(resources.multiplayer.spineData);
    multiplierWheel.x = app.screen.width / 2 - 150;
    multiplierWheel.y = 50;

    const bounds = multiplierWheel.getBounds();
    const scale  = Math.min(300 / bounds.width, 100 / bounds.height);
    multiplierWheel.scale.set(scale * 1);

    multiplierWheel.state.setAnimation(0, 'back fire loop', true);
    app.stage.addChild(multiplierWheel);

    // Label inside the wheel for win amount
    multiplierLabel = new PIXI.Text('', {
        fontSize: 22, fill: 0xffd700, fontWeight: 'bold',
        stroke: 0x000000, strokeThickness: 4,
        align: 'center',
    });
    multiplierLabel.anchor.set(0.5);
    multiplierLabel.x = app.screen.width / 2;
    multiplierLabel.y = 68;
    app.stage.addChild(multiplierLabel);
}

// ─────────────────────────────────────────────
//  WIN BANNER (Spine)
// ─────────────────────────────────────────────
function buildWinBanner() {
    if (!resources.wins || !resources.wins.spineData) return;

    winBannerSpine = new PIXI.spine.Spine(resources.wins.spineData);
    winBannerSpine.x = app.screen.width / 2;
    winBannerSpine.y = app.screen.height / 2;
    winBannerSpine.visible = false;
    app.stage.addChild(winBannerSpine);
}

function playWinBanner(userWin, bet) {
    if (!winBannerSpine) {
        setSpinEnabled(true);
        return;
    }
    const ratio = userWin / bet;

    // Only show banner for meaningful wins (5x bet or more)
    if (ratio < 5) {
        setSpinEnabled(true);
        return;
    }

    let animName;
    if (ratio >= 30)      animName = 'fantastic start';
    else if (ratio >= 15) animName = 'super start';
    else                  animName = 'big start';

    // Bring banner on top of all symbol win animations
    app.stage.removeChild(winBannerSpine);
    app.stage.addChild(winBannerSpine);

    // Reset transform so getBounds works from a clean baseline
    winBannerSpine.x = 0;
    winBannerSpine.y = 0;
    winBannerSpine.scale.set(1);
    winBannerSpine.visible = true;
    winBannerSpine.state.setAnimation(0, animName, false);
    winBannerSpine.update(0);

    // Fit inside the canvas and center the visual content
    const b = winBannerSpine.getBounds();
    if (b.width > 0 && b.height > 0) {
        const scale = Math.min(
            (app.screen.width  * 0.85) / b.width,
            (app.screen.height * 0.85) / b.height
        );
        winBannerSpine.scale.set(scale);
        winBannerSpine.x = app.screen.width  / 2      - (b.x + b.width  / 2) * scale;
        winBannerSpine.y = app.screen.height * 0.85   - (b.y + b.height / 2) * scale;
    }

    function dismissBanner() {
        winBannerSpine.visible = false;
        winBannerSpine.state.clearListeners();
        setSpinEnabled(true);
    }

    // Auto-dismiss after 2 seconds regardless of animation length
    const autoDismiss = setTimeout(dismissBanner, 3000);

    winBannerSpine.state.addListener({
        complete: () => {
            clearTimeout(autoDismiss);
            dismissBanner();
        }
    });
}

// ─────────────────────────────────────────────
//  UI
// ─────────────────────────────────────────────
function buildUI() {
    const panelY = BOARD_Y + ROW_COUNT * CELL_H + 14;

    // Panel background
    const panel = new PIXI.Graphics();
    panel.beginFill(0x000000, 0.6);
    panel.drawRoundedRect(BOARD_X - 4, panelY, REEL_COUNT * CELL_W + 4, 90, 8);
    panel.endFill();
    app.stage.addChild(panel);

    // Balance
    balanceText = makeUIText('Balance: ---', BOARD_X + 10, panelY + 10, 0xffffff);

    // Win
    winText = makeUIText('Win: 0', BOARD_X + 10, panelY + 40, 0x88ff88);

    // Bet buttons
    const betDown = makeButton('-', BOARD_X + 220, panelY + 16, 30, 30, 0x334433, () => changeBet(-1));
    const betUp   = makeButton('+', BOARD_X + 340, panelY + 16, 30, 30, 0x334433, () => changeBet(1));

    // Bet label — centered between the two buttons
    betText = makeUIText(`Bet: ${BETS[currentBetIndex]}`, 0, 0, 0xffd700);
    betText.anchor.set(0.5, 0.5);
    betText.x = BOARD_X + 295;  // midpoint between end of '-' (250) and start of '+' (340)
    betText.y = panelY + 31;    // vertically centered inside the 30px buttons
    app.stage.addChild(betDown);
    app.stage.addChild(betUp);

    // SPIN button — sprite based (click.png outer, Shape 6785.png inner)
    const spinContainer = new PIXI.Container();
    const btnSize = 90;
    spinContainer.x = 660;
    spinContainer.y = panelY + 5;
    spinContainer.interactive = true;
    spinContainer.cursor = 'pointer';

    const clickBg = new PIXI.Sprite(resources.click_btn.texture);
    clickBg.anchor.set(0.5);
    clickBg.x = btnSize / 2;
    clickBg.y = btnSize / 2;
    clickBg.width  = btnSize;
    clickBg.height = btnSize;
    spinContainer.addChild(clickBg);

    const shape = new PIXI.Sprite(resources.shape6785.texture);
    shape.anchor.set(0.5);
    shape.x = btnSize / 2;
    shape.y = btnSize / 2;
    shape.width  = btnSize * 0.72;
    shape.height = btnSize * 0.72;
    spinContainer.addChild(shape);

    const spinLabel = new PIXI.Text('SPIN', { fontSize: 16, fill: 0xffffff, fontWeight: 'bold' });
    spinLabel.anchor.set(0.5);
    spinLabel.x = btnSize / 2;
    spinLabel.y = btnSize / 2;
    spinContainer.addChild(spinLabel);

    spinContainer.on('pointerdown', doSpin);
    spinBtnBg = clickBg;   // tint this sprite to show enabled/disabled state
    spinBtn   = spinContainer;
    app.stage.addChild(spinContainer);
}

function makeUIText(str, x, y, color) {
    const t = new PIXI.Text(str, { fontSize: 16, fill: color, fontWeight: 'bold' });
    t.x = x; t.y = y;
    app.stage.addChild(t);
    return t;
}

function makeButton(label, x, y, w, h, color, onClick) {
    const c = new PIXI.Container();
    c.x = x; c.y = y;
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

function changeBet(dir) {
    if (spinning) return;
    currentBetIndex = Math.max(0, Math.min(BETS.length - 1, currentBetIndex + dir));
    betText.text = `Bet: ${BETS[currentBetIndex]}`;
}

function updateBalanceDisplay(val) {
    balanceText.text = `Balance: ${parseFloat(val).toFixed(2)}`;
}

function setSpinEnabled(enabled) {
    spinBtn.interactive = enabled;
    spinBtnBg.tint = enabled ? 0xffffff : 0x888888;
}

// ─────────────────────────────────────────────
//  SPIN LOGIC
// ─────────────────────────────────────────────
let pendingResult   = null;   // API result waiting to be applied
let pendingTimeouts = [];     // all scheduled timeout IDs for current spin
let activeWinAnims  = [];     // win/wild spine anims currently on stage

function clearActiveWinAnims() {
    for (const { anim, sprites } of activeWinAnims) {
        anim.state.clearListeners();
        anim.visible = false;
        if (anim.parent) anim.parent.removeChild(anim);
        if (sprites) sprites.forEach(s => s.visible = true);
    }
    activeWinAnims = [];
}

function doSpin() {
    // Second click while spinning — stop all reels instantly if result is ready
    if (spinning) {
        if (pendingResult) stopAllReelsNow();
        return;
    }

    // Clear any leftover win animations from the previous round
    clearActiveWinAnims();

    spinning = true;
    pendingResult = null;
    pendingTimeouts = [];
    winText.text  = 'Win: 0';
    winText.style.fill = 0x88ff88;
    multiplierLabel.text = '';

    const spinStartTime = Date.now();
    const MIN_SPIN_MS   = 1400;

    // Start all reels spinning
    for (let col = 0; col < REEL_COUNT; col++) {
        startReelSpin(col);
    }

    // Start multiplier wheel spinning
    if (multiplierWheel) {
        multiplierWheel.state.setAnimation(0, 'charcho cecxli loop', true);
    }

    // Deduct bet from balance immediately
    const currentBet = BETS[currentBetIndex];
    const currentBalance = parseFloat(balanceText.text.replace('Balance: ', ''));
    updateBalanceDisplay(currentBalance - currentBet);

    // Keep spin button active so user can click to stop early
    spinBtn.interactive = true;
    spinBtnBg.tint = 0xffaa00; // orange = "click to stop"

    // Call API
    GetBoard(currentBet).then(result => {
        // Store targets on each reel immediately so stop-on-demand works
        for (let col = 0; col < REEL_COUNT; col++) {
            reels[col].targetSymbols = [
                result.Baraban[0 * REEL_COUNT + col],
                result.Baraban[1 * REEL_COUNT + col],
                result.Baraban[2 * REEL_COUNT + col],
            ];
        }
        pendingResult = result;

        const elapsed  = Date.now() - spinStartTime;
        const waitMore = Math.max(0, MIN_SPIN_MS - elapsed);

        const t0 = setTimeout(() => {
            // Stop wheel
            if (multiplierWheel) {
                multiplierWheel.state.setAnimation(0, 'back fire loop', true);
                multiplierLabel.text = `x${result.Multiplier}`;
            }

            // Stop reels sequentially
            for (let col = 0; col < REEL_COUNT; col++) {
                const t = setTimeout(() => stopReel(col, reels[col].targetSymbols), col * 300);
                pendingTimeouts.push(t);
            }

            // After all reels + bounce done
            const t = setTimeout(() => {
                pendingTimeouts = [];
                pendingResult   = null;
                finishSpin(result);
            }, (REEL_COUNT - 1) * 300 + 800);
            pendingTimeouts.push(t);

        }, waitMore);
        pendingTimeouts.push(t0);
    });
}

function stopAllReelsNow() {
    // Cancel all scheduled normal stops
    pendingTimeouts.forEach(id => clearTimeout(id));
    pendingTimeouts = [];

    const result = pendingResult;
    pendingResult = null;

    // Turbo-speed every reel that is still spinning
    for (let col = 0; col < REEL_COUNT; col++) {
        const reel = reels[col];
        if (reel.state === 'SPINNING' || reel.state === 'STOPPING') {
            reel.state  = 'SPINNING';
            reel.speed  = TURBO_SPEED;
        }
    }

    // Settle wheel immediately
    if (multiplierWheel) {
        multiplierWheel.state.setAnimation(0, 'back fire loop', true);
        multiplierLabel.text = `x${result.Multiplier}`;
    }

    // Stop reels sequentially but with tighter gaps and faster decel
    for (let col = 0; col < REEL_COUNT; col++) {
        const t = setTimeout(() => {
            const reel = reels[col];
            if (reel.state !== 'STOPPED' && reel.state !== 'IDLE') {
                reel.targetSymbols = reels[col].targetSymbols;
                reel.state     = 'STOPPING';
                reel.stopTimer = 0;
                reel.fastStop  = true;   // use shorter decel
            }
        }, 150 + col * 120);
        pendingTimeouts.push(t);
    }

    const t = setTimeout(() => {
        pendingTimeouts = [];
        finishSpin(result);
    }, 150 + (REEL_COUNT - 1) * 120 + 400);
    pendingTimeouts.push(t);
}

function finishSpin(result) {
    updateBalanceDisplay(result.Balance);

    if (result.UserWin > 0) {
        winText.text = `Win: ${result.UserWin.toFixed(2)}`;
        winText.style.fill = 0xffd700;

        multiplierLabel.text = `${result.UserWin.toFixed(2)}\nx${result.Multiplier}`;

        const winCells = detectWins(result.Baraban);
        playSymbolWinAnims(winCells, result.Baraban);
        playWildExpand(result.Baraban, winCells);

        spinning = false;
        setSpinEnabled(false); // locked until win banner finishes
        setTimeout(() => {
            playWinBanner(result.UserWin, BETS[currentBetIndex]);
        }, 200);
    } else {
        spinning = false;
        setSpinEnabled(true);
    }
}

// ─────────────────────────────────────────────
//  REEL SPIN STATE MACHINE
// ─────────────────────────────────────────────
const SPIN_SPEED   = 20;   // px per frame
const TURBO_SPEED  = 55;   // px per frame when turbo-stopping
const BOUNCE_DIST  = 18;   // px overshoot

function startReelSpin(col) {
    const reel = reels[col];
    reel.state = 'SPINNING';
    reel.speed = SPIN_SPEED;
}

function stopReel(col, targetSymbols) {
    const reel = reels[col];
    reel.targetSymbols = targetSymbols;
    reel.state = 'STOPPING';
    reel.stopTimer = 0;
}

// Called every ticker frame
function updateReels(delta) {
    for (let col = 0; col < REEL_COUNT; col++) {
        const reel = reels[col];

        if (reel.state === 'IDLE' || reel.state === 'STOPPED') continue;

        if (reel.state === 'SPINNING') {
            scrollStrip(reel, reel.speed * delta);
        }

        if (reel.state === 'STOPPING') {
            reel.stopTimer += delta;
            const decelFrames = reel.fastStop ? 10 : 25;
            const topSpeed    = reel.fastStop ? TURBO_SPEED : SPIN_SPEED;
            const progress    = Math.min(reel.stopTimer / decelFrames, 1);
            const currentSpeed = topSpeed * (1 - easeOut(progress));
            scrollStrip(reel, currentSpeed * delta);

            if (progress >= 1) {
                snapReelToTargets(reel);
                reel.fastStop = false;
                reel.state = 'BOUNCING';
                reel.bounceProgress = 0;
            }
        }

        if (reel.state === 'BOUNCING') {
            reel.bounceProgress += delta / 8; // 8 frames for bounce
            const bounce = Math.sin(reel.bounceProgress * Math.PI) * BOUNCE_DIST;
            reel.strip.y = reel.stripY + bounce;

            if (reel.bounceProgress >= 1) {
                reel.strip.y = reel.stripY;
                reel.state = 'STOPPED';
            }
        }
    }
}

function scrollStrip(reel, amount) {
    reel.stripY += amount;
    reel.strip.y = reel.stripY;

    // When any symbol scrolls past the bottom of the visible area, wrap it to top
    const visibleBottom = ROW_COUNT * CELL_H;
    for (let i = 0; i < reel.symbols.length; i++) {
        const sym = reel.symbols[i];
        const worldY = sym.sprite.y + reel.stripY;
        if (worldY > visibleBottom + CELL_H) {
            // Move to above the strip
            sym.sprite.y -= reel.symbols.length * CELL_H;
            // Assign new random symbol
            const newId = randomSymbolId();
            replaceSymbol(reel, i, newId);
        }
    }
}

function snapReelToTargets(reel) {
    // Align the visible 3 rows to target symbols
    // Visible slots = indices STRIP_EXTRA, STRIP_EXTRA+1, STRIP_EXTRA+2 of the strip
    for (let row = 0; row < ROW_COUNT; row++) {
        const idx = STRIP_EXTRA + row;
        replaceSymbol(reel, idx, reel.targetSymbols[row]);
        // Ensure Y position is correctly snapped
        reel.symbols[idx].sprite.y = row * CELL_H;
    }

    // Reset strip y so visible symbols sit at y=0..2*CELL_H
    reel.stripY = 0;
    reel.strip.y = 0;

    // Position extra symbols above
    for (let i = 0; i < STRIP_EXTRA; i++) {
        reel.symbols[i].sprite.y = (i - STRIP_EXTRA) * CELL_H;
    }
}

function easeOut(t) {
    return 1 - Math.pow(1 - t, 3);
}

// ─────────────────────────────────────────────
//  WIN DETECTION
// ─────────────────────────────────────────────
function detectWins(baraban) {
    // Build 2D board: board[col][row] = symId
    const board = [];
    for (let col = 0; col < REEL_COUNT; col++) {
        board[col] = [
            baraban[0 * REEL_COUNT + col],
            baraban[1 * REEL_COUNT + col],
            baraban[2 * REEL_COUNT + col],
        ];
    }

    const winCells = new Set(); // "col,row" strings

    // ── Scatter wins (symbol 10 wins anywhere on the board, not on paylines) ──
    const scatterCells = [];
    for (let col = 0; col < REEL_COUNT; col++) {
        for (let row = 0; row < ROW_COUNT; row++) {
            if (board[col][row] === 10) scatterCells.push(`${col},${row}`);
        }
    }
    if (scatterCells.length >= 3) {
        scatterCells.forEach(c => winCells.add(c));
    }

    // ── Payline wins ──
    for (const payline of PAYLINES) {
        // Get symbol on this payline per reel
        const lineSyms = payline.map((row, col) => board[col][row]);

        // Find first non-wild, non-scatter symbol — scatter never anchors a payline
        const anchor = lineSyms.find(s => s !== 0 && s !== 10);

        if (anchor === undefined) {
            // No regular symbol found: count consecutive wilds from the left
            // (a scatter in the chain breaks it — scatters don't substitute on paylines)
            let count = 0;
            for (let col = 0; col < REEL_COUNT; col++) {
                if (lineSyms[col] === 0) count++;
                else break;
            }
            if (count >= 3) {
                for (let col = 0; col < count; col++) {
                    winCells.add(`${col},${payline[col]}`);
                }
            }
            continue;
        }

        let count = 0;
        for (let col = 0; col < REEL_COUNT; col++) {
            const s = lineSyms[col];
            if (s === anchor || s === 0) count++;  // wild (0) substitutes for anchor
            else break;                             // scatter or different symbol breaks chain
        }

        if (count >= 3) {
            for (let col = 0; col < count; col++) {
                winCells.add(`${col},${payline[col]}`);
            }
        }
    }

    return winCells;
}

// ─────────────────────────────────────────────
//  SYMBOL WIN ANIMATIONS
// ─────────────────────────────────────────────
function playSymbolWinAnims(winCells, baraban) {
    // console.log('Winning cells:', winCells);
    // console.log('baraban:', baraban);
    if (!resources.chiken || !resources.ferma) return;

    for (const cellKey of winCells) {
        const [col, row] = cellKey.split(',').map(Number);
        const symId = baraban[row * REEL_COUNT + col];
        const spineInfo = SYM_SPINE[symId];
        if (!spineInfo) continue;

        const spineData = resources[spineInfo.key].spineData;
        if (!spineData) continue;

        const anim = new PIXI.spine.Spine(spineData);

        // Set animation and force-update so getBounds reflects the actual pose
        anim.state.setAnimation(0, spineInfo.anim, false);
        anim.update(0);

        // Cell center in world space
        const cx = BOARD_X + col * CELL_W + CELL_W / 2;
        const cy = BOARD_Y + row * CELL_H + CELL_H / 2;

        // Measure content bounds at scale=1, position=(0,0).
        // bounds.x/y are the offsets of the content from the spine's local origin.
        const b = anim.getBounds();
        if (b.width > 0 && b.height > 0) {
            const scale = Math.min(CELL_W / b.width, CELL_H / b.height) * 1.35;
            anim.scale.set(scale);
            // Shift so the scaled visual center lands exactly on the cell center
            anim.x = cx - (b.x + b.width  / 2) * scale;
            anim.y = cy - (b.y + b.height / 2) * scale;
        } else {
            anim.x = cx;
            anim.y = cy;
        }

        // Hide original symbol while the win animation plays
        const originalSprite = reels[col].symbols[STRIP_EXTRA + row].sprite;
        originalSprite.visible = false;

        app.stage.addChild(anim);
        activeWinAnims.push({ anim, sprites: [originalSprite] });

        anim.state.addListener({
            complete: () => {
                anim.state.clearListeners();
                anim.visible = false;
                originalSprite.visible = true;
                activeWinAnims = activeWinAnims.filter(e => e.anim !== anim);
                app.ticker.addOnce(() => {
                    if (anim.parent) anim.parent.removeChild(anim);
                });
            }
        });
    }
}

// ─────────────────────────────────────────────
//  WILD EXPAND ANIMATION
// ─────────────────────────────────────────────
function playWildExpand(baraban, winCells) {
    if (!resources.chiken) return;

    // Find all reels that have a Wild in a winning cell
    const wildReels = new Set();
    for (const cellKey of winCells) {
        const [col, row] = cellKey.split(',').map(Number);
        if (baraban[row * REEL_COUNT + col] === 0) {
            wildReels.add(col);
        }
    }

    for (const col of wildReels) {
        const spineData = resources.chiken.spineData;
        if (!spineData) continue;

        const anim = new PIXI.spine.Spine(spineData);

        // Set animation and force-update so getBounds reflects the actual pose
        anim.state.setAnimation(0, 'kaci', true);
        anim.state.addAnimation(0, 'kacis gashla', true, 0);
        anim.update(0);

        // Column center, vertically centred over all 3 rows
        const cx = BOARD_X + col * CELL_W + CELL_W / 2;
        const cy = BOARD_Y + (ROW_COUNT * CELL_H) / 2;
        const reelH = ROW_COUNT * CELL_H;

        const b = anim.getBounds();
        if (b.width > 0 && b.height > 0) {
            const scale = Math.min(CELL_W / b.width, reelH / b.height) * 0.9;
            anim.scale.set(scale);
            anim.x = cx - (b.x + b.width  / 2) * scale;
            anim.y = cy - (b.y + b.height / 2) * scale;
        } else {
            anim.x = cx;
            anim.y = cy;
        }

        // Hide all 3 symbols in this reel column while the expand plays
        const colSprites = [0, 1, 2].map(r => reels[col].symbols[STRIP_EXTRA + r].sprite);
        colSprites.forEach(s => s.visible = false);

        app.stage.addChild(anim);
        activeWinAnims.push({ anim, sprites: colSprites });

        anim.state.addListener({
            complete: (entry) => {
                if (entry.animation.name === 'kacis gashla') {
                    anim.state.clearListeners();
                    anim.visible = false;
                    colSprites.forEach(s => s.visible = true);
                    activeWinAnims = activeWinAnims.filter(e => e.anim !== anim);
                    app.ticker.addOnce(() => {
                        if (anim.parent) anim.parent.removeChild(anim);
                    });
                }
            }
        });
    }
}

// ─────────────────────────────────────────────
//  GAME LOOP
// ─────────────────────────────────────────────
function gameLoop(delta) {
    updateReels(delta);
}
