/**
 * Work that a stream of events asks for, as the map's drawing by a scroll (DESIGN §78.14): done in the next frame, then at
 * most once in `ms`, and always once more after the last of them.
 */
export interface Paced {
  ask: () => void;
  /** How long until the work may be done again, in milliseconds; 0 or less when it may be now. */
  rest: () => number;
  stop: () => void;
}

/** `work` is told whether it had to wait its turn, and answers whether it did anything: only then has the next to wait. */
export function paced(ms: number, work: (waited: boolean) => boolean): Paced {
  let done = -Infinity;
  let timer = 0;
  let frame = 0;
  const rest = (): number => done + ms - performance.now();
  const start = (waited: boolean): void => {
    timer = 0;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (work(waited)) done = performance.now();
    });
  };
  return {
    ask() {
      if (timer || frame) return;
      const wait = rest();
      if (wait > 0) timer = window.setTimeout(start, wait, true);
      else start(false);
    },
    rest,
    stop() {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    },
  };
}
