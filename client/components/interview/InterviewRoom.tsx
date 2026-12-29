import { useCallback, useState } from "react";
import { api } from "@/components/dashboard/api";
import Interviewer from "./Interviewer";
import { useMicrophone } from "./useMicrophone";
import type { Settings } from "./Setup";
import {
  FiMic,
  FiMicOff,
  FiClock,
  FiPhoneOff,
  FiRotateCcw,
  FiVideo,
  FiVideoOff,
  FiVolume2,
} from "react-icons/fi";
import Camera from "./Camera";
import { facePrompt, useFaceWarning, type FaceState } from "./facePresence";
import { timePrompt, useVoiceTurn } from "./useVoiceTurn";
import styles from "./room.module.css";

type RoomProps = {
  settings: Settings;
  updateSettings: (value: Settings) => void;
  onClip: (blob: Blob) => void;
  session: {
    id: number;
    targetRole: string;
    interviewType: string;
    totalQuestions: number;
    questions: {
      id: number;
      question: string;
      acknowledgment?: string;
      difficulty?: string;
      source?: { label: string; url: string };
    }[];
  };
  index: number;
  time: string;
  face: FaceState;
  setFace: (state: FaceState) => void;
  answer: string;
  save: (text: string) => void;

  submit: (value: string, silent: boolean) => void;
  busy: boolean;
  error: string;
  end: (value: Promise<string>) => void;
};

export default function InterviewRoom({
  settings,
  updateSettings,
  onClip,
  session,
  index,
  time,
  face,
  setFace,
  answer,
  save,
  submit,
  busy,
  error,
  end,
}: RoomProps) {
  const { video } = settings;
  const question = session.questions[index];
  const [muted, setMuted] = useState(false);
  const paused = !video || face !== "visible";
  const mic = useMicrophone(muted || paused);
  const transcribe = useCallback(
    async (audio: Blob) => {
      const data = await api<{ transcript: string }>(
        `interview/${session.id}/voice/${question.id}`,
        audio,
        AbortSignal.timeout(25000),
      );
      return data.transcript;
    },
    [session.id, question.id],
  );
  const voice = useVoiceTurn(
    question,
    answer,
    save,
    busy,
    submit,
    Boolean(error),
    settings.speechLanguage,
    muted,
    { stream: mic.stream, transcribe },
    paused,
  );
  useFaceWarning(video ? face : "missing");
  const state = paused
    ? !video
      ? "Interview paused. Turn your camera on to continue."
      : face === "checking"
        ? "Checking your camera…"
        : face === "unavailable"
          ? "Interview paused. Retry your camera to continue."
          : facePrompt
    : busy
      ? "Evaluating your answer…"
      : muted
        ? "Microphone muted"
        : voice.asking
          ? voice.speaking
            ? "Speaking"
            : "Preparing audio"
          : error
            ? "Answer saved in this tab"
            : mic.error
              ? "Microphone unavailable"
              : voice.transcribing
                ? "Transcribing your answer…"
                : voice.active
                  ? "Hearing you"
                  : voice.queued
                    ? "Answer captured · Pause to send"
                    : voice.listening
                      ? "Listening"
                      : "Connecting microphone…";
  const mood = paused
    ? "muted"
    : busy || voice.transcribing
      ? "thinking"
      : voice.speaking
        ? "speaking"
        : muted
          ? "muted"
          : voice.active
            ? "listening"
            : "waiting";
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
            <FiVolume2 /> Interview AI{" "}
            {question.difficulty && " · " + question.difficulty}
          </span>
          <Interviewer state={mood} />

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
          {question.source && (
            <a
              className="mt-3 text-xs text-blue-200 underline"
              target="_blank"
              rel="noreferrer"
              href={question.source.url}
            >
              Adapted from {question.source.label}
            </a>
          )}
          {voice.asking && (
            <button
              className="mt-4 text-sm text-indigo-200 underline"
              onClick={voice.skipAudio}
            >
              Answer now
            </button>
          )}
          {!paused &&
            !busy &&
            !voice.asking &&
            !voice.transcribing &&
            !voice.queued && (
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
              onClip={onClip}
              microphone={mic.stream}
              muted={muted}
              onFaceChange={setFace}
            />
          </section>
        )}
      </div>
      <div className="px-4 pt-3 text-center text-sm">
        <span
          role="status"
          className={
            paused ? "font-semibold text-amber-200" : "text-indigo-100"
          }
        >
          {state}
        </span>
        {voice.nudge && !muted && !answer.trim() && !busy && (
          <p className="mt-2 text-sm text-blue-200">{timePrompt}</p>
        )}
        {error && !paused && (
          <p role="alert" className="text-amber-200">
            {error}{" "}
            <button
              className="filter-chip text-ink"
              onClick={() => submit(answer, !answer)}
            >
              Retry answer
            </button>
          </p>
        )}
        {mic.error && (
          <p role="alert" className="mt-2 text-amber-200">
            {mic.error}{" "}
            <button className="underline" onClick={mic.retry}>
              Retry microphone
            </button>
          </p>
        )}
        {voice.micError && !voice.queued && (
          <p role="alert" className="mt-2 text-amber-200">
            {voice.micError}
          </p>
        )}
      </div>
      <footer className={styles.controls}>
        <div className="flex gap-2">
          <button
            className={styles.mute}
            title={muted ? "Unmute" : "Mute"}
            aria-pressed={muted}
            onClick={() => setMuted(!muted)}
          >
            {muted ? <FiMicOff /> : <FiMic />}
            {muted ? "Unmute" : "Mute"}
          </button>
          <button
            title={video ? "Turn camera off" : "Turn camera on"}
            aria-label={
              video ? "Turn camera off" : "Turn camera and recording on"
            }
            aria-pressed={!video}
            onClick={() => {
              setFace("checking");
              updateSettings({ ...settings, video: !video });
            }}
          >
            {video ? <FiVideo /> : <FiVideoOff />}
          </button>
          <button
            className={styles.end}
            title="End interview and review your answers"
            onClick={() => end(voice.finish())}
          >
            <FiPhoneOff /> End interview
          </button>
        </div>
      </footer>
    </main>
  );
}
