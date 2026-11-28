// AI helpers (Claude via the page's `sample` capability) with offline fallbacks.
import { cap } from './cap.js';
import { simplify, iconFor } from './simplifier.js';
import { getState } from './store.js';
import { strategyStats, pickStrategy, DISTRESS, STRATEGIES, STRATEGY_META, stuckSteps, teacherExamples } from './learn.js';

const LANG_NAME = { ar: 'Arabic (simple Modern Standard Arabic)', en: 'English' };
const MAX_WORDS = { 1: 6, 2: 10, 3: 16 };

// The helper answers instead of the teacher: it tells the student what to do right now, in
// tiny concrete steps, and can offer one in-app action (breathing, a break timer, quiet time).
// Actions: breathe | break | quiet | raise_hand | none
const S = (emoji, ar, en) => ({ emoji, text: { ar, en } });
const FALLBACK = {
  happy: ['😊', 'رائع! استمر في عملك.', 'Great! Keep going with your work.', [S('✏️', 'أكمل نشاطك الآن.', 'Finish your activity now.')], 'none'],
  calm: ['🌿', 'أحسنت! أنت هادئ وجاهز.', 'Well done! You are calm and ready.', [S('✏️', 'تابع نشاطك.', 'Continue your activity.')], 'none'],
  sad: ['💛', 'لا بأس أن تشعر بالحزن.', 'It is okay to feel sad.', [S('🌬️', 'خذ 3 أنفاس بطيئة.', 'Take 3 slow breaths.'), S('🧸', 'امسك لعبتك المفضلة.', 'Hold your favorite toy.'), S('🙋', 'ارفع يدك إذا أردت الكلام.', 'Raise your hand if you want to talk.')], 'breathe'],
  angry: ['🌬️', 'لنهدأ معًا الآن.', "Let's calm down together now.", [S('✋', 'توقف واجلس في مكانك.', 'Stop and sit in your place.'), S('🌬️', 'تنفّس ببطء 5 مرات.', 'Breathe slowly 5 times.'), S('✊', 'اضغط يديك ثم أرخهما.', 'Squeeze your hands, then relax them.')], 'breathe'],
  scared: ['🤝', 'أنت في أمان هنا.', 'You are safe here.', [S('🪑', 'ابقَ في مكانك.', 'Stay where you are.'), S('🌬️', 'تنفّس ببطء معي.', 'Breathe slowly with me.'), S('🙋', 'ارفع يدك، المعلمة ستأتي.', 'Raise your hand, the teacher will come.')], 'breathe'],
  anxious: ['🌿', 'لنهدأ خطوة خطوة.', "Let's calm down step by step.", [S('🌬️', 'شهيق 4 ثوانٍ، زفير 4 ثوانٍ.', 'Breathe in 4 seconds, out 4 seconds.'), S('👀', 'انظر إلى جدولك لتعرف ما التالي.', 'Look at your schedule to see what is next.'), S('🎧', 'استخدم سماعاتك إذا أردت.', 'Use your headphones if you want.')], 'breathe'],
  confused: ['🙋', 'لا بأس، لنحاول معًا.', "It's okay, let's try together.", [S('📝', 'افتح "مهمتي" وانظر للخطوة الأولى.', 'Open "My task" and look at step 1.'), S('🙋', 'ارفع يدك لتشرح لك المعلمة.', 'Raise your hand so the teacher can explain.')], 'raise_hand'],
  dontunderstand: ['🙋', 'لا بأس، اسأل مرة أخرى.', "It's okay, ask again.", [S('🙋', 'ارفع يدك.', 'Raise your hand.'), S('👂', 'استمع للمعلمة وهي تشرح.', 'Listen to the teacher explain.')], 'raise_hand'],
  tired: ['🛋️', 'خذ استراحة قصيرة.', 'Take a short break.', [S('🪑', 'اجلس مرتاحًا.', 'Sit comfortably.'), S('💧', 'اشرب قليلًا من الماء.', 'Drink some water.'), S('⏳', 'ارتح 5 دقائق ثم نكمل.', 'Rest 5 minutes, then we continue.')], 'break'],
  break: ['⏸️', 'حسنًا، استراحة 5 دقائق.', 'Okay, a 5-minute break.', [S('🛋️', 'اذهب إلى ركن الهدوء.', 'Go to the calm corner.'), S('⏳', 'شغّل المؤقت وانتظر حتى ينتهي.', 'Start the timer and wait until it ends.'), S('✏️', 'ثم ارجع إلى نشاطك.', 'Then go back to your activity.')], 'break'],
  bathroom: ['🚻', 'حسنًا، استعد للذهاب.', 'Okay, get ready to go.', [S('🙋', 'ارفع يدك.', 'Raise your hand.'), S('🚶', 'امشِ بهدوء مع المعلمة.', 'Walk calmly with the teacher.'), S('🧼', 'اغسل يديك بعد الحمّام.', 'Wash your hands after.')], 'raise_hand'],
  water: ['💧', 'حسنًا، اشرب الماء.', 'Okay, drink some water.', [S('🎒', 'خذ زجاجة الماء من حقيبتك.', 'Take your water bottle from your bag.'), S('💧', 'اشرب ببطء.', 'Drink slowly.'), S('🪑', 'ارجع إلى مكانك.', 'Go back to your seat.')], 'none'],
  hungry: ['🍎', 'وقت الطعام قريب.', 'Food time is coming.', [S('🗓️', 'انظر إلى جدولك: متى وقت الوجبة؟', 'Look at your schedule: when is snack time?'), S('💧', 'اشرب الماء الآن.', 'Drink water now.'), S('🙋', 'ارفع يدك إذا كنت جائعًا جدًا.', 'Raise your hand if you are very hungry.')], 'none'],
  help: ['🙋', 'المساعدة قادمة.', 'Help is coming.', [S('🙋', 'ارفع يدك.', 'Raise your hand.'), S('🪑', 'ابقَ في مكانك وانتظر.', 'Stay in your seat and wait.')], 'raise_hand'],
  noise: ['🎧', 'لنخفف الصوت عليك.', "Let's make it quieter for you.", [S('🎧', 'البس سماعاتك.', 'Put on your headphones.'), S('🤲', 'أو غطِّ أذنيك بيديك.', 'Or cover your ears with your hands.'), S('🌬️', 'تنفّس ببطء.', 'Breathe slowly.')], 'quiet'],
  light: ['💡', 'لنرتح من الضوء.', "Let's rest from the light.", [S('🧢', 'البس قبعتك أو نظارتك.', 'Wear your cap or glasses.'), S('👀', 'انظر إلى الأرض قليلًا.', 'Look at the floor for a bit.'), S('🙋', 'ارفع يدك لتغيّر مكانك.', 'Raise your hand to change seats.')], 'raise_hand'],
  quiet: ['🤫', 'حسنًا، وقت هادئ.', 'Okay, quiet time.', [S('🛋️', 'اذهب إلى ركن الهدوء.', 'Go to the calm corner.'), S('⏳', 'ابقَ هناك 3 دقائق.', 'Stay there 3 minutes.')], 'quiet'],
  teacher: ['👩‍🏫', 'المعلمة ستتكلم معك.', 'The teacher will talk with you.', [S('🙋', 'ارفع يدك.', 'Raise your hand.'), S('🪑', 'انتظر في مكانك.', 'Wait in your seat.')], 'raise_hand'],
  home: ['🏠', 'ستذهب إلى البيت في نهاية اليوم.', 'You will go home at the end of the day.', [S('🗓️', 'انظر إلى جدولك: كم نشاطًا بقي؟', 'Look at your schedule: how many activities are left?'), S('🌬️', 'تنفّس ببطء.', 'Breathe slowly.'), S('✏️', 'أكمل النشاط الحالي.', 'Finish the current activity.')], 'breathe'],
  cantexpress: ['💛', 'لا بأس، أنا معك.', "It's okay, I'm with you.", [S('🌬️', 'تنفّس ببطء 3 مرات.', 'Breathe slowly 3 times.'), S('👉', 'أشر إلى صورة في لوحتك.', 'Point to a picture on your board.')], 'breathe'],
};
export const ACTIONS = ['breathe', 'break', 'quiet', 'raise_hand', 'none'];

function fallbackReply(card) {
  const f = FALLBACK[card.id] || ['💛', 'لنأخذ نفسًا هادئًا.', "Let's take a calm breath.", [S('🌬️', 'تنفّس ببطء 3 مرات.', 'Breathe slowly 3 times.')], 'breathe'];
  return { emoji: f[0], text: { ar: f[1], en: f[2] }, steps: f[3], action: f[4] };
}

const STRATEGY_STEP = {
  breathe: S('🌬️', 'تنفّس ببطء 5 مرات.', 'Breathe slowly 5 times.'),
  break: S('⏸️', 'خذ استراحة 5 دقائق.', 'Take a 5-minute break.'),
  quiet: S('🛋️', 'اذهب إلى ركن الهدوء 3 دقائق.', 'Go to the calm corner for 3 minutes.'),
};
function learnedChoice(card, student, defaultAction) {
  if (!student || !DISTRESS.has(card.id)) return null;
  const stats = strategyStats(getState(), student.id);
  const fallback = STRATEGIES.includes(defaultAction) ? defaultAction : 'breathe';
  const { action, explored } = pickStrategy(stats, fallback);
  const st = stats[action];
  const why = explored
    ? { ar: 'يجرّب التطبيق طريقة أخرى ليتعلّم ما يناسبك أكثر', en: 'Trying another way to learn what suits you best' }
    : st.tried > 0
      ? { ar: `اختاره التطبيق لأنه ساعد ${st.helped} من ${st.tried} مرات`, en: `Chosen because it helped ${st.helped} of ${st.tried} times` }
      : null;
  return { action, stats, why };
}

/** Answers instead of the teacher: what to do now, in tiny steps. Always resolves (AI or fallback). */
export async function aiReply({ card, student, lang }) {
  const sample = await cap('sample');
  const base = fallbackReply(card);
  const learned = learnedChoice(card, student, base.action);
  if (!sample?.json) {
    if (learned && learned.action !== base.action) {
      base.steps = [STRATEGY_STEP[learned.action], ...base.steps.filter((x) => x.emoji !== STRATEGY_STEP[learned.action].emoji)].slice(0, 3);
      base.action = learned.action;
    }
    return { ...base, by: 'auto', ...(learned?.why ? { why: learned.why, learned: true } : {}) };
  }
  const label = card.label?.[lang] || card.label?.ar || card.label?.en || '';
  const level = student?.level || 2;
  const info = student?.info || {};
  const learnedNote = learned
    ? `The app has learned from this child's history which calming strategy works: ${STRATEGIES.map((k) => `${STRATEGY_META[k].en} helped ${learned.stats[k].helped}/${learned.stats[k].tried}`).join('; ')}. Use action "${learned.action}" and make the first step match it.`
    : '';
  const profile = [
    info.calmers && `What helps this child calm down (from parents): ${info.calmers}`,
    info.sensory && `Sensory sensitivities: ${info.sensory}`,
    info.likes && `Things they like: ${info.likes}`,
  ].filter(Boolean).join('\n');
  const prompt = `You are the classroom helper for a student on the autism spectrum (age 6-14). You answer INSTEAD of the teacher.
The student just tapped this picture card: "${label}" (category: ${card.category}).
${profile}
${learnedNote}
Tell the student exactly what to do right now. Write in ${LANG_NAME[lang]}:
- "text": one short calm sentence (max ${MAX_WORDS[level] + 4} words) that FIRST encourages the student for expressing themselves (positive or negative), then names the feeling or need and gives the plan. For pleasant feelings, praise them and encourage them to keep going.
- "steps": 1 to 3 tiny concrete actions, each max ${MAX_WORDS[level]} words, each with one emoji. Use what helps this child when known.
- "action": one in-app helper to offer: "breathe" (guided breathing), "break" (5-minute break timer), "quiet" (3 minutes in the calm corner), "raise_hand" (when an adult must act, e.g. bathroom, help), or "none".
Rules: literal words (no idioms or metaphors); warm; no questions; do NOT say "your message was received" or "I told your teacher"; never promise things only adults decide (going home now, food now) — give a waiting plan instead; no medical advice; safe actions only (no leaving the room alone).
${student?.gender === 'f' && lang === 'ar' ? 'Address the student in the feminine form.' : ''}
Return only JSON: {"emoji":"…","text":"…","steps":[{"emoji":"…","text":"…"}],"action":"…"}`;
  try {
    const r = await sample.json(prompt, { modelTier: 'quick' });
    if (r && typeof r.text === 'string' && r.text.trim()) {
      const one = (e) => (typeof e === 'string' && e ? [...e][0] : '•');
      return {
        emoji: one(r.emoji) || '💛',
        text: r.text.trim().slice(0, 160),
        steps: (Array.isArray(r.steps) ? r.steps : []).filter((x) => x && typeof x.text === 'string' && x.text.trim())
          .slice(0, 3).map((x) => ({ emoji: one(x.emoji), text: x.text.trim().slice(0, 100) })),
        action: learned ? learned.action : ACTIONS.includes(r.action) ? r.action : 'none',
        by: 'ai',
        ...(learned?.why ? { why: learned.why, learned: true } : {}),
      };
    }
  } catch (e) { /* fall back */ }
  if (learned && learned.action !== base.action) {
    base.steps = [STRATEGY_STEP[learned.action], ...base.steps].slice(0, 3);
    base.action = learned.action;
  }
  return { ...base, by: 'auto', ...(learned?.why ? { why: learned.why, learned: true } : {}) };
}

/**
 * Simplify a teacher instruction into short steps for one student profile.
 * @returns {Promise<{steps:{text:string,emoji:string}[], by:'ai'|'rules'}>}
 */
export async function aiSimplify({ text, level = 2, lang = 'ar', style = 'pictures', names = [], useAi = true, studentIds = [] }) {
  const sample = useAi ? await cap('sample') : null;
  const state = getState();
  const examples = teacherExamples(state, { lang, level });
  const stuck = [...new Set(studentIds.flatMap((id) => stuckSteps(state, id)))].slice(0, 5);
  const learnedFrom = { examples: examples.length, stuck: stuck.length };
  if (sample?.json) {
    const exNote = examples.length
      ? `The teacher corrected earlier AI steps like this; follow her style:\n${examples.map((e) => `- AI wrote: ${e.before.join(' | ')}\n  Teacher changed to: ${e.after.join(' | ')}`).join('\n')}`
      : '';
    const stuckNote = stuck.length ? `These students got stuck on steps like: ${stuck.map((x) => `"${x}"`).join(', ')}. Split similar steps into smaller, more concrete ones.` : '';
    const styleNote = {
      pictures: 'Each step will be shown with one picture, so keep the words very concrete.',
      flashcards: 'Each step becomes a flip card (picture on the front, the step on the back): 2-5 words per step.',
      video: 'Each step will be read aloud in an animated sequence: one short spoken sentence per step.',
    }[style] || '';
    const prompt = `Turn a teacher's spoken classroom instruction into short steps for a student on the autism spectrum.
Instruction (may contain filler words or the student's name): """${text.slice(0, 1500)}"""
Write the steps in ${LANG_NAME[lang]}. Language level ${level} of 3 (1 = fewest words). Max ${MAX_WORDS[level]} words per step.
Rules: one action per step, in order; imperative verbs; literal words (no idioms); numbers as digits; drop politeness, names and filler; do not add actions that were not asked; 2-8 steps. ${styleNote}
For each step pick one emoji that shows the action or object.
${exNote}
${stuckNote}
Return only JSON: {"steps":[{"text":"...","emoji":"..."}]}`;
    try {
      const r = await sample.json(prompt, { modelTier: 'default' });
      const steps = (r?.steps || [])
        .filter((s) => s && typeof s.text === 'string' && s.text.trim())
        .slice(0, 10)
        .map((s) => ({ text: s.text.trim(), emoji: typeof s.emoji === 'string' && s.emoji ? [...s.emoji][0] : iconFor(s.text) }));
      if (steps.length) return { steps, by: 'ai', learnedFrom };
    } catch (e) { /* fall back */ }
  }
  // Without AI: if the students struggled before, use a simpler language level.
  const lvl = stuck.length >= 2 ? Math.max(1, level - 1) : level;
  return { steps: simplify(text, { level: lvl, names }).steps, by: 'rules', learnedFrom };
}

/**
 * Morning briefing for the teacher from per-student patterns (already computed, aggregated facts only).
 * @returns {Promise<{items:{name:string,text:string}[], suggestion:string}|null>}
 */
export async function aiBriefing({ facts, lang }) {
  const sample = await cap('sample');
  if (!sample?.json || !facts.length) return null;
  const prompt = `You help a special-education teacher start her day. Below are observed patterns from the last 7 days (counts from a communication app; not diagnoses).
${facts.map((f) => `Student ${f.name}: ${f.items.map((i) => `${i.text} (${i.evidence})`).join('; ')}${f.suggestion ? ` | rule suggestion: ${f.suggestion}` : ''}`).join('\n')}
Write in ${LANG_NAME[lang]}: for up to 3 students, one short, kind, factual sentence each about what to watch for today; then ONE practical suggestion for the class. No diagnoses, no labels, no medical words.
Return only JSON: {"items":[{"name":"...","text":"..."}],"suggestion":"..."}`;
  try {
    const r = await sample.json(prompt, { modelTier: 'default' });
    if (r && Array.isArray(r.items)) return { items: r.items.filter((x) => x?.text).slice(0, 3), suggestion: typeof r.suggestion === 'string' ? r.suggestion : '' };
  } catch (e) { /* fall back */ }
  return null;
}


/* ---------- AI encouragement ----------
 * A short, specific, warm message written by the AI for this exact moment: finishing an activity,
 * finishing a task, expressing a feeling, the morning check-in, or answering "did it help?".
 * Avoids repeating the last messages. Pre-written lines are used ONLY when no AI is available
 * (e.g. the Android app offline).
 */
const RECENT_KEY = (id) => `khutwa-enc-${id}`;
function recentMessages(id) {
  try { return JSON.parse(localStorage.getItem(RECENT_KEY(id)) || '[]'); } catch (e) { return []; }
}
function remember(id, text) {
  try { localStorage.setItem(RECENT_KEY(id), JSON.stringify([...recentMessages(id), text].slice(-6))); } catch (e) { /* ignore */ }
}

function fallbackEncourage(event, lang, f) {
  const ar = lang === 'ar';
  const T = (m, fem, en) => (ar ? (f ? fem : m) : en);
  switch (event.type) {
    case 'activity': return { emoji: '🌟', text: T(`أحسنت! أنهيت ${event.label}.`, `أحسنتِ! أنهيتِ ${event.label}.`, `Well done! You finished ${event.label}.`) };
    case 'task': return { emoji: '🏆', text: T('رائع! أنهيت كل خطوات المهمة.', 'رائع! أنهيتِ كل خطوات المهمة.', 'Great! You finished every step of the task.') };
    case 'checkin': return { emoji: '💛', text: T('شكرًا لأنك أخبرتنا كيف تشعر.', 'شكرًا لأنكِ أخبرتِنا كيف تشعرين.', 'Thank you for telling us how you feel.') };
    case 'feedback': return { emoji: '👍', text: T('شكرًا! هذا يساعدنا لنعرف ما يناسبك.', 'شكرًا! هذا يساعدنا لنعرف ما يناسبكِ.', 'Thank you! This helps us learn what suits you.') };
    default: return { emoji: '💛', text: T('أحسنت!', 'أحسنتِ!', 'Well done!') };
  }
}

/** @returns {Promise<{emoji:string, text:string, by:'ai'|'auto'}>} */
export async function aiEncourage({ student, lang, event }) {
  const f = student?.gender === 'f' && lang === 'ar';
  const sample = await cap('sample');
  if (!sample?.json) return { ...fallbackEncourage(event, lang, f), by: 'auto' };
  const level = student?.level || 2;
  const name = student?.name?.[lang] || student?.name?.ar || '';
  const likes = student?.info?.likes ? `Things this child likes (you may mention one, literally): ${student.info.likes}.` : '';
  const what = {
    activity: `The student just finished the activity "${event.label}" on their visual schedule (${event.done} of ${event.total} done today).${event.next ? ` Next activity: "${event.next}".` : ' That was the last activity of the day.'}`,
    task: `The student just finished all ${event.total} steps of a task from the teacher${event.label ? ` ("${event.label}")` : ''}.`,
    checkin: `In the morning check-in the student chose the feeling "${event.label}" (${event.positive ? 'a pleasant feeling' : 'a difficult feeling'}).`,
    feedback: `The student answered whether a calming strategy ("${event.label}") helped: ${event.value === 'up' ? 'yes, it helped' : 'no, it did not help'}.`,
  }[event.type] || 'The student did something positive.';
  const prompt = `You write ONE short encouraging message to a student on the autism spectrum (age 6-14), shown silently on screen.
${what}
${likes}
Write in ${LANG_NAME[lang]}, max ${MAX_WORDS[level] + 4} words. Use the student's first name "${name}" at most once.
Rules: specific to what just happened; warm and calm, not over-excited; literal words (no idioms, sarcasm or metaphors); no questions; ${event.type === 'checkin' && !event.positive ? 'acknowledge the feeling kindly and praise them for sharing it; do not tell them to feel differently;' : ''} ${event.type === 'feedback' && event.value === 'down' ? 'thank them for being honest and say we will try something else next time;' : ''} never mention grades, punishments or comparisons with other children.
${f ? 'Address the student in the feminine form.' : ''}
Do not repeat or closely copy these recent messages: ${JSON.stringify(recentMessages(student?.id || 'x'))}
Return only JSON: {"emoji":"<one emoji>","text":"<message>"}`;
  try {
    const r = await sample.json(prompt, { modelTier: 'quick', cache: false });
    if (r && typeof r.text === 'string' && r.text.trim()) {
      const text = r.text.trim().slice(0, 160);
      remember(student?.id || 'x', text);
      return { emoji: typeof r.emoji === 'string' && r.emoji ? [...r.emoji][0] : '🌟', text, by: 'ai' };
    }
  } catch (e) { /* fall back */ }
  return { ...fallbackEncourage(event, lang, f), by: 'auto' };
}
