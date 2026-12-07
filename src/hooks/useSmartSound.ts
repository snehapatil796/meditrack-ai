import { useCallback } from "react";

export function useSmartSound() {
  const playReminderTone = useCallback((level: 1 | 2 | 3 = 1) => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();

      const freqs =
        level === 1 ? [523.25, 659.25] : level === 2 ? [587.33, 587.33, 783.99] : [440, 880, 440, 880];

      freqs.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = level === 3 ? "square" : "sine";
        osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.22);
        gain.gain.setValueAtTime(0.08, ctx.currentTime + idx * 0.22);
        gain.gain.exponentialRampToValueAtTime(
          0.001,
          ctx.currentTime + idx * 0.22 + 0.19
        );
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + idx * 0.22);
        osc.stop(ctx.currentTime + idx * 0.22 + 0.2);
      });
    } catch {
      // Audio context blocked or unsupported
    }
  }, []);

  const speakReminder = useCallback((text: string) => {
    try {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.rate = 0.92;
        utter.pitch = 1.0;
        window.speechSynthesis.speak(utter);
      }
    } catch {
      // Speech synthesis unsupported
    }
  }, []);

  const triggerHaptic = useCallback((level: 1 | 2 | 3 = 1) => {
    try {
      if ("vibrate" in navigator) {
        navigator.vibrate(level === 3 ? [250, 100, 250, 100, 250] : [180, 80, 180]);
      }
    } catch {
      // Vibration unsupported
    }
  }, []);

  const sendBrowserNotification = useCallback(
    async (title: string, body: string) => {
      try {
        if (!("Notification" in window)) return false;
        if (Notification.permission === "granted") {
          new Notification(title, { body });
          return true;
        }
        if (Notification.permission !== "denied") {
          const perm = await Notification.requestPermission();
          if (perm === "granted") {
            new Notification(title, { body });
            return true;
          }
        }
      } catch {
        // Notification API blocked in iframe
      }
      return false;
    },
    []
  );

  return {
    playReminderTone,
    speakReminder,
    triggerHaptic,
    sendBrowserNotification,
  };
}
