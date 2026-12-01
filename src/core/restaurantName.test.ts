import { describe, expect, it } from 'vitest';
import { NAME_MAX, nameHash, sanitizeName } from './restaurantName';

describe('sanitizeName', () => {
  it('rejects non-strings and empty names', () => {
    expect(sanitizeName(undefined)).toBeNull();
    expect(sanitizeName(42)).toBeNull();
    expect(sanitizeName({})).toBeNull();
    expect(sanitizeName('')).toBeNull();
    expect(sanitizeName('   \t\n ')).toBeNull();
    expect(sanitizeName('\u0007\u0000')).toBeNull();
  });

  it('trims and collapses whitespace', () => {
    expect(sanitizeName('  The   Golden \n Spoon ')).toBe('The Golden Spoon');
  });

  it('strips control characters', () => {
    expect(sanitizeName('Happy\u0000 Plate\u001b')).toBe('Happy Plate');
  });

  it('caps the length by code points', () => {
    expect(sanitizeName('a'.repeat(40))).toBe('a'.repeat(NAME_MAX));
    expect(Array.from(sanitizeName('金'.repeat(40))!)).toHaveLength(NAME_MAX);
    // Emoji outside the basic plane count as one character and are never cut in half.
    expect(Array.from(sanitizeName('🍜'.repeat(30))!)).toHaveLength(NAME_MAX);
  });

  it('does not end on a space after cutting', () => {
    expect(sanitizeName('a'.repeat(NAME_MAX - 1) + ' b')).toBe('a'.repeat(NAME_MAX - 1));
  });

  it('keeps ordinary names as they are', () => {
    expect(sanitizeName('Altın Kaşık')).toBe('Altın Kaşık');
  });
});

describe('nameHash', () => {
  it('differs between names and is stable', () => {
    expect(nameHash('Corner Table')).toBe(nameHash('Corner Table'));
    expect(nameHash('Corner Table')).not.toBe(nameHash('Happy Plate'));
  });
});
