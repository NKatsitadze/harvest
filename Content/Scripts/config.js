// =============================================================================
//  CONFIG — single source of truth for all tunable game values
//  Adjust anything here; no hunting through game logic files required.
// =============================================================================
const CONFIG = {

    // ── Application ──────────────────────────────────────────────────────────
    app: {
        width:      800,
        height:     600,
        background: 0x0d1b0e,
        antialias:  true,
    },

    // ── Reel grid ─────────────────────────────────────────────────────────────
    reels: {
        count:      5,    // number of reels
        rows:       3,    // visible symbol rows
        cellW:      80,   // cell width  (px)
        cellH:      112,  // cell height (px)
        stripExtra: 4,    // buffer symbol rows above visible area
    },

    // ── Layout — move numbers here; nothing else in code needs to change ─────
    layout: {
        // Where the reel grid starts on the canvas
        board: { x: 200, y: 116 },
        // Frame image position and its inner-opening ratios
        frame: {
            x: 8, y: 66,
            openW: 0.614,   // inner opening is 61.4 % of frame width
            openH: 0.647,   // inner opening is 64.7 % of frame height
        },
        // Decorative top-of-frame image (Layer 685), relative to frame group
        layer685: { x: 130, y: -100, scale: 0.52 },
        // Multiplier Spine wheel
        multiplierSpine: { x: 250, y: 50 },
        // Winners.png rotating sprite
        winnersSprite:   { x: 715, y: 300, size: 130 },
        // Multiplier text label (centred over the Spine wheel)
        multiplierLabel: { x: 400, y: 68 },
    },

    // ── Spin behaviour ────────────────────────────────────────────────────────
    spin: {
        minDurationMs:    1400,  // minimum spin time before reels can stop
        speed:            20,    // px per frame during normal spin
        turboSpeed:       55,    // px per frame during forced-stop
        bounceDist:       18,    // px overshoot during landing bounce
        decelFrames:      25,    // frames to decelerate normally
        turboDecelFrames: 10,    // frames to decelerate when forced
        reelStopGapMs:    300,   // stagger between each reel stopping (ms)
        turboStopGapMs:   120,   // stagger when turbo-stopping
        finishDelayMs:    800,   // extra wait after last reel before result
        turboFinishDelayMs: 400,
    },

    // ── Bet options ───────────────────────────────────────────────────────────
    bets:           [0.5, 1, 5, 10, 20, 30, 40, 50, 100, 200],
    defaultBetIndex: 1,

    // ── Symbol → texture key mapping ──────────────────────────────────────────
    symbolTextures: {
        0:  'sym_wild',
        1:  'sym_7',
        2:  'sym_k',
        3:  'sym_a',
        4:  'sym_q',
        5:  'sym_j',
        6:  'sym_sc2',
        7:  'sym_cow',
        8:  'sym_hen',
        9:  'sym_sheep',
        10: 'sym_sc',
    },

    // ── Symbol → Spine skeleton + animation name ──────────────────────────────
    symbolSpine: {
        0:  { key: 'chiken', anim: 'kaci'    },
        1:  { key: 'ferma',  anim: '7'       },
        2:  { key: 'ferma',  anim: 'k'       },
        3:  { key: 'ferma',  anim: 'a'       },
        4:  { key: 'ferma',  anim: 'q'       },
        5:  { key: 'ferma',  anim: 'j'       },
        6:  { key: 'ferma',  anim: 'morwyva' },
        7:  { key: 'chiken', anim: 'dzroxa'  },
        8:  { key: 'chiken', anim: 'chiken'  },
        9:  { key: 'chiken', anim: 'cxvari'  },
        10: { key: 'ferma',  anim: 'kalata'  },
    },

    // ── Paylines (one per row, indexed [reel0_row, reel1_row, ..., reel4_row]) ─
    paylines: [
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
    ],

    // ── Random symbol pool (weighted) ─────────────────────────────────────────
    // IDs listed multiple times appear more frequently
    symbolPool: [0,1,1,2,2,3,3,4,4,5,5,7,8,9,9,10],

    // ── Win banner ────────────────────────────────────────────────────────────
    winBanner: {
        // win/bet ratio thresholds that trigger each banner tier
        thresholds: { big: 5, super: 15, fantastic: 30 },
        autoDismissMs: 3000,
    },

    // ── Multiplier wheel (Winners.png sprite) ─────────────────────────────────
    multiplierWheel: {
        spinSpeed:  0.12,   // radians per frame while spinning
        stopFrames: 75,     // deceleration duration in frames
        // Approximate angle (radians from 12-o'clock, clockwise) per multiplier value.
        // Adjust if visual landing drifts after seeing the actual image layout.
        angles: {
            1: 0,
            2: (Math.PI * 2) / 5,
            3: (Math.PI * 4) / 5,
            4: (Math.PI * 6) / 5,
            5: (Math.PI * 8) / 5,
        },
    },

};
