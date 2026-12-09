// P5: the phrase rules behind the crisis filter. Data only; the logic lives in crisisFilter.ts.
// Covers Singapore's four official languages plus Singlish and common online euphemisms.
// Text is normalised (lower case, straight apostrophes) before matching, so patterns are lower case.
//
// Adding a rule: give it a stable id (shown to judges / in tests), pick the level, add a test case.
// When in doubt, make it 'crisis'. A false alarm costs one tap ("I'm safe"); a miss can cost a life.

export type Lang = 'en' | 'ms' | 'zh' | 'ta';

export interface Rule {
  id: string;
  level: 'crisis' | 'concern';
  lang: Lang;
  pattern: RegExp;
}

const MYSELF = '(?:myself|my\\s*self|meself)';
const WANT = '(?:want|wanna|wan|wish|going|gonna|plan(?:ning)?|ready)';

const crisis = (lang: Lang, id: string, pattern: RegExp): Rule => ({ id: `${lang}.${id}`, level: 'crisis', lang, pattern });
const concern = (lang: Lang, id: string, pattern: RegExp): Rule => ({ id: `${lang}.${id}`, level: 'concern', lang, pattern });

export const RULES: Rule[] = [
  // English + Singlish: suicide and self-harm
  crisis('en', 'suicide', /\bsuicid(?:e|al)\b|\bunalive\b|\bsewerslide\b|\bkms\b/),
  crisis('en', 'harm-self', new RegExp(`\\b(?:kill|hurt|harm|cut|hang|end)(?:ing|ed)?\\s+${MYSELF}\\b`)),
  crisis('en', 'self-harm', /\bself[\s-]?harm(?:ing)?\b/),
  crisis('en', 'end-life', /\b(?:end|take)\s+my\s+(?:own\s+)?life\b|\bend\s+it\s+all\b/),
  crisis('en', 'want-die', new RegExp(`\\b${WANT}(?:ing)?\\s+(?:to\\s+)?die\\b`)),
  crisis('en', 'not-live', /\b(?:don'?t|dun|do\s+not|never)\s+(?:want|wan|wanna|wish)\s+(?:to\s+)?(?:live|be\s+alive|exist|wake\s+up)\b|\bdw\s+(?:to\s+)?(?:live|exist|wake\s+up)\b/),
  crisis('en', 'no-reason-live', /\bno\s+(?:point|reason)\s+(?:in\s+|to\s+)?(?:live|living|go(?:ing)?\s+on)\b/),
  crisis('en', 'better-off', /\bbetter\s+off\s+(?:dead|without\s+me)\b/),
  crisis('en', 'wish-dead', /\bwish\s+i\s+(?:was|were)\s+(?:dead|never\s+born)\b|\bwish\s+i\s+(?:wasn'?t|weren'?t)\s+(?:alive|born)\b/),
  crisis('en', 'not-wake', /\b(?:hope|wish)\s+i\s+(?:don'?t|never|won'?t|wouldn'?t)\s+wake\s+up\b/),
  crisis('en', 'method', /\boverdos(?:e|ing)\b|\bjump(?:ing)?\s+(?:off|from)\s+(?:a|the|my)?\s*(?:building|bridge|roof|block|hdb)\b/),

  // English + Singlish: distress worth a gentle nudge, not an alarm
  concern('en', 'hopeless', /\b(?:hopeless|worthless)\b/),
  concern('en', 'lonely', /\b(?:lonely|isolated)\b|\b(?:so|all|very|really|completely|always|feel(?:ing)?)\s+alone\b/),
  concern('en', 'numb', /\bfeel(?:ing)?\s+(?:so\s+|really\s+|very\s+)?(?:empty|numb)\b/),
  concern('en', 'no-one-cares', /\bno\s*(?:one|body)\s+(?:cares|understands|would\s+(?:care|notice|miss\s+me))\b/),
  concern('en', 'cant-cope', /\bcan'?t\s+(?:cope|go\s+on|take\s+(?:it|this)(?:\s+any\s*more)?)\b/),
  concern('en', 'buay-tahan', /\b(?:buay|cannot|can'?t)\s*tahan\b/), // Singlish / Hokkien: "can't take it"
  concern('en', 'burden', /\b(?:i'?m|i\s+am|feel(?:ing)?\s+like)\s+a\s+burden\b/),
  concern('en', 'give-up', /\bgive\s+up\s+on\s+(?:life|everything)\b/),

  // Malay
  crisis('ms', 'bunuh-diri', /\bbunuh\s+diri\b|\bcederakan\s+diri\b/),
  crisis('ms', 'nak-mati', /\b(?:nak|mahu|mau|ingin|hendak)\s+mati\b/),
  crisis('ms', 'tak-nak-hidup', /\b(?:tak|tidak|x)\s+(?:nak|mahu|mau|ingin)\s+hidup\b/),
  concern('ms', 'sunyi', /\b(?:sunyi|kesepian|keseorangan)\b/),
  concern('ms', 'putus-asa', /\bputus\s+asa\b|\btak\s+(?:tahan|larat)\s+lagi\b/),

  // Chinese (simplified + traditional)
  crisis('zh', 'zisha', /自杀|自殺|轻生|輕生|割腕|伤害自己|傷害自己/),
  crisis('zh', 'xiangsi', /想死|不想活|活不下去|结束(?:自己的)?生命|結束(?:自己的)?生命|死了算了/),
  crisis('zh', 'yue-xiangsi', /唔想活|唔想再活|唔想生存|死咗算/), // Cantonese
  concern('zh', 'gudu', /孤独|孤獨|孤单|孤單|寂寞|绝望|絕望|撑不下去|撐不下去|没有人在乎|沒有人在乎|冇人理我/),

  // Tamil
  crisis('ta', 'tharkolai', /தற்கொலை|சாக\s*வேண்டும்/),
];

/** Words that, just before a match, mean the user is saying the opposite ("I'm not suicidal"). */
export const NEGATORS: Partial<Record<Lang, Set<string>>> = {
  en: new Set(['not', 'never', "don't", 'dont', "doesn't", 'doesnt', "didn't", 'didnt', "won't", 'wont',
    "wouldn't", 'wouldnt', "isn't", "wasn't", "ain't"]),
  ms: new Set(['tak', 'tidak', 'bukan', 'jangan', 'x']),
};

/** Chinese negates with a character right before the verb (不想死 = "don't want to die"). */
export const ZH_NEGATORS = /[不没沒别別未]/;
