// Low health heartbeat loop.
// SoundManager copies these methods onto its prototype, so `this` is the manager.
export class HeartbeatSounds {
  /**
   * Start low health heartbeat audio loop
   * healthPercent: 0-100, controls tempo (lower health = faster heartbeat)
   */
  startHeartbeat(healthPercent) {
    if (!this.soundEnabled) return;
    if (typeof window === 'undefined') return;
    
    // Only start if health is low enough (<30%)
    if (healthPercent >= 30) {
      this.stopHeartbeat();
      return;
    }
    
    try {
      if (!this.audioCtx) this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      
      // Clear existing heartbeat if any
      if (this.heartbeatInterval) {
        this.stopHeartbeat();
      }
      
      // Calculate interval based on health (30% = 1000ms, 10% = 400ms, 0% = 250ms)
      const interval = 1000 - (30 - healthPercent) * 25;
      const clampedInterval = Math.max(250, Math.min(1000, interval));
      
      const playBeat = () => {
        const ctx = this.audioCtx;
        const now = ctx.currentTime;
        const duration = 0.15;
        
        // Two-part heartbeat: "lub-dub"
        // First beat (lub)
        const osc1 = ctx.createOscillator();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(60, now);
        osc1.frequency.exponentialRampToValueAtTime(40, now + duration);
        
        const gain1 = ctx.createGain();
        gain1.gain.setValueAtTime(0.3, now);
        gain1.gain.exponentialRampToValueAtTime(0.01, now + duration);
        
        // Second beat (dub) - slightly delayed and quieter
        const osc2 = ctx.createOscillator();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(50, now + 0.1);
        osc2.frequency.exponentialRampToValueAtTime(35, now + 0.1 + duration);
        
        const gain2 = ctx.createGain();
        gain2.gain.setValueAtTime(0.2, now + 0.1);
        gain2.gain.exponentialRampToValueAtTime(0.01, now + 0.1 + duration);
        
        // Low-pass filter for muffled heartbeat sound
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(200, now);
        
        osc1.connect(gain1).connect(filter).connect(this.getOutputNode(ctx));
        osc2.connect(gain2).connect(filter).connect(this.getOutputNode(ctx));
        
        osc1.start(now);
        osc2.start(now + 0.1);
        osc1.stop(now + duration);
        osc2.stop(now + 0.1 + duration);
      };
      
      // Play immediately, then set interval
      playBeat();
      this.heartbeatInterval = setInterval(playBeat, clampedInterval);
      
    } catch (error) {
      if (process.env.NODE_ENV === 'development') {
        console.warn('Failed to start heartbeat:', error.message);
      }
    }
  }

  /**
   * Stop the heartbeat loop
   */
  stopHeartbeat() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  /**
   * Update heartbeat tempo based on current health
   */
  updateHeartbeat(healthPercent) {
    if (healthPercent >= 30) {
      this.stopHeartbeat();
    } else if (this.heartbeatInterval) {
      // Restart with new tempo
      this.startHeartbeat(healthPercent);
    } else {
      // Start if not already playing
      this.startHeartbeat(healthPercent);
    }
  }
}
