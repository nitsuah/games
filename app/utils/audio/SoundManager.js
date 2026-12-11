import { generateThrusterSound } from './generateThrusterSound';
import { ImpactSounds } from './impactSounds';
import { PowerUpSounds } from './powerUpSounds';
import { WeaponSounds } from './weaponSounds';
import { CelebrationSounds } from './celebrationSounds';
import { HeartbeatSounds } from './heartbeatSounds';

class SoundManager {
  constructor() {
    this.thrusterSound = null;
    this.isInitialized = false;
    this.audioCtx = null;
    this.soundEnabled = true; // Default to enabled
    this.heartbeatInterval = null;
    this.heartbeatGain = null;
    this.masterGain = null; // Master volume control
    this.sfxVolume = 0.8; // Default SFX volume (0-1)
  }

  setSoundEnabled(enabled) {
    this.soundEnabled = enabled;
  }

  /**
   * Set SFX volume (0-1)
   */
  setSfxVolume(volume) {
    this.sfxVolume = Math.max(0, Math.min(1, volume));
    if (this.masterGain && this.audioCtx) {
      const now = this.audioCtx.currentTime;
      this.masterGain.gain.linearRampToValueAtTime(this.sfxVolume, now + 0.1);
    }
  }

  /**
   * Get output destination (masterGain if available, else ctx.destination)
   */
  getOutputNode(ctx) {
    // Ensure master gain is created if we have a context
    if (ctx && !this.masterGain) {
      this.masterGain = ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.sfxVolume, ctx.currentTime);
      this.masterGain.connect(ctx.destination);
    }
    return this.masterGain || ctx.destination;
  }

  initialize() {
    if (this.isInitialized) return;

    try {
      this.thrusterSound = generateThrusterSound();
      // lazily create an AudioContext for one-shot sounds
      if (typeof window !== 'undefined' && !this.audioCtx) {
        this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        
        // Create master gain for volume control
        this.masterGain = this.audioCtx.createGain();
        this.masterGain.gain.setValueAtTime(this.sfxVolume, this.audioCtx.currentTime);
        this.masterGain.connect(this.audioCtx.destination);
      }
      this.isInitialized = true;
    } catch (error) {
      console.error('Failed to initialize sound manager:', error);
    }
  }

  startThruster() {
    if (!this.isInitialized) this.initialize();
    this.thrusterSound?.start();
  }

  stopThruster() {
    if (this.isInitialized) {
      this.thrusterSound?.stop();
    }
  }

  cleanup() {
    if (this.isInitialized) {
      this.thrusterSound?.cleanup();
      this.isInitialized = false;
    }
    if (this.audioCtx) {
      try {
        this.audioCtx.close();
      } catch {
        /* ignore */
      }
      this.audioCtx = null;
    }
  }
}

// Add each group's methods to SoundManager. Copying the property descriptors
// keeps them non-enumerable, like methods declared in the class body.
[ImpactSounds, PowerUpSounds, WeaponSounds, CelebrationSounds, HeartbeatSounds].forEach(
  ({ prototype }) => {
    const methods = Object.getOwnPropertyDescriptors(prototype);
    delete methods.constructor;
    Object.defineProperties(SoundManager.prototype, methods);
  }
);

// Create a singleton instance
const soundManager = new SoundManager();
export default soundManager;
