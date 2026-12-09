// Settings: pick the language in one tap (English, 中文, Melayu, தமிழ்). Same setting as the picker in
// "Talk it through", so the help chat, its topics and its spoken voice follow it.
import { useState } from 'react';
import { LANGS, setLanguage, useLanguage, type Lang } from './languages';
import { myRegion, type Region } from '../safety/resources';
import { COUNTRY } from '../ui/Welcome';
import { save } from '../storage';
import './languages.css';

const HINT: Record<Lang, string> = {
  en: 'Used by the help chat, its topics and its voice.',
  zh: '用于聊天、话题和语音。',
  ms: 'Untuk sembang bantuan, topik dan suaranya.',
  ta: 'உதவி அரட்டை, தலைப்புகள் மற்றும் குரலுக்கு.',
};

export function LanguageRow() {
  const lang = useLanguage();
  return (
    <div className="set-row">
      <div><strong>Language · 语言 · Bahasa · மொழி</strong><span lang={lang}>{HINT[lang]}</span></div>
      <div className="ui-seg gd-lang set-lang" role="radiogroup" aria-label="Language">
        {(Object.keys(LANGS) as Lang[]).map(l => (
          <button key={l} lang={l} role="radio" aria-checked={lang === l} className={`ui-seg-btn ${lang === l ? 'on' : ''}`} onClick={() => setLanguage(l)}>{LANGS[l]}</button>
        ))}
      </div>
    </div>
  );
}

/** Settings: which country's helplines and emergency number to show. */
export function CountryRow() {
  const lang = useLanguage();
  const [region, setRegion] = useState<Region>(myRegion);
  return (
    <div className="set-row">
      <div><strong>Country</strong><span>For the right helplines and emergency number.</span></div>
      <select className="gd-dialect" aria-label="Country" value={region} onChange={e => { const r = e.target.value as Region; setRegion(r); save('region', r); }}>
        {(Object.keys(COUNTRY) as Region[]).map(r => <option key={r} value={r}>{COUNTRY[r][lang]}</option>)}
      </select>
    </div>
  );
}
