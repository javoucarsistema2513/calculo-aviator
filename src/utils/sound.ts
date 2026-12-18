let audioCtx: AudioContext | null = null;

/**
 * Plays a gentle synthesized cockpit chime using Web Audio API (works 100% offline).
 */
export function playChime(type: 'soon' | 'active' | 'confluence' = 'active'): void {
  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
    if (!AudioContextClass) return;

    if (!audioCtx) {
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }

    const now = audioCtx.currentTime;
    const notes =
      type === 'confluence' ? [587.33, 880, 1174.66] : type === 'active' ? [659.25, 987.77] : [523.25];

    notes.forEach((freq, idx) => {
      if (!audioCtx) return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);

      gain.gain.setValueAtTime(0.0001, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.08, now + idx * 0.09 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.09 + 0.38);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.42);
    });
  } catch {
    // Audio playback may be blocked prior to user interaction
  }
}

export function triggerVibration(): void {
  try {
    if ('vibrate' in navigator) {
      navigator.vibrate([120, 60, 120]);
    }
  } catch {
    // Ignore unsupported vibration API
  }
}
