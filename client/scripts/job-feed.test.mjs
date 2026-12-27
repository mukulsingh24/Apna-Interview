import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { useJobFeed } from "../components/dashboard/useJobFeed.ts";

test("job feed refreshes only while visible, retries, and isolates searches", async (t) => {
  const dom = new JSDOM("<main></main>", { pretendToBeVisual: true });
  globalThis.window = dom.window;
  globalThis.document = window.document;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  t.mock.timers.enable({ apis: ["setTimeout"] });
  window.setTimeout = globalThis.setTimeout;
  window.clearTimeout = globalThis.clearTimeout;
  const root = createRoot(document.querySelector("main"));
  t.after(async () => {
    await act(() => root.unmount());
    dom.window.close();
  });
  const calls = [];
  let state;
  let offline = false;
  let finish;
  async function search(query, force, signal) {
    calls.push({ query, force, signal });
    if (offline) throw Error("Offline");
    if (query.slow)
      return new Promise((resolve) => {
        finish = resolve;
      });
    return { level: query.level, version: calls.length };
  }
  function Probe({ query }) {
    state = useJobFeed(query, search);
    return null;
  }
  const render = (query) =>
    act(() => root.render(createElement(Probe, { query })));
  const tick = (ms) =>
    act(async () => {
      t.mock.timers.tick(ms);
    });
  const visibility = (hidden) =>
    act(async () => {
      Object.defineProperty(document, "hidden", {
        configurable: true,
        value: hidden,
      });
      document.dispatchEvent(new window.Event("visibilitychange"));
    });
  await render({ level: "" });
  await render({ level: "Internship" });
  await tick(300);
  assert.deepEqual(state.feed, { level: "Internship", version: 1 });
  await tick(60_000);
  assert.equal(state.feed.version, 2);
  assert.equal(calls.at(-1).force, false);
  await visibility(true);
  await tick(60_000);
  assert.equal(calls.length, 2);
  await visibility(false);
  assert.equal(state.feed.version, 3);
  offline = true;
  await tick(60_000);
  assert.equal(state.feed.version, 3);
  assert.equal(state.error, "Offline");
  offline = false;
  await act(async () => state.refresh());
  assert.equal(calls.at(-1).force, true);
  assert.equal(state.feed.version, 5);
  assert.equal(state.error, undefined);
  await render({ level: "Senior", slow: true });
  assert.equal(state.feed, undefined);
  await tick(300);
  const slow = calls.at(-1);
  await render({ level: "Fresher" });
  assert.ok(slow.signal.aborted);
  await tick(300);
  await act(async () => finish({ level: "Senior" }));
  assert.equal(state.feed.level, "Fresher");
});
