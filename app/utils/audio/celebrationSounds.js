// Combo milestone, kill streak and wave clear sounds.
// SoundManager copies these methods onto its prototype, so `this` is the manager.
export class CelebrationSounds {
  // Play combo milestone sound - ascending tones that increase in pitch with combo level
  // milestone: 5, 10, 15, 20, etc.
  playComboMilestone(milestone) {
    if (!this.soundEnabled) return;
    if (typeof window === 'undefined') return;
    
    try {
      if (!this.audioCtx) this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();

      const ctx = this.audioCtx;
      const now = ctx.currentTime;
      
      // Higher combo = higher base frequency and more harmonics
      const level = milestone / 5; // 5x=1, 10x=2, 15x=3, etc.
      const baseFreq = 400 + (level * 200); // 600Hz, 800Hz, 1000Hz, etc.
      const duration = 0.25 + (level * 0.05); // Slightly longer for higher combos
      
      // Create 3-note ascending arpeggio
      for (let i = 0; i < 3; i++) {
        const startTime = now + (i * 0.05);
        const freq = baseFreq * Math.pow(1.25, i); // Major 3rd intervals
        
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, startTime);
        
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(0.15, startTime + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.01, startTime + duration);
        
        osc.connect(gain).connect(this.getOutputNode(ctx));
        osc.start(startTime);
        osc.stop(startTime + duration);
      }
      
      // Add a sparkle layer for higher combos
      if (level >= 3) {
        const sparkle = ctx.createOscillator();
        sparkle.type = 'sine';
        sparkle.frequency.setValueAtTime(2400, now);
        sparkle.frequency.exponentialRampToValueAtTime(3600, now + 0.2);
        
        const sparkleGain = ctx.createGain();
        sparkleGain.gain.setValueAtTime(0.1, now);
        sparkleGain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
        
        sparkle.connect(sparkleGain).connect(this.getOutputNode(ctx));
        sparkle.start(now);
        sparkle.stop(now + 0.2);
      }
    } catch (error) {
      if (process.env.NODE_ENV === 'development') {
        console.warn('Failed to play combo sound:', error.message);
      }
    }
  }

  /**
   * Play kill streak announcement sound
   * streak: 10, 20, 30, etc.
   */
  playKillStreak(streak) {
    if (!this.soundEnabled) return;
    if (typeof window === 'undefined') return;
    
    try {
      if (!this.audioCtx) this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();

      const ctx = this.audioCtx;
      const now = ctx.currentTime;
      const duration = 0.4;
      
      // Higher streaks = higher pitch and more harmonics
      const intensity = Math.min(streak / 10, 5); // 1-5x multiplier
      const baseFreq = 300 + (intensity * 100); // 400Hz - 800Hz
      
      // Power chord (root + fifth)
      const root = ctx.createOscillator();
      root.type = 'square';
      root.frequency.setValueAtTime(baseFreq, now);
      
      const fifth = ctx.createOscillator();
      fifth.type = 'square';
      fifth.frequency.setValueAtTime(baseFreq * 1.5, now);
      
      const rootGain = ctx.createGain();
      rootGain.gain.setValueAtTime(0, now);
      rootGain.gain.linearRampToValueAtTime(0.2, now + 0.01);
      rootGain.gain.exponentialRampToValueAtTime(0.01, now + duration);
      
      const fifthGain = ctx.createGain();
      fifthGain.gain.setValueAtTime(0, now);
      fifthGain.gain.linearRampToValueAtTime(0.15, now + 0.01);
      fifthGain.gain.exponentialRampToValueAtTime(0.01, now + duration);
      
      // Distortion/overdrive for aggressive sound
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2000, now);
      filter.Q.setValueAtTime(2, now);
      
      root.connect(rootGain).connect(filter).connect(this.getOutputNode(ctx));
      fifth.connect(fifthGain).connect(filter).connect(this.getOutputNode(ctx));
      
      root.start(now);
      fifth.start(now);
      root.stop(now + duration);
      fifth.stop(now + duration);
      
    } catch (error) {
      if (process.env.NODE_ENV === 'development') {
        console.warn('Failed to play kill streak sound:', error.message);
      }
    }
  }

  /**
   * Play wave clear celebration sound
   * Performance factor (0-1): 0 = poor, 1 = perfect
   */
  playWaveClear(performanceFactor = 1.0) {
    if (!this.soundEnabled) return;
    if (typeof window === 'undefined') return;
    
    try {
      if (!this.audioCtx) this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();

      const ctx = this.audioCtx;
      const now = ctx.currentTime;
      const duration = 0.8;
      
      // Base triumphant fanfare
      const baseFreq = 400 + (performanceFactor * 200); // Higher pitch for better performance
      
      // Create ascending victory arpeggio
      const notes = [baseFreq, baseFreq * 1.25, baseFreq * 1.5, baseFreq * 2]; // Major triad + octave
      
      notes.forEach((freq, i) => {
        const startTime = now + (i * 0.1);
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, startTime);
        
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(0.2, startTime + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.01, startTime + duration);
        
        osc.connect(gain).connect(this.getOutputNode(ctx));
        osc.start(startTime);
        osc.stop(startTime + duration);
      });
      
      // Add sparkle layer for high performance (>80%)
      if (performanceFactor > 0.8) {
        for (let i = 0; i < 5; i++) {
          const sparkleTime = now + 0.4 + (i * 0.05);
          const sparkleOsc = ctx.createOscillator();
          sparkleOsc.type = 'sine';
          sparkleOsc.frequency.setValueAtTime(1800 + Math.random() * 1200, sparkleTime);
          
          const sparkleGain = ctx.createGain();
          sparkleGain.gain.setValueAtTime(0.12, sparkleTime);
          sparkleGain.gain.exponentialRampToValueAtTime(0.01, sparkleTime + 0.2);
          
          sparkleOsc.connect(sparkleGain).connect(this.getOutputNode(ctx));
          sparkleOsc.start(sparkleTime);
          sparkleOsc.stop(sparkleTime + 0.2);
        }
      }
    } catch (error) {
      if (process.env.NODE_ENV === 'development') {
        console.warn('Failed to play wave clear sound:', error.message);
      }
    }
  }
}
