// Explosion and hit impact one-shots.
// SoundManager copies these methods onto its prototype, so `this` is the manager.
export class ImpactSounds {
  // Play a simple explosion-like one-shot. 'size' biases the sound: larger -> deeper, longer decay.
  // Accepts optional pan parameter (-1 left .. 1 right) for spatialization.
  playExplosion(size = 1, pan = 0) {
    if (!this.soundEnabled) return; // Don't play if sound disabled
    if (typeof window === 'undefined') return;
    // Guarded like the other one-shots: explosions fire from collision/game-loop
    // handlers, so an unavailable AudioContext must not throw into them.
    try {
      this._playExplosion(size, pan);
    } catch (error) {
      if (process.env.NODE_ENV === 'development') {
        console.warn('Failed to play explosion sound:', error.message);
      }
    }
  }

  _playExplosion(size, pan) {
    if (!this.audioCtx) this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();

    const ctx = this.audioCtx;
    const now = ctx.currentTime;

    // Create noise buffer for the explosion body
    const bufferSize = ctx.sampleRate * 1.0; // 1 second buffer
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    // Fill with decaying white noise shaped by size
    const decay = 0.8 + Math.min(Math.max(size, 0.2), 3) * 0.6;
    for (let i = 0; i < bufferSize; i++) {
      const t = i / bufferSize;
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay);
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.0001, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.8, now + 0.001);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.6 * Math.min(Math.max(size, 0.5), 2));

    // Sine oscillator for the thump
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    // larger size -> lower base frequency
    const baseFreq = 80 / Math.min(Math.max(size, 0.5), 3);
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.5, now + 0.6 * Math.min(Math.max(size, 0.5), 2));

    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.0001, now);
    oscGain.gain.exponentialRampToValueAtTime(0.9, now + 0.01);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.8 * Math.min(Math.max(size, 0.5), 2));

    // Add a low-pass rumble layer to make big explosions feel weighty
    const rumbleOsc = ctx.createOscillator();
    rumbleOsc.type = 'triangle';
    rumbleOsc.frequency.setValueAtTime(60 / Math.max(0.5, size), now);
    const rumbleGain = ctx.createGain();
    rumbleGain.gain.setValueAtTime(0.0001, now);
    rumbleGain.gain.exponentialRampToValueAtTime(0.7 * Math.min(size, 2), now + 0.02);
    rumbleGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.2 * Math.min(Math.max(size, 0.5), 2));
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(300, now);

    // panning node if supported
    let panNode = null;
    if (ctx.createStereoPanner) {
      panNode = ctx.createStereoPanner();
      panNode.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), now);
    }

    // routing: noise + osc + rumble -> optional pan -> output (masterGain)
    const output = this.getOutputNode(ctx);
    if (panNode) {
      noise.connect(noiseGain).connect(panNode).connect(output);
      osc.connect(oscGain).connect(panNode).connect(output);
      rumbleOsc.connect(rumbleGain).connect(lowpass).connect(panNode).connect(output);
    } else {
      noise.connect(noiseGain).connect(output);
      osc.connect(oscGain).connect(output);
      rumbleOsc.connect(rumbleGain).connect(lowpass).connect(output);
    }

    // start/stop
    noise.start(now);
    osc.start(now);
    rumbleOsc.start(now);
    noise.stop(now + 1.0);
    osc.stop(now + 1.0);
    rumbleOsc.stop(now + 1.0);
  }

  // Play hit impact sound - short punch with pitch variation
  playHitImpact(intensity = 1, pitch = 1) {
    if (!this.soundEnabled) return;
    if (typeof window === 'undefined') return;
    
    try {
      if (!this.audioCtx) this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();

      const ctx = this.audioCtx;
    const now = ctx.currentTime;
    const duration = 0.15;

    // Quick noise burst
    const noise = ctx.createBufferSource();
    const bufferSize = ctx.sampleRate * duration;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const decay = 1 - (i / bufferSize);
      data[i] = (Math.random() * 2 - 1) * decay;
    }
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(300 * pitch, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.3 * intensity, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.getOutputNode(ctx));

    noise.start(now);
    noise.stop(now + duration);
    } catch (error) {
      // Silently fail in test environment
      if (process.env.NODE_ENV === 'development') {
        console.warn('Failed to play hit impact sound:', error.message);
      }
    }
  }
}
