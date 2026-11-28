import { useT } from '../store.js';
import { Modal } from '../components.jsx';

// Plain-language terms and privacy policy. A starting text to review with the school and a lawyer.
const SECTIONS = {
  ar: [
    ['من نحن وما الهدف', 'خطوة أداة تعليمية مساعدة لدعم تواصل الطلاب ذوي اضطراب طيف التوحد مع معلماتهم وأهلهم. التطبيق لا يقدّم تشخيصًا طبيًا أو نفسيًا، ولا يحل محل المختصين.'],
    ['البيانات التي نجمعها', 'أسماء المستخدمين، الاسم، رقم الهاتف للطوارئ، معلومات الطفل التي يضيفها الأهل، اختيارات الطالب على لوحة التواصل، الجدول، ملاحظات المعلمة، التقارير، والصور فقط إذا سمحت المدرسة والأهل.'],
    ['كيف نستخدمها', 'لعرضها على المعلمة والأهل المرتبطين بالطفل فقط، ولإعداد التقرير اليومي وتكييف التعليمات. لا نبيع البيانات ولا نستخدمها للإعلانات.'],
    ['الذكاء الاصطناعي', 'عند تفعيله، يُرسل نص الطلب أو التعليمة (بدون كلمات المرور أو أرقام الهواتف) إلى نموذج Claude لإعداد رد قصير أو خطوات مبسطة. المعلمة ترى كل رد ويمكنها تعديله أو إيقاف الميزة.'],
    ['الميكروفون', 'لا يعمل الاستماع إلا بعد أن تضغط المعلمة "ابدأ الاستماع" وتوافق على إذن الميكروفون. يُحفظ النص المكتوب للتعليمة فقط، ولا يُحفظ أي تسجيل صوتي.'],
    ['الكاميرا (فحص الحركة)', 'اختيارية ومتوقفة افتراضيًا، وتعمل فقط بموافقة ولي الأمر وتفعيل المعلمة، مع علامة ظاهرة على الشاشة. تقيس كمية الحركة فقط مقارنة بالمعتاد للطفل نفسه. لا يُسجَّل فيديو ولا تُحفظ صور، ولا يُحلَّل الوجه أو المشاعر، ولا تخرج أي صورة من الجهاز. يُرسل للمعلمة فقط أن الحركة كانت أعلى من المعتاد واختيار الطالب.'],
    ['الحماية من الاختراق', 'كلمات المرور لا تُحفظ أبدًا كنص؛ تُحفظ بصمة مشفرة (PBKDF2 مع ملح عشوائي). يُقفل الحساب مؤقتًا بعد 5 محاولات خاطئة، ويُسجَّل خروج المعلمة وولي الأمر تلقائيًا بعد 20 دقيقة من عدم النشاط. الدخول للمعلمات الجدد يحتاج رمز المدرسة، وربط ولي الأمر يحتاج رمز الطفل. يُعرض سجل آخر عمليات الدخول لكل حساب.'],
    ['مسؤولية المستخدم', 'حافظ على سرية كلمة المرور ورموز الطلاب والمدرسة، ولا تشاركها إلا مع الأشخاص المعنيين. استخدم كلمة مرور قوية خاصة بهذا التطبيق. أبلغ المدرسة فورًا إن اشتبهت بدخول غير مصرح به.'],
    ['صور الأطفال', 'لا تُرفع صور الأطفال إلا بموافقة ولي الأمر وإدارة المدرسة، ويمكن للمعلمة إيقاف مشاركة الصور من الإعدادات في أي وقت.'],
    ['حقوقك', 'يحق لولي الأمر الاطلاع على بيانات طفله وطلب تصحيحها أو حذفها عبر المدرسة.'],
    ['حدود المسؤولية', 'التطبيق نموذج أولي مخصص للعرض في هاكاثون. زر الطوارئ يساعد في الوصول السريع لرقم الأهل وإرسال تنبيه، ولا يغني عن إجراءات الطوارئ الرسمية في المدرسة.'],
  ],
  en: [
    ['Who we are', 'Khutwa (Step) is an assistive learning tool that helps students on the autism spectrum communicate with their teachers and families. It does not provide medical or psychological diagnosis and does not replace specialists.'],
    ['Data we collect', "Usernames, names, an emergency phone number, child information added by parents, the student's board selections, schedules, teacher notes, reports, and photos only when the school and parents allow it."],
    ['How we use it', 'Only to show it to the teacher and the parents linked to the child, to prepare the daily report and to adapt instructions. We never sell data or use it for ads.'],
    ['Artificial intelligence', 'When enabled, the request or instruction text (never passwords or phone numbers) is sent to the Claude model to prepare a short reply or simplified steps. The teacher sees every reply and can edit it or turn the feature off.'],
    ['Microphone', 'Listening starts only after the teacher taps "Start listening" and allows microphone access. Only the written text of the instruction is kept; no audio recording is stored.'],
    ['Camera (movement check-in)', "Optional and off by default; it runs only with parent consent and teacher activation, with a visible on-screen indicator. It measures only the amount of movement compared with the child's own usual level. No video is recorded, no photos are kept, the face and emotions are not analysed, and no image leaves the device. The teacher only receives that movement was higher than usual and the student's choice."],
    ['Protection against hacking', 'Passwords are never stored as text; only a salted PBKDF2 hash is kept. Accounts lock for a while after 5 failed attempts, and teacher and parent sessions sign out after 20 minutes of inactivity. New teachers need the school code and parents need the child code to link. Each account shows its recent sign-ins.'],
    ['Your responsibilities', 'Keep your password and the student and school codes private and share them only with the right people. Use a strong password unique to this app. Tell the school right away if you suspect unauthorized access.'],
    ["Children's photos", "Children's photos are uploaded only with parent and school consent, and the teacher can turn photo sharing off in settings at any time."],
    ['Your rights', "Parents may view their child's data and ask the school to correct or delete it."],
    ['Limits', "This app is a prototype built for a hackathon demo. The emergency button helps reach the parents' number quickly and sends an alert; it does not replace the school's official emergency procedures."],
  ],
};

export default function Terms({ onClose }) {
  const { t, lang } = useT();
  return (
    <Modal onClose={onClose} wide>
      <h2>📜 {t('termsTitle')}</h2>
      <div className="terms">
        {SECTIONS[lang].map(([h, p], i) => (
          <section key={i}>
            <h3>{i + 1}. {h}</h3>
            <p>{p}</p>
          </section>
        ))}
      </div>
      <button className="btn primary block" style={{ marginTop: 14 }} onClick={onClose}>{t('close')}</button>
    </Modal>
  );
}
