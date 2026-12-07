import {musicEnabled,setMusicEnabled,listenForAudioGesture,setSoundEnabled,soundEnabled} from '../audio/tableAudio';
import {AdvancedCardHints,ChessHints} from '../features/chessHints';
import {playerCount} from '../games/common/types';
import {roomError} from '../multiplayer/errors';
import { useEffect, useState } from 'react';
import { Settings, Globe, Spade } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { setLanguage } from '../i18n';
import { Home } from '../features/Home';
import { Setup, type Options } from '../features/Setup';
import { Room } from '../features/Room';
import { Practice } from '../features/Practice';
import { arrange } from '../multiplayer/teams';
import { configured, identity } from '../multiplayer/firebase';
import { createRoom } from '../multiplayer/room';
import type { Game } from '../games/common/types';
import type { Seat } from '../features/Table';
const invitation = new URLSearchParams(location.search).get('room')?.trim().toUpperCase();
export default function App() {
  const {
      t,
      i18n
    } = useTranslation(),
    [page, go] = useState(invitation ? 'room' : 'home'),
    [code, setCode] = useState(invitation ?? ''),
    [game, pick] = useState<Game>('doudizhu'),
    [expectedGame, expectGame] = useState<Game>(),
    [settings, show] = useState(false);
  const [music,setMusic]=useState(musicEnabled);
  const [sound,setSound]=useState(soundEnabled);
  useEffect(listenForAudioGesture,[]);
  const [advanced,setAdvanced]=useState(localStorage.getItem('table.advancedCardHints')==='true');
  const [hints,setHints]=useState(localStorage.getItem('table.chessHints')==='true');
  const [watching,setWatching]=useState(new URLSearchParams(location.search).get('watch')==='1');
  const [nickname, name] = useState(localStorage.getItem('table.nickname') ?? ''),
    [opts, options] = useState<Options>(),
    [seats, seat] = useState<Seat[]>([]),
    [err, fail] = useState(''),
    [busy, wait] = useState(false);
  useEffect(() => {
    if (configured) void identity().catch(() => undefined);
  }, []);
  function join(c: string, expected?: Game, watch=false) {
    setWatching(watch);expectGame(expected);
    setCode(c);
    history.replaceState(null, '', '?room=' + encodeURIComponent(c)+(watch?'&watch=1':''));
    go('room');
    fail('');
  }
  function home() {
    history.replaceState(null, '', location.pathname);
    go('home');
    show(false);
    fail('');
  }
  const display = nickname.trim() || t('nameDefault');
  async function begin(online: boolean, v: Options) {
    options(v);
    fail('');
    if (online) {
      wait(true);
      try {
        join(await createRoom(game, v, display), game);
      } catch (e) {
        fail(roomError(e));
      } finally {
        wait(false);
      }
    } else {
      seat(arrange(playerCount(game), {
        local: {
          slot: 0,
          ready: true,
          nickname: display,
          partner: v.partner
        }
      }, v));
      go('practice');
    }
  }
  return <AdvancedCardHints.Provider value={advanced}><ChessHints.Provider value={hints}><nav><span className="brand"><Spade fill="currentColor" /><b>{t('brand')}</b><small>{t('wordmark')}</small></span><button aria-label={t('language')} onClick={() => void setLanguage(i18n.language === 'en' ? 'zh-CN' : 'en')}><Globe size={17} /> {t('switchLanguage')}</button><button aria-label={t('settings')} onClick={() => show(!settings)}><Settings size={19} /></button></nav>
 {settings && <section className="panel mx-auto grid max-w-lg gap-3 p-4"><label>{t('language')}<select value={i18n.language} onChange={e => void setLanguage(e.target.value)}><option value="zh-CN">{t('chinese')}</option><option value="en">{t('english')}</option></select></label><label>{t('nickname')}<input value={nickname} disabled={page === 'room'} maxLength={24} onChange={e => {
          name(e.target.value);
          localStorage.setItem('table.nickname', e.target.value);
        }} /></label><label><input type="checkbox" checked={sound} onChange={e=>{setSound(e.target.checked);setSoundEnabled(e.target.checked);}}/> {t('soundEffects')}</label><label><input type="checkbox" checked={music} onChange={e=>{setMusic(e.target.checked);setMusicEnabled(e.target.checked);}}/> {t('music')}</label><label><input type="checkbox" checked={advanced} onChange={e=>{setAdvanced(e.target.checked);localStorage.setItem('table.advancedCardHints',String(e.target.checked));}}/> {t('advancedCardHints')}</label><label><input type="checkbox" checked={hints} onChange={e=>{setHints(e.target.checked);localStorage.setItem('table.chessHints',String(e.target.checked));}}/> {t('chessHints')}</label><button className="soft" onClick={() => show(false)}>{t('back')}</button></section>}
 {err && <p className="text-center" role="alert">{t(err)}</p>}
 {page === 'home' && <Home pick={g => {
      pick(g);
      go('setup');
    }} join={(code,watch)=>join(code,undefined,watch)} />}
 {page === 'setup' && <fieldset disabled={busy}><Setup join={(code,watch)=>join(code,game,watch)} game={game} begin={begin} back={home} /></fieldset>}
 {page === 'practice' && opts && <Practice game={game} seats={seats} leave={home} rules={opts.rules} difficulty={opts.difficulty} />}
 {page === 'room' && <Room watchOnly={watching} expectedGame={expectedGame} code={code} nickname={display} leave={home} />}</ChessHints.Provider></AdvancedCardHints.Provider>;
}
