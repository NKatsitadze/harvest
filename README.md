# Harvest — Slot Game

A slot game built with vanilla JS and PixiJS.

# Architecture

The game is split into focused classes, each owning one thing:

 Class Responsibility
 `Game` - Top-level orchestrator. Owns the spin lifecycle, nothing else. 
 `ReelSet` / `Reel` - Reel physics — each `Reel` is a self-contained state machine (`IDLE → SPINNING → STOPPING → BOUNCING → STOPPED`) 
 `SymbolPool` - Object pool for symbol sprites 
 `WinEvaluator` - Win detection
 `WinAnimations` - Symbol/payline/wild animations
 `MultiplierWheel` - Rotating wheel sprite with eased deceleration
 `WinBanner` - Spine banners for big/super/fantastic wins
 `UI` - Balance, win counter, bet selector, spin button
 `SceneBuilder` - Background and frame sprites — layout only

## Stack

- [PixiJS v5](https://pixijs.com/) — rendering
- [PixiJS Spine](https://github.com/pixijs/spine) — skeletal animations
- Vanilla JS (ES6 classes, no modules)
