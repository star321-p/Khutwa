// Rule-based instruction simplifier (Arabic + English). Runs fully offline.
// Turns one long instruction into short, literal, single-action steps.
// The teacher always reviews/edits the result before sending.

const EN_NUM = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50,
};
const EN_ORD = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, last: 'last' };
const AR_NUM = {
  'واحد': 1, 'واحدة': 1, 'اثنين': 2, 'اثنان': 2, 'ثلاثة': 3, 'ثلاث': 3, 'أربعة': 4, 'أربع': 4, 'خمسة': 5, 'خمس': 5,
  'ستة': 6, 'ست': 6, 'سبعة': 7, 'سبع': 7, 'ثمانية': 8, 'ثمان': 8, 'تسعة': 9, 'تسع': 9, 'عشرة': 10, 'عشر': 10,
  'عشرين': 20, 'عشرون': 20, 'ثلاثين': 30,
};
const AR_ORD = {
  'الأول': 1, 'الأولى': 1, 'الاول': 1, 'الاولى': 1, 'الثاني': 2, 'الثانية': 2, 'الثالث': 3, 'الثالثة': 3,
  'الرابع': 4, 'الرابعة': 4, 'الخامس': 5, 'الخامسة': 5, 'السادس': 6, 'السادسة': 6, 'السابع': 7, 'السابعة': 7,
  'الثامن': 8, 'الثامنة': 8, 'التاسع': 9, 'التاسعة': 9, 'العاشر': 10, 'العاشرة': 10,
};
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

const FIGURATIVE_EN = [
  [/\bhop to it\b:?/gi, ''], [/\bin a jiffy\b/gi, 'now'], [/\bin a second\b/gi, 'now'],
  [/\bzip (your|those) lips\b/gi, 'be quiet'], [/\bkeep an eye on\b/gi, 'watch'],
  [/\bgive me a hand\b/gi, 'help me'], [/\bhold your horses\b/gi, 'wait'], [/\bpiece of cake\b/gi, 'easy'],
  [/\bput on your thinking cap\b/gi, 'think'], [/\beyes on me\b/gi, 'look at me'], [/\bbreak a leg\b/gi, 'good luck'],
  [/\bin no time\b/gi, 'quickly'], [/\bcall it a day\b/gi, 'stop'], [/\blet'?s wrap (it )?up\b/gi, 'finish'],
  [/\bget the ball rolling\b/gi, 'start'], [/\bgo ahead and\b/gi, ''], [/\bmake sure (that )?you\b/gi, ''],
];
const FIGURATIVE_AR = [
  [/على طول/g, 'الآن'], [/بسرعة البرق/g, 'بسرعة'], [/عيونك عليّ|عيونك علي/g, 'انظر إليّ'],
  [/خلّيك|خليك/g, 'ابقَ'], [/افتح عينيك جيدًا/g, 'انظر جيدًا'], [/حط بالك|انتبه منيح/g, 'انتبه'],
];

const POLITE_EN = /\b(please|kindly|could you|can you|would you|will you|i want you to|i'd like you to|i need you to|you need to|you should|you have to|you must|you will|now|okay|ok|alright|everyone|everybody|class|guys|first(ly)?|finally|lastly|also)\b[,:]?\s*/gi;
const POLITE_AR = /(من فضلك|لو سمحت|رجاءً|رجاء|أرجو أن|أرجو منك أن|أريد منك أن|بدي ياك|بدي منك|يجب أن|عليك أن|أولًا|أولا|أخيرًا|أخيرا|الآن|طيب|يلا|هيا|يا شباب|يا جماعة|جميعًا|كلكم)[،,:]?\s*/g;

const SPLIT_EN = /\s*(?:[.;:!?\n]+|,\s*(?:and\s+)?(?:then\s+)?|\band then\b|\bthen\b|\bafter that\b|\bafterwards\b|\bnext\b|\band\s+(?=(?:open|read|write|close|go|put|take|sit|stand|look|listen|draw|color|colour|cut|glue|wash|pick|find|bring|give|answer|choose|circle|get|turn|raise|line|clean|tidy|walk|come|wait|hold|show|check|count|copy|match|say|point)\b))\s*/i;
const SPLIT_AR = /\s*(?:[.;:!؟?\n،,]+|\sثم\s|\sوبعد ذلك\s|\sبعد ذلك\s|\sوبعدين\s|\sبعدين\s|\sوبعدها\s|\sبعدها\s|\sو(?=[اأإ](?!ل)\S{2,}))\s*/;

export function detectLang(text) {
  return /[؀-ۿ]/.test(text) ? 'ar' : 'en';
}

function arToLatinDigits(s) {
  return s.replace(/[٠-٩]/g, (d) => AR_DIGITS.indexOf(d));
}

function numberWordsEn(s) {
  s = s.replace(/\b(question|exercise|problem|line|page|number|step|row|item)\s+(\w+)\b/gi, (m, n, w) => {
    const v = EN_NUM[w.toLowerCase()];
    return v ? `${n} ${v}` : m;
  });
  s = s.replace(/\bthe\s+(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|last)\s+(question|exercise|problem|line|page|step|row|item|word|sentence)\b/gi,
    (m, o, n) => (EN_ORD[o.toLowerCase()] === 'last' ? `the last ${n}` : `${n} ${EN_ORD[o.toLowerCase()]}`));
  s = s.replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty)\b/gi, (w) => EN_NUM[w.toLowerCase()]);
  return s;
}

function numberWordsAr(s) {
  s = arToLatinDigits(s);
  s = s.replace(/(السؤال|سؤال|التمرين|تمرين|الصفحة|صفحة|السطر|سطر|الخطوة|المسألة|الفقرة)\s+(?:رقم\s+)?([^\s،,.؟!]+)/g, (m, n, w) => {
    const v = AR_NUM[w] ?? AR_ORD[w];
    return v ? `${n} ${v}` : m.replace(/\s+رقم\s+/, ' ');
  });
  return s;
}

function figurative(s, lang) {
  for (const [re, rep] of lang === 'ar' ? FIGURATIVE_AR : FIGURATIVE_EN) s = s.replace(re, rep);
  return s;
}

// Split "open your book to page 10" into "open your book" + "go to page 10"
function splitPageEn(clause) {
  const m = clause.match(/^(.*?)\s+(?:to|at|on)\s+page\s+(\d+)\s*(.*)$/i);
  if (m && m[1].split(' ').length >= 2) {
    const out = [m[1], `go to page ${m[2]}`];
    if (m[3]) out.push(m[3]);
    return out;
  }
  return [clause];
}
function splitPageAr(clause) {
  const m = clause.match(/^(.*?)\s+(?:على|إلى|الى|في)\s+(?:ال)?صفحة\s+(\d+)\s*(.*)$/);
  if (m && m[1].split(' ').length >= 2) {
    const out = [m[1], `اذهب إلى صفحة ${m[2]}`];
    if (m[3]) out.push(m[3]);
    return out;
  }
  return [clause];
}

function shortenEn(s, level) {
  if (level <= 2 && s.split(/\s+/).length > 3) {
    // drop trailing location / manner phrases ("in your notebook", "very carefully")
    s = s.replace(/\s+(in|into|inside|on|onto)\s+(your|the|a|an)\s+\w+(\s+\w+)?$/i, '');
    s = s.replace(/\s+(very\s+)?(carefully|quietly|nicely|neatly|slowly|quickly)$/i, '');
  }
  if (level === 1) {
    s = s.replace(/\b(your|the|a|an|my|some|all of|all)\s+/gi, '');
    const words = s.split(/\s+/);
    if (words.length > 5) s = words.slice(0, 5).join(' ');
  }
  return s;
}
function shortenAr(s, level) {
  if (level <= 2 && s.split(/\s+/).length > 3) {
    s = s.replace(/\s+(في|داخل|على)\s+(دفتر|الدفتر|كراسة|الكراسة|ورقة|الورقة)\S*(\s+\S+)?$/, '');
    s = s.replace(/\s+(بهدوء|بعناية|بسرعة|بشكل جميل|بترتيب|ببطء)$/, '');
  }
  if (level === 1) {
    const words = s.split(/\s+/);
    if (words.length > 4) s = words.slice(0, 4).join(' ');
  }
  return s;
}

// Map step text -> a picture symbol
const ICONS = [
  [/\b(open)\b|افتح/i, '📖'], [/\b(close)\b|أغلق|اغلق|سكّر|سكر/i, '📕'], [/\bpage\b|صفحة/i, '📄'],
  [/\b(read)\b|اقرأ|إقرأ|اقرا/i, '👀'], [/\b(write|answer|copy)\b|اكتب|أجب|اجب|انسخ/i, '✏️'],
  [/\b(draw|colou?r)\b|ارسم|لوّن|لون/i, '🖍️'], [/\b(cut)\b|قص/i, '✂️'], [/\b(glue|stick)\b|الصق/i, '🧴'],
  [/\b(sit)\b|اجلس/i, '🪑'], [/\b(stand|line up)\b|قف|اصطف/i, '🧍'], [/\b(listen)\b|استمع|اسمع/i, '👂'],
  [/\b(look|watch)\b|انظر|شوف/i, '👀'], [/\b(wash)\b|اغسل/i, '🧼'], [/\b(bag|backpack)\b|حقيبة|الشنطة|شنطة/i, '🎒'],
  [/\b(coat|jacket)\b|معطف|جاكيت/i, '🧥'], [/\b(shoes?)\b|حذاء/i, '👟'], [/\b(eat|lunch|snack)\b|كل|تناول|طعام|سندويشة/i, '🥪'],
  [/\b(drink|water)\b|اشرب|ماء/i, '💧'], [/\b(count|numbers?|math)\b|عد|العد|أرقام|حساب/i, '🔢'],
  [/\b(clean|tidy|put away)\b|رتّب|رتب|نظّف|نظف/i, '🧹'], [/\b(raise your hand|raise)\b|ارفع/i, '🙋'],
  [/\b(wait)\b|انتظر/i, '⏳'], [/\b(quiet)\b|هدوء|اهدأ/i, '🤫'], [/\b(go|walk)\b|اذهب|امش|روح/i, '🚶'],
  [/\b(take|get|bring|pick)\b|خذ|احضر|أحضر|هات/i, '🤲'], [/\b(give|hand)\b|أعط|اعط/i, '🤝'],
  [/\b(choose|circle|point|match)\b|اختر|ضع دائرة|أشر|طابق/i, '👉'], [/\b(say|tell|talk)\b|قل|تكلم|احك/i, '🗣️'],
  [/\b(put|place)\b|ضع|حط/i, '📥'], [/\b(book)\b|كتاب/i, '📖'], [/\b(notebook)\b|دفتر/i, '📓'],
  [/\b(pencil|pen)\b|قلم/i, '✏️'], [/\b(computer|tablet)\b|حاسوب|كمبيوتر|تابلت/i, '💻'],
];
export function iconFor(text) {
  for (const [re, ic] of ICONS) if (re.test(text)) return ic;
  return '⭐';
}

function finish(s, lang) {
  s = s.replace(/\s+/g, ' ').replace(/^[\s,،.\-–]+|[\s,،.\-–]+$/g, '').trim();
  if (!s) return '';
  if (lang === 'en') s = s.charAt(0).toUpperCase() + s.slice(1);
  return s + '.';
}

/**
 * @param {string} text  original instruction
 * @param {{level?:1|2|3, names?:string[]}} opts
 * @returns {{lang:'ar'|'en', steps:{text:string, emoji:string}[]}}
 */
export function simplify(text, { level = 2, names = [] } = {}) {
  const lang = detectLang(text);
  let s = ' ' + text.replace(/\s+/g, ' ').trim() + ' ';

  // remove vocative name at the start ("Ahmed, ..." / "يا أحمد، ...")
  for (const n of names.filter(Boolean)) {
    const esc = n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    s = s.replace(new RegExp(`^\\s*(يا\\s+)?${esc}\\s*[،,:!]?\\s*`, 'i'), ' ');
  }
  s = s.replace(/^\s*يا\s+\S+\s*[،,]\s*/, ' ');

  s = figurative(s, lang);
  s = lang === 'ar' ? numberWordsAr(s) : numberWordsEn(s);
  s = s.replace(lang === 'ar' ? POLITE_AR : POLITE_EN, '');

  let clauses = s.split(lang === 'ar' ? SPLIT_AR : SPLIT_EN).map((c) => (c || '').trim()).filter((c) => c && c.length > 1);
  // strip leading conjunctions left behind
  clauses = clauses.map((c) => {
    if (lang === 'en') return c.replace(/^(and|so|but|then)\s+/i, '');
    c = c.replace(/^(ثم|بعدين|بعد ذلك|وبعد ذلك|وبعدين|بعدها)\s+/, '').replace(/^(و|ف)(?=[اأإ](?!ل))/, '');
    // "تغسل يديك" (after "I want you to") -> imperative "اغسل يديك"
    return c.replace(/^ت(?=\S{2,})/, 'ا');
  });
  clauses = clauses.flatMap((c) => (lang === 'ar' ? splitPageAr(c) : splitPageEn(c)));

  const steps = clauses
    .map((c) => (lang === 'ar' ? shortenAr(c, level) : shortenEn(c, level)))
    .map((c) => finish(c, lang))
    .filter(Boolean)
    .map((t) => ({ text: t, emoji: iconFor(t) }));

  return { lang, steps };
}

export const EXAMPLES = {
  en: 'Ahmed, please open your Arabic book to page ten, read the first question, and then write your answer in your notebook.',
  ar: 'يا أحمد، من فضلك افتح كتاب اللغة العربية على الصفحة عشرة، ثم اقرأ السؤال الأول واكتب إجابتك في الدفتر.',
};
