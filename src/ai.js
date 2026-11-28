// AI helpers (Claude via the page's `sample` capability) with offline fallbacks.
import { cap } from './cap.js';
import { simplify, iconFor } from './simplifier.js';

const LANG_NAME = { ar: 'Arabic (simple Modern Standard Arabic)', en: 'English' };
const MAX_WORDS = { 1: 6, 2: 10, 3: 16 };

// Cards where only an adult can act: the helper must say the teacher was told.
const ADULT_NEEDED = new Set(['help', 'bathroom', 'home', 'teacher', 'cantexpress', 'scared', 'angry', 'hungry', 'water', 'light', 'noise']);

const FALLBACK = {
  happy: ['😊', 'رائع! أنا سعيد لأنك سعيد.', "Great! I'm glad you are happy."],
  sad: ['💛', 'شكرًا لأنك أخبرتنا. معلمتك ستأتي إليك.', 'Thank you for telling us. Your teacher will come.'],
  angry: ['🌬️', 'لنأخذ نفسًا عميقًا. معلمتك عرفت.', "Let's take a deep breath. Your teacher knows."],
  scared: ['🤝', 'أنت في أمان. معلمتك قادمة.', 'You are safe. Your teacher is coming.'],
  anxious: ['🌿', 'تنفّس ببطء معي. أنت بخير.', 'Breathe slowly with me. You are okay.'],
  calm: ['👍', 'أحسنت! أنت هادئ.', 'Well done! You are calm.'],
  confused: ['🙋', 'لا بأس. معلمتك ستشرح لك.', 'It is okay. Your teacher will explain.'],
  dontunderstand: ['🙋', 'لا بأس. معلمتك ستشرح لك مرة أخرى.', 'It is okay. Your teacher will explain again.'],
  tired: ['🛋️', 'يمكنك أن ترتاح قليلًا. أخبرت معلمتك.', 'You can rest a little. I told your teacher.'],
  break: ['⏸️', 'أخبرت معلمتك أنك تحتاج استراحة.', 'I told your teacher you need a break.'],
  bathroom: ['🚻', 'أخبرت معلمتك. انتظر قليلًا.', 'I told your teacher. Wait a little.'],
  water: ['💧', 'أخبرت معلمتك أنك تحتاج ماء.', 'I told your teacher you need water.'],
  hungry: ['🍎', 'أخبرت معلمتك أنك جائع.', 'I told your teacher you are hungry.'],
  help: ['🙋', 'معلمتك قادمة لمساعدتك.', 'Your teacher is coming to help you.'],
  noise: ['🎧', 'أخبرت معلمتك. يمكنك استخدام السماعات.', 'I told your teacher. You can use headphones.'],
  light: ['💡', 'أخبرت معلمتك عن الضوء.', 'I told your teacher about the light.'],
  quiet: ['🤫', 'يمكنك الذهاب إلى ركن الهدوء.', 'You can go to the calm corner.'],
  teacher: ['👩‍🏫', 'أخبرت معلمتك. ستأتي إليك.', 'I told your teacher. She will come.'],
  home: ['🏠', 'أخبرت معلمتك. ستتحدث معك.', 'I told your teacher. She will talk with you.'],
  cantexpress: ['💛', 'لا بأس. معلمتك قادمة لتساعدك.', 'It is okay. Your teacher is coming to help.'],
};

function fallbackReply(card, lang) {
  const f = FALLBACK[card.id] || ['💛', 'شكرًا لأنك أخبرتني. أخبرت معلمتك.', 'Thank you for telling me. I told your teacher.'];
  return { emoji: f[0], text: { ar: f[1], en: f[2] } };
}

/** Short, literal, kind reply to a board tap. Always resolves (AI or fallback). */
export async function aiReply({ card, student, lang }) {
  const sample = await cap('sample');
  if (!sample?.json) return { ...fallbackReply(card, lang), by: 'auto' };
  const label = card.label?.[lang] || card.label?.ar || card.label?.en || '';
  const level = student?.level || 2;
  const prompt = `You are a calm classroom helper for a student on the autism spectrum (age 6-14).
The student just tapped a picture card on a communication board: "${label}" (category: ${card.category}).
Their teacher has already been notified automatically.
Write ONE reply to the student in ${LANG_NAME[lang]}, at most ${MAX_WORDS[level]} words.
Rules: literal words only (no idioms, no sarcasm, no metaphors); warm and calm; no questions; never promise anything an adult must decide (going home, food, leaving the room) — instead say the teacher was told; never give medical advice; ${ADULT_NEEDED.has(card.id) ? 'say that the teacher was told / is coming.' : 'praise them for telling us.'}
${student?.gender === 'f' && lang === 'ar' ? 'Address the student in the feminine form.' : ''}
Return only JSON: {"emoji": "<one calm emoji>", "text": "<reply>"}`;
  try {
    const r = await sample.json(prompt, { modelTier: 'quick' });
    if (r && typeof r.text === 'string' && r.text.trim()) {
      return { emoji: typeof r.emoji === 'string' ? [...r.emoji][0] || '💛' : '💛', text: r.text.trim().slice(0, 140), by: 'ai' };
    }
  } catch (e) { /* fall back */ }
  return { ...fallbackReply(card, lang), by: 'auto' };
}

/**
 * Simplify a teacher instruction into short steps for one student profile.
 * @returns {Promise<{steps:{text:string,emoji:string}[], by:'ai'|'rules'}>}
 */
export async function aiSimplify({ text, level = 2, lang = 'ar', style = 'pictures', names = [], useAi = true }) {
  const sample = useAi ? await cap('sample') : null;
  if (sample?.json) {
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
Return only JSON: {"steps":[{"text":"...","emoji":"..."}]}`;
    try {
      const r = await sample.json(prompt, { modelTier: 'default' });
      const steps = (r?.steps || [])
        .filter((s) => s && typeof s.text === 'string' && s.text.trim())
        .slice(0, 10)
        .map((s) => ({ text: s.text.trim(), emoji: typeof s.emoji === 'string' && s.emoji ? [...s.emoji][0] : iconFor(s.text) }));
      if (steps.length) return { steps, by: 'ai' };
    } catch (e) { /* fall back */ }
  }
  return { steps: simplify(text, { level, names }).steps, by: 'rules' };
}
