import { useTranslation } from 'react-i18next';
export function ChipBalance({balance,delta=0,owner}:{balance:number;delta?:number;owner:string}) {
  const {t,i18n} = useTranslation();
  return <span className="chip-balance" role="img" aria-label={t('chipBalance',{owner,n:balance,delta:delta>0?'+'+delta:delta||''})}>
    <span className="chip-token" aria-hidden="true"><i>♠</i></span>
    <b>{balance.toLocaleString(i18n.language)}</b>
    {delta!==0 && <span className="chip-change">{delta>0?'+':''}{delta}</span>}
  </span>;
}
