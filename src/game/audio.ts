/**
 * Procedural 16-bit Retro Chiptune & Synthwave WebAudio Engine.
 * Zero external audio files — crisp SNES/Hyper-Light-Drifter inspired SFX + adaptive soundtrack.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  public muted = false;
  public musicEnabled = true;
  private musicTimer: number | null = null;
  private stepIdx = 0;
  private bossMode = false;

  public unlock(): void {
    if (typeof window === 'undefined') return;
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    if (!this.ctx) {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.42;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicEnabled ? 0.2 : 0;
      this.musicGain.connect(this.master);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    this.startMusicLoop();
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.42;
  }

  public setMusicEnabled(on: boolean): void {
    this.musicEnabled = on;
    if (this.musicGain) this.musicGain.gain.value = on ? 0.2 : 0;
  }

  public setBossMode(boss: boolean): void {
    this.bossMode = boss;
  }

  private osc(
    type: OscillatorType,
    freqStart: number,
    freqEnd: number,
    dur: number,
    vol = 0.24,
    delay = 0,
    dest?: AudioNode
  ): void {
    if (!this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(20, freqStart), now);
    if (freqEnd !== freqStart) {
      o.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + dur);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + Math.min(0.012, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.connect(g);
    g.connect(dest ?? this.master);
    o.start(now);
    o.stop(now + dur + 0.02);
  }

  private noise(dur: number, vol = 0.18, highpass = 900, delay = 0): void {
    if (!this.ctx || !this.master || this.muted) return;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.4);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = highpass;
    const g = this.ctx.createGain();
    const now = this.ctx.currentTime + delay;
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(now);
  }

  public play(
    sfx:
      | 'slash1'
      | 'slash2'
      | 'slash3'
      | 'hit'
      | 'crit'
      | 'parry'
      | 'dash'
      | 'hurt'
      | 'chrono'
      | 'blink'
      | 'judgment'
      | 'vortex'
      | 'solar'
      | 'cryo'
      | 'clone'
      | 'fusion'
      | 'pickup'
      | 'levelup'
      | 'portal'
      | 'boss'
      | 'break'
      | 'click'
      | 'block'
      | 'stagger'
      | 'flask'
      | 'laser'
      | 'whisper'
      | 'buy'
  ): void {
    if (!this.ctx || this.muted) return;
    switch (sfx) {
      case 'slash1':
        this.noise(0.09, 0.22, 1600);
        this.osc('triangle', 480, 170, 0.09, 0.18);
        break;
      case 'slash2':
        this.noise(0.1, 0.25, 1900);
        this.osc('triangle', 600, 210, 0.1, 0.2);
        break;
      case 'slash3':
        this.noise(0.14, 0.3, 1200);
        this.osc('sawtooth', 720, 140, 0.14, 0.22);
        this.osc('sine', 240, 90, 0.15, 0.24);
        break;
      case 'hit':
        this.osc('square', 220, 75, 0.07, 0.16);
        this.noise(0.05, 0.14, 800);
        break;
      case 'crit':
        this.osc('sawtooth', 880, 440, 0.11, 0.22);
        this.osc('square', 1320, 660, 0.13, 0.18, 0.02);
        this.noise(0.08, 0.2, 2200);
        break;
      case 'parry':
        // Resonant metallic bell + kinetic slow-mo whoosh
        this.osc('sine', 1175, 1175, 0.35, 0.34);
        this.osc('triangle', 1760, 1740, 0.28, 0.24, 0.01);
        this.osc('sine', 340, 95, 0.25, 0.28);
        this.noise(0.1, 0.2, 2800);
        break;
      case 'dash':
        this.noise(0.12, 0.18, 2200);
        this.osc('sine', 640, 260, 0.11, 0.16);
        break;
      case 'hurt':
        this.osc('sawtooth', 170, 55, 0.22, 0.3);
        this.noise(0.14, 0.24, 500);
        break;
      case 'chrono':
        // Signature time-dilation bass drop + crystalline tick
        this.osc('sine', 420, 58, 0.55, 0.36);
        this.osc('triangle', 840, 116, 0.45, 0.2, 0.03);
        this.osc('sine', 1568, 1568, 0.12, 0.16, 0.12);
        break;
      case 'blink':
        this.noise(0.12, 0.26, 2600);
        this.osc('sawtooth', 1200, 320, 0.1, 0.22);
        this.osc('square', 1680, 520, 0.09, 0.16, 0.04);
        break;
      case 'judgment':
        this.osc('sawtooth', 1480, 220, 0.2, 0.28);
        this.osc('sine', 2200, 440, 0.18, 0.22, 0.03);
        this.noise(0.14, 0.26, 3000);
        break;
      case 'vortex':
        this.osc('sine', 85, 220, 0.42, 0.3);
        this.osc('triangle', 140, 62, 0.5, 0.24, 0.08);
        break;
      case 'solar':
        this.noise(0.32, 0.28, 600);
        this.osc('sawtooth', 320, 90, 0.36, 0.28);
        this.osc('triangle', 640, 180, 0.28, 0.2, 0.04);
        break;
      case 'cryo':
        this.osc('triangle', 1400, 2400, 0.15, 0.22);
        this.osc('sine', 1980, 880, 0.24, 0.22, 0.04);
        this.noise(0.18, 0.24, 3400);
        break;
      case 'clone':
        this.osc('triangle', 523, 784, 0.16, 0.2);
        this.osc('sine', 784, 1046, 0.22, 0.22, 0.06);
        break;
      case 'fusion':
        // Epic resonant power chord fanfare!
        [261.6, 392.0, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          this.osc(i % 2 === 0 ? 'sawtooth' : 'triangle', f, f * 1.015, 0.52, 0.16, i * 0.035);
        });
        this.osc('sine', 130.8, 65.4, 0.6, 0.32);
        this.noise(0.25, 0.26, 1400, 0.04);
        break;
      case 'pickup':
        this.osc('square', 660, 880, 0.07, 0.12);
        this.osc('square', 880, 1175, 0.09, 0.12, 0.05);
        break;
      case 'levelup':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.osc('square', f, f, 0.15, 0.16, i * 0.08));
        break;
      case 'portal':
        this.osc('sine', 240, 720, 0.38, 0.24);
        this.osc('triangle', 480, 1280, 0.32, 0.16, 0.06);
        break;
      case 'boss':
        this.osc('sawtooth', 110, 48, 0.65, 0.34);
        this.osc('square', 165, 62, 0.55, 0.22, 0.08);
        this.noise(0.4, 0.22, 350);
        break;
      case 'break':
        this.noise(0.11, 0.22, 1100);
        this.osc('square', 180, 70, 0.09, 0.18);
        break;
      case 'click':
        this.osc('triangle', 740, 960, 0.05, 0.12);
        break;
      case 'block':
        // Metallic shield clank when striking an Aegis Templar's shield
        this.osc('triangle', 920, 620, 0.1, 0.24);
        this.osc('square', 460, 310, 0.08, 0.16);
        this.noise(0.06, 0.16, 2600);
        break;
      case 'stagger':
        // Deep resonant poise-break shatter!
        this.osc('sawtooth', 260, 72, 0.38, 0.32);
        this.osc('sine', 1320, 880, 0.28, 0.24, 0.02);
        this.osc('triangle', 1760, 1175, 0.25, 0.2, 0.05);
        this.noise(0.18, 0.24, 1800);
        break;
      case 'flask':
        // Shimmering elixir gulp
        this.osc('sine', 440, 880, 0.16, 0.2);
        this.osc('triangle', 660, 1320, 0.22, 0.18, 0.07);
        break;
      case 'laser':
        this.osc('sawtooth', 880, 220, 0.28, 0.22);
        this.noise(0.24, 0.2, 2400);
        break;
      case 'whisper':
        this.osc('sine', 528, 396, 0.55, 0.18);
        this.osc('triangle', 792, 594, 0.45, 0.12, 0.1);
        break;
      case 'buy':
        this.osc('square', 988, 1319, 0.08, 0.16);
        this.osc('square', 1319, 1568, 0.12, 0.16, 0.06);
        break;
    }
  }

  private startMusicLoop(): void {
    if (this.musicTimer !== null || typeof window === 'undefined') return;
    // Dorian/minor 16-bit synthwave pulse progression
    const bassNormal = [110, 110, 130.8, 110, 98, 98, 123.5, 110, 87.3, 87.3, 110, 98, 130.8, 123.5, 98, 82.4];
    const leadNormal = [440, 0, 523.25, 659.25, 587.3, 0, 523.25, 440, 392, 0, 440, 523.25, 659.25, 587.3, 493.88, 0];
    const bassBoss = [110, 110, 116.5, 110, 130.8, 110, 146.8, 130.8, 98, 98, 110, 98, 164.8, 146.8, 130.8, 116.5];
    const leadBoss = [440, 523.25, 659.25, 587.3, 698.46, 659.25, 587.3, 523.25, 466.16, 523.25, 659.25, 783.99, 880, 783.99, 659.25, 587.3];

    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.muted || !this.musicEnabled || this.ctx.state !== 'running') return;
      const i = this.stepIdx % 16;
      const bass = (this.bossMode ? bassBoss : bassNormal)[i];
      const lead = (this.bossMode ? leadBoss : leadNormal)[i];
      this.osc('triangle', bass, bass, 0.16, 0.24, 0, this.musicGain);
      if (lead > 0 && (this.bossMode || i % 2 === 0 || i === 11)) {
        this.osc('square', lead, lead, 0.11, this.bossMode ? 0.1 : 0.075, 0, this.musicGain);
      }
      if (i % 4 === 0) {
        this.osc('sine', 105, 42, 0.08, 0.22, 0, this.musicGain);
      } else if (i % 4 === 2 && this.bossMode) {
        this.noise(0.04, 0.06, 4200);
      }
      this.stepIdx++;
    }, 175);
  }
}

export const sound = new SoundEngine();
