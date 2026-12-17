import { useEffect, useEffectEvent, useState } from "react";

export function useVoiceTurn(
  question: { id: number; question: string; acknowledgment?: string },
  answer: string,
  save: (value: string) => void,
  busy: boolean,
  onPause: () => void,
) {
  const [nudge, setNudge] = useState("");
  const [replays, setReplays] = useState(0);
  const turn = question.id + "-" + replays;
  const [finished, setFinished] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const [muted, setMuted] = useState(false);
  const [listening, setListening] = useState(false);
  const [micError, setMicError] = useState("");
  const submit = useEffectEvent(onPause);
  const getAnswer = useEffectEvent(() => answer);
  const updateTranscript = useEffectEvent((text: string) =>
    save(text.slice(0, 6000)),
  );
  const asking = finished !== turn;
  useEffect(() => {
    if (asking || muted || busy || answer.trim()) return;
    const timer = window.setTimeout(() => setNudge(turn), 13000);
    return () => window.clearTimeout(timer);
  }, [asking, muted, busy, answer, turn]);

  useEffect(() => {
    if (!asking) return;
    const synth = window.speechSynthesis;
    let closed = false;
    let timeout: number;
    function finish(error = "") {
      if (closed) return;
      closed = true;
      window.clearTimeout(timeout);
      setVoiceError(error);
      setListening(false);
      setSpeaking(false);
      setFinished(turn);
    }
    function speak() {
      if (!synth || !window.SpeechSynthesisUtterance) {
        finish("Voice playback is unavailable in this browser.");
        return;
      }
      const speech = new SpeechSynthesisUtterance(
        [question.acknowledgment, question.question].filter(Boolean).join(" "),
      );
      const english = synth
        .getVoices()
        .filter((voice) => /^en[-_]/i.test(voice.lang));
      const preferred =
        english.find(
          (voice) =>
            /natural|google/i.test(voice.name) && /IN|US|GB/i.test(voice.lang),
        ) ??
        english.find((voice) => voice.lang === "en-IN") ??
        english[0];
      if (preferred) speech.voice = preferred;
      speech.lang = preferred?.lang ?? "en-US";
      speech.rate = 0.96;
      speech.onstart = () => {
        if (!closed) setSpeaking(true);
      };
      speech.onend = () => finish();
      speech.onerror = () =>
        finish("Audio couldn’t play. Select Replay to try again.");
      timeout = window.setTimeout(
        () => {
          finish("Playback timed out. Select Replay to try again.");
          synth.cancel();
        },
        Math.max(30000, speech.text.length * 210),
      );
      try {
        synth.speak(speech);
      } catch {
        finish("Audio couldn’t play. Select Replay to try again.");
      }
    }
    const start = window.setTimeout(speak, 100);
    function cancel() {
      closed = true;
      window.clearTimeout(start);
      window.clearTimeout(timeout);
      synth?.cancel();
    }
    window.addEventListener("pagehide", cancel);
    return () => {
      window.removeEventListener("pagehide", cancel);
      cancel();
    };
  }, [asking, turn, question.question, question.acknowledgment]);

  useEffect(() => {
    if (asking || muted || busy) return;
    const Recognition =
      window.SpeechRecognition ?? window.webkitSpeechRecognition;
    let closed = false;
    let recognition: SpeechRecognition | undefined;
    let timer: number;
    let silence: number;
    function scheduleSend(delay: number) {
      window.clearTimeout(silence);
      silence = window.setTimeout(() => {
        if (!closed && getAnswer().trim()) submit();
      }, delay);
    }
    function pause(message: string) {
      if (closed) return;
      closed = true;
      setListening(false);
      setMicError(message);
      setMuted(true);
    }
    function listen() {
      if (!Recognition) {
        pause(
          "This browser doesn’t support dictation. Use Chrome or type your answer.",
        );
        return;
      }
      try {
        const prefix = getAnswer().trim();
        const mic = new Recognition();
        recognition = mic;
        mic.lang = "en-IN";
        mic.interimResults = true;
        mic.continuous = true;
        mic.onstart = () => {
          if (!closed) setListening(true);
        };
        mic.onspeechstart = () => window.clearTimeout(silence);
        mic.onspeechend = () => {
          if (!closed && getAnswer().trim()) scheduleSend(3000);
        };
        mic.onresult = (event) => {
          if (closed) return;
          window.clearTimeout(silence);
          const words = Array.from(event.results, (result) =>
            result[0].transcript.trim(),
          );
          const text = [prefix, ...words].filter(Boolean).join(" ");
          updateTranscript(text);
          if (text)
            scheduleSend(
              Array.from(event.results).every((result) => result.isFinal)
                ? 3000
                : 5000,
            );
        };
        mic.onerror = (event) => {
          if (closed || event.error === "no-speech") return;
          pause(
            event.error === "not-allowed" ||
              event.error === "service-not-allowed"
              ? "Allow microphone access in site settings and unmute, or type your answer."
              : "Dictation stopped. Unmute to retry or type your answer.",
          );
        };
        mic.onend = () => {
          if (closed) return;
          setListening(false);
          if (getAnswer().trim()) scheduleSend(3000);
          timer = window.setTimeout(listen, 350);
        };
        mic.start();
      } catch {
        pause("Microphone unavailable. Unmute to retry or type your answer.");
      }
    }
    if (getAnswer().trim()) scheduleSend(3500);
    timer = window.setTimeout(listen, 250);
    function cancel() {
      closed = true;
      window.clearTimeout(timer);
      window.clearTimeout(silence);
      recognition?.abort();
    }
    window.addEventListener("pagehide", cancel);
    return () => {
      window.removeEventListener("pagehide", cancel);
      cancel();
    };
  }, [asking, muted, turn, busy]);

  function mute(value: boolean) {
    setListening(false);
    setMicError("");
    setMuted(value);
  }
  function replay() {
    setListening(false);
    setVoiceError("");
    setReplays((count) => count + 1);
  }
  return {
    nudge: nudge === turn,
    asking,
    speaking,
    muted,
    listening: !asking && !muted && !busy && listening,
    voiceError,
    micError,
    mute,
    replay,
  };
}
