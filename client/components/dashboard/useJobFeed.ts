import { useEffect, useRef, useState } from "react";

const interval = 60_000;

// Keep the last successful response only while the search is unchanged.
export function useJobFeed<Query extends object, Feed>(
  query: Query,
  search: (
    query: Query,
    refresh: boolean,
    signal: AbortSignal,
  ) => Promise<Feed>,
) {
  const [result, setResult] = useState<{
    query: Query;
    feed?: Feed;
    error?: string;
    busy: boolean;
  }>();
  const refresh = useRef<() => void>(() => {});

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let loading = false;
    let timer: number;
    async function load(force = false) {
      if (loading || signal.aborted || document.hidden) return;
      window.clearTimeout(timer);
      loading = true;
      setResult((last) => ({
        query,
        feed: last?.query === query ? last.feed : undefined,
        busy: true,
      }));
      try {
        const feed = await search(query, force, signal);
        if (!signal.aborted) setResult({ query, feed, busy: false });
      } catch (error) {
        if (!signal.aborted)
          setResult((last) => ({
            query,
            feed: last?.query === query ? last.feed : undefined,
            busy: false,
            error:
              error instanceof Error
                ? error.message
                : "Couldn’t load openings.",
          }));
      } finally {
        loading = false;
        if (!signal.aborted) timer = window.setTimeout(load, interval);
      }
    }
    function resume() {
      if (!document.hidden) void load();
    }
    refresh.current = () => void load(true);
    timer = window.setTimeout(load, 300);
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("online", resume);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("online", resume);
    };
  }, [query, search]);

  const current = result?.query === query ? result : undefined;
  return {
    feed: current?.feed,
    error: current?.error,
    busy: current?.busy ?? true,
    refresh: () => refresh.current(),
  };
}
