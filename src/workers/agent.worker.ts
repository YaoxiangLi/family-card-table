import {chessAction} from '../ai/xiangqi';
import {openCardsAction} from '../ai/openCards';
import { chooseAction, basic } from '../ai/policy';
import { rng } from '../games/common/cards';
import type { Difficulty, Observation, State } from '../games/common/types';
self.onmessage = ({
  data
}: {
  data: {
    state?: State;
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
  if(o.game==='xiangqi' && o.chess){
    const action=chessAction(o.chess,o.turn,difficulty,ms, action=>self.postMessage({done:false,action}));
    self.postMessage({done:true,action});return;
  }
  if (difficulty === 'challenge' && data.state) {
    const action=openCardsAction(data.state, ms, action=>self.postMessage({done:false,action}));
    self.postMessage({done:true,action});
    return;
  }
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
