import {playSound} from '../audio/tableAudio';
import { useEffect, useRef, type PointerEvent } from 'react';
import { PlayingCard } from './PlayingCard';
// Long press starts range selection. Short taps and horizontal scrolling keep native behavior.
export function Hand({
  cards,
  selected,
  unavailable,
  markTrump,
  onChange
}: {
  unavailable?: (c:number)=>boolean;
  markTrump?: (c:number)=>string|undefined;
  cards: number[];
  selected: number[];
  onChange: (v: number[]) => void;
}) {
  const gesture = useRef<{
      base: number[];
      start: number;
      timer: ReturnType<typeof setTimeout>;
      active: boolean;
      x: number;
      y: number;
    }>(),
    skipClick = useRef(false);
  const indexAt = (target: Element | null) => Number(target?.closest('[data-index]')?.getAttribute('data-index') ?? -1);
  function end() {
    if (gesture.current) clearTimeout(gesture.current.timer);
    gesture.current = undefined;
  }
  useEffect(()=>end,[]);
  function down(e: PointerEvent<HTMLDivElement>) {
    end();
    skipClick.current = false;
    const start = indexAt((e.target as Element));
    if (start < 0 || unavailable?.(cards[start])) return;
    const el = e.currentTarget,
      id = e.pointerId;
    gesture.current = {
      base:selected,
      start,
      x: e.clientX,
      y: e.clientY,
      active: false,
      timer: setTimeout(() => {
        if (!gesture.current) return;
        gesture.current.active = true;
        playSound('select');
        skipClick.current = true;
        el.setPointerCapture(id);
        onChange([...new Set([...selected, cards[start]])]);
      }, 330)
    };
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const g = gesture.current;
    if (!g) return;
    if (!g.active) {
      if (Math.abs(e.clientX - g.x) + Math.abs(e.clientY - g.y) > 9) end();
      return;
    }
    const to = indexAt(document.elementFromPoint(e.clientX, e.clientY));
    if (to < 0) return;
    onChange([...new Set([...g.base,...cards.slice(Math.min(to, g.start), Math.max(to, g.start) + 1).filter(c=>!unavailable?.(c))])]);
  }
  return <div className="hand" onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onContextMenu={e => e.preventDefault()}>{cards.map((c, i) => <div key={c} data-index={i}><PlayingCard disabled={unavailable?.(c)} trumpMark={markTrump?.(c)} id={c} selected={selected.includes(c)} onClick={() => {
        if (skipClick.current) {
          skipClick.current = false;
          return;
        }
        playSound(selected.includes(c)?'release':'select');
        onChange(selected.includes(c) ? selected.filter(x => x !== c) : selected.concat(c));
      }} /></div>)}</div>;
}
