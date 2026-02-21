// =============================================================================
//  WIN EVALUATOR — pure win detection.  No PIXI, no display, no side effects.
//
//  The server is authoritative for payout amounts.
//  This class only identifies *which cells* are part of a win so the client
//  can highlight them visually.  It must never be used to calculate payouts.
// =============================================================================
class WinEvaluator {

    /** @param {object} config - Global CONFIG object */
    constructor(config) {
        this._cfg = config;
    }

    /**
     * Evaluate a flat baraban array and return the set of winning cell keys.
     *
     * @param  {number[]} baraban  - Flat [row0col0, row0col1, ..., row2col4] array
     * @returns {Set<string>}       - Set of "col,row" strings for winning cells
     */
    evaluate(baraban) {
        const { count: reelCount, rows: rowCount } = this._cfg.reels;
        const { paylines } = this._cfg;

        // Build a 2D board indexed as board[col][row]
        const board = [];
        for (let col = 0; col < reelCount; col++) {
            board[col] = [];
            for (let row = 0; row < rowCount; row++) {
                board[col][row] = baraban[row * reelCount + col];
            }
        }

        const winCells = new Set();

        this._evaluateScatters(board, reelCount, rowCount, winCells);
        this._evaluatePaylines(board, reelCount, paylines, winCells);

        return winCells;
    }

    /**
     * Returns every payline that produced a win, with the number of matching
     * columns from the left.  Used by WinAnimations to draw the payline paths.
     *
     * @param  {number[]} baraban
     * @returns {{ index: number, payline: number[], count: number }[]}
     */
    getWinningLines(baraban) {
        const { count: reelCount, rows: rowCount } = this._cfg.reels;
        const { paylines } = this._cfg;

        const board = [];
        for (let col = 0; col < reelCount; col++) {
            board[col] = [];
            for (let row = 0; row < rowCount; row++) {
                board[col][row] = baraban[row * reelCount + col];
            }
        }

        const result = [];
        for (let i = 0; i < paylines.length; i++) {
            const payline = paylines[i];
            const lineSyms = payline.map((row, col) => board[col][row]);
            const anchor   = lineSyms.find(s => s !== 0 && s !== 10);

            let count = 0;
            if (anchor === undefined) {
                for (let col = 0; col < reelCount; col++) {
                    if (lineSyms[col] === 0) count++; else break;
                }
            } else {
                for (let col = 0; col < reelCount; col++) {
                    if (lineSyms[col] === anchor || lineSyms[col] === 0) count++; else break;
                }
            }

            if (count >= 3) result.push({ index: i, payline, count });
        }

        return result;
    }

    // ── Private ───────────────────────────────────────────────────────────────

    /** Symbol 10 = scatter.  3+ anywhere on board = win. */
    _evaluateScatters(board, reelCount, rowCount, winCells) {
        const scatterCells = [];
        for (let col = 0; col < reelCount; col++) {
            for (let row = 0; row < rowCount; row++) {
                if (board[col][row] === 10) scatterCells.push(`${col},${row}`);
            }
        }
        if (scatterCells.length >= 3) {
            scatterCells.forEach(c => winCells.add(c));
        }
    }

    _evaluatePaylines(board, reelCount, paylines, winCells) {
        for (const payline of paylines) {
            const lineSyms = payline.map((row, col) => board[col][row]);

            // First non-wild, non-scatter symbol anchors the line
            const anchor = lineSyms.find(s => s !== 0 && s !== 10);

            if (anchor === undefined) {
                // All-wild line: count consecutive wilds from left
                this._countConsecutive(lineSyms, reelCount, payline, winCells,
                    s => s === 0);
            } else {
                // Standard line: wild (0) substitutes for anchor
                this._countConsecutive(lineSyms, reelCount, payline, winCells,
                    s => s === anchor || s === 0);
            }
        }
    }

    _countConsecutive(lineSyms, reelCount, payline, winCells, matches) {
        let count = 0;
        for (let col = 0; col < reelCount; col++) {
            if (matches(lineSyms[col])) count++;
            else break;
        }
        if (count >= 3) {
            for (let col = 0; col < count; col++) {
                winCells.add(`${col},${payline[col]}`);
            }
        }
    }
}
