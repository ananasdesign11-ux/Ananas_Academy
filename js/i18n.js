const dict = {
  ar: {
    home: 'الرئيسية', courses: 'الدورات', profile: 'حسابي', login: 'تسجيل الدخول', signup: 'إنشاء حساب', logout: 'تسجيل الخروج',
    heroTitle: 'تعلّم التصميم باحتراف مع أناناس أكاديمي', heroText: 'حصص مسجّلة، اختبارات، واجبات عملية ومجتمع يدعمك خطوة بخطوة.', browse: 'استعرض الدورات',
    lessons: 'الحصص', quizzes: 'الاختبارات', assignments: 'الواجبات', files: 'الملفات', chat: 'الدردشة', codes: 'الأكواد',
    hours: 'ساعة', free: 'مجاني', enroll: 'الاشتراك في الدورة', enterCode: 'أدخل كود الاشتراك', activate: 'تفعيل الكود', enrolled: 'مشترك',
    email: 'البريد الإلكتروني', password: 'كلمة المرور', name: 'الاسم', phone: 'رقم الهاتف', gender: 'الجنس', male: 'ذكر', female: 'أنثى',
    google: 'المتابعة بحساب Google', forgot: 'نسيت كلمة المرور؟', save: 'حفظ', cancel: 'إلغاء', delete: 'حذف', edit: 'تعديل', add: 'إضافة', close: 'إغلاق', confirm: 'تأكيد',
    loginRequired: 'سجّل الدخول أولاً للمتابعة', noCourses: 'لا توجد دورات حالياً', noItems: 'لا يوجد محتوى بعد', loading: 'جارٍ التحميل…',
    complete: 'إكمال الحصة', completed: 'مكتملة', next: 'التالي', prev: 'السابق', finish: 'إنهاء الاختبار', retry: 'إعادة المحاولة', xp: 'نقطة خبرة',
    send: 'إرسال', typeMsg: 'اكتب رسالتك…', chatLocked: 'الدردشة مغلقة حالياً', upload: 'رفع', submitted: 'تم التسليم', approved: 'تم القبول', pending: 'قيد المراجعة',
    download: 'تحميل', open: 'فتح', progress: 'التقدم', passed: 'نجحت!', failed: 'لم تنجح بعد', error: 'حدث خطأ، حاول مجدداً', theme: 'تبديل المظهر', lang: 'English',
    notEnrolled: 'هذه الدورة للمشتركين فقط. فعّل كود الاشتراك للوصول للمحتوى.', adminMode: 'وضع المشرف', newCourse: 'دورة جديدة', price: 'السعر',
  },
  en: {
    home: 'Home', courses: 'Courses', profile: 'Profile', login: 'Log in', signup: 'Sign up', logout: 'Log out',
    heroTitle: 'Learn design like a pro with Ananas Academy', heroText: 'Recorded lessons, quizzes, hands-on assignments and a community that supports you.', browse: 'Browse courses',
    lessons: 'Lessons', quizzes: 'Quizzes', assignments: 'Assignments', files: 'Files', chat: 'Chat', codes: 'Codes',
    hours: 'h', free: 'Free', enroll: 'Enroll in this course', enterCode: 'Enter your access code', activate: 'Activate code', enrolled: 'Enrolled',
    email: 'Email', password: 'Password', name: 'Name', phone: 'Phone', gender: 'Gender', male: 'Male', female: 'Female',
    google: 'Continue with Google', forgot: 'Forgot password?', save: 'Save', cancel: 'Cancel', delete: 'Delete', edit: 'Edit', add: 'Add', close: 'Close', confirm: 'Confirm',
    loginRequired: 'Please log in to continue', noCourses: 'No courses yet', noItems: 'Nothing here yet', loading: 'Loading…',
    complete: 'Mark complete', completed: 'Completed', next: 'Next', prev: 'Previous', finish: 'Finish quiz', retry: 'Try again', xp: 'XP',
    send: 'Send', typeMsg: 'Type a message…', chatLocked: 'Chat is currently locked', upload: 'Upload', submitted: 'Submitted', approved: 'Approved', pending: 'Pending review',
    download: 'Download', open: 'Open', progress: 'Progress', passed: 'You passed!', failed: 'Not yet', error: 'Something went wrong', theme: 'Toggle theme', lang: 'العربية',
    notEnrolled: 'This course is for enrolled students. Activate your access code to unlock it.', adminMode: 'Admin mode', newCourse: 'New course', price: 'Price',
  },
};
export const getLang = () => (localStorage.getItem('ananas.language') === 'en' ? 'en' : 'ar');
export const t = (k) => dict[getLang()][k] ?? dict.ar[k] ?? k;
/** Pick a bilingual Firestore field: tr(course,'title') → titleAr/titleEn with fallback. */
export function tr(doc, base) {
  const l = getLang() === 'ar' ? 'Ar' : 'En';
  const o = l === 'Ar' ? 'En' : 'Ar';
  return (doc?.[base + l] || doc?.[base + o] || doc?.[base] || '').toString();
}
export function setLang(l) {
  localStorage.setItem('ananas.language', l);
  document.documentElement.lang = l;
  document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr';
}
export const fmtDate = (ts) => {
  const d = ts?.toDate ? ts.toDate() : ts ? new Date(ts) : null;
  return d ? d.toLocaleDateString(getLang() === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
};
