// The player's name for their restaurant (the sign above the door). Pure helpers, no Phaser.

// Longest name, counted in characters (code points) so Chinese names get the same room as Latin ones.
export const NAME_MAX = 18;
// The sign shows this when the player has not picked a name.
export const DEFAULT_NAME = 'Taste Tour';

// Cleans a typed or saved name: trimmed, inner whitespace collapsed to single spaces, control characters
// removed and cut to NAME_MAX characters. Returns null for anything that is not a usable name.
export function sanitizeName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw
    .replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const cut = Array.from(cleaned).slice(0, NAME_MAX).join('').trim();
  return cut === '' ? null : cut;
}

// A short stable hash of a name, for texture keys.
export function nameHash(name: string): string {
  let hash = 5381;
  for (let i = 0; i < name.length; i++) hash = ((hash * 33) ^ name.charCodeAt(i)) >>> 0;
  return hash.toString(36);
}
