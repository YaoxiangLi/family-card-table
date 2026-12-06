import { useTranslation } from 'react-i18next';
import { rankLabel, suitSymbol, suit, rank } from '../games/common/cards';
export function PlayingCard({
  id,
  selected = false,
  onClick,
  disabled=false,
  trumpMark,
  mini = false
}: {
  id: number;
  disabled?: boolean;
  trumpMark?: string;
  selected?: boolean;
  onClick?: () => void;
  mini?: boolean;
}) {
  const {
    t
  } = useTranslation();
  const r = rank(id),
    s = suit(id);
  const label = r >= 13 ? t(r === 13 ? 'smallJoker' : 'bigJoker') : rankLabel[r];
  const face = <><b>{r >= 13 ? rankLabel[r] : label}</b><span>{suitSymbol[s] || '✦'}</span>{trumpMark&&<i className="trump-mark">{trumpMark}</i>}</>;
  const cls = 'playing ' + (s === 1 || s === 2 || r === 14 ? 'red ' : '') + (selected ? 'raised ' : '') + (mini ? 'mini' : '');
  return onClick ? <button disabled={disabled} data-value={rankLabel[r]} data-pip={suitSymbol[s] || rankLabel[r]} className={cls} aria-label={(r >= 13 ? label : label + ' ' + t(['spades', 'hearts', 'diamonds', 'clubs'][s])) + (trumpMark ? ' · ' + t('trump') : '')} aria-pressed={selected} onClick={onClick}>{face}</button> : <span className={cls}>{face}</span>;
}
