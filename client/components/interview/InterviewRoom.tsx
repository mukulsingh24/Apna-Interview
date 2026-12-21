import type { Settings } from "./Setup";
import {
  FiSend,
  FiClock,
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
  settings: Settings;
  updateSettings: (value: Settings) => void;
  onClip: (blob: Blob) => void;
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

  next: (needsSupport: boolean) => void;
  busy: boolean;
  error: string;
  end: (muted: boolean) => void;
};

export default function InterviewRoom({
  settings,
  updateSettings,
  onClip,
  session,
  index,
  time,
  answer,
  save,
  next,
  busy,
  error,
  end,
}: RoomProps) {
  const { video, manual, record } = settings;
  const question = session.questions[index];
  const typing = settings.input === "Type";
  const setTyping = (value: boolean) =>
    updateSettings({ ...settings, input: value ? "Type" : "Voice" });

  const last = index === session.totalQuestions - 1;
  const voice = useVoiceTurn(
    question,
    answer,
    save,
    busy,
    () => {
      if (!busy && !typing && answer.trim() && !error) advance();
    },
    typing,
    Boolean(error),
    manual,
    settings.startMuted,
  );
  function advance() {
    if (last) return end(voice.muted);
    next(voice.nudge);
  }
  const state = busy
    ? last
      ? "Preparing feedback…"
      : "Thinking…"
    : voice.asking
      ? voice.speaking
        ? "Speaking"
        : "Preparing audio"
      : error
        ? "Answer saved in this tab"
        : typing
          ? "Keyboard on"
          : voice.muted
            ? voice.queued
              ? "Muted · Sending your answer…"
              : "Muted · Unmute to speak or type your answer"
            : voice.listening
              ? voice.queued
                ? "Answer captured · Pause to send"
                : manual
                  ? "Listening · Send when ready"
                  : "Listening"
              : voice.queued
                ? "Sending your answer…"
                : "Starting voice input…";

  return (
    <main className={styles.room}>
      <header className="flex items-center justify-between gap-4 px-5 py-3 text-sm">
        <h1 className="truncate font-semibold">
          {session.targetRole} · {session.interviewType}
        </h1>
        <span className="shrink-0 text-blue-100">
          Question {index + 1} of {session.totalQuestions}
        </span>
        <span className="flex items-center gap-2 font-mono-num">
          <FiClock />
          {time}
        </span>
      </header>
      <progress
        className={styles.progress}
        aria-label="Question progress"
        value={index + 1}
        max={session.totalQuestions}
      />
      <div className={styles.stage} data-camera={video}>
        <section aria-label="AI interviewer" className={styles.host}>
          <span className="flex items-center gap-2 text-sm">
            <FiVolume2 /> Interviewer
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
          {voice.asking && (
            <button
              className="mt-4 text-sm text-indigo-200 underline"
              onClick={voice.skipAudio}
            >
              Answer now
            </button>
          )}
          {!busy && !voice.asking && !typing && (
            <button
              className="mt-4 inline-flex items-center gap-2 text-sm text-indigo-200"
              onClick={voice.replay}
            >
              <FiRotateCcw /> Replay question
            </button>
          )}
          {voice.voiceError && <p role="alert">{voice.voiceError}</p>}
        </section>
        {video && (
          <section className={styles.video} aria-label="Candidate video">
            <Camera
              onClip={record ? onClip : undefined}
              muted={typing || voice.muted || !!error}
            />
          </section>
        )}
      </div>
      <div className="px-4 pt-3 text-center text-sm">
        {!typing && answer.trim() && (
          <p className="mx-auto mb-2 max-h-28 max-w-2xl overflow-auto rounded-xl bg-white/10 px-4 py-3 text-left text-base whitespace-pre-wrap">
            {answer}
          </p>
        )}
        <span role="status" className="text-indigo-100">
          {state}
        </span>
        {voice.nudge && !voice.muted && !answer.trim() && !busy && !typing && (
          <p className="mt-2 text-sm text-blue-200">
            Take your time. Start with one small step, or say “pass” for an
            easier prompt.
          </p>
        )}
        {error && (
          <p role="alert" className="text-amber-200">
            {error}{" "}
            <button className="filter-chip text-ink" onClick={advance}>
              Retry answer
            </button>
          </p>
        )}
        {!typing && !busy && !voice.asking && !error && answer.trim() && (
          <button className={styles.send} onClick={advance}>
            <FiSend />{" "}
            {last ? "Finish interview" : manual ? "Send answer" : "Send now"}
          </button>
        )}
        {voice.micError && !voice.queued && (
          <p role="alert" className="text-amber-200">
            {voice.micError}
          </p>
        )}
        {!busy && !voice.asking && (
          <button
            className="ml-4 underline"
            onClick={() => {
              voice.mute(!typing, !typing);
              setTyping(!typing);
            }}
          >
            {typing ? "Use microphone" : "Type instead"}
          </button>
        )}
        {typing && !busy && !voice.asking && (
          <div className="mx-auto mt-2 flex max-w-xl items-center gap-2">
            <textarea
              aria-label="Typed answer"
              value={answer}
              rows={2}
              maxLength={6000}
              placeholder="Type an answer · Enter to send"
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  if (answer.trim()) advance();
                }
              }}
              className="mx-auto mt-2 block w-full max-w-xl rounded-lg bg-white p-3 text-black"
              onChange={(e) => save(e.target.value)}
            />
            <button
              aria-label="Send answer"
              className="action"
              disabled={!answer.trim()}
              onClick={advance}
            >
              <FiSend />
            </button>
          </div>
        )}
      </div>
      <footer className={styles.controls}>
        <div className="flex gap-2">
          {!typing && (
            <button
              className={styles.mute}
              disabled={busy || !!error}
              title={voice.muted ? "Unmute" : "Mute"}
              aria-pressed={voice.muted}
              onClick={() => {
                setTyping(false);
                voice.mute(!voice.muted);
              }}
            >
              {voice.muted ? "Unmute" : "Mute"}
            </button>
          )}
          <button
            title={video ? "Turn camera off" : "Turn camera on"}
            aria-label={
              video
                ? "Turn camera off"
                : record
                  ? "Turn camera and recording on"
                  : "Turn camera on"
            }
            aria-pressed={!video}
            onClick={() => updateSettings({ ...settings, video: !video })}
          >
            {video ? <FiVideo /> : <FiVideoOff />}
          </button>
          <button
            disabled={busy}
            className={styles.end}
            title={
              last && answer.trim() ? "Finish interview" : "Pause interview"
            }
            onClick={() => end(voice.muted)}
          >
            <FiPhoneOff /> {last && answer.trim() ? "Finish" : "Pause"}
          </button>
        </div>
      </footer>
    </main>
  );
}
