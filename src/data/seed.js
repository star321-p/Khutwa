// Default symbol library, schedule activities and demo data.
// Every label is bilingual: { ar, en }.

export const CATEGORIES = {
  feeling: { ar: 'مشاعري', en: 'My feelings', color: 'var(--c-feeling)' },
  need: { ar: 'أحتاج', en: 'I need', color: 'var(--c-need)' },
  sensory: { ar: 'حولي', en: 'Around me', color: 'var(--c-sensory)' },
  talk: { ar: 'أريد', en: 'I want', color: 'var(--c-talk)' },
};

const c = (id, category, emoji, ar, en, arF) => ({ id, category, emoji, label: arF ? { ar, en, arF } : { ar, en } });

export const DEFAULT_CARDS = [
  // Emotions
  c('happy', 'feeling', '😊', 'أنا سعيد', 'I am happy', 'أنا سعيدة'),
  c('sad', 'feeling', '😢', 'أنا حزين', 'I am sad', 'أنا حزينة'),
  c('angry', 'feeling', '😠', 'أنا غاضب', 'I am angry', 'أنا غاضبة'),
  c('scared', 'feeling', '😨', 'أنا خائف', 'I am scared', 'أنا خائفة'),
  c('anxious', 'feeling', '😟', 'أشعر بالقلق', 'I feel anxious'),
  c('calm', 'feeling', '😌', 'أشعر بالهدوء', 'I feel calm'),
  c('confused', 'feeling', '😕', 'أشعر بالحيرة', 'I feel confused'),
  c('dontunderstand', 'feeling', '❓', 'لا أفهم', 'I do not understand'),
  // Needs
  c('tired', 'need', '🥱', 'أنا متعب', 'I am tired', 'أنا متعبة'),
  c('break', 'need', '⏸️', 'أحتاج استراحة', 'I need a break'),
  c('bathroom', 'need', '🚻', 'أحتاج الحمّام', 'I need the bathroom'),
  c('water', 'need', '💧', 'أحتاج ماء', 'I need water'),
  c('hungry', 'need', '🍎', 'أنا جائع', 'I am hungry', 'أنا جائعة'),
  c('help', 'need', '🙋', 'أحتاج مساعدة', 'I need help'),
  // Sensory
  c('noise', 'sensory', '🔊', 'الصوت عالٍ جدًا', 'The noise is too loud'),
  c('light', 'sensory', '💡', 'الضوء يزعجني', 'The light is bothering me'),
  c('quiet', 'sensory', '🤫', 'أحتاج هدوء', 'I need some quiet'),
  // Wants
  c('teacher', 'talk', '👩‍🏫', 'أريد التحدث مع معلمتي', 'I want to talk to my teacher'),
  c('home', 'talk', '🏠', 'أريد الذهاب إلى البيت', 'I want to go home'),
  c('cantexpress', 'talk', '💭', 'لا أستطيع أن أعبّر عمّا أشعر', 'I cannot express what I feel'),
];

const a = (id, emoji, ar, en, time = '') => ({ id, emoji, label: { ar, en }, time });

export const ACTIVITY_LIBRARY = [
  a('arrive', '🏫', 'الوصول إلى المدرسة', 'Arriving at school'),
  a('greet', '👋', 'تحية المعلمة', 'Greeting the teacher'),
  a('circle', '⭕', 'حلقة الصباح', 'Morning circle'),
  a('arabic', '📖', 'حصة اللغة العربية', 'Arabic class'),
  a('math', '🔢', 'الرياضيات', 'Mathematics'),
  a('breaktime', '🧸', 'وقت الاستراحة', 'Break time'),
  a('snack', '🥪', 'وجبة خفيفة / غداء', 'Snack or lunch'),
  a('pe', '⚽', 'نشاط رياضي', 'Physical activity'),
  a('art', '🎨', 'نشاط فني', 'Art activity'),
  a('home', '🚌', 'العودة إلى البيت', 'Going home'),
  a('music', '🎵', 'موسيقى', 'Music'),
  a('english', '🔤', 'اللغة الإنجليزية', 'English class'),
  a('science', '🔬', 'العلوم', 'Science'),
  a('story', '📚', 'وقت القصة', 'Story time'),
  a('sensoryroom', '🛋️', 'غرفة الهدوء', 'Calm room'),
  a('garden', '🌱', 'الحديقة', 'Garden'),
  a('computer', '💻', 'الحاسوب', 'Computer'),
  a('assembly', '🧑‍🤝‍🧑', 'الطابور الصباحي', 'Assembly'),
];

const times = ['7:45', '8:00', '8:15', '8:45', '9:30', '10:15', '10:35', '11:00', '11:45', '12:30'];
export const DEFAULT_SCHEDULE_IDS = ['arrive', 'greet', 'circle', 'arabic', 'math', 'breaktime', 'snack', 'pe', 'art', 'home'];
export const defaultScheduleItems = () =>
  DEFAULT_SCHEDULE_IDS.map((id, i) => {
    const act = ACTIVITY_LIBRARY.find((x) => x.id === id);
    return { ...act, uid: `${id}-${i}`, time: times[i], status: 'todo', needHelp: false };
  });

export const QUICK_REPLIES = [
  { emoji: '👍', ar: 'حسنًا، أنا قادمة', en: 'OK, I am coming' },
  { emoji: '✅', ar: 'نعم', en: 'Yes' },
  { emoji: '⏳', ar: 'انتظر قليلًا من فضلك', en: 'Please wait a little' },
  { emoji: '🌬️', ar: 'لنأخذ نفسًا عميقًا معًا', en: "Let's take a deep breath together" },
  { emoji: '🛋️', ar: 'يمكنك الذهاب إلى ركن الهدوء', en: 'You can go to the calm corner' },
  { emoji: '🎧', ar: 'خذ سماعات الأذن', en: 'Take your headphones' },
  { emoji: '💛', ar: 'أحسنت لأنك أخبرتني', en: 'Well done for telling me' },
  { emoji: '❌', ar: 'ليس الآن', en: 'Not now' },
];

export const CALM_STRATEGIES = [
  { id: 'breath', emoji: '🌬️', ar: 'التنفس العميق', en: 'Deep breathing' },
  { id: 'corner', emoji: '🛋️', ar: 'ركن الهدوء', en: 'Calm corner' },
  { id: 'headphones', emoji: '🎧', ar: 'سماعات عازلة للصوت', en: 'Noise-cancelling headphones' },
  { id: 'fidget', emoji: '🧩', ar: 'لعبة حسية', en: 'Fidget / sensory toy' },
  { id: 'walk', emoji: '🚶', ar: 'مشي قصير', en: 'Short walk' },
  { id: 'visual', emoji: '🗓️', ar: 'مراجعة الجدول المصوّر', en: 'Reviewing the visual schedule' },
  { id: 'music', emoji: '🎵', ar: 'موسيقى هادئة', en: 'Calm music' },
  { id: 'water', emoji: '💧', ar: 'شرب الماء', en: 'Drinking water' },
];

export const AVATARS = ['🦁', '🐻', '🐼', '🦊', '🐯', '🐸', '🐵', '🐧', '🦄', '🐙', '🐢', '🦋', '🐳', '🐰', '🚀', '⭐'];

export const ICON_PICKER = [
  '😊', '😢', '😠', '😨', '😟', '😌', '😕', '❓', '🥱', '⏸️', '🚻', '💧', '🍎', '🙋', '🔊', '💡', '🤫',
  '👩‍🏫', '🏠', '💭', '🏫', '👋', '⭕', '📖', '🔢', '🧸', '🥪', '⚽', '🎨', '🚌', '🎵', '🔤', '🔬', '📚',
  '🛋️', '🌱', '💻', '✏️', '📓', '📄', '👀', '✂️', '🧼', '🪑', '🎒', '🧥', '👟', '🧃', '🍌', '🤸', '🧩',
  '🎧', '🌬️', '👍', '✅', '❌', '⏳', '💛', '⭐', '🔁', '📝', '🖍️', '🧮', '🗣️', '👂', '🤝', '🚶', '🛝',
];

export const DEMO_STUDENTS = [
  { id: 's1', name: { ar: 'أحمد', en: 'Ahmed' }, gender: 'm', avatar: '🦁', level: 2, style: 'one', showPictures: true, lang: 'ar' },
  { id: 's2', name: { ar: 'ليان', en: 'Layan' }, gender: 'f', avatar: '🦋', level: 1, style: 'one', showPictures: true, lang: 'ar' },
  { id: 's3', name: { ar: 'يوسف', en: 'Yousef' }, gender: 'm', avatar: '🚀', level: 3, style: 'list', showPictures: true, lang: 'en' },
];
