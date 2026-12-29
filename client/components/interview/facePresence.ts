import { useCallback, useEffect, useRef } from "react";

export type FaceState = "checking" | "visible" | "missing" | "unavailable";

export const facePrompt =
  "Your face is not visible. Please move into view to continue the interview.";

// Require multiple fresh frames. Only a running interview gets a grace
// period for brief misses such as a head turn.
export function createFaceCheck(live: boolean) {
  let hits = 0;
  let lastSeen = -Infinity;
  let visible = false;
  return (detected: boolean, now: number): FaceState => {
    if (now - lastSeen > 1000) {
      visible = false;
      hits = 0;
    }
    if (detected) {
      lastSeen = now;
      if (++hits >= 3) visible = true;
    } else {
      hits = 0;
      if (!live) visible = false;
    }
    return visible ? "visible" : detected ? "checking" : "missing";
  };
}

export function useFaceWarning(state: FaceState) {
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);
  const pending = useRef<number | undefined>(undefined);
  const warn = useCallback(() => {
    window.clearTimeout(pending.current);
    const synth = window.speechSynthesis;
    if (!synth || !window.SpeechSynthesisUtterance || document.hidden) return;
    if (utterance.current && synth.speaking) return;
    if (utterance.current) synth.cancel();
    const message = new SpeechSynthesisUtterance(facePrompt);
    message.lang = "en-IN";
    message.rate = 0.96;
    utterance.current = message;
    message.onend = message.onerror = () => {
      if (utterance.current === message) utterance.current = null;
    };
    try {
      synth.speak(message);
    } catch {
      utterance.current = null;
    }
  }, []);

  useEffect(() => {
    if (state === "visible") return;
    // Do not speak during normal camera startup or repeat on every frame.
    pending.current =
      state === "checking" ? undefined : window.setTimeout(warn, 700);
    return () => {
      window.clearTimeout(pending.current);
      if (utterance.current) {
        utterance.current = null;
        window.speechSynthesis?.cancel();
      }
    };
  }, [state, warn]);
  return warn;
}
