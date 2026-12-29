import { useEffect, useEffectEvent, useRef, useState } from "react";

export const timePrompt =
  "Would you like more time to think? Say more time, or I’ll move on in ten seconds.";

type VoiceInput = {
  stream?: MediaStream;
  transcribe?: (audio: Blob) => Promise<string>;
};

export function useVoiceTurn(
  question: { id: number; question: string; acknowledgment?: string },
  answer: string,
  save: (value: string) => void,
  busy: boolean,
  onPause: (value: string, silent: boolean) => void,
  failed: boolean,
  speechLanguage: string,
  muted: boolean,
  input?: VoiceInput,
  paused = false,
) {
  const [nudge, setNudge] = useState("");
  const [replays, setReplays] = useState(0);
  const turn = question.id + "-" + replays;
  const checkingIn = nudge === turn;
  const playback = checkingIn ? turn + "-time" : turn;
  const [finished, setFinished] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const [listening, setListening] = useState(false);
  const [micError, setMicError] = useState("");
  const [queued, setQueued] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [active, setActive] = useState(false);
  const flush = useRef<(() => Promise<string>) | null>(null);
  const submit = useEffectEvent(onPause);
  const getAnswer = useEffectEvent(() => answer);
  const capture = useEffectEvent(save);
  const stream = input?.stream;
  const waiting = !!input && !stream;
  const transcribe = input?.transcribe;
  const asking = finished !== playback;

  useEffect(() => {
    if (!asking || paused) return;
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
      function timedOut() {
        finish("Playback timed out. Select Replay to try again.");
        synth.cancel();
      }
      speech.onstart = () => {
        if (closed) return;
        window.clearTimeout(timeout);
        timeout = window.setTimeout(
          timedOut,
          Math.max(30000, speech.text.length * 210),
        );
        setSpeaking(true);
      };
      speech.onend = () => finish();
      speech.onerror = () =>
        finish("Audio couldn’t play. Select Replay to try again.");
      // Blocked speech playback can fail without dispatching an error.
      timeout = window.setTimeout(timedOut, 3500);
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
    paused,
    playback,
    checkingIn,
    question.question,
    question.acknowledgment,
  ]);

  useEffect(() => {
    if (paused || asking || muted || busy || failed || waiting) return;
    const Recognition =
      window.SpeechRecognition ?? window.webkitSpeechRecognition;
    let closed = false;
    let processing = false;
    let recognition: SpeechRecognition | undefined;
    let retryTimer: number;
    let silenceTimer: number;
    let sendTimer: number;
    let levelTimer: number;
    let startWatchdog: number;
    let context: AudioContext | undefined;
    let recorder: MediaRecorder | undefined;
    let chunks: Blob[] = [];
    let recentSpeech = false;
    let hadAudio = false;
    let retryCount = 0;
    let latest = getAnswer().trim();
    let backup: Promise<string> | undefined;

    function stopInput() {
      window.clearTimeout(retryTimer);
      window.clearTimeout(silenceTimer);
      window.clearTimeout(sendTimer);
      window.clearTimeout(startWatchdog);
      window.clearInterval(levelTimer);
      const mic = recognition;
      recognition = undefined;
      mic?.abort();
      if (context && context.state !== "closed")
        void context.close().catch(() => {});
    }

    function record() {
      if (!stream || !transcribe || !window.MediaRecorder) return;
      try {
        const mimeType = [
          "audio/webm;codecs=opus",
          "audio/mp4",
          "audio/ogg;codecs=opus",
        ].find((t) => MediaRecorder.isTypeSupported(t));
        if (!mimeType) return;
        const audio = new MediaRecorder(stream, {
          mimeType,
          audioBitsPerSecond: 32000,
        });
        const parts: Blob[] = [];
        chunks = parts;
        recorder = audio;
        audio.ondataavailable = (e) => {
          if (e.data.size) parts.push(e.data);
        };
        audio.start(1000);
      } catch {
        recorder = undefined;
      }
    }

    function finish(): Promise<string> {
      if (backup) return backup;
      processing = true;
      stopInput();
      const audio = recorder;
      recorder = undefined;
      if (
        latest ||
        !hadAudio ||
        !audio ||
        audio.state === "inactive" ||
        !transcribe
      ) {
        if (audio && audio.state !== "inactive") audio.stop();
        return Promise.resolve(latest);
      }
      setTranscribing(true);
      const convert = transcribe;
      backup = new Promise<Blob>((resolve, reject) => {
        audio.onstop = () =>
          resolve(new Blob(chunks, { type: audio.mimeType.split(";")[0] }));
        audio.onerror = () => reject(Error("Voice capture failed."));
        audio.stop();
      }).then((clip) => (clip.size ? convert(clip) : ""));
      return backup;
    }
    flush.current = finish;

    function scheduleSilence(delay = 10000) {
      window.clearTimeout(silenceTimer);
      if (latest || hadAudio) return;
      silenceTimer = window.setTimeout(() => {
        if (closed || processing || latest || hadAudio) return;
        if (checkingIn) submit("", true);
        else setNudge(turn);
      }, delay);
    }

    function askAgain(message: string) {
      if (closed) return;
      setMicError(message);
      setReplays((n) => n + 1);
    }

    function queue(delay: number) {
      window.clearTimeout(sendTimer);
      if (!latest && !hadAudio) return;
      setQueued(true);
      sendTimer = window.setTimeout(async () => {
        if (closed || processing) return;
        if (latest) {
          processing = true;
          stopInput();
          submit(latest, false);
          return;
        }
        try {
          const text = await finish();
          if (closed) return;
          if (!text.trim())
            return askAgain(
              "I couldn’t hear that clearly. Please repeat your answer.",
            );
          if (wantsTime(text, checkingIn))
            return askAgain("Take your time. I’ll repeat the question.");
          capture(text);
          submit(text, false);
        } catch {
          askAgain("I couldn’t transcribe that answer. Please try again.");
        }
      }, delay);
    }

    // The silence clock is independent of the browser's recognition connection.
    // Sound also extends an existing answer so a long sentence isn't cut short.
    function monitor() {
      if (!stream || !window.AudioContext) return;
      try {
        context = new AudioContext();
        const analyser = context.createAnalyser();
        analyser.fftSize = 1024;
        context.createMediaStreamSource(stream).connect(analyser);
        void context.resume().catch(() => {});
        const samples = new Float32Array(analyser.fftSize);
        let floor = 0.003;
        let loud = 0;
        levelTimer = window.setInterval(() => {
          if (!context || context.state !== "running") return;
          analyser.getFloatTimeDomainData(samples);
          let total = 0;
          for (const sample of samples) total += sample * sample;
          const rms = Math.sqrt(total / samples.length);
          const above = rms > Math.max(0.014, floor * 2.5);
          if (!above) floor = floor * 0.98 + rms * 0.02;
          loud = above ? loud + 1 : 0;
          if (loud >= 2) {
            hadAudio = true;
            recentSpeech = true;
            setActive(true);
            window.clearTimeout(silenceTimer);
            queue(3300);
          } else if (!above && recentSpeech) {
            recentSpeech = false;
            setActive(false);
          }
        }, 80);
      } catch {
        /* Browser speech events can still track activity. */
      }
    }

    function restart(mic: SpeechRecognition, delay: number) {
      if (closed || processing || recognition !== mic) return;
      recognition = undefined;
      window.clearTimeout(startWatchdog);
      mic.abort();
      if (!stream) setListening(false);
      retryTimer = window.setTimeout(listen, delay);
    }

    function listen() {
      if (closed || processing) return;
      setListening(Boolean(stream));
      setActive(false);
      setTranscribing(false);
      setQueued(Boolean(latest || hadAudio));
      if (!Recognition) {
        if (!recorder)
          setMicError(
            "Voice recognition is unavailable. Use a browser with microphone and audio recording support.",
          );
        return;
      }
      try {
        const prefix = latest;
        const mic = new Recognition();
        recognition = mic;
        mic.lang = speechLanguage;
        mic.interimResults = true;
        mic.continuous = true;
        mic.onstart = () => {
          if (closed || mic !== recognition) return;
          window.clearTimeout(startWatchdog);
          setListening(true);
        };
        mic.onspeechstart = () => {
          if (closed || mic !== recognition) return;
          setActive(true);
          scheduleSilence();
          queue(6500);
        };
        mic.onspeechend = () => {
          if (closed || mic !== recognition) return;
          setActive(false);
          scheduleSilence();
          queue(3000);
        };
        let ignoredResults = 0;
        mic.onresult = (event) => {
          if (closed || mic !== recognition) return;
          const results = Array.from(event.results).slice(ignoredResults);
          const text = [
            prefix,
            ...results.map((result) => result[0].transcript.trim()),
          ]
            .filter(Boolean)
            .join(" ")
            .slice(0, 6000);
          if (!text) return;
          const final = results.every((result) => result.isFinal);
          retryCount = 0;
          setMicError("");
          if (wantsTime(text, checkingIn)) {
            latest = "";
            hadAudio = false;
            capture("");
            setQueued(false);
            window.clearTimeout(sendTimer);
            if (final) {
              ignoredResults = event.results.length;
              if (recorder?.state === "recording") recorder.stop();
              record();
            }
            scheduleSilence(20000);
            return;
          }
          latest = text;
          capture(text);
          window.clearTimeout(silenceTimer);
          queue(final ? 3000 : 4800);
        };
        mic.onerror = (event) => {
          if (closed || mic !== recognition) return;
          if (
            [
              "not-allowed",
              "service-not-allowed",
              "language-not-supported",
            ].includes(event.error)
          ) {
            recognition = undefined;
            window.clearTimeout(startWatchdog);
            if (!recorder)
              setMicError(
                "Speech recognition unavailable. Check your microphone permissions.",
              );
            return;
          }
          restart(
            mic,
            event.error === "no-speech"
              ? 350
              : Math.min(4000, 400 * 2 ** retryCount++),
          );
        };
        mic.onend = () => restart(mic, 350);
        startWatchdog = window.setTimeout(() => restart(mic, 350), 5000);
        mic.start();
      } catch {
        recognition = undefined;
        window.clearTimeout(startWatchdog);
        retryTimer = window.setTimeout(listen, 1500);
      }
    }
    record();
    monitor();
    scheduleSilence();
    if (latest) queue(3000);
    retryTimer = window.setTimeout(listen, 250);
    function cancel() {
      closed = true;
      stopInput();
      if (recorder && recorder.state !== "inactive") recorder.stop();
      if (flush.current === finish) flush.current = null;
    }
    window.addEventListener("pagehide", cancel);
    return () => {
      window.removeEventListener("pagehide", cancel);
      cancel();
    };
  }, [
    asking,
    paused,
    muted,
    turn,
    busy,
    failed,
    speechLanguage,
    stream,
    waiting,
    checkingIn,
    transcribe,
  ]);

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
    replay,
    asking: !paused && asking,
    speaking: !paused && speaking,
    micError,
    voiceError,
    queued: !paused && !asking && !busy && queued,
    active: !paused && !asking && !busy && !muted && active,
    transcribing: !paused && !asking && !busy && transcribing,
    nudge: !paused && checkingIn,
    listening: !paused && !asking && !muted && !busy && listening,
    finish: () => flush.current?.() ?? Promise.resolve(answer),
  };
}

function wantsTime(value: string, checkingIn: boolean) {
  const request = value
    .toLowerCase()
    .replace(/[.!?,’']/g, "")
    .trim();
  return (
    /^(?:i need |can i have |give me )?(?:a little |some )?more time(?: to think)?(?: please)?$/.test(
      request,
    ) ||
    (checkingIn &&
      /^(?:yes|yes please|one moment|just a minute)$/.test(request))
  );
}
