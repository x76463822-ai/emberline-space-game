// EMBERLINE — audio.js
// All sound is synthesized with WebAudio: no audio files, nothing to load.
// Engine hum while thrusting, a ping for the scan, a chime for a discovery,
// a low alarm as the storm closes in. M toggles mute.

export function createAudio() {
  const audio = {
    ctx: null,
    muted: false,
    engineOsc: null,
    engineGain: null,
    alarmTimer: 0,
    // Build the context on the first user gesture (browsers require it).
    ensure() {
      if (this.ctx) return;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.engineOsc = this.ctx.createOscillator();
        this.engineOsc.type = 'sawtooth';
        this.engineOsc.frequency.value = 52;
        this.engineGain = this.ctx.createGain();
        this.engineGain.gain.value = 0;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 320;
        this.engineOsc.connect(filter);
        filter.connect(this.engineGain);
        this.engineGain.connect(this.ctx.destination);
        this.engineOsc.start();
      } catch {
        this.ctx = null;
      }
    },
    // The hum follows thrust: louder and higher while burning.
    setEngine(on, level) {
      if (!this.ctx || this.muted) {
        if (this.engineGain) this.engineGain.gain.value = 0;
        return;
      }
      const target = on ? 0.045 + level * 0.05 : 0;
      this.engineGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
      this.engineOsc.frequency.setTargetAtTime(52 + level * 46, this.ctx.currentTime, 0.1);
    },
    // A short blip: one oscillator, one envelope, done.
    blip(freq, dur, type, vol, slideTo) {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol || 0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    },
    scanPing() {
      this.blip(880, 0.5, 'sine', 0.14, 220);
      this.blip(1320, 0.35, 'sine', 0.06, 660);
    },
    discoveryChime() {
      // A rising three-note chime, spaced so it reads as one event.
      const notes = [523.25, 659.25, 783.99];
      notes.forEach((freq, i) => {
        setTimeout(() => this.blip(freq, 0.45, 'triangle', 0.12), i * 90);
      });
    },
    featChime() {
      this.blip(1046.5, 0.3, 'triangle', 0.1);
      setTimeout(() => this.blip(1567.98, 0.4, 'triangle', 0.1), 110);
    },
    stormAlarm() {
      this.blip(196, 0.35, 'square', 0.07, 147);
    },
    dockClunk() {
      this.blip(120, 0.18, 'sine', 0.16, 70);
    },
    toggleMute() {
      this.muted = !this.muted;
      if (this.engineGain) this.engineGain.gain.value = 0;
      return this.muted;
    },
  };
  return audio;
}
