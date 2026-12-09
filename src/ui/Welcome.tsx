// First time someone opens Alter: which language, and which country (for the right helplines).
// Both can be changed later in Settings.
import { useState } from 'react';
import { LANGS, setLanguage, useLanguage, type Lang } from '../guide/languages';
import { myRegion, type Region } from '../safety/resources';
import { load, save } from '../storage';
import '../guide/languages.css';

const DONE = 'welcome-done';
export const isWelcomed = () => load(DONE, false);

const T: Record<Lang, { hi: string; lang: string; country: string; why: string; go: string; later: string }> = {
  en: { hi: 'Welcome to Alter', lang: 'Which language would you like?', country: 'Where are you?', why: 'So we show the right helplines and emergency number.', go: 'Continue', later: 'You can change both in Settings any time.' },
  zh: { hi: '欢迎来到 Alter', lang: '你想用哪种语言？', country: '你在哪里？', why: '这样我们能显示正确的求助热线和紧急电话。', go: '继续', later: '你可以随时在设置里更改。' },
  ms: { hi: 'Selamat datang ke Alter', lang: 'Bahasa apa yang anda mahu?', country: 'Anda di mana?', why: 'Supaya kami tunjukkan talian bantuan dan nombor kecemasan yang betul.', go: 'Teruskan', later: 'Anda boleh tukar kedua-duanya dalam Tetapan bila-bila masa.' },
  ta: { hi: 'Alter-க்கு வரவேற்கிறோம்', lang: 'எந்த மொழி வேண்டும்?', country: 'நீங்கள் எங்கே இருக்கிறீர்கள்?', why: 'சரியான உதவி எண்களையும் அவசர எண்ணையும் காட்ட.', go: 'தொடரவும்', later: 'இரண்டையும் எப்போது வேண்டுமானாலும் அமைப்புகளில் மாற்றலாம்.' },
};

/** Country names in each language. */
export const COUNTRY: Record<Region, Record<Lang, string>> = {
  SG: { en: 'Singapore', zh: '新加坡', ms: 'Singapura', ta: 'சிங்கப்பூர்' },
  GB: { en: 'United Kingdom', zh: '英国', ms: 'United Kingdom', ta: 'ஐக்கிய இராச்சியம்' },
  US: { en: 'United States', zh: '美国', ms: 'Amerika Syarikat', ta: 'அமெரிக்கா' },
  INTL: { en: 'Somewhere else', zh: '其他地方', ms: 'Tempat lain', ta: 'வேறு இடம்' },
};

export function Welcome({ onDone }: { onDone: () => void }) {
  const lang = useLanguage(), t = T[lang];
  const [region, setRegion] = useState<Region>(myRegion);
  const done = () => { save('region', region); save(DONE, true); onDone(); };
  return (
    <section className="welcome card" lang={lang} aria-labelledby="welcome-title">
      <span className="welcome-pet" aria-hidden="true" />
      <h1 id="welcome-title">{t.hi}</h1>
      <h2>{t.lang}</h2>
      <div className="welcome-grid" role="radiogroup" aria-label="Language">
        {(Object.keys(LANGS) as Lang[]).map(l => (
          <button key={l} lang={l} type="button" role="radio" aria-checked={lang === l} className={`welcome-opt${lang === l ? ' on' : ''}`} onClick={() => setLanguage(l)}>{LANGS[l]}</button>
        ))}
      </div>
      <h2>{t.country}</h2>
      <p className="welcome-why">{t.why}</p>
      <div className="welcome-grid" role="radiogroup" aria-label="Country">
        {(Object.keys(COUNTRY) as Region[]).map(r => (
          <button key={r} type="button" role="radio" aria-checked={region === r} className={`welcome-opt${region === r ? ' on' : ''}`} onClick={() => setRegion(r)}>{COUNTRY[r][lang]}</button>
        ))}
      </div>
      <button type="button" className="ui-btn primary lg welcome-go" onClick={done}>{t.go}</button>
      <p className="welcome-why">{t.later}</p>
    </section>
  );
}
