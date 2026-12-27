/**
 * Web Audio API Synthesis Engine for Keyboard Switches
 * Generates tactile mechanical keypress sounds and retro chimes in real-time.
 */

export type SoundProfile = 'off' | 'blue' | 'red' | 'typewriter';

class AudioService {
  private ctx: AudioContext | null = null;
  private currentProfile: SoundProfile = 'blue';

  constructor() {
    // AudioContext will be initialized on first user interaction
  }

  private initCtx() {
    if (!this.ctx) {
      const Audio = window.AudioContext || (window as any).webkitAudioContext;
      if (!Audio) return;
      try { this.ctx = new Audio(); } catch { return; }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setProfile(profile: SoundProfile) {
    this.currentProfile = profile;
  }

  public getProfile(): SoundProfile {
    return this.currentProfile;
  }

  public playKey() {
    if (this.currentProfile === 'off') return;
    this.initCtx();
    if (!this.ctx) return;

    const time = this.ctx.currentTime;

    switch (this.currentProfile) {
      case 'blue':
        this.synthesizeBlueClick(time);
        break;
      case 'red':
        this.synthesizeRedClick(time);
        break;
      case 'typewriter':
        this.synthesizeTypewriterClick(time);
        break;
    }
  }

  public playSuccess() {
    if (this.currentProfile === "off") return;
    this.initCtx();
    if (!this.ctx) return;
    const time = this.ctx.currentTime;
    
    // Retro Arcade Coin Chime (B5 -> E6)
    this.playTone(987.77, 'square', time, 0.08);
    this.playTone(1318.51, 'square', time + 0.07, 0.15);
  }

  public playError() {
    if (this.currentProfile === "off") return;
    this.initCtx();
    if (!this.ctx) return;
    const time = this.ctx.currentTime;

    // Typewriter Jam Buzz (Low Frequency Sawtooth)
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(90, time);
    osc.frequency.exponentialRampToValueAtTime(60, time + 0.18);

    gain.gain.setValueAtTime(0.18, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.18);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(300, time);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(time);
    osc.stop(time + 0.18);
  }

  private playTone(freq: number, type: OscillatorType, startTime: number, duration: number) {
    if (!this.ctx) return;
    
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.06, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration);
  }

  // --- AUDIO SYNTHESIS PRESETS ---

  private synthesizeBlueClick(time: number) {
    if (!this.ctx) return;

    // 1. High-pitch sharp click (Plastic snap)
    const noise = this.createNoiseBufferNode();
    if (noise) {
      const noiseFilter = this.ctx.createBiquadFilter();
      const noiseGain = this.ctx.createGain();

      noiseFilter.type = 'highpass';
      noiseFilter.frequency.setValueAtTime(7500, time);
      noiseFilter.Q.setValueAtTime(8, time);

      noiseGain.gain.setValueAtTime(0.12, time);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, time + 0.012);

      noise.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(this.ctx.destination);
      noise.start(time);
      noise.stop(time + 0.015);
    }

    // 2. Metallic spring resonance
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(1450, time);
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(1950, time);

    oscGain.gain.setValueAtTime(0.04, time);
    oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.045);

    osc1.connect(oscGain);
    osc2.connect(oscGain);
    oscGain.connect(this.ctx.destination);

    osc1.start(time);
    osc1.stop(time + 0.05);
    osc2.start(time);
    osc2.stop(time + 0.05);
  }

  private synthesizeRedClick(time: number) {
    if (!this.ctx) return;

    // Low-pitch plastic thud (bottom out)
    const noise = this.createNoiseBufferNode();
    if (noise) {
      const noiseFilter = this.ctx.createBiquadFilter();
      const noiseGain = this.ctx.createGain();

      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.setValueAtTime(180, time);
      noiseFilter.Q.setValueAtTime(2.5, time);

      noiseGain.gain.setValueAtTime(0.15, time);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, time + 0.022);

      noise.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(this.ctx.destination);
      noise.start(time);
      noise.stop(time + 0.025);
    }

    // Low mechanical rumble
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, time);

    oscGain.gain.setValueAtTime(0.08, time);
    oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.035);

    osc.connect(oscGain);
    oscGain.connect(this.ctx.destination);

    osc.start(time);
    osc.stop(time + 0.04);
  }

  private synthesizeTypewriterClick(time: number) {
    if (!this.ctx) return;

    // 1. Sharp metallic impact clack
    const noise = this.createNoiseBufferNode();
    if (noise) {
      const noiseFilter = this.ctx.createBiquadFilter();
      const noiseGain = this.ctx.createGain();

      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.setValueAtTime(950, time);
      noiseFilter.Q.setValueAtTime(3.5, time);

      noiseGain.gain.setValueAtTime(0.24, time);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, time + 0.015);

      noise.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(this.ctx.destination);
      noise.start(time);
      noise.stop(time + 0.02);
    }

    // 2. High-pitch metallic ring
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(3100, time);

    oscGain.gain.setValueAtTime(0.015, time);
    oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.06);

    osc.connect(oscGain);
    oscGain.connect(this.ctx.destination);

    osc.start(time);
    osc.stop(time + 0.07);
  }

  // --- WHITE NOISE GENERATOR ---
  private createNoiseBufferNode(): AudioBufferSourceNode | null {
    if (!this.ctx) return null;

    const bufferSize = this.ctx.sampleRate * 0.1; // 100ms
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    return source;
  }
}

export const audioService = new AudioService();
export default audioService;
