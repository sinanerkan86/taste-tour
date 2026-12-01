import { DEFAULT_NAME, nameHash } from '../../core/restaurantName';
import { getLocale } from '../../i18n';
import { FONT } from '../config';
import type { Ctx } from './paint';

// The restaurant's name as signs show it: upper case in the current language (Turkish i becomes İ,
// Chinese stays as it is). Without a name the signs say "TASTE TOUR".
export function signText(name: string | null): string {
  return (name ?? DEFAULT_NAME).toLocaleUpperCase(getLocale());
}

// A texture key for a sign that carries the name, so a new name paints a new texture.
export function nameKey(prefix: string, name: string | null): string {
  return `${prefix}-${nameHash(signText(name))}`;
}

export interface NameLayout {
  lines: string[];
  size: number;
}

interface FitOptions {
  weight: string;
  maxSize: number;
  minSize: number;
  maxWidth: number;
  maxHeight: number;
  maxLines: 1 | 2;
  // Line height as a share of the font size (two lines only).
  lineHeight?: number;
}

const font = (weight: string, size: number) => `${weight} ${size}px ${FONT}`;

// How big the text can be on one line within maxWidth (down to minSize), or null when even that is too wide.
function singleSize(ctx: Ctx, text: string, options: FitOptions): number | null {
  for (let size = options.maxSize; size >= options.minSize; size--) {
    ctx.font = font(options.weight, size);
    if (ctx.measureText(text).width <= options.maxWidth && size <= options.maxHeight) return size;
  }
  return null;
}

// The best way to split a name into two lines: at the space that makes the lines most even, or in the
// middle of a name without spaces (Chinese).
function splitInTwo(ctx: Ctx, text: string, weight: string): [string, string] | null {
  const chars = Array.from(text);
  const spaces = chars.flatMap((char, i) => (char === ' ' ? [i] : []));
  const cuts = spaces.length > 0 ? spaces : chars.length >= 6 ? [Math.floor(chars.length / 2)] : [];
  ctx.font = font(weight, 40);
  let best: [string, string] | null = null;
  let bestWidth = Infinity;
  for (const cut of cuts) {
    const first = chars.slice(0, cut).join('').trim();
    const second = chars.slice(spaces.length > 0 ? cut + 1 : cut).join('').trim();
    if (!first || !second) continue;
    const width = Math.max(ctx.measureText(first).width, ctx.measureText(second).width);
    if (width < bestWidth) {
      bestWidth = width;
      best = [first, second];
    }
  }
  return best;
}

// Picks one or two lines and a font size so the name fits the given box: one line while it can stay large,
// two lines when that reads better, and as a last resort one line at the smallest size, squeezed.
export function fitName(ctx: Ctx, text: string, options: FitOptions): NameLayout {
  const lineHeight = options.lineHeight ?? 1.08;
  const single = singleSize(ctx, text, options);
  let double: NameLayout | null = null;
  const parts = options.maxLines === 2 ? splitInTwo(ctx, text, options.weight) : null;
  if (parts) {
    for (let size = options.maxSize; size >= options.minSize - 4; size--) {
      ctx.font = font(options.weight, size);
      const widest = Math.max(ctx.measureText(parts[0]).width, ctx.measureText(parts[1]).width);
      if (widest <= options.maxWidth && size * lineHeight * 2 <= options.maxHeight) {
        double = { lines: parts, size };
        break;
      }
    }
  }
  // A single line wins unless it had to shrink a lot and two lines are clearly bigger.
  if (single !== null && (!double || single * 1.3 >= double.size || single >= options.maxSize * 0.72)) return { lines: [text], size: single };
  if (double) return double;
  return { lines: [text], size: options.minSize };
}

// Draws a layout centred on (x, y) with `paint` called per line (so callers add their own shadows and fills).
export function drawLines(ctx: Ctx, layout: NameLayout, weight: string, x: number, y: number, maxWidth: number, paint: (line: string, x: number, y: number, size: number) => void, lineHeight = 1.08): void {
  ctx.font = font(weight, layout.size);
  const step = layout.size * lineHeight;
  layout.lines.forEach((line, i) => {
    const ly = y + (i - (layout.lines.length - 1) / 2) * step;
    // The smallest size can still be too wide: squeeze the letters instead of spilling over the board.
    const width = ctx.measureText(line).width;
    if (width > maxWidth) {
      ctx.save();
      ctx.translate(x, ly);
      ctx.scale(maxWidth / width, 1);
      paint(line, 0, 0, layout.size);
      ctx.restore();
    } else {
      paint(line, x, ly, layout.size);
    }
  });
}
