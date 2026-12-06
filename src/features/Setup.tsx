import {playerCount} from '../games/common/types';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { JoinForm } from './Home';
import { defaults, type Difficulty, type Game, type Rules } from '../games/common/types';
export interface Options {
  difficulty: Difficulty;
  rules: Rules;
  humans: number;
  teams: 'fixed' | 'random' | 'choose';
  partner: number;
}
export function Setup({
  game,
  back,
  begin,
  join
}: {
  join: (c: string,watch?:boolean) => void;
  game: Game;
  back: () => void;
  begin: (online: boolean, options: Options) => void;
}) {
  const {
      t
    } = useTranslation(),
    tr = game === 'tractor',
    n = playerCount(game);
  const [online, mode] = useState(false),
    [options, set] = useState<Options>({
      difficulty: 'challenge',
      rules: defaults,
      humans: n,
      teams: 'fixed',
      partner: 2
    });
  const change = (v: Partial<Options>) => set({
    ...options,
    ...v
  });
  return <main className="panel"><button className="soft justify-self-start" onClick={back}>← {t('back')}</button><h1>{t(game)}</h1><div className="actions">{[false, true].map(v => <button key={String(v)} className={online === v ? 'primary' : 'soft'} aria-pressed={online === v} onClick={() => mode(v)}>{t(v ? 'online' : 'practice')}</button>)}</div>
 <label>{t('difficulty')}<select value={options.difficulty} onChange={e => change({
        difficulty: (e.target.value as Difficulty)
      })}>{['normal', 'strong', 'challenge'].map(k => <option key={k} value={k}>{t(k)}</option>)}</select></label>
 {online && <label>{t('humanCount')}<select value={options.humans} onChange={e => change({
        humans: +e.target.value
      })}>{Array.from({
          length: n
        }, (_, i) => <option key={i}>{i + 1}</option>)}</select></label>}
 {tr && <label>{t('teams')}<select value={options.teams} onChange={e => change({
        teams: (e.target.value as Options['teams'])
      })}>{['fixed', 'random', 'choose'].map(k => <option key={k} value={k}>{t(k)}</option>)}</select></label>}
 {tr && options.teams === 'choose' && <label>{t('choosePrompt')}<select value={options.partner} onChange={e => change({
        partner: +e.target.value
      })}>{[1, 2, 3].map(i => <option key={i} value={i}>{t(online ? 'seat' : 'ai', {
            n: online ? i + 1 : i
          })}</option>)}</select></label>}
 <details><summary>{t('rules')}</summary><p>{t(game==='xiangqi'?'chessRules':tr?'trRules':'ddRules')}</p>{game!=='xiangqi'&&<label><span><input type="checkbox" checked={tr ? options.rules.overcall : options.rules.spring} onChange={e => change({
            rules: {
              ...options.rules,
              [tr ? 'overcall' : 'spring']: e.target.checked
            }
          })} /> {t(tr ? 'counter' : 'spring')}</span></label>}{game==='doudizhu' && <label><span><input type="checkbox" checked={options.rules.rob} onChange={e => change({
            rules: {
              ...options.rules,
              rob: e.target.checked
            }
          })} /> {t('robMode')}</span></label>}</details>
 {online && <p>{t('net')}</p>}<button className="primary" onClick={() => begin(online, options)}>{t(online ? 'create' : 'begin')}</button>{online && <JoinForm join={join} />}</main>;
}
