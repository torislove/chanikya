import { useEffect, useState } from "react";

type BrowseResult<T> =
  | { status: "loading" }
  | { status: "ready"; items: T[] }
  | { status: "error" };

export function useBrowseResults<T>(load: (signal: AbortSignal) => Promise<T[]>, delay = 180) {
  const [attempt, setAttempt] = useState(0);
  const [snapshot, setSnapshot] = useState<{
    load: typeof load;
    attempt: number;
    result: BrowseResult<T>;
  }>();

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void load(controller.signal).then(
        (items) => {
          if (!controller.signal.aborted) setSnapshot({ load, attempt, result: { status: "ready", items } });
        },
        () => {
          if (!controller.signal.aborted) setSnapshot({ load, attempt, result: { status: "error" } });
        },
      );
    }, delay);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [attempt, delay, load]);

  const result: BrowseResult<T> = snapshot?.load === load && snapshot.attempt === attempt
    ? snapshot.result
    : { status: "loading" };
  return { result, reload: () => setAttempt((value) => value + 1) };
}
