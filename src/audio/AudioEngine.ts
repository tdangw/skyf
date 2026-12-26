/**
 * @module audio/AudioEngine
 * @purpose Route game audio through independent master, music, SFX, and ambience buses.
 * @owns AudioBusName, AudioMixLevels, AudioEngine.
 * @depends Web Audio API
 *
 * @invariants Bus levels and master level remain within 0..1; pause and mute only affect the master gain.
 * @failureModes Invalid levels are clamped before reaching Web Audio parameters.
 * @pre The caller supplies an unlocked AudioContext.
 * @post All buses feed a shared compressor and master gain connected to the context destination.
 * @expectedState Callers can tune each bus without rebuilding playback nodes.
 */
export type AudioBusName = 'music' | 'sfx' | 'ambience';

export interface AudioMixLevels {
  master: number;
  music: number;
  sfx: number;
  ambience: number;
}

const clampLevel = (level: number): number => Number.isFinite(level) ? Math.max(0, Math.min(1, level)) : 0;

export class AudioEngine {
  readonly input: GainNode;
  readonly master: GainNode;
  private readonly buses: Readonly<Record<AudioBusName, GainNode>>;
  private levels: AudioMixLevels = { master: 0.826, music: 1, sfx: 1, ambience: 1 };
  private muted = false;
  private paused = false;

  constructor(private readonly context: AudioContext) {
    this.input = context.createGain();
    this.master = context.createGain();
    const highPass = context.createBiquadFilter();
    highPass.type = 'highpass';
    highPass.frequency.value = 33;
    highPass.Q.value = 0.631;
    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -11.6;
    compressor.knee.value = 10;
    compressor.ratio.value = 7;
    compressor.attack.value = 0.0025;
    compressor.release.value = 0.137;
    this.input.connect(highPass);
    highPass.connect(compressor);
    compressor.connect(this.master);
    this.master.connect(context.destination);

    const music = context.createGain();
    const sfx = context.createGain();
    const ambience = context.createGain();
    music.connect(this.input);
    sfx.connect(this.input);
    ambience.connect(this.input);
    this.buses = { music, sfx, ambience };
    this.apply();
  }

  bus(name: AudioBusName): GainNode {
    return this.buses[name];
  }

  setLevels(levels: AudioMixLevels): void {
    this.levels = {
      master: clampLevel(levels.master),
      music: clampLevel(levels.music),
      sfx: clampLevel(levels.sfx),
      ambience: clampLevel(levels.ambience),
    };
    this.apply();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.apply();
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.apply();
  }

  private apply(): void {
    const now = this.context.currentTime;
    this.master.gain.setTargetAtTime(this.muted || this.paused ? 0 : this.levels.master, now, 0.016);
    for (const name of Object.keys(this.buses) as AudioBusName[]) {
      this.buses[name].gain.setTargetAtTime(this.levels[name], now, 0.016);
    }
  }
}
