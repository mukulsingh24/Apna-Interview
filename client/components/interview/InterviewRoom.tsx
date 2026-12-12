import { useState } from "react";
import {
  FiArrowLeft, FiArrowRight, FiClock, FiMic, FiMicOff, FiPhoneOff, FiRotateCcw,
  FiSkipForward, FiVideo, FiVideoOff, FiVolume2,
} from "react-icons/fi";
import Camera from "./Camera";
import { useVoiceTurn } from "./useVoiceTurn";
import styles from "./room.module.css";

type RoomProps = {
  session: { targetRole: string; interviewType: string; questions: { id: number; question: string }[] };
  index: number;
  time: string;
  answer: string;
  save: (text: string) => void;
  go: (index: number) => void;
  end: () => void;
};

export default function InterviewRoom({ session, index, time, answer, save, go, end }: RoomProps) {
  const [video, setVideo] = useState(true);
  const question = session.questions[index];
  const voice = useVoiceTurn(question, answer, save);
  const last = index === session.questions.length - 1;
  const state = voice.asking ? (voice.speaking ? "Speaking" : "Preparing audio")
    : voice.muted ? "Mic muted" : voice.listening ? "Listening" : "Starting mic";

  return (
    <main className="mx-auto max-w-[1200px] px-3 py-4 text-ink sm:px-6 sm:py-7">
      <header className="mb-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[.15em] text-primary-dark">{session.interviewType} interview</p>
          <h1 className="mt-1 truncate font-display text-xl font-bold sm:text-2xl">{session.targetRole}</h1>
        </div>
        <div className="flex shrink-0 items-center gap-2 rounded-full border border-border bg-white px-3 py-2 font-mono-num text-sm font-semibold"><FiClock />{time}</div>
      </header>
      <div className="grid gap-3 md:grid-cols-2 md:gap-4">
        <section aria-label="AI interviewer" className={styles.interviewer}>
          <div className="flex w-full items-center justify-between gap-2 text-sm font-semibold">
            <span className="flex items-center gap-2"><FiVolume2 size={18} className="text-teal-200" /> AI interviewer</span>
            <span className="text-xs text-teal-100" role="status">{state}</span>
          </div>
          <div className="flex flex-1 items-center justify-center py-4">
            <div aria-hidden="true" className={styles.orb} data-speaking={voice.speaking}>
              {[14, 26, 44, 23, 51, 34, 17].map((height, i) => <i key={i} style={{ height: height + "%", animationDelay: -i * 0.17 + "s" }} />)}
            </div>
          </div>
          <div className="flex w-full items-center justify-between text-xs font-semibold text-teal-200">
            <span>Question {index + 1} of {session.questions.length}</span>
            <button type="button" className="flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-2 text-white hover:bg-white/20"
              onClick={voice.asking ? voice.skip : voice.replay}>
              {voice.asking ? <><FiSkipForward /> Skip audio</> : <><FiRotateCcw /> Replay</>}
            </button>
          </div>
          <h2 className="mt-3 w-full text-base font-semibold leading-snug text-balance sm:text-lg">{question.question}</h2>
          {voice.voiceError && <p role="alert" className="mt-2 text-sm text-amber-200">{voice.voiceError}</p>}
        </section>
        <section aria-label="Candidate video" className="relative flex aspect-video items-center justify-center overflow-hidden rounded-3xl bg-[#182d3e] text-white md:aspect-auto">
          {video ? <Camera /> : <div className="text-center text-sm text-slate-200"><FiVideoOff className="mx-auto mb-3" size={32} />Video off</div>}
          <span className="absolute bottom-4 left-4 flex items-center gap-2 rounded-full bg-slate-950/70 px-3 py-2 text-xs font-semibold">
            {voice.muted ? <FiMicOff className="text-red-300" /> : <FiMic className={voice.listening ? "text-teal-200" : ""} />} You
          </span>
        </section>
      </div>
      <div role="group" aria-label="Call controls" className={styles.controls}>
        <button type="button" onClick={() => voice.mute(!voice.muted)} aria-pressed={voice.muted}>
          {voice.muted ? <><FiMicOff />Unmute</> : <><FiMic />Mute</>}
        </button>
        <button type="button" onClick={() => setVideo(!video)} aria-pressed={!video}>
          {video ? <><FiVideoOff />Video off</> : <><FiVideo />Video on</>}
        </button>
        <button type="button" onClick={end}><FiPhoneOff />End</button>
      </div>
      <section className="rounded-3xl border border-border bg-white p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="answer" className="text-sm font-bold">Your transcript</label>
          <span className="text-xs font-medium text-ink-soft">{voice.listening ? "Listening · edit to mute" : voice.muted ? "Type or unmute" : "Wait for the mic"}</span>
        </div>
        {voice.micError && <p role="alert" className="mt-2 text-sm text-amber-800">{voice.micError}</p>}
        <textarea id="answer" rows={2} maxLength={6000} value={answer}
          onFocus={() => voice.mute(true)} onChange={event => { voice.mute(true); save(event.target.value); }}
          placeholder="Your spoken answer will appear here. You can also type."
          className="my-3 block w-full resize-y rounded-xl border border-border bg-slate-50 px-3 py-2 text-sm leading-6 outline-teal-500" />
        <div className="flex items-center justify-between gap-2 text-sm font-bold">
          <button type="button" disabled={!index} onClick={() => go(index - 1)} className="flex items-center gap-2 rounded-xl px-2 py-3 disabled:opacity-40"><FiArrowLeft /> Previous</button>
          <button type="button" disabled={!answer.trim()} onClick={last ? end : () => go(index + 1)}
            className="flex items-center gap-2 rounded-xl bg-ink px-4 py-3 text-white hover:bg-slate-700 disabled:opacity-50">
            {last ? "Finish & review" : "Next question"} <FiArrowRight />
          </button>
        </div>
      </section>
    </main>
  );
}
