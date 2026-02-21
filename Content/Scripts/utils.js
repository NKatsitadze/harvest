// =============================================================================
//  UTILS — pure math / helper functions shared across modules
// =============================================================================
const Utils = {

    // Cubic ease-out: starts fast, decelerates smoothly to a stop.
    easeOut(t) {
        return 1 - Math.pow(1 - t, 3);
    },

    // Clamp a value between min and max.
    clamp(value, min, max) {
        return Math.max(min, Math.min(max, value));
    },

};
