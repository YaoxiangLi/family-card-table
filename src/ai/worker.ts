import type { Action, Difficulty, Observation } from '../games/common/types';
export function think(o: Observation, difficulty: Difficulty, done: (a: Action) => void, onError: () => void) {
  const worker = new Worker(new URL('../workers/agent.worker.ts', import.meta.url), {
    type: 'module'
  });
  const scale = navigator.hardwareConcurrency <= 4 ? .55 : 1,
    ms = (difficulty === 'challenge' ? 280 : 100) * scale;
  let timer: ReturnType<typeof setTimeout> | undefined,
    closed = false,
    best: Action | undefined;
  function cancel() {
    closed = true;
    clearTimeout(timer);
    worker.terminate();
  }
  function finish() {
    if (closed) return;
    cancel();
    if (best) done(best);else onError();
  }
  worker.onmessage = ({
    data
  }: {
    data: {
      done: boolean;
      action: Action;
    };
  }) => {
    if (closed) return;
    best = data.action;
    if (data.done) finish();else timer = setTimeout(finish, ms + 12);
  };
  worker.onerror = finish;
  worker.postMessage({
    o,
    difficulty,
    ms
  });
  return cancel;
}
