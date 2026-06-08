(() => {
  "use strict";

  let audioContext = null;

  function getContext() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    if (!audioContext) {
      audioContext = new AudioContextClass();
    }
    if (audioContext.state === "suspended") {
      audioContext.resume();
    }
    return audioContext;
  }

  function playTone(frequency, startTime, duration, options = {}) {
    const ctx = getContext();
    if (!ctx) return;

    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = options.type || "sine";
    oscillator.frequency.setValueAtTime(frequency, startTime);

    const volume = options.volume ?? 0.18;
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start(startTime);
    oscillator.stop(startTime + duration + 0.02);
  }

  function playSequence(sequence, options = {}) {
    const ctx = getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    let cursor = now;
    sequence.forEach((step) => {
      playTone(step.frequency, cursor, step.duration, {
        type: step.type || options.type,
        volume: step.volume ?? options.volume
      });
      cursor += step.duration + (step.gap ?? 0.025);
    });
    window.DigiBankAnimation?.pulseAudio?.(sequence.map((step) => step.frequency));
  }

  function playClickSound() {
    playSequence([
      { frequency: 600, duration: 0.045, type: "triangle", volume: 0.12 }
    ]);
  }

  function playLoginSound() {
    playSequence([
      { frequency: 440, duration: 0.12, type: "sine", volume: 0.16 },
      { frequency: 660, duration: 0.16, type: "sine", volume: 0.18 }
    ]);
  }

  function playSuccessSound() {
    playSequence([
      { frequency: 523, duration: 0.11, type: "sine", volume: 0.16 },
      { frequency: 659, duration: 0.11, type: "sine", volume: 0.17 },
      { frequency: 784, duration: 0.18, type: "sine", volume: 0.18 }
    ]);
  }

  function playErrorSound() {
    playSequence([
      { frequency: 180, duration: 0.13, type: "sawtooth", volume: 0.11 },
      { frequency: 140, duration: 0.18, type: "sawtooth", volume: 0.1 }
    ]);
  }

  function playNotificationSound() {
    playSequence([
      { frequency: 700, duration: 0.1, type: "triangle", volume: 0.14 },
      { frequency: 900, duration: 0.12, type: "triangle", volume: 0.14 }
    ]);
  }

  window.DigiBankAudio = {
    playClickSound,
    playLoginSound,
    playSuccessSound,
    playErrorSound,
    playNotificationSound,
    playByKind(kind) {
      const map = {
        click: playClickSound,
        login: playLoginSound,
        success: playSuccessSound,
        error: playErrorSound,
        notification: playNotificationSound
      };
      if (map[kind]) map[kind]();
    }
  };

  window.playClickSound = playClickSound;
  window.playLoginSound = playLoginSound;
  window.playSuccessSound = playSuccessSound;
  window.playErrorSound = playErrorSound;
  window.playNotificationSound = playNotificationSound;
})();
