import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { act, createElement, useState } from "react";
import { createRoot } from "react-dom/client";
import { useVoiceTurn } from "../components/interview/useVoiceTurn.ts";

// Simulate recognition, speech playback and clock time around the real React hook.
function interview(t, { language = "en-IN", keyboard = false } = {}) {
  const dom = new JSDOM("<main></main>");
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
  let api;
  function Room() {
    const [id, advance] = useState(1);
    const [answer, set] = useState("");
    const [typing, type] = useState(keyboard);
    const [failed, fail] = useState(false);
    const voice = useVoiceTurn(
      { id, question: "Question " + id },
      answer,
      set,
      false,
      () => {
        submitted.push(answer);
        set("");
        advance(id + 1);
      },
      typing,
      failed,
      language,
    );
    api = { ...voice, answer, type, fail };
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

test("captured answer followed by mute sends once, speaks again and stays muted", (t) => {
  const room = interview(t);
  act(() => room.mic.answer("I would inspect the container"));
  act(() => room.voice.mute(true));
  assert.ok(room.voice.queued);
  room.tick(500);
  room.tick(100);
  room.tick(30000);
  assert.deepEqual(room.submitted, ["I would inspect the container"]);
  assert.deepEqual(room.spoken, ["Question 1", "Question 2"]);
  assert.equal(room.recorders.length, 1);
  assert.equal(room.voice.muted, true);
  act(() => room.voice.mute(false));
  room.tick(250);
  assert.equal(room.voice.listening, true);
  act(() => room.mic.answer("I would check display flex"));
  room.tick(2200);
  room.tick(100);
  assert.deepEqual(room.spoken, ["Question 1", "Question 2", "Question 3"]);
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
test("typing cancels a pending send and preserves the captured draft", (t) => {
  const room = interview(t);
  act(() => room.mic.answer("my draft"));
  act(() => {
    room.voice.mute(true, true);
    room.voice.type(true);
  });
  room.tick(10000);
  assert.deepEqual(room.submitted, []);
  assert.equal(room.voice.answer, "my draft");
});
test("a recognition error cannot strand a captured answer", (t) => {
  const room = interview(t);
  act(() => room.mic.answer("the parent element"));
  act(() => room.mic.onerror({ error: "network" }));
  room.tick(500);
  assert.deepEqual(room.submitted, ["the parent element"]);
});
test("new speech extends the pause and sends only the latest result", (t) => {
  const room = interview(t);
  act(() => room.mic.answer("the body"));
  room.tick(2000);
  act(() => room.mic.answer("the body and its children"));
  room.tick(500);
  assert.deepEqual(room.submitted, []);
  room.tick(2000);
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
  room.tick(2649);
  assert.equal(room.voice.nudge, false);
  room.tick(1);
  assert.equal(room.voice.nudge, true);
  room.tick(100);
  assert.match(room.spoken[1], /more time/);
  room.tick(250);
  assert.equal(room.voice.listening, true);
  act(() => room.mic.answer("Yes please"));
  room.tick(30000);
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
  room.tick(2200);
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
  room.tick(2200);
  assert.deepEqual(room.submitted, ["मैं कल से शुरू कर सकता हूँ"]);
});

test("keyboard practice starts without audio, microphone or silence prompts", (t) => {
  const room = interview(t, { keyboard: true });
  room.tick(30000);
  assert.deepEqual(room.spoken, []);
  assert.deepEqual(room.recorders, []);
  assert.equal(room.voice.asking, false);
  assert.equal(room.voice.nudge, false);
});
