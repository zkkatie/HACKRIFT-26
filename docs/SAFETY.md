# Safety and routing (P5)

## How it works (one minute version)

```
any text the user writes ──► crisisFilter (rules, on-device) ──► crisis  ──► hotline handoff screen
                                     │                        ├─► concern ─┐
                                     ▼                        └─► ok       ├─► routeLevel ──► who we suggest first
                           guardedLLM (if we ever add AI)      trend (own baseline) ─┘
```

| File | What it does |
|---|---|
| `src/safety/phrases.ts` | The rules. English, Singlish, Malay, Chinese, Tamil, plus online euphemisms (`unalive`, `kms`). Data only. |
| `src/safety/crisisFilter.ts` | `checkText()` gives `ok`, `concern` or `crisis` plus the rule ids that fired. `guardedLLM()` is the only allowed way to call a model. |
| `src/safety/routing.ts` | `routeLevel(text, trend)`: the most cautious signal wins. `rankResources()`: friend first, counsellor first or helpline first. |
| `src/safety/resources.ts` | Per-country packs (SG pilot, US, UK, fallback). Each entry has cost, wait, hours and a `source` link. |
| `src/safety/ReachOut.tsx` | Crisis handoff (big call buttons, 995, "I'm safe right now") and the ranked "who to reach out to" list. |
| `src/safety/Consent.tsx` | Consent (versioned, re-asked when it changes) and Privacy: what leaves the device, what's stored, export, two-step delete. |

Design rules:
- **Fails loud.** Negation ("I'm not suicidal") lowers a hit by one level only, so it still shows who to talk to.
- **Nothing automatic.** We never alert anyone. We only show options; the user picks.
- **No made-up numbers.** None of these services publish wait times, so `wait` says how you get through
  ("straight away, 24/7", "book online or walk in"), never a figure we can't back up.
- **Help is always one tap away.** "Help now" sits in the header on every screen.

Known limits (say them if asked, don't hide them):
- Malay, Chinese and Tamil phrases should be reviewed by native speakers before a real pilot. Same for the guide's
  translated tips (`src/guide/translations.ts`) and its Singlish / Hokkien / Cantonese keywords (`src/guide/keywords.ts`).
- The guide understands dialect but never replies in it: written Hokkien has no standard form, and advice in a badly
  written dialect would hurt trust. It answers in the user's chosen language (English, 中文, Melayu or தமிழ்).
- Hyperbole ("this exam makes me want to die") triggers the crisis screen. That is deliberate: one tap to dismiss.
- Stretched spellings ("dieeee") and creative misspellings are not caught yet.
- Data in localStorage is not encrypted at rest. Anyone holding the unlocked device can read it.

---

## Slide: "What if the AI is wrong?"

**Title:** What if it's wrong? We designed for that.

| If this goes wrong... | ...this happens |
|---|---|
| Face tracking misreads you (lighting, glasses, how *you* emote) | It compares you only to **your own** normal, never to other people. Face signals are 40% of the score; your own taps are 60%. Every flag shows its reasons. |
| It says you're lower when you're fine | You get a gentle "maybe talk to someone?". Nothing happens automatically and nobody is told. |
| It misses that you're struggling | It's never the only safety net. **Help now** is on every screen, and every note you write goes through the crisis rules. |
| The crisis rules miss something, or overreact | Rules, not AI: same input, same answer, and every rule is testable (55 safety tests, 4 languages + Singlish). Overreacting costs one tap: "I'm safe right now". |
| A future chatbot says something harmful | Crisis words never reach the model, and the model's reply is checked by the same rules. Crisis topics always go to humans. |

**Footer line:** AI suggests, people decide. Nothing automatic, nothing hidden, every flag explained.

---

## Demo script (about 3 minutes)

**Before going on stage**
- Laptop A (pet): `npm run dev`, consent given, camera on, Timeline → **Load demo 2-week history**, then go to **Pet**.
- Laptop B (counsellor): Call tab open, room code `demo`, role **Join as listener**, not joined yet.
- If the camera fails, choose **Use mock face** or **Play offline demo**. If the direct call fails, the server relays expressions and avatar appearance. Audio requires a direct connection.
- Close other tabs. Turn notifications off. Volume up on laptop B.

| Time | Who | Say | Do |
|---|---|---|---|
| 0:00 | Speaker 1 | "1 in 6 people worldwide are lonely. It's worst for 13 to 29 year olds. Stigma stops people reaching out." | Problem slide |
| 0:25 | Speaker 2 | "Meet your pet. It *is* you." | Laptop A, Pet screen. Smile, look away, tilt your head. Pet copies. |
| 0:45 | | "Your camera never leaves this laptop. The pet gets numbers, not video." | Point at "camera: live" |
| 1:00 | | "Every day: a 30-second check-in. Over two weeks it learns what's normal for *you*." | Timeline: point at the dip in the last 3 days |
| 1:15 | | "These last few days look lower than usual. And it tells you why." | Pet screen: read one reason from the trend card |
| 1:30 | | "So it nudges: maybe talk to someone?" | Tap **Maybe talk to someone?** |
| 1:40 | | "Because it's a bigger dip, it suggests trained help first. Each one shows cost, wait and hours. These are real Singapore services, checked this week." | Point at "Suggested first", cost and wait |
| 2:00 | | "And you can talk to them as your pet." | Tap **Call as your pet**, room `demo`, Join as my pet. Laptop B joins as listener. |
| 2:10 | Speaker 3 (laptop B) | "As the counsellor, I see their expressions and hear their voice. Never their face. Seen, but not seen." | Speaker 2 smiles and looks away; laptop B's pet copies |
| 2:35 | Speaker 2 | "One more thing. If someone writes something that sounds like they're in danger..." | Help now (or see note below) |
| 2:45 | | "...simple rules on the device, no AI, send them straight to people who are awake 24/7." | Crisis screen: point at **Call 1767** and **995** |
| 2:55 | Speaker 1 | "Piloting in Singapore. Works anywhere with a browser. Next: the same pet for seniors living alone." | Roadmap slide |

**About typing a crisis phrase live:** it is the strongest proof that the filter works, but it can land hard on a
room. If you do it, warn people first ("we're going to show what happens when someone writes something worrying")
and use a check-in note like `i dont want to live anymore`. The softer option is to tap **Help now**, which
shows the same screen.

---

## Judge Q&A prep

**Is this diagnosing depression?**
No. It notices change from *your own* normal and says why. It never names a condition. The consent screen says so before anything else.

**What if someone is in danger and you miss it?**
We're not the only safety net, and we say so. Help now is on every screen. Every note goes through the crisis rules. We only ever add a route to humans; we never remove one.

**Why rules instead of AI for crisis detection?**
Rules give the same answer for the same input, so you can test and audit them. They run on the device with no network. And an AI should never be the one deciding whether someone gets a hotline. We have 55 safety tests covering English, Singlish, Malay, Chinese and Tamil, plus negation.

**Won't false alarms annoy people?**
A false alarm costs one tap ("I'm safe right now"). A miss can cost a life. We chose that trade on purpose. "I'm not suicidal" still shows gentle options, not the emergency screen.

**Do you alert parents, schools or counsellors?**
No, never automatically. Telling someone behind your back is the fastest way to make people stop being honest with the app. If we add anything, it would be an opt-in trusted contact that the user sets up.

**Where is the data? What if my phone is stolen?**
Check-ins and settings stay in this browser. You can export them first, then confirm deletion in Privacy. The browser storage is currently unencrypted.

**Under-18s and consent?**
The pilot targets 16 and up, which matches CHAT's 16 to 30 range and university students. Younger users would need a school-counsellor workflow and parental consent. That's not in this build.

**Are the helpline details right?**
Each entry links to the official page we checked it on (Dec 2026). mindline 1771 is listed as *not* toll-free, because that's what it is. IMH's old helpline isn't listed, because IMH discontinued it when mindline 1771 launched. A test stops any unverified placeholder from shipping.

**Why no wait times in minutes?**
None of these services publish them, so we refuse to invent them. We say how you get through: "straight away, 24/7", or "book online or walk in".

**How is this global if it's built for Singapore?**
Helplines come in per-country packs: Singapore, the US (988), the UK (Samaritans), and a Find A Helpline fallback for everywhere else. The country is guessed from the device's time zone and can be changed. Crisis phrases are grouped by language.

**Isn't sharing my expressions with a counsellor still surveillance?**
You start the call and you choose who to call. Only numbers like smile and head tilt are sent, never video. You can mute, leave or turn the camera off at any time.

**Is face tracking biased?**
Any model can be. That's why we only compare you with yourself, and why your own taps are 60% of the score. It also works with the camera off.

**Isn't "loneliness is a male problem" your pitch?**
No. WHO finds similar rates for men and women. Our point is that stigma stops *everyone* from reaching out, and the pet lowers that barrier.
