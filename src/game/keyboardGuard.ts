import type Phaser from 'phaser';

// Opening the soft keyboard shrinks the WebView, and the window resize would re-fit the whole game
// (a different logical height and canvas size) under an open dialog. While a text field has the
// focus, and for a moment after it loses it, the game ignores window resizes; afterwards it fits
// itself to the window once, as usual.
const SETTLE_MS = 500;

let game: Phaser.Game | null = null;
let refit: () => void = () => undefined;
let holds = 0;
let listening = true;
let timer: ReturnType<typeof setTimeout> | undefined;

export const keyboardGuard = {
  // main.ts hands over the game and the function that fits it to the window.
  attach(target: Phaser.Game, fit: () => void): void {
    game = target;
    refit = fit;
  },

  // Whether resizes should be ignored right now.
  get blocked(): boolean {
    return holds > 0 || timer !== undefined;
  },

  // A text field got the focus.
  hold(): void {
    holds++;
    if (timer !== undefined) {
      clearTimeout(timer);
      timer = undefined;
    }
    // Phaser's own scale manager also follows the window; it rests too, so the canvas keeps its size.
    if (game && listening) {
      game.scale.stopListeners();
      listening = false;
    }
  },

  // The field lost the focus (or went away): the game fits itself again after the keyboard has settled.
  release(): void {
    holds = Math.max(0, holds - 1);
    if (holds > 0) return;
    timer = setTimeout(() => {
      timer = undefined;
      if (holds > 0 || !game) return;
      if (!listening) {
        game.scale.startListeners();
        listening = true;
      }
      refit();
      game.scale.refresh();
    }, SETTLE_MS);
  },
};
