import { CHEF } from './config';
import { incomePerSecond, type EconomyState } from './state';

// The signature plate of the chef on duty (GDD 6f): now and then, while the game is open and the restaurant is
// open, the chef raises a glowing plate. It waits a while; tapping it pays seconds of income. Never offline,
// never saved, no ad. The same timetable as the Barista's special (cafe.ts).

export interface SignatureState {
  // Seconds until the next plate (counts down only while none waits and the doors are open).
  countdown: number;
  // Seconds the plate still waits, or 0 while there is none.
  secondsLeft: number;
}

export type SignatureEvent = 'appeared' | 'expired' | null;

const { signature } = CHEF.duty;

function gap(random: () => number): number {
  return signature.gapSeconds.min + random() * (signature.gapSeconds.max - signature.gapSeconds.min);
}

export function newSignature(): SignatureState {
  return { countdown: signature.firstGapSeconds, secondsLeft: 0 };
}

// Advances the timetable. The clock waits while the restaurant is closed or nobody is on duty (a plate that
// waits goes away with the chef).
export function stepSignature(state: SignatureState, seconds: number, open: boolean, onDuty: boolean, random: () => number = Math.random): SignatureEvent {
  if (!onDuty) {
    const had = state.secondsLeft > 0;
    state.secondsLeft = 0;
    return had ? 'expired' : null;
  }
  if (!open) return null;
  if (state.secondsLeft > 0) {
    state.secondsLeft -= seconds;
    if (state.secondsLeft > 0) return null;
    state.secondsLeft = 0;
    state.countdown = gap(random);
    return 'expired';
  }
  state.countdown -= seconds;
  if (state.countdown > 0) return null;
  state.secondsLeft = signature.expireSeconds;
  return 'appeared';
}

// The plate is opened: it goes and the next one comes after a gap. False when none was waiting.
export function takeSignature(state: SignatureState, random: () => number = Math.random): boolean {
  if (state.secondsLeft <= 0) return false;
  state.secondsLeft = 0;
  state.countdown = gap(random);
  return true;
}

// Seconds of income a signature plate pays for a chef of this level.
export function signatureSeconds(level: number): number {
  return signature.baseSeconds + signature.secondsPerLevel * Math.max(0, level);
}

// What a plate pays now (boosts like Rush and a good review included); 0 with nobody on duty.
export function signaturePayout(state: EconomyState): number {
  const { dutyChef } = state.chefs;
  if (dutyChef === null) return 0;
  return signatureSeconds(state.chefs.levels[dutyChef]) * incomePerSecond(state);
}
