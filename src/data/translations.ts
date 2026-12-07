import type { ExamTrack, ExplanationLanguageCode, LanguageCode, LanguageOption } from '../types/edu.ts';

export const LANGUAGES: LanguageOption[] = [
  { code: 'as', name: 'Assamese', nativeName: 'অসমীয়া', scriptLabel: 'Assamese' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', scriptLabel: 'Devanagari' },
  { code: 'bn', name: 'Bangla', nativeName: 'বাংলা', scriptLabel: 'Bengali' },
  { code: 'en', name: 'English', nativeName: 'English', scriptLabel: 'Latin' },
];

export interface ExplanationLanguageOption {
  code: ExplanationLanguageCode;
  name: string;
  nativeName: string;
  shortNative: string;
  scriptLabel: string;
}

export const EXPLANATION_LANGUAGES: ExplanationLanguageOption[] = [
  { code: 'as', name: 'Assamese', nativeName: 'অসমীয়া (Assamese)', shortNative: 'অসমীয়া', scriptLabel: 'Assamese' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी (Hindi)', shortNative: 'हिन्दी', scriptLabel: 'Devanagari' },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা (Bengali)', shortNative: 'বাংলা', scriptLabel: 'Bengali' },
];

export const TRACK_META: Record<
  ExamTrack,
  {
    shortLabel: string;
    fullTitle: string;
    subtitle: string;
    subjectsCount: number;
  }
> = {
  SEBA: {
    shortLabel: 'SEBA',
    fullTitle: 'SEBA & AHSEC (Class I to XII)',
    subtitle: 'Assam Board Class I–X (HSLC) & Class XI–XII Science, Arts, Commerce & MIL',
    subjectsCount: 7,
  },
  CBSE: {
    shortLabel: 'CBSE',
    fullTitle: 'CBSE NCERT (Class I to XII)',
    subtitle: 'Complete NCERT Class I–XII Syllabus, Derivations & 2/3/4 Mark Question Banks',
    subjectsCount: 7,
  },
  JEE: {
    shortLabel: 'JEE',
    fullTitle: 'JEE Main & Advanced',
    subtitle: 'Engineering Entrance Physics, Chemistry & Mathematics (Classes XI–XII & Foundation)',
    subjectsCount: 3,
  },
  NEET: {
    shortLabel: 'NEET',
    fullTitle: 'NEET UG Medical Entrance',
    subtitle: 'Medical Entrance Physics, Chemistry, Botany & Zoology (NCERT XI–XII)',
    subjectsCount: 4,
  },
  UPSC: {
    shortLabel: 'UPSC',
    fullTitle: 'UPSC Civil Services (IAS / IPS)',
    subtitle: 'Prelims GS & CSAT, Mains GS I–IV, Polity, Economy, History & Essay',
    subjectsCount: 6,
  },
  APSC: {
    shortLabel: 'APSC',
    fullTitle: 'APSC CCE (Assam Civil Service)',
    subtitle: 'Assam History & Culture, Prelims GS, CSAT & Mains GS Papers I–V',
    subjectsCount: 6,
  },
  GOVT_JOBS: {
    shortLabel: 'Govt Jobs',
    fullTitle: 'All Government Job Exams Hub (Assam & Central)',
    subtitle: 'ADRE, Assam Police, P&RD, Assam TET, Finance/PWD, SSC, Banking, Railways, Defence & PSU Complete Prep & Mock Tests',
    subjectsCount: 5,
  },
};

export interface UIStrings {
  navSyllabus: string;
  navDoubtSolver: string;
  navClasses: string;
  navBlog: string;
  navPlans: string;
  navAbout: string;
  heroTitle: string;
  heroSubtitle: string;
  startStudying: string;
  openDoubtSolver: string;
  autoTranslateLabel: string;
  mediumLabel: string;
  translateNow: string;
  translating: string;
  syllabusTrackerTitle: string;
  syllabusIndexTitle: string;
  allSubjectsLabel: string;
  selectClassLabel: string;
  startAiClass: string;
  backToIndex: string;
  listenReadAloud: string;
  stopAudio: string;
  notesTab: string;
  wordMeaningsTab: string;
  qa2Marks: string;
  qa3Marks: string;
  qa4Marks: string;
  mcqPractice: string;
  conceptQuestionsTab: string;
  statementQuestionsTab: string;
  generatePracticeSet: string;
  exportPdf: string;
  snapSpeakTitle: string;
  snapSpeakDesc: string;
  liveClassesTitle: string;
  videoClassesTitle: string;
  plansTitle: string;
  signIn: string;
  signOut: string;
  upgradePro: string;
}

export const UI_TRANSLATIONS: Record<LanguageCode, UIStrings> = {
  en: {
    navSyllabus: 'Syllabus',
    navDoubtSolver: 'Doubt Solver',
    navClasses: 'Classes',
    navBlog: 'Blog',
    navPlans: 'Plans',
    navAbout: 'About',
    heroTitle: 'Structured Exam Preparation Across Four Languages',
    heroSubtitle:
      'Explore Classes I to XII, browse every subject and complete chapter Syllabus Index, and click any chapter to start an interactive AI class in Assamese, Hindi, Bangla, or English.',
    startStudying: 'Explore Syllabus',
    openDoubtSolver: 'Snap & Speak Doubt',
    autoTranslateLabel: 'Auto-Translate AI',
    mediumLabel: 'Medium',
    translateNow: 'Translate Notes with AI',
    translating: 'Translating...',
    syllabusTrackerTitle: 'Track, Class & Complete Syllabus Index',
    syllabusIndexTitle: 'Complete Syllabus Index',
    allSubjectsLabel: 'All Subjects',
    selectClassLabel: 'Select Class / Stage',
    startAiClass: 'Start AI Class',
    backToIndex: 'Back to Syllabus Index',
    listenReadAloud: 'Listen / Read Aloud',
    stopAudio: 'Pause / Stop',
    notesTab: 'Concept Notes',
    wordMeaningsTab: 'Word Meanings (শব্দাৰ্থ)',
    qa2Marks: '2 Marks Q&A',
    qa3Marks: '3 Marks Q&A',
    qa4Marks: '4 Marks Q&A',
    mcqPractice: 'MCQs',
    conceptQuestionsTab: 'Concept Q&A',
    statementQuestionsTab: 'Statement Q&A',
    generatePracticeSet: 'Generate Practice Set',
    exportPdf: 'Download PDF',
    snapSpeakTitle: 'Snap & Speak Doubt Solver',
    snapSpeakDesc:
      'Upload a textbook photo or record a voice question to get step-by-step exam-ready solutions.',
    liveClassesTitle: 'Live Classroom & Replays',
    videoClassesTitle: 'AI-Assisted Video Lessons',
    plansTitle: 'Flexible Student Plans',
    signIn: 'Sign In',
    signOut: 'Sign Out',
    upgradePro: 'Upgrade to Pro',
  },
  as: {
    navSyllabus: 'পাঠ্যক্ৰম',
    navDoubtSolver: 'সন্দেহ নিৰসন',
    navClasses: 'শ্ৰেণীসমূহ',
    navBlog: 'ব্লগ / টোকা',
    navPlans: 'প্লেন',
    navAbout: 'আমাৰ বিষয়ে',
    heroTitle: 'চাৰিটা ভাষাত সুসংগঠিত পৰীক্ষা প্ৰস্তুতি',
    heroSubtitle:
      'প্ৰথম শ্ৰেণীৰ পৰা দ্বাদশ শ্ৰেণীলৈ সকলো বিষয়, সম্পূৰ্ণ অধ্যায় সূচীপত্ৰ চাওক আৰু যিকোনো অধ্যায়ত ক্লিক কৰি AI শিক্ষকৰ সৈতে পঢ়া আৰম্ভ কৰক।',
    startStudying: 'পাঠ্যক্ৰম চাওক',
    openDoubtSolver: 'ফটো আৰু কণ্ঠস্বৰ সমাধান',
    autoTranslateLabel: 'স্বয়ংক্ৰিয় অনুবাদ AI',
    mediumLabel: 'মাধ্যম',
    translateNow: 'AI-ৰ দ্বাৰা অনুবাদ কৰক',
    translating: 'অনুবাদ হৈ আছে...',
    syllabusTrackerTitle: 'ট্ৰেক, শ্ৰেণী আৰু সম্পূৰ্ণ সূচীপত্ৰ',
    syllabusIndexTitle: 'সম্পূৰ্ণ পাঠ্যক্ৰম সূচীপত্ৰ',
    allSubjectsLabel: 'সকলো বিষয়',
    selectClassLabel: 'শ্ৰেণী / স্তৰ বাছনি কৰক',
    startAiClass: 'AI শ্ৰেণী আৰম্ভ কৰক',
    backToIndex: 'সূচীপত্ৰলৈ ঘূৰি যাওক',
    listenReadAloud: 'শুনক / পঢ়ি শুনাওক',
    stopAudio: 'বিৰতি / বন্ধ কৰক',
    notesTab: 'মূল ধাৰণা টোকা',
    wordMeaningsTab: 'শব্দাৰ্থ (Word Meanings)',
    qa2Marks: '২ নম্বৰৰ প্ৰশ্নোত্তৰ',
    qa3Marks: '৩ নম্বৰৰ প্ৰশ্নোত্তৰ',
    qa4Marks: '৪ নম্বৰৰ প্ৰশ্নোত্তৰ',
    mcqPractice: 'MCQ অনুশীলন',
    conceptQuestionsTab: 'ধাৰণা-ভিত্তিক প্ৰশ্ন',
    statementQuestionsTab: 'বিবৃতি-ভিত্তিক প্ৰশ্ন',
    generatePracticeSet: 'অনুশীলন চেট বনাওক',
    exportPdf: 'PDF ডাউনলোড কৰক',
    snapSpeakTitle: 'ফটো আৰু কণ্ঠস্বৰ সন্দেহ নিৰসক',
    snapSpeakDesc:
      'কিতাপৰ ফটো আপলোড কৰক বা মুখেৰে প্ৰশ্ন সোধক আৰু পৰীক্ষাৰ উপযোগী সমাধান পাওক।',
    liveClassesTitle: 'লাইভ শ্ৰেণী আৰু ৰিপ্লে',
    videoClassesTitle: 'AI ভিডিঅ’ পাঠদান',
    plansTitle: 'ছাত্ৰ-ছাত্ৰীৰ বাবে প্লেনসমূহ',
    signIn: 'চাইন ইন',
    signOut: 'চাইন আউট',
    upgradePro: 'প্ৰ’ প্লেন লওক',
  },
  hi: {
    navSyllabus: 'पाठ्यक्रम',
    navDoubtSolver: 'संदेह समाधान',
    navClasses: 'कक्षाएं',
    navBlog: 'ब्लॉग / लेख',
    navPlans: 'प्लान्स',
    navAbout: 'हमारे बारे में',
    heroTitle: 'चार भाषाओं में व्यवस्थित परीक्षा तैयारी',
    heroSubtitle:
      'कक्षा I से XII तक सभी विषय और संपूर्ण अध्याय सूची देखें, और किसी भी अध्याय पर क्लिक करके तुरंत इंटरैक्टिव AI क्लास शुरू करें।',
    startStudying: 'पाठ्यक्रम देखें',
    openDoubtSolver: 'फोटो और वॉइस समाधान',
    autoTranslateLabel: 'ऑटो-अनुवाद AI',
    mediumLabel: 'माध्यम',
    translateNow: 'AI से अनुवाद करें',
    translating: 'अनुवाद हो रहा है...',
    syllabusTrackerTitle: 'ट्रैक, कक्षा और संपूर्ण पाठ्यक्रम सूची',
    syllabusIndexTitle: 'संपूर्ण पाठ्यक्रम सूची (Index)',
    allSubjectsLabel: 'सभी विषय',
    selectClassLabel: 'कक्षा / स्तर चुनें',
    startAiClass: 'AI क्लास शुरू करें',
    backToIndex: 'अध्याय सूची पर लौटें',
    listenReadAloud: 'सुनें / बोलकर पढ़ाएं',
    stopAudio: 'रोकें / बंद करें',
    notesTab: 'कॉन्सेप्ट नोट्स',
    wordMeaningsTab: 'शब्दार्थ (Word Meanings)',
    qa2Marks: '2 अंक प्रश्न-उत्तर',
    qa3Marks: '3 अंक प्रश्न-उत्तर',
    qa4Marks: '4 अंक प्रश्न-उत्तर',
    mcqPractice: 'MCQ अभ्यास',
    conceptQuestionsTab: 'अवधारणा प्रश्न',
    statementQuestionsTab: 'कथन-आधारित प्रश्न',
    generatePracticeSet: 'प्रैक्टिस सेट बनाएं',
    exportPdf: 'PDF डाउनलोड करें',
    snapSpeakTitle: 'फोटो और वॉइस डाउट सॉल्वर',
    snapSpeakDesc:
      'पाठ्यपुस्तक की फोटो अपलोड करें या बोलकर प्रश्न पूछें और परीक्षा के लिए सटीक हल पाएं।',
    liveClassesTitle: 'लाइव कक्षाएं और रिकॉर्डिंग',
    videoClassesTitle: 'AI वीडियो लेसन',
    plansTitle: 'छात्र सदस्यता प्लान्स',
    signIn: 'साइन इन',
    signOut: 'साइन आउट',
    upgradePro: 'प्रो में अपग्रेड करें',
  },
  bn: {
    navSyllabus: 'সিলেবাস',
    navDoubtSolver: 'সন্দেহ সমাধান',
    navClasses: 'ক্লাসসমূহ',
    navBlog: 'ব্লগ / প্রবন্ধ',
    navPlans: 'প্ল্যান',
    navAbout: 'আমাদের সম্পর্কে',
    heroTitle: 'চারটি ভাষায় সুসংগঠিত পরীক্ষার প্রস্তুতি',
    heroSubtitle:
      'প্রথম থেকে দ্বাদশ শ্রেণির সমস্ত বিষয় ও সম্পূর্ণ সূচীপত্র দেখুন এবং যেকোনো অধ্যায়ে ক্লিক করে সাথে সাথে AI ক্লাস শুরু করুন।',
    startStudying: 'সিলেবাস দেখুন',
    openDoubtSolver: 'ছবি ও ভয়েস সমাধান',
    autoTranslateLabel: 'অটো-অনুবাদ AI',
    mediumLabel: 'মাধ্যম',
    translateNow: 'AI দিয়ে অনুবাদ করুন',
    translating: 'অনুবাদ হচ্ছে...',
    syllabusTrackerTitle: 'ট্র্যাক, শ্রেণি ও সম্পূর্ণ সূচীপত্র',
    syllabusIndexTitle: 'সম্পূর্ণ সিলেবাস সূচীপত্র',
    allSubjectsLabel: 'সমস্ত বিষয়',
    selectClassLabel: 'শ্রেণি / স্তর নির্বাচন করুন',
    startAiClass: 'AI ক্লাস শুরু করুন',
    backToIndex: 'সূচীপত্রে ফিরে যান',
    listenReadAloud: 'শুনুন / পড়ে শোনান',
    stopAudio: 'বিরতি / বন্ধ করুন',
    notesTab: 'ধারণা ও নোটস',
    wordMeaningsTab: 'শব্দার্থ (Word Meanings)',
    qa2Marks: '২ নম্বরের প্রশ্নোত্তর',
    qa3Marks: '৩ নম্বরের প্রশ্নোত্তর',
    qa4Marks: '৪ নম্বরের প্রশ্নোত্তর',
    mcqPractice: 'MCQ অনুশীলন',
    conceptQuestionsTab: 'ধারণা-ভিত্তিক প্রশ্ন',
    statementQuestionsTab: 'বিবৃতি-ভিত্তিক প্রশ্ন',
    generatePracticeSet: 'প্র্যাকটিস সেট তৈরি করুন',
    exportPdf: 'PDF ডাউনলোড করুন',
    snapSpeakTitle: 'ছবি ও ভয়েস ডাউট সলভার',
    snapSpeakDesc:
      'পাঠ্যবইয়ের ছবি আপলোড করুন বা মুখে প্রশ্ন জিজ্ঞাসা করে ধাপে ধাপে সমাধান পান।',
    liveClassesTitle: 'লাইভ ক্লাস ও রিপ্লে',
    videoClassesTitle: 'AI ভিডিও লেসন',
    plansTitle: 'শিক্ষার্থীদের সাবস্ক্রিপশন প্ল্যান',
    signIn: 'সাইন ইন',
    signOut: 'সাইন আউট',
    upgradePro: 'প্রো প্ল্যান নিন',
  },
};
