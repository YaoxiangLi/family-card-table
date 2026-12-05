import { chooseAction, basic } from '../ai/policy';
import { rng } from '../games/common/cards';
import type { Difficulty, Observation } from '../games/common/types';
self.onmessage = ({
  data
}: {
  data: {
    o: Observation;
    difficulty: Difficulty;
    ms: number;
  };
}) => {
  const {
    o,
    difficulty,
    ms
  } = data;
  const fallback = basic(o, rng(o.version + o.seat));
  if (difficulty === 'normal' || o.phase !== 'play') {
    self.postMessage({
      done: true,
      action: fallback
    });
    return;
  }
  self.postMessage({
    done: false,
    action: fallback
  });
  self.postMessage({
    done: true,
    action: chooseAction(o, difficulty, ms)
  });
};
