// Lightweight zero-dependency WebAudio synthesizer for crisp combat feedback

class WakandaAudioEngine {
  private ctx: AudioContext | null = null;
  public enabled = true;
  public volume = 0.45;

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.3,
    delay = 0
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak * this.volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playSpearThrow() {
    this.playTone(540, 190, 0.14, 'triangle', 0.25);
  }

  playSpearImpact(markedCount: number) {
    this.playTone(220, 68, 0.24, 'sawtooth', 0.22);
    if (markedCount > 0) {
      this.playTone(660, 880, 0.14, 'sine', 0.24, 0.02);
    }
  }

  playDashStart() {
    this.playTone(320, 920, 0.14, 'triangle', 0.22);
  }

  playDashReset() {
    // Signature crisp Vibranium reset chime
    this.playTone(587.33, 880, 0.16, 'sine', 0.35);
    this.playTone(880, 1174.66, 0.2, 'triangle', 0.28, 0.04);
  }

  playDashWhiff() {
    // Low warning thud when dash ends without hitting a Vibranium Mark
    this.playTone(150, 72, 0.2, 'sawtooth', 0.25);
  }

  playSpinningKick() {
    this.playTone(260, 440, 0.25, 'sawtooth', 0.18);
  }

  playClawSlash(hit: boolean) {
    this.playTone(420, 160, 0.09, 'square', hit ? 0.22 : 0.12);
    if (hit) {
      this.playTone(740, 520, 0.08, 'sine', 0.2, 0.01);
    }
  }

  playUltimate() {
    this.playTone(110, 55, 0.55, 'sawtooth', 0.35);
    this.playTone(330, 660, 0.45, 'triangle', 0.3, 0.05);
  }

  playKill() {
    this.playTone(880, 1318.5, 0.12, 'sine', 0.32);
    this.playTone(1318.5, 1760, 0.18, 'sine', 0.3, 0.06);
  }

  playTeamUp() {
    this.playTone(440, 660, 0.22, 'triangle', 0.28);
  }

  playJump(isDouble: boolean) {
    if (isDouble) {
      this.playTone(340, 740, 0.14, 'triangle', 0.24);
      this.playTone(580, 960, 0.12, 'sine', 0.18, 0.03);
    } else {
      this.playTone(210, 390, 0.09, 'triangle', 0.16);
    }
  }

  playWallLatch() {
    this.playTone(280, 420, 0.08, 'sine', 0.18);
  }
}

export const soundFX = new WakandaAudioEngine();
