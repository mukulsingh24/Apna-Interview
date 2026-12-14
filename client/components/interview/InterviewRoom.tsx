import { useState } from "react";
import {
  FiArrowLeft,
  FiArrowRight,
  FiClock,
  FiMic,
  FiMicOff,
  FiPhoneOff,
  FiRotateCcw,
  FiVideo,
  FiVideoOff,
  FiVolume2,
} from "react-icons/fi";
import Camera from "./Camera";
import { useVoiceTurn } from "./useVoiceTurn";
import styles from "./room.module.css";

type RoomProps = {
  session: {
    targetRole: string;
    interviewType: string;
    totalQuestions: number;
    questions: { id: number; question: string; acknowledgment?: string }[];
  };
  index: number;
  time: string;
  answer: string;
  save: (text: string) => void;
  back: () => void;
  next: () => void;
  busy: boolean;
  error: string;
  end: () => void;
};

export default function InterviewRoom({
  session,
  index,
  time,
  answer,
  save,
  back,
  next,
  busy,
  error,
  end,
}: RoomProps) {
  const [video, setVideo] = useState(true);
  const question = session.questions[index];
  const [typing, setTyping] = useState(false);
  const [automatic, setAutomatic] = useState(true);
  const last = index === session.totalQuestions - 1;
  const voice = useVoiceTurn(question, answer, save, busy, () => {
    if (automatic && !busy && !typing && answer.trim() && !error) advance();
  });
  function advance() {
    if (last) return end();
    next();
  }
  const state = busy
    ? "Preparing a follow-up…"
    : voice.asking
      ? voice.speaking
        ? "Speaking"
        : "Preparing audio"
      : voice.muted
        ? "Mic muted"
        : voice.listening
          ? "Listening"
          : "Starting mic";

  return (
    <main className={styles.room}>
      <header className="flex items-center justify-between gap-4 px-5 py-3 text-sm">
        <h1 className="truncate font-semibold">
          {session.targetRole} · {session.interviewType}
        </h1>
        <span className="flex items-center gap-2 font-mono-num">
          <FiClock />
          {time}
        </span>
      </header>
      <div className={styles.stage}>
        <section aria-label="AI interviewer" className={styles.host}>
          <span className="flex items-center gap-2 text-sm">
            <FiVolume2 /> Orbit · AI interviewer
          </span>
          <div
            className={styles.orb}
            data-speaking={voice.speaking}
            aria-hidden
          >
            {[16, 32, 56, 38, 62, 30, 16].map((h, i) => (
              <i
                key={i}
                style={{ height: h + "%", animationDelay: -i * 0.19 + "s" }}
              />
            ))}
          </div>
          <p className="text-xs font-semibold tracking-wider text-indigo-200">
            QUESTION {index + 1} / {session.totalQuestions}
          </p>
          {question.acknowledgment && (
            <p
              className="mt-3 max-w-xl text-base text-indigo-200"
              aria-live="polite"
            >
              {question.acknowledgment}
            </p>
          )}
          <h2
            aria-live="polite"
            className="mt-3 max-w-xl text-balance text-lg leading-snug font-medium lg:text-2xl"
          >
            {question.question}
          </h2>
          {!busy && !voice.asking && (
            <button
              className="mt-4 inline-flex items-center gap-2 text-sm text-indigo-200"
              onClick={voice.replay}
            >
              <FiRotateCcw /> Replay question
            </button>
          )}
          {voice.voiceError && <p role="alert">{voice.voiceError}</p>}
        </section>
        <section className={styles.video} aria-label="Candidate video">
          {video ? (
            <Camera />
          ) : (
            <div className="text-center">
              <FiVideoOff size={34} className="mx-auto mb-3" />
              Camera off
            </div>
          )}
          <span className="absolute bottom-4 left-4 flex items-center gap-2 rounded-full bg-black/60 px-4 py-2 text-sm">
            {voice.muted ? <FiMicOff /> : <FiMic />} You
          </span>
        </section>
      </div>
      <div className="px-4 pt-3 text-center text-sm">
        <span role="status" className="text-indigo-100">
          {state}
          {!busy && !voice.asking && !!answer.trim() && " · Answer captured"}
        </span>
        {error && (
          <p role="alert" className="text-amber-200">
            {error} Select Next to retry.
          </p>
        )}
        {!busy && !voice.asking && !typing && !voice.muted && (
          <label className="ml-4 inline-flex items-center gap-2">
            <input
              type="checkbox"
              className="w-auto"
              checked={automatic}
              onChange={(e) => setAutomatic(e.target.checked)}
            />
            Auto-advance after 3 seconds of silence
          </label>
        )}
        {!typing && answer && (
          <p
            className="mx-auto mt-2 max-h-20 max-w-2xl overflow-y-auto text-sm text-slate-300"
            aria-label="Your answer"
          >
            {answer}
          </p>
        )}
        {voice.micError && (
          <p role="alert" className="text-amber-200">
            {voice.micError}
          </p>
        )}
        {!busy && !voice.asking && (
          <button
            className="ml-4 underline"
            onClick={() => {
              voice.mute(true);
              setTyping(!typing);
            }}
          >
            {typing ? "Close keyboard" : "Type instead"}
          </button>
        )}
        {typing && !busy && !voice.asking && (
          <textarea
            aria-label="Typed answer"
            value={answer}
            rows={2}
            maxLength={6000}
            placeholder="Type your answer, then select Next or Finish"
            className="mx-auto mt-2 block w-full max-w-xl rounded-lg bg-white p-3 text-black"
            onChange={(e) => save(e.target.value)}
          />
        )}
      </div>
      <footer className={styles.controls}>
        <button
          disabled={busy || voice.asking || !index}
          onClick={() => {
            setTyping(false);
            voice.mute(true);
            back();
          }}
          aria-label="Previous question"
        >
          <FiArrowLeft />
        </button>
        <div className="flex gap-2">
          <button
            disabled={busy}
            title={voice.muted ? "Unmute" : "Mute"}
            aria-pressed={voice.muted}
            onClick={() => {
              setTyping(false);
              voice.mute(!voice.muted);
            }}
          >
            {voice.muted ? <FiMicOff /> : <FiMic />}
          </button>
          <button
            title={video ? "Turn camera off" : "Turn camera on"}
            aria-pressed={!video}
            onClick={() => setVideo(!video)}
          >
            {video ? <FiVideo /> : <FiVideoOff />}
          </button>
          <button className={styles.end} title="End interview" onClick={end}>
            <FiPhoneOff />
          </button>
        </div>
        <button
          className={styles.next}
          disabled={busy || voice.asking || !answer.trim()}
          onClick={advance}
        >
          {last ? "Finish" : "Next"} <FiArrowRight />
        </button>
      </footer>
    </main>
  );
}
