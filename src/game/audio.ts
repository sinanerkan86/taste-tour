import { MusicPlayer } from './music/MusicPlayer';
import { settings } from './settings';

// Sound effects are synthesized with the Web Audio API: short envelopes on oscillators, nothing to license.
// The music is recorded: five shuffled tracks per city (src/game/music), streamed through the music bus.

export type Sfx = 'tap' | 'coin' | 'buy' | 'unlock' | 'celebrate' | 'click' | 'vip' | 'look' | 'firework';

const SFX_VOLUME = 0.45;
const MUSIC_VOLUME = 0.5; // the tracks are normalized to -18 LUFS, so this sits under the effects
const NIGHT_MUSIC_FACTOR = 0.55; // while the restaurant is closed the music plays softer
const RAIN_VOLUME = 0.5; // the rain's hiss at full rain, on the sound bus
const BUSK_MUSIC_FACTOR = 0.6; // and while a street musician plays

// Equal temperament: MIDI note number to frequency.
const hz = (note: number) => 440 * Math.pow(2, (note - 69) / 12);

class AudioEngine {
  private ctx: AudioContext | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private music: MusicPlayer | null = null;
  private city = 'istanbul';
  private night = false;
  private ducked = false;
  private rain: { source: AudioBufferSourceNode; gain: GainNode } | null = null;
  private rainLevel = 0;
  private lastPlayed = new Map<Sfx, number>();

  // Browsers only allow audio after a user gesture, so the context starts on the first tap.
  unlock(): void {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      const compressor = this.ctx.createDynamicsCompressor();
      compressor.connect(this.ctx.destination);
      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = settings.sound ? SFX_VOLUME : 0;
      this.sfxBus.connect(compressor);
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = this.musicTarget();
      this.musicBus.connect(compressor);
      this.music = new MusicPlayer(this.ctx, this.musicBus);
      this.music.setCity(this.city);
      if (settings.music) this.music.start();
      document.addEventListener('visibilitychange', () => (document.hidden ? this.pause() : this.resume()));
    }
    if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume();
  }

  private musicTarget(): number {
    return settings.music ? MUSIC_VOLUME * (this.night ? NIGHT_MUSIC_FACTOR : 1) * (this.ducked ? BUSK_MUSIC_FACTOR : 1) : 0;
  }

  // A street musician plays: the city music goes softer for the set, then comes back.
  setDucked(ducked: boolean): void {
    if (this.ducked === ducked) return;
    this.ducked = ducked;
    if (!this.ctx || !this.musicBus) return;
    this.musicBus.gain.setTargetAtTime(this.musicTarget(), this.ctx.currentTime, 0.6);
  }

  // The rain shower's hiss (level 0 to 1): looped filtered noise on the sound bus that fades with the rain, so it follows
  // the sound setting.
  setRain(level: number): void {
    const ctx = this.ctx;
    const bus = this.sfxBus;
    if (!ctx || !bus || Math.abs(level - this.rainLevel) < 0.005) return;
    this.rainLevel = level;
    if (level > 0 && !this.rain) {
      const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < data.length; i++) {
        // Slightly smoothed white noise: softer than a pure hiss.
        last = last * 0.55 + (Math.random() * 2 - 1) * 0.45;
        data[i] = last;
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const high = ctx.createBiquadFilter();
      high.type = 'highpass';
      high.frequency.value = 600;
      const low = ctx.createBiquadFilter();
      low.type = 'lowpass';
      low.frequency.value = 7000;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      source.connect(high).connect(low).connect(gain).connect(bus);
      source.start();
      this.rain = { source, gain };
    }
    const rain = this.rain;
    if (!rain) return;
    rain.gain.gain.setTargetAtTime(level * RAIN_VOLUME, ctx.currentTime, 0.4);
    if (level <= 0) {
      window.setTimeout(() => {
        if (this.rainLevel > 0 || this.rain !== rain) return;
        rain.source.stop();
        rain.source.disconnect();
        this.rain = null;
      }, 2500);
    }
  }

  // The street musician's n-th note in a row (step from 0): the city's instrument plays the next note of its tune.
  busk(city: string, step: number): void {
    const ctx = this.ctx;
    const bus = this.sfxBus;
    if (!ctx || !bus || !settings.sound || ctx.state !== 'running') return;
    const profile = BUSK[city] ?? BUSK.istanbul;
    const degree = MELODY[((step % MELODY.length) + MELODY.length) % MELODY.length];
    const octave = Math.floor(degree / profile.scale.length);
    const note = profile.root + profile.scale[degree % profile.scale.length] + 12 * octave;
    profile.play(new Voice(ctx, bus, 1), note, ctx.currentTime);
  }

  // Closed hours: fade the music down (or back up) over a few seconds.
  setNight(night: boolean): void {
    if (this.night === night) return;
    this.night = night;
    if (!this.ctx || !this.musicBus) return;
    this.musicBus.gain.setTargetAtTime(this.musicTarget(), this.ctx.currentTime, 1.5);
  }

  // Each city has its own tracks; the switch fades over under a second.
  setCity(id: string): void {
    this.city = id;
    this.music?.setCity(id);
  }

  pause(): void {
    this.music?.pause();
    if (this.ctx?.state === 'running') void this.ctx.suspend();
  }

  resume(): void {
    if (this.ctx?.state === 'suspended') void this.ctx.resume();
    this.music?.resume();
  }

  applySettings(): void {
    if (!this.ctx || !this.sfxBus || !this.musicBus || !this.music) return;
    const now = this.ctx.currentTime;
    this.sfxBus.gain.setTargetAtTime(settings.sound ? SFX_VOLUME : 0, now, 0.05);
    this.musicBus.gain.setTargetAtTime(this.musicTarget(), now, 0.3);
    if (settings.music) this.music.start();
    else this.music.stop();
  }

  play(name: Sfx, volume = 1): void {
    const ctx = this.ctx;
    const bus = this.sfxBus;
    if (!ctx || !bus || !settings.sound || ctx.state !== 'running') return;
    // The same sound at most every 60 ms, so bursts never turn into noise.
    const now = ctx.currentTime;
    if (now - (this.lastPlayed.get(name) ?? -1) < 0.06) return;
    this.lastPlayed.set(name, now);
    SFX[name](new Voice(ctx, bus, volume), now);
  }
}

// Helper that plays notes into a bus.
class Voice {
  constructor(
    readonly ctx: AudioContext,
    private readonly bus: AudioNode,
    private readonly volume: number,
  ) {}

  // One enveloped oscillator note. glide: frequency multiplier reached at the end.
  tone(type: OscillatorType, freq: number, at: number, length: number, gain: number, glide = 1, attack = 0.005): void {
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    if (glide !== 1) osc.frequency.exponentialRampToValueAtTime(freq * glide, at + length);
    env.gain.setValueAtTime(0.0001, at);
    env.gain.exponentialRampToValueAtTime(gain * this.volume, at + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(env).connect(this.bus);
    osc.start(at);
    osc.stop(at + length + 0.05);
  }

  // A soft mallet: a sine with a quieter overtone, like a marimba or glockenspiel.
  mallet(note: number, at: number, length = 0.5, gain = 0.3): void {
    this.tone('sine', hz(note), at, length, gain);
    this.tone('sine', hz(note) * 4, at, length * 0.25, gain * 0.15);
  }

  // A sustained note with vibrato (a flute, a saxophone): a low-frequency oscillator wobbles the pitch.
  vibrato(type: OscillatorType, freq: number, at: number, length: number, gain: number, rate = 5.5, depth = 0.012, attack = 0.05): void {
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    lfo.frequency.value = rate;
    lfoGain.gain.value = freq * depth;
    lfo.connect(lfoGain).connect(osc.frequency);
    env.gain.setValueAtTime(0.0001, at);
    env.gain.exponentialRampToValueAtTime(gain * this.volume, at + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(env).connect(this.bus);
    osc.start(at);
    lfo.start(at);
    osc.stop(at + length + 0.05);
    lfo.stop(at + length + 0.05);
  }

  // A plucked string: a quick attack and a decaying tone with an octave overtone.
  pluck(type: OscillatorType, note: number, at: number, length = 0.5, gain = 0.2): void {
    this.tone(type, hz(note), at, length, gain);
    this.tone('sine', hz(note) * 2, at, length * 0.4, gain * 0.35);
  }

  // A bell: inharmonic partials ring out.
  bell(note: number, at: number, gain = 0.25): void {
    this.tone('sine', hz(note), at, 1.2, gain);
    this.tone('sine', hz(note) * 2.76, at, 0.5, gain * 0.3);
    this.tone('sine', hz(note) * 5.4, at, 0.25, gain * 0.12);
  }
}

// The street musicians' tunes: one scale, a root note and a timbre per city (see core events, 'musician'). The melody is
// a list of scale degrees that wanders up and down, so catching notes in a row plays a tune.
const MELODY = [0, 2, 1, 3, 2, 4, 3, 5, 4, 2, 3, 1, 2, 0];
interface BuskProfile {
  scale: number[];
  root: number;
  play: (v: Voice, note: number, t: number) => void;
}
const HICAZ = [0, 1, 4, 5, 7, 8, 10];
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const BHAIRAV = [0, 1, 4, 5, 7, 8, 11];
const PENTATONIC = [0, 2, 4, 7, 9];
const IN_SCALE = [0, 1, 5, 7, 8];
const BLUES = [0, 3, 5, 6, 7, 10];
const BUSK: Record<string, BuskProfile> = {
  // Baglama: a plucked lute, bright and a little nasal.
  istanbul: { scale: HICAZ, root: 62, play: (v, n, t) => (v.pluck('triangle', n, t, 0.55, 0.22), v.tone('sawtooth', hz(n), t, 0.2, 0.03)) },
  // Mandolin: fast tremolo picking.
  rome: { scale: MAJOR, root: 69, play: (v, n, t) => [0, 0.06, 0.12, 0.18].forEach((d) => v.pluck('triangle', n, t + d, 0.16, 0.12)) },
  // Accordion: two slightly detuned reeds.
  paris: {
    scale: MAJOR,
    root: 60,
    play: (v, n, t) => {
      v.tone('sawtooth', hz(n) * 1.004, t, 0.55, 0.05, 1, 0.04);
      v.tone('sawtooth', hz(n) * 0.996, t, 0.55, 0.05, 1, 0.04);
      v.tone('sine', hz(n), t, 0.55, 0.12, 1, 0.04);
    },
  },
  // Oud: a deep, round pluck.
  cairo: { scale: HICAZ, root: 55, play: (v, n, t) => (v.pluck('triangle', n, t, 0.7, 0.26), v.tone('sine', hz(n) * 0.5, t, 0.5, 0.12)) },
  // Bansuri: a breathy bamboo flute with vibrato.
  mumbai: { scale: BHAIRAV, root: 67, play: (v, n, t) => (v.vibrato('sine', hz(n), t, 0.7, 0.2), v.vibrato('triangle', hz(n), t, 0.6, 0.05)) },
  // Khaen: a mouth organ sounds a note with its fifth and octave.
  bangkok: {
    scale: PENTATONIC,
    root: 64,
    play: (v, n, t) => [1, 1.5, 2].forEach((m, i) => v.tone('sawtooth', hz(n) * m, t, 0.65, 0.05 / (i + 1), 1, 0.05)),
  },
  // Shamisen: a sharp plucked skin-drum string.
  tokyo: { scale: IN_SCALE, root: 62, play: (v, n, t) => (v.tone('square', hz(n), t, 0.22, 0.05), v.pluck('triangle', n, t, 0.35, 0.2), v.tone('square', hz(n) * 4, t, 0.03, 0.05)) },
  // Cavaquinho: small and bright.
  rio: { scale: MAJOR, root: 69, play: (v, n, t) => (v.pluck('triangle', n, t, 0.3, 0.2), v.tone('sine', hz(n) * 3, t, 0.12, 0.06)) },
  // Trumpet: brassy.
  mexicoCity: { scale: MAJOR, root: 67, play: (v, n, t) => (v.tone('sawtooth', hz(n), t, 0.5, 0.08, 1, 0.03), v.tone('square', hz(n), t, 0.45, 0.03, 1, 0.03)) },
  // Saxophone: warm and breathy, on the blues scale.
  newYork: { scale: BLUES, root: 58, play: (v, n, t) => (v.vibrato('sawtooth', hz(n), t, 0.65, 0.07, 5, 0.008, 0.06), v.vibrato('triangle', hz(n), t, 0.65, 0.12, 5, 0.008, 0.06)) },
};

const SFX: Record<Sfx, (v: Voice, t: number) => void> = {
  tap: (v, t) => v.tone('sine', 520, t, 0.09, 0.35, 1.7),
  coin: (v, t) => {
    v.tone('square', hz(88), t, 0.07, 0.05);
    v.tone('sine', hz(88), t, 0.08, 0.25);
    v.tone('sine', hz(93), t + 0.07, 0.22, 0.25);
  },
  click: (v, t) => v.tone('triangle', 1100, t, 0.04, 0.2, 0.8),
  buy: (v, t) => {
    v.tone('sine', 380, t, 0.08, 0.3, 1.8);
    v.mallet(84, t + 0.05, 0.25, 0.2);
    v.mallet(88, t + 0.11, 0.35, 0.2);
  },
  unlock: (v, t) => [72, 76, 79, 84, 88].forEach((n, i) => v.mallet(n, t + i * 0.09, 0.6, 0.28)),
  celebrate: (v, t) => {
    [60, 64, 67, 72].forEach((n) => v.tone('triangle', hz(n), t, 1.4, 0.08, 1, 0.02));
    [72, 76, 79, 84, 88, 91].forEach((n, i) => v.mallet(n, t + 0.05 + i * 0.07, 0.7, 0.2));
  },
  vip: (v, t) => {
    v.bell(79, t);
    v.bell(86, t + 0.18);
  },
  look: (v, t) => [84, 88, 91, 96, 100].forEach((n, i) => v.mallet(n, t + i * 0.06, 0.5, 0.15)),
  // A soft thump with a little crackle on top.
  firework: (v, t) => {
    v.tone('triangle', 170, t, 0.22, 0.4, 0.4);
    [0.05, 0.1, 0.16].forEach((at, i) => v.tone('square', 1900 + i * 500, t + at, 0.05, 0.035, 0.7));
  },
};

export const audio = new AudioEngine();

// Phaser handles input on its own frame loop, outside the browser's gesture event, so the
// context is also started straight from the DOM events.
['pointerdown', 'touchend', 'keydown'].forEach((type) => window.addEventListener(type, () => audio.unlock(), { capture: true }));
