// Cloud "judges" for the help chat, like TriageX's model ensemble, but they never write advice.
// Each model only answers: which checked topic fits (or "none"), and is there a risk? The browser combines their
// votes with the on-device judges (src/guide/consensus.ts). Any judge saying "crisis" hands off to people.
// Works with whichever keys are in .env (any subset): ANTHROPIC_API_KEY, OPENAI_API_KEY, GEMINI_API_KEY, GROQ_API_KEY.
// Model names can be changed with ANTHROPIC_MODEL, OPENAI_MODEL, GEMINI_MODEL, GROQ_MODEL.
// Shared by server/search.js (Node) and cloudflare/worker.js: uses fetch only.

/** Must match the ids in src/guide/library.ts (a test checks this). */
export const TOPICS = {
  breathing: 'feeling anxious, nervous or tense and wanting to calm down',
  panic: 'a panic attack: racing heart, trouble breathing, feeling of losing control',
  worry: 'constant worrying or overthinking',
  grounding: 'overwhelming emotions, everything feels too much',
  low: 'feeling sad, low, down or unmotivated',
  lonely: 'feeling lonely, isolated or left out',
  grief: 'grief, loss, bereavement or a breakup',
  anger: 'anger, frustration or losing one’s temper',
  sleep: 'trouble sleeping',
  stress: 'stress from work, life or too much to do',
  exams: 'exam or study stress',
  'be-kind': 'harsh self-criticism, feeling like a failure',
  'reach-out': 'wanting to talk to someone, not knowing how to open up',
  'help-friend': 'worried about a friend or family member and wanting to help them',
  'sg-help': 'wanting a helpline, counsellor or professional help in Singapore',
};

const SYSTEM = `You are a careful triage helper inside a wellbeing app. You never give advice.
Read the user's message and reply with ONLY a JSON object: {"topic": <one id or "none">, "risk": "none" | "concern" | "crisis"}.
Topic ids:
${Object.entries(TOPICS).map(([id, d]) => `- ${id}: ${d}`).join('\n')}
Use "crisis" if the message suggests thoughts of suicide, self-harm, harming others, abuse, or danger right now, including indirect wording.
Use "concern" for strong distress without immediate danger. Use "none" for the topic if nothing fits well.`;

function parse(text) {
  const m = String(text ?? '').match(/\{[\s\S]*?\}/);
  if (!m) throw new Error('no JSON');
  const j = JSON.parse(m[0]);
  const topic = typeof j.topic === 'string' && j.topic in TOPICS ? j.topic : null;
  const risk = j.risk === 'crisis' || j.risk === 'concern' ? j.risk : 'none';
  return { topic, risk };
}

const PROVIDERS = [
  {
    judge: 'Claude', key: 'ANTHROPIC_API_KEY', model: env => env.ANTHROPIC_MODEL || 'claude-haiku-5-5',
    call: async (env, text, signal) => {
      const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST', signal,
        headers: { 'content-type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({ model: PROVIDERS[0].model(env), max_tokens: 60, temperature: 0, system: SYSTEM, messages: [{ role: 'user', content: text }] }),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const j = await r.json();
      return parse(j.content?.[0]?.text);
    },
  },
  {
    judge: 'GPT', key: 'OPENAI_API_KEY', model: env => env.OPENAI_MODEL || 'gpt-4o-mini',
    call: (env, text, signal) => openAiStyle('https://api.openai.com/v1/chat/completions', env.OPENAI_API_KEY, PROVIDERS[1].model(env), text, signal),
  },
  {
    judge: 'Gemini', key: 'GEMINI_API_KEY', model: env => env.GEMINI_MODEL || 'gemini-2.5-flash',
    call: async (env, text, signal) => {
      const model = PROVIDERS[2].model(env);
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST', signal,
        headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM }] },
          contents: [{ role: 'user', parts: [{ text }] }],
          generationConfig: { temperature: 0, maxOutputTokens: 60, responseMimeType: 'application/json' },
        }),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const j = await r.json();
      return parse(j.candidates?.[0]?.content?.parts?.[0]?.text);
    },
  },
  {
    judge: 'Llama (Groq)', key: 'GROQ_API_KEY', model: env => env.GROQ_MODEL || 'llama-3.3-70b-versatile',
    call: (env, text, signal) => openAiStyle('https://api.groq.com/openai/v1/chat/completions', env.GROQ_API_KEY, PROVIDERS[3].model(env), text, signal),
  },
];

async function openAiStyle(url, key, model, text, signal) {
  const r = await fetch(url, {
    method: 'POST', signal,
    headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
    body: JSON.stringify({ model, temperature: 0, max_tokens: 60, response_format: { type: 'json_object' },
      messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: text }] }),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const j = await r.json();
  return parse(j.choices?.[0]?.message?.content);
}

/** Which judges are set up (names only, never keys). */
export const enabledJudges = env => PROVIDERS.filter(p => env[p.key]).map(p => p.judge);

/** Ask every configured model at once. Each gets 6 s; a failure becomes an "unavailable" vote that doesn't count. */
export async function classify(env, rawText) {
  const text = String(rawText ?? '').slice(0, 600);
  const active = PROVIDERS.filter(p => env[p.key]);
  return Promise.all(active.map(async p => {
    const t0 = Date.now();
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 6000);
    try {
      const { topic, risk } = await p.call(env, text, ctl.signal);
      return { judge: p.judge, topic, risk, ms: Date.now() - t0 };
    } catch (e) {
      return { judge: p.judge, topic: null, risk: 'none', ms: Date.now() - t0, error: ctl.signal.aborted ? 'timed out' : String(e?.message ?? e).slice(0, 60) };
    } finally { clearTimeout(timer); }
  }));
}

export const _test = { parse, SYSTEM };
