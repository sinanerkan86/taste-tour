// Drives the loading bar of the HTML launch screen (`#loader` in index.html).
// The fill is animated with transform only (Web Animations API), so it keeps moving on the
// compositor thread even while the main thread is busy painting the restaurant's textures.

let current: Animation | null = null;

// Current horizontal scale of the fill, whether it comes from a CSS animation or from us.
function currentScale(fill: HTMLElement): number {
  const matrix = new DOMMatrixReadOnly(getComputedStyle(fill).transform);
  return matrix.a;
}

type Step = { to: number; ms: number };

// Moves the bar through the given steps one after another (each an ease-out toward `to`).
// Whatever was running before (the CSS creep from index.html or an earlier call) is stopped
// where it is, so the bar never jumps backwards.
export function setLoaderProgress(steps: Step[]): void {
  const fill = document.getElementById('loader-fill');
  if (!fill || steps.length === 0) return;
  const from = currentScale(fill);
  current?.cancel();
  fill.style.animation = 'none';
  fill.style.transform = `scaleX(${from})`;

  const total = steps.reduce((sum, step) => sum + step.ms, 0);
  let elapsed = 0;
  const keyframes: Keyframe[] = [{ transform: `scaleX(${from})`, offset: 0, easing: 'cubic-bezier(0.1, 0.7, 0.3, 1)' }];
  steps.forEach((step, index) => {
    elapsed += step.ms;
    const last = index === steps.length - 1;
    keyframes.push({
      transform: `scaleX(${Math.max(from, step.to)})`,
      offset: last ? 1 : elapsed / total,
      easing: 'cubic-bezier(0.1, 0.7, 0.3, 1)',
    });
  });
  current = fill.animate(keyframes, { duration: total, fill: 'forwards' });
}

// Fills the bar, then fades the whole screen out and removes it.
export function finishLoader(): void {
  const loader = document.getElementById('loader');
  if (!loader) return;
  setLoaderProgress([{ to: 1, ms: 200 }]);
  window.setTimeout(() => {
    loader.classList.add('done');
    const remove = () => loader.remove();
    loader.addEventListener(
      'transitionend',
      (event) => {
        if (event.target === loader && event.propertyName === 'opacity') remove();
      },
    );
    // transitionend never fires if the tab is hidden or the transition is skipped.
    window.setTimeout(remove, 900);
  }, 220);
}
