// سجل المواد الدراسية — لإضافة مادة جديدة:
// 1) أنشئ ملف بيانات المادة داخل مجلد data/ مثل: data/economics.js
// 2) أضف <script src="data/economics.js"></script> في index.html
// 3) غيّر status هنا إلى 'ready' وحدّث الاسم والوصف

window.STUDY_HUB_DATA = window.STUDY_HUB_DATA || {};

window.STUDY_HUB_SUBJECTS = [
  {
    id: 'financial-accounting',
    title: 'المحاسبة المالية',
    shortTitle: 'محاسبة مالية',
    subtitle: '10 محاضرات • ملخص ليلة الامتحان • جداول تفاعلية',
    lecturer: 'د. ولاء نصر الدين',
    status: 'ready',
    lectureCount: 10
  },
  {
    id: 'subject-2',
    title: 'المادة الثانية',
    shortTitle: 'المادة 2',
    subtitle: 'جاهزة للإضافة فور رفع المحاضرات',
    status: 'upcoming',
    expectedFile: 'data/subject-2.js'
  },
  {
    id: 'subject-3',
    title: 'المادة الثالثة',
    shortTitle: 'المادة 3',
    subtitle: 'جاهزة للإضافة فور رفع المحاضرات',
    status: 'upcoming',
    expectedFile: 'data/subject-3.js'
  },
  {
    id: 'subject-4',
    title: 'المادة الرابعة',
    shortTitle: 'المادة 4',
    subtitle: 'جاهزة للإضافة فور رفع المحاضرات',
    status: 'upcoming',
    expectedFile: 'data/subject-4.js'
  },
  {
    id: 'subject-5',
    title: 'المادة الخامسة',
    shortTitle: 'المادة 5',
    subtitle: 'جاهزة للإضافة فور رفع المحاضرات',
    status: 'upcoming',
    expectedFile: 'data/subject-5.js'
  }
];
