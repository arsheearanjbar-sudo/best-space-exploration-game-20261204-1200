// Starfall Survey — audio.js
// Every sound is synthesised with WebAudio: no audio files ship with the
// game, so the gate never has to check one. All of it is guarded — a browser
// without audio still plays the game silently.

export function createAudio() {
  const audio = {
    ctx: null,
    muted: false,
    thrustNodes: null,
    ensure() {
      if (audio.ctx) return true;
      try {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        if (!Ctor) return false;
        audio.ctx = new Ctor();
        return true;
      } catch {
        return false;
      }
    },
    tone(freq, seconds, type, gainValue, slideTo) {
      if (audio.muted || !audio.ensure()) return;
      try {
        if (audio.ctx.state === 'suspended') void audio.ctx.resume();
        const now = audio.ctx.currentTime;
        const osc = audio.ctx.createOscillator();
        const gain = audio.ctx.createGain();
        osc.type = type || 'sine';
        osc.frequency.setValueAtTime(freq, now);
        if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + seconds);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(gainValue || 0.12, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
        osc.connect(gain).connect(audio.ctx.destination);
        osc.start(now);
        osc.stop(now + seconds + 0.05);
      } catch {
        // Silence is always acceptable.
      }
    },
    // A scan answers with a rising ping.
    scanPing() {
      audio.tone(520, 0.5, 'sine', 0.14, 1240);
    },
    // A discovery lands with a small two-note chime.
    discovery() {
      audio.tone(660, 0.22, 'triangle', 0.14);
      setTimeout(() => audio.tone(990, 0.4, 'triangle', 0.14), 110);
    },
    // A low warning when fuel or time runs short.
    warn() {
      audio.tone(220, 0.3, 'square', 0.06, 160);
    },
    // The win fanfare: three notes climbing.
    fanfare() {
      [523, 659, 784].forEach((f, i) => setTimeout(() => audio.tone(f, 0.5, 'triangle', 0.15), i * 140));
    },
    // The engine hum follows the thrust key, starting and stopping with it.
    setThrust(on) {
      if (audio.muted || !audio.ensure()) return;
      try {
        if (on && !audio.thrustNodes) {
          if (audio.ctx.state === 'suspended') void audio.ctx.resume();
          const osc = audio.ctx.createOscillator();
          const gain = audio.ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.value = 52;
          gain.gain.value = 0.035;
          const filter = audio.ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.value = 320;
          osc.connect(filter).connect(gain).connect(audio.ctx.destination);
          osc.start();
          audio.thrustNodes = { osc, gain };
        } else if (!on && audio.thrustNodes) {
          const nodes = audio.thrustNodes;
          audio.thrustNodes = null;
          nodes.gain.gain.setTargetAtTime(0.0001, audio.ctx.currentTime, 0.05);
          setTimeout(() => { try { nodes.osc.stop(); } catch { /* already stopped */ } }, 250);
        }
      } catch {
        // Silence is always acceptable.
      }
    },
  };
  return audio;
}
