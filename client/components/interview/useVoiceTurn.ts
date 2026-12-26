import { useEffect, useEffectEvent, useState } from "react";

export const timePrompt =
  "Would you like more time to think? Take your time and start when you’re ready.";

export function useVoiceTurn(
  question: { id: number; question: string; acknowledgment?: string },
  answer: string,
  save: (value: string) => void,
  busy: boolean,
  onPause: () => void,
  typing: boolean,
  failed: boolean,
  speechLanguage = "en-IN",
  startMuted = false,
) {
  const [nudge, setNudge] = useState("");
  const [replays, setReplays] = useState(0);
  const turn = question.id + "-" + replays;
  const checkingIn = nudge === turn;
  const playback = checkingIn ? turn + "-time" : turn;
  const [speechActive, setSpeechActive] = useState(false);
  const [micReady, setMicReady] = useState("");
  const [finished, setFinished] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const [muted, setMuted] = useState(startMuted);
  const [listening, setListening] = useState(false);
  const [micError, setMicError] = useState("");
  const submit = useEffectEvent(onPause);
  const getAnswer = useEffectEvent(() => answer);
  const [pending, setPending] = useState<{
    id: number;
    text: string;
    delay: number;
  } | null>(null);
  const capture = useEffectEvent((value: string, final: boolean) => {
    const text = value.slice(0, 6000).trim();
    if (!text) return;
    const request = text
      .toLowerCase()
      .replace(/[.!?,’']/g, "")
      .trim();
    if (
      /^(?:i need |can i have |give me )?(?:a little |some )?more time(?: to think)?(?: please)?$/.test(
        request,
      ) ||
      (checkingIn &&
        /^(?:yes|yes please|one moment|just a minute)$/.test(request))
    ) {
      save("");
      setPending(null);
      return final;
    }
    save(text);
    setPending({ id: question.id, text, delay: final ? 2200 : 4200 });
  });
  const asking = finished !== playback && !typing;
  // Sending belongs to the answer, not to the lifetime of a speech recognizer.
  // Switching to the keyboard, replaying or leaving the room suspends the send.
  const queued =
    !asking &&
    !busy &&
    !typing &&
    !failed &&
    pending?.id === question.id &&
    pending.text === answer;
  useEffect(() => {
    if (!queued || !pending) return;
    const timer = window.setTimeout(
      () => {
        setPending(null);
        submit();
      },
      muted ? 500 : pending.delay,
    );
    const cancel = () => window.clearTimeout(timer);
    window.addEventListener("pagehide", cancel);
    return () => {
      cancel();
      window.removeEventListener("pagehide", cancel);
    };
  }, [queued, pending, muted]);

  // Keep the clock across browser no-speech restarts, but never speak over the candidate.
  useEffect(() => {
    if (
      asking ||
      checkingIn ||
      micReady !== turn ||
      speechActive ||
      typing ||
      muted ||
      busy ||
      failed ||
      answer.trim()
    )
      return;
    const timer = window.setTimeout(() => setNudge(turn), 10000);
    const cancel = () => window.clearTimeout(timer);
    window.addEventListener("pagehide", cancel);
    return () => {
      cancel();
      window.removeEventListener("pagehide", cancel);
    };
  }, [
    asking,
    checkingIn,
    micReady,
    speechActive,
    typing,
    muted,
    busy,
    failed,
    answer,
    turn,
  ]);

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
      setFinished(playback);
    }
    function speak() {
      if (!synth || !window.SpeechSynthesisUtterance) {
        finish("Voice playback is unavailable in this browser.");
        return;
      }
      const speech = new SpeechSynthesisUtterance(
        checkingIn
          ? timePrompt
          : [question.acknowledgment, question.question]
              .filter(Boolean)
              .join(" "),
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
  }, [
    asking,
    playback,
    checkingIn,
    question.question,
    question.acknowledgment,
  ]);

  useEffect(() => {
    if (asking || muted || busy || failed || typing) return;
    const Recognition =
      window.SpeechRecognition ?? window.webkitSpeechRecognition;
    let closed = false;
    let recognition: SpeechRecognition | undefined;
    let timer: number;
    function pause(message: string) {
      if (closed) return;
      closed = true;
      window.clearTimeout(timer);
      recognition?.abort();
      setListening(false);
      setMicError(message);
      setMuted(true);
    }
    function listen() {
      if (closed) return;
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
        mic.lang = speechLanguage;
        mic.interimResults = true;
        mic.continuous = true;
        mic.onstart = () => {
          if (!closed && mic === recognition) {
            setListening(true);
            setMicReady(turn);
            setSpeechActive(false);
          }
        };
        mic.onspeechstart = () => {
          if (closed || mic !== recognition) return;
          setSpeechActive(true);
          // Allow a continuation, but never lose the send if no more results arrive.
          setPending((p) =>
            p?.id === question.id ? { ...p, delay: 6500 } : p,
          );
        };
        mic.onspeechend = () => {
          if (closed || mic !== recognition) return;
          setSpeechActive(false);
          setPending((p) =>
            p?.id === question.id ? { ...p, delay: 2200 } : p,
          );
        };
        let ignoredResults = 0;
        mic.onresult = (event) => {
          if (closed || mic !== recognition) return;
          const results = Array.from(event.results).slice(ignoredResults);
          const words = results
            .map((result) => result[0].transcript.trim())
            .filter(Boolean);
          if (words.length) {
            const requestedTime = capture(
              [prefix, ...words].filter(Boolean).join(" "),
              results.every((result) => result.isFinal),
            );
            // Continuous recognition includes prior final results in each event.
            if (requestedTime) ignoredResults = event.results.length;
          }
        };
        mic.onerror = (event) => {
          if (closed || mic !== recognition || event.error === "no-speech")
            return;
          pause(
            event.error === "not-allowed" ||
              event.error === "service-not-allowed"
              ? "Allow microphone access in site settings and unmute, or type your answer."
              : "Dictation stopped. Unmute to retry or type your answer.",
          );
        };
        mic.onend = () => {
          if (closed || mic !== recognition) return;
          recognition = undefined;
          setSpeechActive(false);
          setListening(false);
          timer = window.setTimeout(listen, 350);
        };
        mic.start();
      } catch {
        pause("Microphone unavailable. Unmute to retry or type your answer.");
      }
    }
    timer = window.setTimeout(listen, 250);
    function cancel() {
      closed = true;
      window.clearTimeout(timer);
      recognition?.abort();
    }
    window.addEventListener("pagehide", cancel);
    return () => {
      window.removeEventListener("pagehide", cancel);
      cancel();
    };
  }, [asking, muted, turn, busy, question.id, typing, failed, speechLanguage]);

  function mute(value: boolean, keyboard = false) {
    if (keyboard) setPending(null);
    setListening(false);
    setMicError("");
    setMuted(value);
  }
  function replay() {
    setListening(false);
    setVoiceError("");
    setReplays((count) => count + 1);
  }
  function skipAudio() {
    setFinished(playback);
    setSpeaking(false);
    setListening(false);
  }
  return {
    skipAudio,
    queued,
    nudge: checkingIn,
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
