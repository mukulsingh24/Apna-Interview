import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { act, createElement, useState } from "react";
import { createRoot } from "react-dom/client";
import { useVoiceTurn } from "../components/interview/useVoiceTurn.ts";
import {
  createFaceCheck,
  facePrompt,
  useFaceWarning,
} from "../components/interview/facePresence.ts";

// Simulate recognition, speech playback and clock time around the real React hook.
function interview(
  t,
  { language = "en-IN", input, initialFace = "visible" } = {},
) {
  const dom = new JSDOM("<main></main>", { pretendToBeVisual: true });
  const { window } = dom;
  globalThis.window = window;
  globalThis.document = window.document;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  t.mock.timers.enable({ apis: ["setTimeout"] });
  window.setTimeout = globalThis.setTimeout;
  window.clearTimeout = globalThis.clearTimeout;
  const tick = (ms) =>
    act(() => {
      t.mock.timers.tick(ms);
    });
  const spoken = [],
    submitted = [],
    recorders = [];
  window.SpeechSynthesisUtterance =
    globalThis.SpeechSynthesisUtterance = class {
      constructor(text) {
        this.text = text;
      }
    };
  window.speechSynthesis = {
    getVoices: () => [],
    cancel() {},
    speak(s) {
      spoken.push(s.text);
      s.onstart();
      s.onend();
    },
  };
  window.SpeechRecognition = class {
    start() {
      recorders.push(this);
      this.onstart();
    }
    abort() {
      this.onend();
    }
    answer(text, final = true) {
      this.onresult({ results: [{ 0: { transcript: text }, isFinal: final }] });
    }
  };
  if (input?.stream) {
    window.setInterval = (callback) => {
      input.measure = callback;
      return 1;
    };
    window.clearInterval = () => {};
    window.AudioContext = globalThis.AudioContext = class {
      state = "running";
      resume() {
        return Promise.resolve();
      }
      close() {
        this.state = "closed";
        return Promise.resolve();
      }
      createAnalyser() {
        return {
          getFloatTimeDomainData: (frame) => frame.fill(input.loud ? 0.1 : 0),
        };
      }
      createMediaStreamSource() {
        return { connect() {} };
      }
    };
    window.MediaRecorder = globalThis.MediaRecorder = class {
      static isTypeSupported() {
        return true;
      }
      mimeType = "audio/webm;codecs=opus";
      start() {
        this.state = "recording";
      }
      stop() {
        this.state = "inactive";
        this.ondataavailable({ data: new Blob(["mock voice"]) });
        this.onstop?.();
      }
    };
    t.after(() => {
      delete globalThis.AudioContext;
      delete globalThis.MediaRecorder;
    });
  }
  let api;
  function Room() {
    const [id, advance] = useState(1);
    const [answer, set] = useState("");
    const [muted, mute] = useState(false);
    const [failed, fail] = useState(false);
    const [face, setFace] = useState(initialFace);
    const voice = useVoiceTurn(
      { id, question: "Question " + id },
      answer,
      set,
      false,
      (value, silent) => {
        submitted.push(silent ? null : value);
        set("");
        advance(id + 1);
      },
      failed,
      language,
      muted,
      input,
      face !== "visible",
    );
    useFaceWarning(face);
    api = { ...voice, answer, muted, mute, fail, setFace };
    return null;
  }
  const root = createRoot(window.document.querySelector("main"));
  act(() => root.render(createElement(Room)));
  t.after(() => {
    act(() => root.unmount());
    window.close();
    delete globalThis.window;
    delete globalThis.document;
    delete globalThis.SpeechSynthesisUtterance;
    delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  });
  tick(100);
  tick(250);
  return {
    get voice() {
      return api;
    },
    get mic() {
      return recorders.at(-1);
    },
    recorders,
    spoken,
    submitted,
    tick,
  };
}

test("a face must be stable to join and missing or stale frames block setup", () => {
  const check = createFaceCheck(false);
  assert.equal(check(false, 0), "missing");
  assert.equal(check(true, 100), "checking");
  assert.equal(check(true, 200), "checking");
  assert.equal(check(true, 300), "visible");
  assert.equal(check(false, 400), "missing");
  check(true, 500);
  check(true, 600);
  assert.equal(check(true, 2000), "checking");
  const live = createFaceCheck(true);
  live(true, 0);
  live(true, 100);
  live(true, 200);
  assert.equal(live(false, 600), "visible");
  assert.equal(live(false, 1300), "missing");
});

test("no first question or silence timeout before detection, one warning per absence", (t) => {
  const room = interview(t, { initialFace: "checking" });
  room.tick(30000);
  assert.deepEqual(room.spoken, []);
  assert.equal(room.recorders.length, 0);
  act(() => room.voice.setFace("missing"));
  room.tick(60000);
  assert.deepEqual(room.spoken, [facePrompt]);
  assert.deepEqual(room.submitted, []);
  act(() => room.voice.setFace("visible"));
  room.tick(100);
  room.tick(250);
  assert.deepEqual(room.spoken, [facePrompt, "Question 1"]);
  assert.equal(room.voice.listening, true);
  act(() => room.voice.setFace("unavailable"));
  room.tick(45000);
  assert.deepEqual(room.spoken, [facePrompt, "Question 1", facePrompt]);
  assert.deepEqual(room.submitted, []);
});

test("losing the camera suspends submission and keeps the current draft", (t) => {
  const room = interview(t);
  const old = room.mic;
  act(() => old.answer("First I would measure latency"));
  act(() => room.voice.setFace("missing"));
  act(() => old.answer("late speech"));
  room.tick(35000);
  assert.equal(room.voice.listening, false);
  assert.deepEqual(room.submitted, []);
  assert.deepEqual(room.spoken, ["Question 1", facePrompt]);
  act(() => room.voice.setFace("visible"));
  room.tick(250);
  act(() => room.mic.answer("and compare the baseline"));
  room.tick(3000);
  assert.deepEqual(room.submitted, [
    "First I would measure latency and compare the baseline",
  ]);
});

test("manual mute pauses submission and unmuting resumes the draft", (t) => {
  const room = interview(t);
  act(() => room.mic.answer("I would inspect the container"));
  act(() => room.voice.mute(true));
  room.tick(30000);
  assert.deepEqual(room.submitted, []);
  assert.equal(room.voice.muted, true);
  act(() => room.voice.mute(false));
  room.tick(250);
  assert.equal(room.voice.listening, true);
  room.tick(3000);
  room.tick(100);
  assert.deepEqual(room.submitted, ["I would inspect the container"]);
  assert.deepEqual(room.spoken, ["Question 1", "Question 2"]);
});

test("a mute with no answer never submits a blank response", (t) => {
  const room = interview(t);
  act(() => room.voice.mute(true));
  room.tick(60000);
  assert.deepEqual(room.submitted, []);
});
test("interim words survive recognition ending, restarts and a late speech event", (t) => {
  const room = interview(t);
  const old = room.mic;
  act(() => {
    old.answer("Inspect the layout", false);
    old.onend();
  });
  room.tick(350);
  act(() => {
    old.answer("stale result");
    room.mic.onspeechstart();
  });
  room.tick(6500);
  assert.deepEqual(room.submitted, ["Inspect the layout"]);
});
test("transient recognition failures reconnect, preserve speech and never mute", (t) => {
  const room = interview(t);
  const first = room.mic;
  act(() => first.answer("the parent element"));
  act(() => first.onerror({ error: "network" }));
  room.tick(400);
  assert.notEqual(first, room.mic);
  assert.equal(room.voice.muted, false);
  act(() => room.mic.answer("and its children"));
  room.tick(3000);
  assert.deepEqual(room.submitted, ["the parent element and its children"]);
});
test("new speech extends the pause and sends only the latest result", (t) => {
  const room = interview(t);
  act(() => room.mic.answer("the body"));
  room.tick(2000);
  act(() => room.mic.answer("the body and its children"));
  room.tick(500);
  assert.deepEqual(room.submitted, []);
  room.tick(3000);
  assert.deepEqual(room.submitted, ["the body and its children"]);
});
test("an API failure pauses automatic sending until explicit retry", (t) => {
  const room = interview(t);
  act(() => room.mic.answer("a draft"));
  act(() => room.voice.fail(true));
  room.tick(10000);
  assert.deepEqual(room.submitted, []);
  assert.equal(room.voice.answer, "a draft");
});

test("silence after listening asks once out loud, restarts recognition and waits for a real answer", (t) => {
  const room = interview(t);
  room.tick(7000);
  const old = room.mic;
  act(() => old.onend());
  room.tick(350);
  room.tick(2399);
  assert.equal(room.voice.nudge, false);
  room.tick(1);
  assert.equal(room.voice.nudge, true);
  room.tick(100);
  assert.match(room.spoken[1], /more time/);
  room.tick(250);
  assert.equal(room.voice.listening, true);
  act(() => room.mic.answer("Yes please"));
  room.tick(15000);
  assert.equal(room.spoken.length, 2);
  assert.deepEqual(room.submitted, []);
  act(() =>
    room.mic.onresult({
      results: [
        { 0: { transcript: "Yes please" }, isFinal: true },
        { 0: { transcript: "I check the logs." }, isFinal: true },
      ],
    }),
  );
  room.tick(3000);
  room.tick(100);
  assert.deepEqual(room.submitted, ["I check the logs."]);
  assert.equal(room.spoken[2], "Question 2");
});

test("active speech prevents the silence prompt and keeps the original words", (t) => {
  const room = interview(t, { language: "hi-IN" });
  assert.equal(room.mic.lang, "hi-IN");
  room.tick(9500);
  act(() => room.mic.onspeechstart());
  room.tick(3000);
  assert.equal(room.voice.nudge, false);
  act(() => room.mic.answer("मैं कल से शुरू कर सकता हूँ"));
  room.tick(3000);
  assert.deepEqual(room.submitted, ["मैं कल से शुरू कर सकता हूँ"]);
});

test("after a check-in, ten more silent seconds advance without a fabricated answer", (t) => {
  const room = interview(t);
  act(() => room.mic.onerror({ error: "network" }));
  room.tick(9750);
  room.tick(100);
  assert.match(room.spoken[1], /more time/);
  room.tick(9999);
  assert.equal(room.submitted.length, 0);
  room.tick(1);
  assert.deepEqual(room.submitted, [null]);
  room.tick(100);
  assert.equal(room.spoken[2], "Question 2");
});

test("ending immediately after speech preserves the interim answer and cancels the send", async (t) => {
  const room = interview(t);
  act(() => room.mic.answer("My last answer", false));
  assert.equal(await room.voice.finish(), "My last answer");
  room.tick(10000);
  assert.deepEqual(room.submitted, []);
});

test("backup transcription survives browser speech failure and is drained once on End", async (t) => {
  const input = {
    stream: {},
    loud: true,
    transcribe: t.mock.fn(async (audio) => {
      assert.equal(audio.type, "audio/webm");
      return "An answer from the microphone";
    }),
  };
  const room = interview(t, { input });
  act(() => room.mic.onerror({ error: "service-not-allowed" }));
  act(() => {
    input.measure();
    input.measure();
  });
  assert.equal(room.voice.active, true);
  assert.equal(room.voice.muted, false);
  let final;
  await act(async () => {
    final = await room.voice.finish();
  });
  assert.equal(final, "An answer from the microphone");
  assert.equal(input.transcribe.mock.callCount(), 1);
  room.tick(30000);
  assert.deepEqual(room.submitted, []);
});

test("microphone activity defers sending until a real pause, without uploading recognized audio", (t) => {
  const input = { stream: {}, loud: true, transcribe: t.mock.fn() };
  const room = interview(t, { input });
  act(() => room.mic.answer("I am speaking"));
  for (let i = 0; i < 6; i++) {
    act(() => {
      input.measure();
      input.measure();
    });
    room.tick(2000);
  }
  assert.deepEqual(room.submitted, []);
  assert.equal(room.voice.nudge, false);
  input.loud = false;
  act(() => input.measure());
  room.tick(3300);
  assert.deepEqual(room.submitted, ["I am speaking"]);
  assert.equal(input.transcribe.mock.callCount(), 0);
});
