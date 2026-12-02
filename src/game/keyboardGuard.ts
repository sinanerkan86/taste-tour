import type Phaser from 'phaser';

// Opening the soft keyboard shrinks the WebView, and the window resize would re-fit the whole game
// (a different logical height and canvas size) under an open dialog. While a text field has the
// focus, and for a moment after it loses it, the game ignores window resizes; afterwards it fits
// itself to the window once, as usual.
//
// Stopping the resize listeners is not enough: Phaser's ScaleManager also polls its parent element
// every 500 ms and re-fits when that element changed size. The parent (#game) is 100% high, so it
// shrinks with the WebView. The focus event fires before the keyboard resizes the WebView, so the
// parent is still full size then: it is pinned to that pixel size until the keyboard has settled
// (the page clips the overflow, so the part under the keyboard is just hidden).
const SETTLE_MS = 500;

let game: Phaser.Game | null = null;
let refit: () => void = () => undefined;
let holds = 0;
let listening = true;
let timer: ReturnType<typeof setTimeout> | undefined;
// Set while the parent element is pinned; keeps its previous inline sizes for the restore.
let pinned: { el: HTMLElement; width: string; height: string } | null = null;

function pinParent(): void {
  if (pinned || !game) return;
  const el = (game.scale.parent as HTMLElement | null) ?? document.getElementById('game');
  if (!el) return;
  const rect = el.getBoundingClientRect();
  pinned = { el, width: el.style.width, height: el.style.height };
  el.style.width = `${rect.width}px`;
  el.style.height = `${rect.height}px`;
}

function unpinParent(): void {
  if (!pinned) return;
  pinned.el.style.width = pinned.width;
  pinned.el.style.height = pinned.height;
  pinned = null;
}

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
    // Keep the pin from the first hold; a hold during the settle timer must not re-pin a shrunken size.
    pinParent();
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
      unpinParent();
      // The WebView may have scrolled the document to show the focused field.
      window.scrollTo(0, 0);
      if (!listening) {
        game.scale.startListeners();
        listening = true;
      }
      refit();
      game.scale.refresh();
    }, SETTLE_MS);
  },
};
