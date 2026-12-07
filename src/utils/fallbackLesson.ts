import { LANGUAGES } from '../data/translations.ts';
import type {
  AITeachingLesson,
  AITeachingQA,
  AnswerLogicBreakdown,
  ExamTrack,
  LanguageCode,
  MathSolutionSteps,
} from '../types/edu.ts';
import {
  isEnglishOrAssameseMilSubject,
  isEnglishSubjectOnly,
  isMathSubject,
} from './subjectPolicy.ts';
import { sanitizeTeachingLesson } from './lessonSanitizer.ts';
import { buildLetterToGodFallbackLesson, isLetterToGodChapter } from './letterToGodData.ts';

export interface FallbackLessonInput {
  chapterId: string;
  chapterTitle: string;
  briefOverview?: string;
  subtopics?: string[];
  track: ExamTrack;
  classLabel: string;
  subjectName: string;
  language: LanguageCode;
  author?: string;
  pageNumber?: number;
  textbookTitle?: string;
}

export type SubjectDomain =
  | 'math'
  | 'science'
  | 'social'
  | 'language'
  | 'vocational'
  | 'competitive';

export function detectSubjectDomain(
  subjectName: string,
  chapterId: string,
  track: ExamTrack
): SubjectDomain {
  const s = `${subjectName} ${chapterId}`.toLowerCase();
  if (isMathSubject(subjectName, chapterId)) return 'math';
  if (
    s.includes('voc_') ||
    s.includes('nsqf') ||
    s.includes('vocational') ||
    s.includes('it / ites') ||
    s.includes('tourism') ||
    s.includes('retail') ||
    s.includes('healthcare') ||
    s.includes('beauty') ||
    s.includes('agriculture') ||
    s.includes('automotive') ||
    s.includes('electronics') ||
    s.includes('apparel') ||
    s.includes('made-ups') ||
    s.includes('home furnishing') ||
    s.includes('bfsi') ||
    s.includes('media') ||
    s.includes('telecom') ||
    s.includes('plumbing') ||
    s.includes('electrical trade') ||
    s.includes('construction')
  ) {
    return 'vocational';
  }
  if (
    s.includes('english') ||
    s.includes('assamese') ||
    s.includes('hindi') ||
    s.includes('bangla') ||
    s.includes('elective_lang') ||
    s.includes('mil')
  ) {
    return 'language';
  }
  if (
    s.includes('science') ||
    s.includes('physics') ||
    s.includes('chemistry') ||
    s.includes('biology') ||
    s.includes('botany') ||
    s.includes('zoology') ||
    s.includes('evs') ||
    s.includes('environmental') ||
    s.includes('computer')
  ) {
    return 'science';
  }
  if (
    track === 'UPSC' ||
    track === 'APSC' ||
    track === 'GOVT_JOBS' ||
    s.includes('reasoning') ||
    s.includes('govt_')
  ) {
    return 'competitive';
  }
  return 'social';
}

interface DomainContextPhrases {
  as: string;
  hi: string;
  bn: string;
  en: string;
}

const DOMAIN_CONTEXT: Record<SubjectDomain, DomainContextPhrases> = {
  math: {
    as: 'প্ৰদত্ত মান চিনাক্তকৰণ, উপযুক্ত সূত্ৰ বা উপপাদ্য নিৰ্বাচন, বীজগণিতীয় সৰলীকৰণ আৰু এককসহ চূড়ান্ত উত্তৰ লিখন',
    hi: 'दिए गए मान की पहचान, सही सूत्र/प्रमेय का चयन, चरणबद्ध गणना और इकाई सहित अंतिम उत्तर',
    bn: 'প্রদত্ত মান নির্ণয়, উপযুক্ত সূত্র/উপপাদ্য নির্বাচন, ধাপে ধাপে সরলীকরণ ও এককসহ চূড়ান্ত উত্তর',
    en: 'identifying given values, choosing the governing theorem or formula, step-by-step algebraic simplification, and verifying units',
  },
  science: {
    as: 'বৈজ্ঞানিক নীতি, কাৰ্যকাৰী প্ৰক্ৰিয়া, পৰীক্ষাগাৰৰ পৰ্যবেক্ষণ, সমীকৰণ আৰু নামাংকিত চিত্ৰৰ ধাৰণা',
    hi: 'वैज्ञानिक नियम, क्रियाविधि, प्रयोगशाला अवलोकन, समीकरण और नामांकित आरेख की समझ',
    bn: 'বৈজ্ঞানিক নীতি, কার্যপ্রণালী, পরীক্ষাগার পর্যবেক্ষণ, সমীকরণ ও চিহ্নিত চিত্রের ধারণা',
    en: 'scientific laws, underlying physical or biological mechanisms, balanced equations, and labeled diagram relationships',
  },
  social: {
    as: 'ঐতিহাসিক বা ভৌগোলিক পটভূমি, সময়ৰেখা, সাংবিধানিক বা অৰ্থনৈতিক নিয়ম আৰু কাৰণ-পৰিণামৰ বিশ্লেষণ',
    hi: 'ऐतिहासिक या भौगोलिक पृष्ठभूमि, समयरेखा, संवैधानिक/आर्थिक नियम और कारण-परिणाम विश्लेषण',
    bn: 'ঐতিহাসিক বা ভৌগোলিক প্রেক্ষাপট, সময়রেখা, সাংবিধানিক/অর্থনৈতিক নিয়ম এবং কারণ-ফলাফল বিশ্লেষণ',
    en: 'historical or geographical context, timeline milestones, constitutional/economic frameworks, and cause-and-effect reasoning',
  },
  language: {
    as: 'পাঠাংশৰ মূল ভাৱাৰ্থ, শব্দভঁৰাল, ব্যাকৰণৰ নিয়ম, চৰিত্ৰ বা কবিৰ দৃষ্টিভংগী আৰু স্পষ্ট বাক্য গাঁথনি',
    hi: 'पाठ का मूल भाव, शब्द-भंडार, व्याकरण नियम, चरित्र/कवि का दृष्टिकोण और सटीक वाक्य-रचना',
    bn: 'পাঠ্যাংশের মূল ভাবার্থ, শব্দভাণ্ডার, ব্যাকরণের নিয়ম, চরিত্র/কবির দৃষ্টিভঙ্গি ও স্পষ্ট বাক্যগঠন',
    en: 'central theme, textual evidence, contextual vocabulary, grammar mechanics, and structured literary expression',
  },
  vocational: {
    as: 'কৰ্মক্ষেত্ৰৰ নিৰাপত্তা (PPE/SOP), সঁজুলি আৰু উপকৰণৰ সঠিক ব্যৱহাৰ, ধাপে ধাপে ব্যৱহাৰিক প্ৰণালী আৰু গ্ৰাহক বা পেছাদাৰী নৈতিকতা',
    hi: 'कार्यस्थल सुरक्षा (PPE/SOP), उपकरणों का सही उपयोग, चरणबद्ध व्यावहारिक कार्यविधि और व्यावसायिक आचरण',
    bn: 'কর্মক্ষেত্রের নিরাপত্তা (PPE/SOP), যন্ত্রপাতির সঠিক ব্যবহার, ধাপে ধাপে ব্যবহারিক পদ্ধতি ও পেশাদার আচরণ',
    en: 'workplace safety (PPE & SOP), tool handling, sequential trade procedure, quality inspection, and NSQF practical viva readiness',
  },
  competitive: {
    as: 'উচ্চ-গুৰুত্বপূৰ্ণ তথ্য, সংক্ষিপ্ত সময়-বচোৱা নিয়ম, বিকল্প আঁতৰোৱা কৌশল (elimination) আৰু চৰকাৰী বা প্ৰতিযোগিতামূলক পৰীক্ষাৰ প্ৰৱণতা',
    hi: 'उच्च-महत्व तथ्य, समय-बचाने वाली विधियाँ, विकल्प उन्मूलन (elimination) और प्रतियोगी परीक्षा का पैटर्न',
    bn: 'উচ্চ-গুরুত্বপূর্ণ তথ্য, সময় বাঁচানোর নিয়ম, বিকল্প বর্জন কৌশল (elimination) ও প্রতিযোগিতামূলক পরীক্ষার ধারা',
    en: 'high-yield syllabus facts, rapid verification shortcuts, option-elimination logic, and competitive exam pattern analysis',
  },
};

interface FallbackLocaleTemplates {
  teacherIntro: (title: string, subject: string, cls: string, domainText: string) => string;
  overviewHeading: string;
  overviewIntuition: (title: string, subject: string) => string;
  overviewText: (title: string, overview: string, subject: string, domainText: string) => string;
  topicFocusHeading: (idx: number, topic: string) => string;
  topicIntuition: (topic: string, subject: string) => string;
  topicFocusBody: (topic: string, title: string, subject: string, domainText: string) => string;
  summaryHeading: string;
  summaryIntuition: (title: string) => string;
  summaryText: (title: string, topics: string[]) => string;
  vocabMeaning: (term: string, subject: string, title: string) => string;
  vocabUsage: (term: string, title: string) => string;
  antonymFallback: string;
  synonymFallback: (term: string) => string;
  examTip1: (title: string) => string;
  examTip2: string;
  examTip3: string;
  examTip4: string;
  factLine: (idx: number, topic: string, title: string, domainText: string) => string;
  highlightLine: (idx: number, topic: string, title: string) => string;
  realLifeList: (primary: string, secondary: string, title: string, subject: string) => string[];
  formulaPrefix: (idx: number, topic: string, domainText: string) => string;
  q2Stem: (topic: string, title: string) => string;
  q2Ans: (topic: string, title: string, subject: string, domainText: string) => string;
  q3Stem: (topic: string, title: string) => string;
  q3Ans: (topic: string, title: string, topics: string[], domainText: string) => string;
  q4Stem: (topic: string, title: string) => string;
  q4Ans: (topic: string, title: string, overview: string, topics: string[], domainText: string) => string;
  mcqStem: (idx: number, title: string, topic: string) => string;
  mcqCorrect: (topic: string, domainText: string) => string;
  mcqDistractors: [string, string, string];
  mcqExplain: (topic: string, title: string, domainText: string) => string;
  conceptStem: (topic: string, title: string) => string;
  conceptPrinciple: (topic: string, subject: string) => string;
  conceptAns: (topic: string, title: string, domainText: string) => string;
  conceptApp: (domainText: string) => string;
  stmtLead: (title: string, topic: string) => string;
  stmt1: (title: string, topic: string) => string;
  stmt1Verify: string;
  stmt2: (topic: string, domainText: string) => string;
  stmt2Verify: string;
  stmtOptions: [string, string, string, string];
  stmtExplain: (title: string, topic: string) => string;
  logicAsks: Record<'2m' | '3m' | '4m' | 'mcq' | 'concept' | 'statement', (topic: string, title: string) => string>;
  logicPoints: Record<'2m' | '3m' | '4m' | 'mcq' | 'concept' | 'statement', (topic: string, title: string) => string[]>;
  logicFrame: Record<'2m' | '3m' | '4m' | 'mcq' | 'concept' | 'statement', (topic: string, subject: string) => string>;
  mathGiven: (topic: string, title: string) => string;
  mathFormula: (topic: string) => string;
  mathSteps: (topic: string, title: string) => string[];
  mathUnits: string;
  mathFinalAnswer: (topic: string) => string;
  mathPractice: (topic: string, title: string) => string;
}

const LOCALE_TEMPLATES: Record<LanguageCode, FallbackLocaleTemplates> = {
  as: {
    teacherIntro: (title, subject, cls, domainText) =>
      `নমস্কাৰ মৰমৰ ছাত্ৰ-ছাত্ৰীসকল! আজি আমি "${cls}"-ৰ "${subject}" বিষয়ৰ "${title}" অধ্যায়টো সৰল ধাৰণাৰ পৰা আৰম্ভ কৰি ধাপে ধাপে শিকিম। এই পাঠত ${domainText}ৰ ওপৰত বিশেষ গুৰুত্ব দিয়া হৈছে যাতে আপোনালোকে নিজে বুজি উত্তৰ লিখিব পাৰে।`,
    overviewHeading: 'অধ্যায়ৰ মূল ধাৰণা আৰু পৰিচয়',
    overviewIntuition: (title, subject) =>
      `সহজ ধাৰণা (Simple Intuition): দৈনন্দিন জীৱনৰ পৰিচিত পৰিঘটনাৰ পৰা ভাবক—"${title}" বিষয়টোৱে ${subject}ত এটা নিৰ্দিষ্ট সমস্যা বা নিয়ম কেনেকৈ যুক্তিসন্মতভাৱে কাম কৰে তাক স্পষ্টকৈ দেখুৱায়।`,
    overviewText: (title, overview, subject, domainText) =>
      `"${title}" (${subject}) অধ্যায়টো পাঠ্যক্ৰমৰ এটা ভেটিস্বৰূপ অংশ। ${overview}\n\nএই অধ্যায়ত ${domainText} ক্ৰমান্বয়ে বুজোৱা হৈছে যাতে ছাত্ৰ-ছাত্ৰীয়ে কেৱল মুখস্থ নকৰি প্ৰতিটো নিয়মৰ কাৰণ আৰু ব্যৱহাৰিক দিশ আয়ত্ত কৰিব পাৰে।`,
    topicFocusHeading: (idx, topic) => `মূল বিষয় ${idx}: ${topic}`,
    topicIntuition: (topic, subject) =>
      `প্ৰথমে সৰলভাৱে বুজক: ${subject}ত "${topic}" হৈছে এনে এটা মূল চাবি-কাঠি, যাৰ নিয়মটো জানিলে পাঠটোৰ আন জটিল অংশবোৰো সহজতে খোলা খায়।`,
    topicFocusBody: (topic, title, subject, domainText) =>
      `"${title}" অধ্যায়ত "${topic}" অংশই পাঠটোৰ মূল গাঁথনি ধৰি ৰাখে (${subject})। ইয়াত ${domainText} পৰীক্ষামুখীভাৱে শিকোৱা হৈছে:\n• প্ৰথমে "${topic}"ৰ স্পষ্ট অৰ্থ আৰু পৰিসৰ বুজি লওক।\n• দ্বিতীয়তে, ইয়াৰ মূল নিয়ম বা সূত্ৰটো দৈনন্দিন উদাহৰণৰ সৈতে সংযোগ কৰক।\n• তৃতীয়তে, অনুশীলনীৰ প্ৰশ্নত এই নিয়মটো কেনেকৈ প্ৰয়োগ হয় সেয়া ধাপে ধাপে অনুসৰণ কৰক।`,
    summaryHeading: 'পুনৰালোচনা আৰু পৰীক্ষাৰ প্ৰস্তুতি',
    summaryIntuition: (title) =>
      `পৰীক্ষাৰ আগতে "${title}" অধ্যায়ৰ সকলো মূল পইণ্ট ৩টা খাপত মনত ৰাখিব: সংজ্ঞা বা নিয়ম, কাৰ্যপ্ৰণালী বা সূত্ৰ, আৰু এটা সৰু বাস্তৱ উদাহৰণ।`,
    summaryText: (title, topics) =>
      `"${title}" অধ্যায়ৰ মুখ্য সূচীপত্ৰ অংশসমূহ (${topics.join(', ')}) একেলগে সংযোগ কৰি পুনৰালোচনা কৰক। ২, ৩, ৪ নম্বৰৰ প্ৰশ্ন আৰু MCQ তথা উক্তি-ভিত্তিক প্ৰশ্নবোৰত "নিজে উত্তৰ বুজি লওক" অংশটো পঢ়ি নিজৰ ভাষাত উত্তৰ লিখাৰ অভ্যাস কৰক।`,
    vocabMeaning: (term, subject, title) =>
      `"${term}" — ${subject}ৰ "${title}" অধ্যায়ত ব্যৱহৃত মূল পাঠ্য ধাৰণা, যি নিয়ম বা সংজ্ঞা বুজাবলৈ অপৰিহাৰ্য।`,
    vocabUsage: (term, title) =>
      `"${title}" অধ্যায়ৰ ধাৰণামূলক ব্যাখ্যা, সংজ্ঞা আৰু ব'ৰ্ড পৰীক্ষাৰ উত্তৰত "${term}" শব্দটো ব্যৱহাৰ কৰা হয়।`,
    antonymFallback: 'বিপৰীত / পৃথক ধাৰণা',
    synonymFallback: (term) => `${term} (সমতুল্য ধাৰণা)`,
    examTip1: (title) => `"${title}"ৰ উত্তৰ লিখোঁতে পোনপটীয়া সংজ্ঞা, ক্ৰমিক পইণ্ট (১, ২, ৩) আৰু এটা উপযুক্ত উদাহৰণ সংযোগ কৰিব।`,
    examTip2: '২, ৩ আৰু ৪ নম্বৰৰ প্ৰশ্নত মূল শব্দসমূহ (keywords) আৰু সূত্ৰ বক্স বা আঁচ টানি স্পষ্ট কৰিব।',
    examTip3: 'MCQ আৰু উক্তি-ভিত্তিক প্ৰশ্ন পঢ়োঁতে "কেৱল", "সদায়", "সকলো" বা "নহয়" জাতীয় সীমাবদ্ধ শব্দবোৰ সাৱধানে পৰীক্ষা কৰিব।',
    examTip4: 'প্ৰতিটো উত্তৰ পঢ়াৰ লগতে "নিজে উত্তৰ বুজি লওক" অংশত দিয়া ৩টা খাপ অনুসৰণ কৰি মুখস্থ নকৰাকৈ নিজাকৈ লিখাৰ অভ্যাস গঢ়ক।',
    factLine: (idx, topic, title, domainText) =>
      `মূল তথ্য ${idx}: "${title}"ৰ অন্তৰ্গত "${topic}" অংশত ${domainText}ৰ আধাৰত পৰীক্ষাত সঘনাই অহা নিয়মসমূহ সামৰি লোৱা হৈছে।`,
    highlightLine: (idx, topic, title) =>
      `পাঠাংশ বিশ্লেষণ ${idx}: "${title}"ৰ "${topic}" খণ্ডটোত সহজ ধাৰণাৰ পৰা আৰম্ভ কৰি মূল নিয়ম আৰু প্ৰাসংগিক প্ৰয়োগলৈ ক্ৰমান্বয়ে আগবঢ়া হৈছে।`,
    realLifeList: (primary, secondary, title, subject) => [
      `দৈনন্দিন প্ৰয়োগ ১: ঘৰ, বিদ্যালয় বা কৰ্মক্ষেত্ৰৰ বাস্তৱ পৰিস্থিতিত ${subject}ৰ "${primary}" ধাৰণাটো পোনপটীয়াকৈ কামত আহে।`,
      `দৈনন্দিন প্ৰয়োগ ২: "${title}" অধ্যায়ৰ "${secondary}"ৰ নিয়ম জানিলে ব্যৱহাৰিক সমস্যা বা কেছ-ষ্টাডি সহজে বিশ্লেষণ কৰিব পাৰি।`,
      `পৰীক্ষাৰ সৈতে সংযোগ: ব’ৰ্ড আৰু প্ৰতিযোগিতামূলক পৰীক্ষাত এনে বাস্তৱ উদাহৰণৰ আধাৰত ধাৰণা-ভিত্তিক প্ৰশ্ন সোধা হয়।`,
    ],
    formulaPrefix: (idx, topic, domainText) =>
      `নিয়ম / সূত্ৰ ${idx} (${topic}): ${domainText} অনুসৰি সংজ্ঞা → চৰ্ত/সূত্ৰ → উদাহৰণ ক্ৰম বজাই ৰাখক।`,
    q2Stem: (topic, title) => `"${title}" অধ্যায় অনুসৰি "${topic}" কি? ইয়াৰ এটা মুখ্য দিশ বা উদাহৰণ লিখা। (২ নম্বৰ)`,
    q2Ans: (topic, title, subject, domainText) =>
      `${subject}ৰ "${title}" অধ্যায় অনুসৰি "${topic}" হৈছে এনে এটা মৌলিক বিষয় যি ${domainText}ক প্ৰতিনিধিত্ব কৰে।\n\nমূল উত্তৰ:\n১) সংজ্ঞা: "${topic}"-এ পাঠটোৰ নিৰ্দিষ্ট নীতি বা ধাৰণাক সহজ আৰু যুক্তিসন্মত ৰূপত প্ৰকাশ কৰে।\n২) উদাহৰণ/গুৰুত্ব: পাঠ্যপুথিৰ মূল সূত্ৰ বা বাস্তৱ পৰিস্থিতিৰ উদাহৰণেৰে ইয়াক স্পষ্টকৈ প্ৰমাণ কৰিব পাৰি।`,
    q3Stem: (topic, title) => `"${title}" অধ্যায়ৰ আধাৰত "${topic}"ৰ তিনিটা গুৰুত্বপূৰ্ণ বৈশিষ্ট্য বা খাপ ব্যাখ্যা কৰা। (৩ নম্বৰ)`,
    q3Ans: (topic, title, topics, domainText) =>
      `"${title}" অধ্যায়ৰ "${topic}" সম্পৰ্কীয় তিনিটা মূল বৈশিষ্ট্য তলত দিয়া হ’ল (${domainText}):\n১) মৌলিক ভেটি: "${topic}"-এ পাঠটোৰ মূল ধাৰণা আৰু সংজ্ঞা স্পষ্ট কৰে।\n২) নিয়ম আৰু প্ৰক্ৰিয়া: ইয়াৰ অধীনত ${topics[1] || topic} সম্পৰ্কীয় নীতি বা পদ্ধতি ধাপে ধাপে প্ৰয়োগ হয়।\n৩) ব্যৱহাৰিক ফলাফল: ${topics[2] || 'বাস্তৱ উদাহৰণ'}ৰ সহায়ত এই নিয়মটোৰ শুদ্ধতা আৰু পৰীক্ষাৰ গুৰুত্ব প্ৰতিপন্ন হয়।`,
    q4Stem: (topic, title) => `"${title}" অধ্যায়ৰ "${topic}" আৰু সংশ্লিষ্ট বিষয়সমূহৰ বিশদ আলোচনা কৰা। (৪ নম্বৰ)`,
    q4Ans: (topic, title, overview, topics, domainText) =>
      `পৰিচয়: "${title}" অধ্যায়ত "${topic}" এটা কেন্দ্ৰীয় পাঠ্য অংশ। ${overview}\n\nবিশদ বিশ্লেষণ (${domainText}):\n• প্ৰথম খাপ (মূল নীতি): ${topics[0] || topic}ৰ সঠিক সংজ্ঞা আৰু তত্ত্বীয় পটভূমি।\n• দ্বিতীয় খাপ (প্ৰক্ৰিয়া ও উদাহৰণ): ${topics[1] || topic}ক কেনেকৈ বাস্তৱ সমস্যা বা পাঠ্যপুথিৰ উদাহৰণত প্ৰয়োগ কৰা হয়।\n• তৃতীয় খাপ (পৰীক্ষাৰ দিশ): ${topics[2] || topic}ৰ সৈতে আন অংশবোৰৰ তুলনা আৰু সাৱধানতা।\n\nউপসংহাৰ: সেয়েহে "${topic}" বুজি পালে "${title}" অধ্যায়টো সম্পূৰ্ণৰূপে আয়ত্ত হয়।`,
    mcqStem: (idx, title, topic) =>
      `প্ৰশ্ন ${idx}: "${title}" অধ্যায়ৰ "${topic}" সম্পৰ্কে তলৰ কোনটো বক্তব্য শুদ্ধ?`,
    mcqCorrect: (topic, domainText) =>
      `"${topic}"-এ অধ্যায়টোৰ মূল বিষয় হিচাপে ${domainText}ক স্পষ্টকৈ সমৰ্থন কৰে`,
    mcqDistractors: [
      'এই অধ্যায়ৰ পাঠ্যক্ৰমত ইয়াৰ কোনো স্থান নাই',
      'ইয়াক কেৱল অপৰীক্ষিত অনুমান হিচাপেহে ধৰা হয়',
      'ওপৰৰ এটাও তথ্য পাঠ্যপুথিৰ নিয়মৰ সৈতে নিমিলে',
    ],
    mcqExplain: (topic, title, domainText) =>
      `শুদ্ধ উত্তৰ: "${topic}" হৈছে "${title}" অধ্যায়ৰ মুখ্য অংশ, য’ত ${domainText}ৰ মূল ধাৰণা অন্তৰ্ভুক্ত আছে।`,
    conceptStem: (topic, title) => `ধাৰণা-ভিত্তিক প্ৰশ্ন (${title}): "${topic}"ৰ মূল নীতি কিয় আৰু কেনেকৈ কাম কৰে?`,
    conceptPrinciple: (topic, subject) => `${subject}ত "${topic}"ৰ মৌলিক নীতি`,
    conceptAns: (topic, title, domainText) =>
      `"${title}" অধ্যায়ৰ "${topic}" অংশই কেৱল তথ্য মুখস্থ কৰাৰ সলনি ${domainText}ৰ মাজেৰে মূল কাৰণটো দেখুৱায়। যেতিয়া এটা পৰিস্থিতি সলনি হয়, এই মৌলিক নীতিটোৱেই ফলাফল কিয় সলনি হ’ব সেয়া আগতীয়াকৈ নিৰ্ধাৰণ কৰে।`,
    conceptApp: (domainText) => `পৰীক্ষাৰ প্ৰয়োগ: ${domainText} সম্পৰ্কীয় বিশ্লেষণমূলক আৰু প্ৰয়োগ-ভিত্তিক প্ৰশ্নত পোনপটীয়াকৈ ব্যৱহৃত হয়।`,
    stmtLead: (title, topic) => `"${title}" অধ্যায়ৰ "${topic}" সম্পৰ্কে তলৰ উক্তি দুটা বিবেচনা কৰা:`,
    stmt1: (title, topic) => `উক্তি I: "${title}" অধ্যায়ত "${topic}" এটা মুখ্য পাঠ্য অংশ আৰু ইয়াৰ নিয়মসমূহ অন্যান্য বিষয় বুজিবলৈ সহায়ক।`,
    stmt1Verify: 'সত্য — সূচীপত্ৰ আৰু পাঠ্যক্ৰমত এই অংশটো মূল ধাৰণা হিচাপে অন্তৰ্ভুক্ত।',
    stmt2: (topic, domainText) => `উক্তি II: "${topic}" বিশ্লেষণ কৰোঁতে ${domainText} উল্লেখ কৰিলে উত্তৰ সম্পূৰ্ণ আৰু যুক্তিসন্মত হয়।`,
    stmt2Verify: 'সত্য — স্পষ্ট সংজ্ঞা, নিয়ম আৰু প্ৰাসংগিক উদাহৰণে ধাৰণাটো প্ৰমাণিত কৰে।',
    stmtOptions: ['কেৱল উক্তি I শুদ্ধ', 'কেৱল উক্তি II শুদ্ধ', 'উক্তি I আৰু II দুয়োটাই শুদ্ধ', 'দুয়োটা উক্তি অশুদ্ধ'],
    stmtExplain: (title, topic) =>
      `উক্তি I আৰু II দুয়োটাই শুদ্ধ কাৰণ "${topic}" হৈছে "${title}" অধ্যায়ৰ এটা আধাৰভূত অংশ আৰু সঠিক ধাৰণামূলক পদ্ধতিয়েই শুদ্ধ উত্তৰৰ ভেটি গঢ়ে।`,
    logicAsks: {
      '2m': (topic) => `প্ৰশ্নটোৱে "${topic}"ৰ স্পষ্ট সংজ্ঞা আৰু এটা চমু প্ৰাসংগিক উদাহৰণ বা গুণ বিচাৰিছে।`,
      '3m': (topic, title) => `প্ৰশ্নটোৱে "${title}"ৰ অন্তৰ্গত "${topic}"ৰ ৩টা পৃথক বৈশিষ্ট্য, কাৰণ বা খাপ বিচাৰিছে।`,
      '4m': (topic, title) => `প্ৰশ্নটোৱে "${title}" (${topic})ৰ পৰিচয়, বিস্তৃত বিশ্লেষণ, উদাহৰণ আৰু উপসংহাৰ বিচাৰিছে।`,
      mcq: (topic) => `চাৰিটা বিকল্পৰ ভিতৰত "${topic}" সম্পৰ্কীয় সঠিক তথ্যটো চিনাক্ত কৰি ভুল বিকল্প বাদ দিব লাগিব।`,
      concept: (topic) => `এই প্ৰশ্নটোৱে "${topic}"ৰ আঁৰৰ মূল যুক্তি ("কিয়" আৰু "কেনেকৈ") জানে নে নাই সেয়া পৰীক্ষা কৰিছে।`,
      statement: (title) => `"${title}"ৰ মূল তথ্যৰ লগত দুয়োটা উক্তি পৃথককৈ মিলাই সত্য নে অসত্য সেয়া নিৰূপণ কৰিব লাগিব।`,
    },
    logicPoints: {
      '2m': (topic) => [`"${topic}"ৰ সঠিক সংজ্ঞা (১ নম্বৰ)`, `এটা স্পষ্ট উদাহৰণ বা মূল চৰ্ত (১ নম্বৰ)`],
      '3m': (topic) => [`${topic}ৰ মূল ধাৰণা`, 'ক্ৰমান্বয়ে ৩টা স্পষ্ট পইণ্ট', 'প্ৰতিটো পইণ্টত সৰু যুক্তি বা উদাহৰণ'],
      '4m': (topic) => ['পৰিচয় আৰু সংজ্ঞা', `${topic}ৰ নিয়ম বা পদ্ধতিৰ বিশ্লেষণ`, 'উদাহৰণ বা গাণিতিক খাপ', 'চমু উপসংহাৰ'],
      mcq: (topic) => [`"${topic}"ৰ মূল নিয়ম মনত পেলোৱা`, 'অসংগত বা অতিৰঞ্জিত বিকল্প বাদ দিয়া'],
      concept: (topic) => [`"${topic}"ৰ মৌলিক নীতি উল্লেখ কৰা`, 'কাৰণ আৰু ফলাফলৰ (cause-effect) সংযোগ দেখুওৱা'],
      statement: () => ['প্ৰতিটো উক্তি পৃথককৈ পাঠ্য তথ্যৰ সৈতে মিলাই চোৱা', '"কেৱল" বা "সদায়" জাতীয় চৰম শব্দ পৰীক্ষা কৰা'],
    },
    logicFrame: {
      '2m': (topic) => `প্ৰথমে ১–২ শাৰীত "${topic}"ৰ সংজ্ঞা লিখি তাৰ তলত "উদাহৰণ:" যোগ কৰিলে সম্পূৰ্ণ ২ নম্বৰ নিশ্চিত হয়।`,
      '3m': () => '১, ২, ৩ নম্বৰ দি ৩টা চুটি কিন্তু স্পষ্ট পইণ্টত লিখক আৰু মূল শব্দবোৰৰ তলত আঁচ টানক।',
      '4m': (topic, subject) => `${subject}ৰ উত্তৰ শৈলী অনুসৰি পৰিচয় → মূল বিশ্লেষণ (${topic}) → উদাহৰণ → উপসংহাৰ — এই ক্ৰমত সজাই লিখক।`,
      mcq: () => 'প্ৰথমে পাঠ্য সত্যতাক আঁতৰাই থকা ৩টা বিকল্প বাদ দিয়ক (Elimination), তাৰ পিছত নিশ্চিত বিকল্পটো বাছক।',
      concept: (topic) => `"মূল নীতি:" বাক্যৰে আৰম্ভ কৰি "${topic}" কেনেকৈ সমস্যাত প্ৰয়োগ হয় সেয়া ২–৩টা যুক্তিৰে বুজাই লিখক।`,
      statement: () => 'উক্তি I আৰু II পৃথককৈ শুদ্ধ নে ভুল নিৰ্ণয় কৰি তাৰ পিছত মিল খোৱা বিকল্পটো বাছনি কৰক।',
    },
    mathGiven: (topic, title) => `"${title}" অধ্যায়ৰ "${topic}" সমস্যাত প্ৰদত্ত চলক, ধ্ৰুৱক, কোণ বা চৰ্তসমূহ প্ৰথমে চিনাক্ত কৰক।`,
    mathFormula: (topic) => `${topic}ৰ মানক সূত্ৰ / উপপাদ্য — যি প্ৰদত্ত মানসমূহক বিচৰা অজ্ঞাত মানৰ সৈতে সমীকৰণেৰে সংযোগ কৰে।`,
    mathSteps: (topic, title) => [
      `খাপ ১ (প্ৰদত্ত তথ্য): "${title}"ৰ প্ৰশ্নত দিয়া সকলো মান, চিহ্ন আৰু একক (units) পৃথকে লিখক।`,
      `খাপ ২ (সূত্ৰ বা উপপাদ্য): "${topic}"ৰ বাবে প্ৰযোজ্য নিৰ্দিষ্ট সূত্ৰটো স্পষ্টকৈ লিখক।`,
      'খাপ ৩ (মান বহুওৱা ও সৰলীকৰণ): সূত্ৰত মানসমূহ বহুৱাই বীজগণিতীয় বা পাটীগণিতীয় খাপবোৰ এটাৰ পিছত এটাকৈ সমাধান কৰক।',
      'খাপ ৪ (পৰীক্ষা ও চূড়ান্ত উত্তৰ): পোৱা ফলাফলৰ চিহ্ন (+ / -) আৰু একক মিলাই শেষত উত্তৰটো বক্সত লিখক।',
    ],
    mathUnits: 'সমস্যা অনুসৰি মিটাৰ (m), ছে.মি. (cm), বৰ্গ একক বা নিৰ্দিষ্ট মানক একক উল্লেখ কৰিব।',
    mathFinalAnswer: (topic) => `"${topic}"ৰ গাণিতিক সমাধানৰ শুদ্ধ চূড়ান্ত মান (এককসহ)।`,
    mathPractice: (topic, title) => `নিজে অনুশীলন কৰক: "${title}"ৰ অনুশীলনীৰ পৰা "${topic}"ৰ ওপৰত আধাৰিত এটা সংখ্যাগত প্ৰশ্ন একে ৪টা খাপেৰে সমাধান কৰি চাওক।`,
  },
  hi: {
    teacherIntro: (title, subject, cls, domainText) =>
      `नमस्ते विद्यार्थियों! आज हम "${cls}" के "${subject}" विषय का अध्याय "${title}" सरल सोच से शुरू करके क्रमबद्ध रूप से समझेंगे। इसमें ${domainText} पर विशेष ध्यान दिया गया है ताकि आप स्वयं उत्तर बनाना सीख सकें।`,
    overviewHeading: 'अध्याय का परिचय और मुख्य सार',
    overviewIntuition: (title, subject) =>
      `सरल समझ (Simple Intuition): दैनिक जीवन के उदाहरण से सोचें—"${title}" दिखाता है कि ${subject} में कोई मूल नियम वास्तविक स्थिति को कैसे समझाता है।`,
    overviewText: (title, overview, subject, domainText) =>
      `"${title}" (${subject}) पाठ्यक्रम का एक आधारभूत अध्याय है। ${overview}\n\nइस इकाई में ${domainText} को क्रमवार समझाया गया है ताकि रटने के बजाय हर सिद्धांत का कारण और उपयोग स्पष्ट हो जाए।`,
    topicFocusHeading: (idx, topic) => `मुख्य बिंदु ${idx}: ${topic}`,
    topicIntuition: (topic, subject) =>
      `पहले आसान भाषा में समझें: ${subject} में "${topic}" एक मूल कुंजी की तरह काम करता है जिससे आगे के प्रश्न आसानी से हल होते हैं।`,
    topicFocusBody: (topic, title, subject, domainText) =>
      `"${title}" अध्याय में "${topic}" विषय की रीढ़ है (${subject})। यहाँ ${domainText} को तीन चरणों में समझा गया है:\n• पहले "${topic}" की स्पष्ट परिभाषा और उद्देश्य समझें।\n• फिर इसके नियम या सिद्धांत को एक व्यावहारिक उदाहरण से जोड़ें।\n• अंत में देखें कि अभ्यास प्रश्नों में यही नियम कैसे लागू होता है।`,
    summaryHeading: 'त्वरित पुनरावृत्ति और परीक्षा तैयारी',
    summaryIntuition: (title) =>
      `परीक्षा से पहले "${title}" के लिए 3-चरणीय सूत्र याद रखें: स्पष्ट परिभाषा, मुख्य नियम/विधि और एक ठोस उदाहरण।`,
    summaryText: (title, topics) =>
      `"${title}" के मुख्य उप-विषयों (${topics.join(', ')}) को आपस में जोड़कर दोहराएँ और "स्वयं उत्तर समझें" की सहायता से अपने शब्दों में लिखने का अभ्यास करें।`,
    vocabMeaning: (term, subject, title) =>
      `"${term}" — ${subject} के "${title}" अध्याय का आवश्यक शब्द/संकल्पना जो मुख्य नियम को व्यक्त करता है।`,
    vocabUsage: (term, title) => `"${title}" अध्याय की परिभाषाओं और मॉडल उत्तरों में "${term}" का प्रयोग होता है।`,
    antonymFallback: 'विपरीत / भिन्न अवधारणा',
    synonymFallback: (term) => `${term} (समानार्थक रूप)`,
    examTip1: (title) => `"${title}" के उत्तर सटीक परिभाषा, क्रमबद्ध बिंदुओं (1, 2, 3) और एक ठोस उदाहरण के साथ लिखें।`,
    examTip2: '2, 3 और 4 अंकों के प्रश्नों में मुख्य शब्दों (keywords) और सूत्रों को रेखांकित या बॉक्स में लिखें।',
    examTip3: 'MCQ और कथन-आधारित प्रश्नों में "केवल", "सदैव" और "नहीं" जैसे शब्दों को ध्यान से परखें।',
    examTip4: 'हर प्रश्न के नीचे दिए गए "स्वयं उत्तर समझें" चरणों से बिना रटे उत्तर लिखने की आदत बनाएँ।',
    factLine: (idx, topic, title, domainText) =>
      `मुख्य तथ्य ${idx}: "${title}" के "${topic}" भाग में ${domainText} से जुड़े परीक्षा-उपयोगी नियम शामिल हैं।`,
    highlightLine: (idx, topic, title) =>
      `पाठ विश्लेषण ${idx}: "${title}" के "${topic}" खंड में सरल उदाहरण से मूल सिद्धांत तक क्रमबद्ध व्याख्या दी गई है।`,
    realLifeList: (primary, secondary, title, subject) => [
      `दैनिक उपयोग 1: घर, स्कूल या कार्यक्षेत्र में ${subject} के "${primary}" सिद्धांत का प्रत्यक्ष उपयोग होता है।`,
      `दैनिक उपयोग 2: "${title}" के "${secondary}" नियम को समझने से व्यावहारिक समस्याएँ हल करना आसान होता है।`,
      'परीक्षा संबंध: बोर्ड व प्रतियोगी परीक्षाओं में इन्हीं वास्तविक स्थितियों पर अवधारणा-आधारित प्रश्न बनते हैं।',
    ],
    formulaPrefix: (idx, topic, domainText) =>
      `नियम / सूत्र ${idx} (${topic}): ${domainText} के अनुसार परिभाषा → शर्त/सूत्र → उदाहरण क्रम अपनाएँ।`,
    q2Stem: (topic, title) => `"${title}" अध्याय के आधार पर "${topic}" क्या है? एक उदाहरण सहित लिखिए। (2 अंक)`,
    q2Ans: (topic, title, subject, domainText) =>
      `${subject} के "${title}" अध्याय में "${topic}" एक आधारभूत अवधारणा है जो ${domainText} को स्पष्ट करती है।\n\nमुख्य उत्तर:\n1) परिभाषा: "${topic}" संबंधित सिद्धांत को सटीक और संक्षिप्त रूप में व्यक्त करता है।\n2) उदाहरण/महत्व: इसे पाठ्यपुस्तक के एक ठोस उदाहरण या नियम से प्रमाणित किया जा सकता है।`,
    q3Stem: (topic, title) => `"${title}" अध्याय से "${topic}" की तीन प्रमुख विशेषताएँ या चरण स्पष्ट कीजिए। (3 अंक)`,
    q3Ans: (topic, title, topics, domainText) =>
      `"${title}" अध्याय के अंतर्गत "${topic}" के तीन मुख्य बिंदु (${domainText}):\n1) आधारभूत समझ: "${topic}" की सटीक परिभाषा और मूल उद्देश्य।\n2) कार्यविधि/नियम: ${topics[1] || topic} के सिद्धांत का चरणबद्ध प्रयोग।\n3) उदाहरण व परिणाम: ${topics[2] || 'व्यावहारिक उदाहरण'} द्वारा इसकी उपयोगिता की पुष्टि।`,
    q4Stem: (topic, title) => `"${title}" अध्याय में "${topic}" और उससे जुड़े मुख्य सिद्धांतों का विस्तृत वर्णन कीजिए। (4 अंक)`,
    q4Ans: (topic, title, overview, topics, domainText) =>
      `परिचय: "${title}" अध्याय में "${topic}" एक अत्यंत महत्वपूर्ण इकाई है। ${overview}\n\nविस्तृत विश्लेषण (${domainText}):\n• चरण 1 (मूल सिद्धांत): ${topics[0] || topic} की सटीक परिभाषा और संदर्भ।\n• चरण 2 (प्रक्रिया व उदाहरण): ${topics[1] || topic} का वास्तविक या गणितीय अनुप्रयोग।\n• चरण 3 (तुलना व सावधानी): ${topics[2] || topic} से जुड़ी मुख्य शर्तें।\n\nनिष्कर्ष: इन बिंदुओं के समन्वय से "${title}" का संपूर्ण विषय स्पष्ट हो जाता है।`,
    mcqStem: (idx, title, topic) => `प्रश्न ${idx}: "${title}" अध्याय के संदर्भ में "${topic}" के लिए कौन-सा कथन सही है?`,
    mcqCorrect: (topic, domainText) => `"${topic}" इस अध्याय के मुख्य भाग के रूप में ${domainText} से जुड़ा है`,
    mcqDistractors: [
      'इसका इस अध्याय के पाठ्यक्रम से कोई संबंध नहीं है',
      'यह केवल एक अप्रमाणित कल्पना मात्र है',
      'इनमें से कोई भी पाठ्यपुस्तक नियम से मेल नहीं खाता',
    ],
    mcqExplain: (topic, title, domainText) =>
      `सही उत्तर: "${topic}" अध्याय "${title}" का अनिवार्य भाग है जिसमें ${domainText} का उपयोग होता है।`,
    conceptStem: (topic, title) => `अवधारणा प्रश्न (${title}): "${topic}" का मूल सिद्धांत क्यों और कैसे कार्य करता है?`,
    conceptPrinciple: (topic, subject) => `${subject} में "${topic}" का मूल सिद्धांत`,
    conceptAns: (topic, title, domainText) =>
      `"${title}" में "${topic}" केवल तथ्य नहीं है बल्कि ${domainText} पर आधारित कारण-परिणाम संबंध है। परिस्थिति बदलने पर यही नियम बताता है कि परिणाम किस प्रकार बदलेगा।`,
    conceptApp: (domainText) => `परीक्षा उपयोग: ${domainText} पर आधारित विश्लेषणात्मक प्रश्नों में सीधे लागू होता है।`,
    stmtLead: (title, topic) => `"${title}" अध्याय के "${topic}" विषय पर निम्नलिखित दो कथनों पर विचार कीजिए:`,
    stmt1: (title, topic) => `कथन I: "${title}" में "${topic}" एक प्रमुख पाठ्यक्रम बिंदु है जो आगे के नियमों को आधार देता है।`,
    stmt1Verify: 'सत्य — यह पाठ्यक्रम सूची में प्रमुख विषय के रूप में शामिल है।',
    stmt2: (topic, domainText) => `कथन II: "${topic}" को समझते समय ${domainText} का ध्यान रखने से सटीक समाधान प्राप्त होता है।`,
    stmt2Verify: 'सत्य — स्पष्ट नियम, क्रम और उदाहरण अवधारणा की पुष्टि करते हैं।',
    stmtOptions: ['केवल कथन I सही है', 'केवल कथन II सही है', 'कथन I और II दोनों सही हैं', 'दोनों कथन गलत हैं'],
    stmtExplain: (title, topic) =>
      `कथन I और II दोनों सही हैं क्योंकि "${topic}" अध्याय "${title}" का मुख्य हिस्सा है और विधिवत विश्लेषण सटीक उत्तर देता है।`,
    logicAsks: {
      '2m': (topic) => `प्रश्न में "${topic}" की सटीक परिभाषा और एक छोटा उदाहरण माँगा गया है।`,
      '3m': (topic, title) => `प्रश्न में "${title}" (${topic}) की 3 स्पष्ट विशेषताएँ या चरण पूछे गए हैं।`,
      '4m': (topic, title) => `प्रश्न में "${title}" (${topic}) की विस्तृत व्याख्या, नियम और निष्कर्ष लिखना है।`,
      mcq: (topic) => `चार विकल्पों में से "${topic}" से जुड़ा सही तथ्य पहचानकर गलत विकल्प हटाने हैं।`,
      concept: (topic) => `यह पूछा गया है कि "${topic}" का मूल सिद्धांत क्यों और कैसे लागू होता है।`,
      statement: (title) => `"${title}" के आधार पर प्रत्येक कथन को अलग से सत्य या असत्य परखना है।`,
    },
    logicPoints: {
      '2m': (topic) => [`"${topic}" की स्पष्ट परिभाषा (1 अंक)`, 'एक सटीक उदाहरण या शर्त (1 अंक)'],
      '3m': (topic) => [`${topic} का मुख्य सिद्धांत`, 'क्रमबद्ध 3 बिंदु', 'प्रत्येक बिंदु का संक्षिप्त तर्क'],
      '4m': (topic) => ['परिचय व परिभाषा', `${topic} के नियम/विधि की व्याख्या`, 'उदाहरण या सत्यापन', 'निष्कर्ष'],
      mcq: (topic) => [`"${topic}" का मुख्य नियम याद करें`, 'गलत या अतिवादी विकल्प हटाएँ'],
      concept: (topic) => [`"${topic}" का मूल नियम लिखें`, 'कारण और परिणाम को जोड़ें'],
      statement: () => ['हर कथन को अलग से जाँचें', '"केवल" या "हमेशा" जैसे शब्दों पर ध्यान दें'],
    },
    logicFrame: {
      '2m': (topic) => `पहले 1-2 वाक्यों में "${topic}" की परिभाषा लिखें और नीचे "उदाहरण:" जोड़ें ताकि 2/2 अंक मिलें।`,
      '3m': () => '1, 2, 3 बिंदुओं में स्पष्ट शीर्षक और मुख्य शब्द रेखांकित करके लिखें।',
      '4m': (topic, subject) => `${subject} के उत्तर को परिचय → मुख्य बिंदु (${topic}) → उदाहरण → निष्कर्ष के रूप में सजाएँ।`,
      mcq: () => 'सबसे पहले असंबंधित 3 विकल्प हटाएँ (Elimination), फिर सही विकल्प चुनें।',
      concept: (topic) => `"मूल सिद्धांत" से शुरू करते हुए बताएँ कि "${topic}" प्रश्न हल करने में कैसे मदद करता है।`,
      statement: () => 'कथन I और II को स्वतंत्र रूप से सत्य/असत्य जाँचकर अंतिम विकल्प चुनें।',
    },
    mathGiven: (topic, title) => `"${title}" के "${topic}" प्रश्न में दिए गए मान, समीकरण और शर्तें पहले स्पष्ट रूप से लिखें।`,
    mathFormula: (topic) => `${topic} का मानक सूत्र / प्रमेय जो दिए गए मानों से अज्ञात राशि ज्ञात करता है।`,
    mathSteps: (topic, title) => [
      `चरण 1 (दिया गया है): "${title}" से संबंधित दिए गए सभी मान, चर और इकाइयाँ (units) लिखें।`,
      `चरण 2 (सूत्र / नियम): "${topic}" पर लागू होने वाला सटीक सूत्र या प्रमेय लिखें।`,
      'चरण 3 (मान रखना और सरल करना): सूत्र में मान प्रतिस्थापित कर प्रत्येक गणना चरण को क्रमानुसार दिखाएँ।',
      'चरण 4 (जाँच और अंतिम उत्तर): चिह्न और सही इकाई की जाँच करके अंतिम उत्तर को बॉक्स में लिखें।',
    ],
    mathUnits: 'प्रश्न के अनुसार मानक इकाई (m, cm, वर्ग इकाई आदि) अवश्य लिखें।',
    mathFinalAnswer: (topic) => `"${topic}" का सटीक अंतिम उत्तर (सही इकाई सहित)।`,
    mathPractice: (topic, title) => `स्वयं अभ्यास करें: "${title}" से "${topic}" पर आधारित एक संख्यात्मक प्रश्न इसी 4-चरणीय विधि से हल करें।`,
  },
  bn: {
    teacherIntro: (title, subject, cls, domainText) =>
      `নমস্কার প্রিয় শিক্ষার্থীরা! আজ আমরা "${cls}"-এর "${subject}" বিষয়ের "${title}" অধ্যায়টি সহজ ধারণা থেকে শুরু করে ধাপে ধাপে শিখব। এখানে ${domainText}-এর ওপর বিশেষ গুরুত্ব দেওয়া হয়েছে যাতে তোমরা নিজেরাই উত্তর গুছিয়ে লিখতে পারো।`,
    overviewHeading: 'অধ্যায়ের মূল ধারণা ও পরিচিতি',
    overviewIntuition: (title, subject) =>
      `সহজ ধারণা (Simple Intuition): দৈনন্দিন জীবনের পরিচিত উদাহরণ থেকে ভাবো—"${title}" দেখায় কীভাবে ${subject}-এর একটি মূল নিয়ম বাস্তব সমস্যাকে সহজভাবে ব্যাখ্যা করে।`,
    overviewText: (title, overview, subject, domainText) =>
      `"${title}" (${subject}) পাঠ্যসূচির একটি গুরুত্বপূর্ণ অধ্যায়। ${overview}\n\nএই পাঠে ${domainText} ধারাবাহিকভাবে আলোচনা করা হয়েছে যাতে মুখস্থ করার বদলে প্রতিটি নিয়মের যুক্তি ও ব্যবহার স্পষ্ট বোঝা যায়।`,
    topicFocusHeading: (idx, topic) => `মূল বিষয় ${idx}: ${topic}`,
    topicIntuition: (topic, subject) =>
      `প্রথমে সহজভাবে বোঝো: ${subject}-এ "${topic}" হলো একটি মূল চাবিকাঠি, যার নিয়ম বুঝলে অধ্যায়ের বাকি প্রশ্নগুলোও সহজে সমাধান করা যায়।`,
    topicFocusBody: (topic, title, subject, domainText) =>
      `"${title}" অধ্যায়ে "${topic}" অন্যতম প্রধান অংশ (${subject})। এখানে ${domainText} তিনটি ধাপে শেখানো হয়েছে:\n• প্রথমে "${topic}"-এর সঠিক সংজ্ঞা ও মূল বক্তব্য বুঝে নাও।\n• দ্বিতীয়ত, এর নিয়ম বা পদ্ধতিকে একটি বাস্তব উদাহরণের সাথে যুক্ত করো।\n• তৃতীয়ত, অনুশীলনীর প্রশ্নে এই নিয়মটি কীভাবে প্রয়োগ হয় তা লক্ষ্য করো।`,
    summaryHeading: 'পুনরালোচনা ও পরীক্ষার প্রস্তুতি',
    summaryIntuition: (title) =>
      `পরীক্ষার আগে "${title}" অধ্যায়ের জন্য ৩টি ধাপ মনে রাখবে: সংজ্ঞা, মূল নিয়ম/সূত্র এবং একটি বাস্তব উদাহরণ।`,
    summaryText: (title, topics) =>
      `"${title}" অধ্যায়ের প্রধান বিষয়গুলো (${topics.join(', ')}) একত্রে মিলিয়ে পুনরালোচনা করো এবং "নিজে উত্তর বুঝে নাও" অংশের সাহায্য নিয়ে নিজের ভাষায় লেখার অভ্যাস করো।`,
    vocabMeaning: (term, subject, title) =>
      `"${term}" — ${subject}-এর "${title}" অধ্যায়ের একটি অপরিহার্য পাঠ্য ধারণা, যা মূল নিয়ম বা সংজ্ঞা বুঝতে সাহায্য করে।`,
    vocabUsage: (term, title) => `"${title}" অধ্যায়ের মূল ব্যাখ্যা ও পরীক্ষার উত্তরে "${term}" শব্দটি ব্যবহৃত হয়।`,
    antonymFallback: 'বিপরীত / ভিন্ন ধারণা',
    synonymFallback: (term) => `${term} (সমার্থক ধারণা)`,
    examTip1: (title) => `"${title}" অধ্যায়ের উত্তর লেখার সময় সঠিক সংজ্ঞা, পয়েন্ট (১, ২, ৩) ও একটি উদাহরণসহ লিখবে।`,
    examTip2: '২, ৩ ও ৪ নম্বরের প্রশ্নে মূল শব্দগুলো (keywords) আন্ডারলাইন বা সূত্র বক্স করে দেখাবে।',
    examTip3: 'MCQ ও বিবৃতি-ভিত্তিক প্রশ্নে "শুধুমাত্র", "সর্বদা" ও "নয়" শব্দগুলো ভালোভাবে যাচাই করে নেবে।',
    examTip4: 'প্রতিটি প্রশ্নের নিচে থাকা "নিজে উত্তর বুঝে নাও" ধাপগুলো অনুসরণ করে মুখস্থ ছাড়াই উত্তর লেখার দক্ষতা বাড়াও।',
    factLine: (idx, topic, title, domainText) =>
      `গুরুত্বপূর্ণ তথ্য ${idx}: "${title}"-এর "${topic}" অংশে ${domainText} সম্পর্কিত পরীক্ষামুখী নিয়মগুলো রয়েছে।`,
    highlightLine: (idx, topic, title) =>
      `পাঠ বিশ্লেষণ ${idx}: "${title}"-এর "${topic}" অংশে সহজ ধারণা থেকে শুরু করে মূল নিয়ম ও প্রয়োগ ধাপে ধাপে বোঝানো হয়েছে।`,
    realLifeList: (primary, secondary, title, subject) => [
      `বাস্তব প্রয়োগ ১: দৈনন্দিন জীবনে ${subject}-এর "${primary}" ধারণাটি সরাসরি কাজে লাগে।`,
      `বাস্তব প্রয়োগ ২: "${title}"-এর "${secondary}" নিয়ম জানলে ব্যবহারিক সমস্যা সহজে বিশ্লেষণ করা যায়।`,
      'পরীক্ষার সংযোগ: বোর্ড ও প্রতিযোগিতামূলক পরীক্ষায় এমন বাস্তব উদাহরণ থেকেই ধারণা-ভিত্তিক প্রশ্ন আসে।',
    ],
    formulaPrefix: (idx, topic, domainText) =>
      `নিয়ম / সূত্র ${idx} (${topic}): ${domainText} অনুযায়ী সংজ্ঞা → শর্ত/সূত্র → উদাহরণ এই ক্রম অনুসরণ করো।`,
    q2Stem: (topic, title) => `"${title}" অধ্যায়ের ভিত্তিতে "${topic}" কী? একটি উদাহরণসহ সংক্ষেপে লেখো। (২ নম্বর)`,
    q2Ans: (topic, title, subject, domainText) =>
      `${subject}-এর "${title}" অধ্যায়ে "${topic}" একটি প্রধান ধারণা যা ${domainText} প্রকাশ করে।\n\nমূল উত্তর:\n১) সংজ্ঞা: "${topic}" অধ্যায়ের নির্দিষ্ট নীতিকে স্পষ্ট ও সংক্ষিপ্তভাবে বোঝায়।\n২) উদাহরণ/গুরুত্ব: পাঠ্যবইয়ের একটি প্রাসঙ্গিক উদাহরণ দিয়ে এর ব্যবহার প্রমাণ করা যায়।`,
    q3Stem: (topic, title) => `"${title}" অধ্যায় অনুযায়ী "${topic}"-এর তিনটি মূল বৈশিষ্ট্য বা ধাপ লেখো। (৩ নম্বর)`,
    q3Ans: (topic, title, topics, domainText) =>
      `"${title}" অধ্যায়ের "${topic}" সম্পর্কিত তিনটি মূল বৈশিষ্ট্য (${domainText}):\n১) মৌলিক ভিত্তি: "${topic}"-এর সঠিক সংজ্ঞা ও ধারণা।\n২) নিয়ম ও প্রয়োগ: ${topics[1] || topic} সংক্রান্ত নীতির ধারাবাহিক ব্যবহার।\n৩) উদাহরণ ও গুরুত্ব: ${topics[2] || 'বাস্তব উদাহরণ'}-এর মাধ্যমে বিষয়টির প্রমাণ।`,
    q4Stem: (topic, title) => `"${title}" অধ্যায়ের "${topic}" এবং সংশ্লিষ্ট মূল বিষয়সমূহের বিশদ আলোচনা করো। (৪ নম্বর)`,
    q4Ans: (topic, title, overview, topics, domainText) =>
      `সূচনা: "${title}" অধ্যায়ে "${topic}" একটি কেন্দ্রীয় আলোচ্য বিষয়। ${overview}\n\nবিশদ আলোচনা (${domainText}):\n• ধাপ ১ (মূল নীতি): ${topics[0] || topic}-এর সংজ্ঞা ও তাত্ত্বিক ভিত্তি।\n• ধাপ ২ (প্রয়োগ ও উদাহরণ): ${topics[1] || topic} কীভাবে বাস্তব উদাহরণে কাজ করে।\n• ধাপ ৩ (পরীক্ষামুখী দিক): ${topics[2] || topic}-এর সাথে সম্পর্কিত সতর্কতা ও বিশ্লেষণ।\n\nউপসংহার: এই দিকগুলো সঠিকভাবে বুঝলে পুরো অধ্যায়টি সহজে আয়ত্ত হয়।`,
    mcqStem: (idx, title, topic) => `প্রশ্ন ${idx}: "${title}" অধ্যায় অনুযায়ী "${topic}" সম্পর্কে কোনটি সঠিক?`,
    mcqCorrect: (topic, domainText) => `"${topic}" এই অধ্যায়ের মূল বিষয় হিসেবে ${domainText}-এর সাথে যুক্ত`,
    mcqDistractors: [
      'এই অধ্যায়ের পাঠ্যসূচির সাথে এর কোনো সম্পর্ক নেই',
      'এটি কেবল একটি অপ্রমাণিত অনুমান মাত্র',
      'উপরের কোনোটিই পাঠ্যবইয়ের নিয়মের সাথে মেলে না',
    ],
    mcqExplain: (topic, title, domainText) =>
      `সঠিক উত্তর: "${topic}" হলো "${title}" অধ্যায়ের মূল অংশ যেখানে ${domainText} ব্যবহৃত হয়েছে।`,
    conceptStem: (topic, title) => `ধারণা-ভিত্তিক প্রশ্ন (${title}): "${topic}"-এর মূল নীতি কেন ও কীভাবে কাজ করে?`,
    conceptPrinciple: (topic, subject) => `${subject}-এ "${topic}"-এর মৌলিক নীতি`,
    conceptAns: (topic, title, domainText) =>
      `"${title}"-এ "${topic}" শুধু মুখস্থ করার তথ্য নয়, বরং ${domainText}-এর মাধ্যমে কারণ ও ফলাফলের সম্পর্ক দেখায়। পরিস্থিতি বদলালে এই মূল নীতিই ফলাফল নির্ধারণ করে।`,
    conceptApp: (domainText) => `পরীক্ষার প্রয়োগ: ${domainText} ভিত্তিক বিশ্লেষণাত্মক প্রশ্নে সরাসরি কাজে লাগে।`,
    stmtLead: (title, topic) => `"${title}" অধ্যায়ের "${topic}" সম্পর্কে নিচের বিবৃতি দুটি বিবেচনা করো:`,
    stmt1: (title, topic) => `বিবৃতি I: "${title}" অধ্যায়ে "${topic}" একটি মূল পাঠ্য বিষয় যা পরবর্তী নিয়মগুলো বুঝতে সাহায্য করে।`,
    stmt1Verify: 'সত্য — সূচীপত্রে এটি মূল অংশ হিসেবে সরাসরি অন্তর্ভুক্ত রয়েছে।',
    stmt2: (topic, domainText) => `বিবৃতি II: "${topic}" বিশ্লেষণের সময় ${domainText} অনুসরণ করলে সঠিক সমাধান পাওয়া যায়।`,
    stmt2Verify: 'সত্য — স্পষ্ট সংজ্ঞা, ধাপ ও উদাহরণ ধারণাটিকে প্রমাণিত করে।',
    stmtOptions: ['শুধুমাত্র বিবৃতি I সঠিক', 'শুধুমাত্র বিবৃতি II সঠিক', 'বিবৃতি I ও II উভয়ই সঠিক', 'উভয় বিবৃতিই ভুল'],
    stmtExplain: (title, topic) =>
      `বিবৃতি I ও II উভয়ই সঠিক কারণ "${topic}" হলো "${title}"-এর অংশ এবং সুশৃঙ্খল পদ্ধতি সঠিক উত্তর নিশ্চিত করে।`,
    logicAsks: {
      '2m': (topic) => `প্রশ্নটি "${topic}"-এর স্পষ্ট সংজ্ঞা এবং একটি ছোট উদাহরণ জানতে চেয়েছে।`,
      '3m': (topic, title) => `প্রশ্নটি "${title}" (${topic})-এর ৩টি আলাদা বৈশিষ্ট্য বা ধাপ জানতে চেয়েছে।`,
      '4m': (topic, title) => `প্রশ্নটি "${title}" (${topic})-এর বিস্তারিত ব্যাখ্যা, নিয়ম ও উপসংহার চেয়েছে।`,
      mcq: (topic) => `চারটি বিকল্পের মধ্যে "${topic}" সম্পর্কে সঠিক পাঠ্য তথ্যটি চিহ্নিত করতে হবে।`,
      concept: (topic) => `এখানে জানতে চাওয়া হয়েছে "${topic}"-এর মূল নীতি কীভাবে ও কেন প্রয়োগ হয়।`,
      statement: (title) => `"${title}" অধ্যায়ের তথ্যের আলোকে প্রতিটি বিবৃতি আলাদাভাবে সত্য না মিথ্যা যাচাই করতে হবে।`,
    },
    logicPoints: {
      '2m': (topic) => [`"${topic}"-এর সঠিক সংজ্ঞা (১ নম্বর)`, 'একটি প্রাসঙ্গিক উদাহরণ বা শর্ত (১ নম্বর)'],
      '3m': (topic) => [`${topic}-এর মূল নীতি`, 'ধারাবাহিক ৩টি পয়েন্ট', 'প্রতিটি পয়েন্টে সংক্ষিপ্ত যুক্তি'],
      '4m': (topic) => ['সূচনা ও সংজ্ঞা', `${topic}-এর নিয়ম বা পদ্ধতির বিশ্লেষণ`, 'উদাহরণ বা প্রমাণ', 'উপসংহার'],
      mcq: (topic) => [`"${topic}"-এর মূল নিয়ম মনে করা`, 'ভুল বিকল্পগুলো বাদ দেওয়া'],
      concept: (topic) => [`"${topic}"-এর মূল নীতি উল্লেখ করা`, 'কারণ ও ফলাফল যুক্ত করা'],
      statement: () => ['প্রতিটি বিবৃতি আলাদাভাবে যাচাই করা', '"শুধুমাত্র" বা "সর্বদা" শব্দগুলো লক্ষ্য করা'],
    },
    logicFrame: {
      '2m': (topic) => `প্রথমে ১-২ বাক্যে "${topic}"-এর সংজ্ঞা লিখে নিচে "উদাহরণ:" যোগ করলে ২/২ নম্বর নিশ্চিত হয়।`,
      '3m': () => '১, ২, ৩ পয়েন্টে মূল শব্দগুলো আন্ডারলাইন করে পরিষ্কারভাবে লিখো।',
      '4m': (topic, subject) => `${subject}-এর নিয়ম অনুযায়ী সূচনা → মূল পয়েন্ট (${topic}) → উদাহরণ → উপসংহার আকারে উত্তর সাজাও।`,
      mcq: () => 'প্রথমে অসঙ্গত বিকল্পগুলো বাদ দিয়ে (Elimination) সবচেয়ে সঠিক বিকল্পটি বেছে নাও।',
      concept: (topic) => `"মূল নীতি" দিয়ে শুরু করে "${topic}" কীভাবে সমস্যায় কাজে লাগে তা ব্যাখ্যা করো।`,
      statement: () => 'বিবৃতি I ও II আলাদাভাবে সত্য/মিথ্যা যাচাই করে সঠিক বিকল্পটি নির্বাচন করো।',
    },
    mathGiven: (topic, title) => `"${title}" অধ্যায়ের "${topic}" প্রশ্নে প্রদত্ত মান, সমীকরণ ও শর্তগুলো প্রথমে লিখে নাও।`,
    mathFormula: (topic) => `${topic}-এর মানক সূত্র / উপপাদ্য যা প্রদত্ত মানগুলোকে অজ্ঞাত মানের সাথে যুক্ত করে।`,
    mathSteps: (topic, title) => [
      `ধাপ ১ (প্রদত্ত মান): "${title}" থেকে প্রদত্ত সকল সংখ্যা, চলক ও একক (units) আলাদা করে লিখো।`,
      `ধাপ ২ (সূত্র / উপপাদ্য): "${topic}"-এর উপযুক্ত সূত্রটি পরিষ্কারভাবে লিখো।`,
      'ধাপ ৩ (মান বসানো ও সরলীকরণ): সূত্রে মান বসিয়ে প্রতিটি গাণিতিক ধাপ ধারাবাহিকভাবে দেখাও।',
      'ধাপ ৪ (যাচাই ও চূড়ান্ত উত্তর): চিহ্ন ও একক পরীক্ষা করে বক্সে চূড়ান্ত উত্তর লিখো।',
    ],
    mathUnits: 'প্রশ্ন অনুযায়ী সঠিক একক (m, cm, বর্গ একক ইত্যাদি) ব্যবহার করো।',
    mathFinalAnswer: (topic) => `"${topic}"-এর এককসহ সঠিক গাণিতিক চূড়ান্ত উত্তর।`,
    mathPractice: (topic, title) => `নিজে অনুশীলন করো: "${title}" থেকে "${topic}" সংক্রান্ত আরেকটি প্রশ্ন এই ৪টি ধাপে সমাধান করো।`,
  },
  en: {
    teacherIntro: (title, subject, cls, domainText) =>
      `Hello students! Welcome to Amar Sapon. In this unit on "${title}" (${subject} · ${cls}), we will build from simple everyday intuition to complete mastery of ${domainText}, followed by self-guided answer-understanding breakdowns.`,
    overviewHeading: 'Chapter Introduction & Core Framework',
    overviewIntuition: (title, subject) =>
      `Simple Intuition: Imagine observing a familiar everyday situation — "${title}" explains how ${subject} organizes that real pattern into clear, repeatable rules you can reason through yourself.`,
    overviewText: (title, overview, subject, domainText) =>
      `"${title}" is a foundational unit in ${subject}. ${overview}\n\nRather than memorizing isolated lines, this guide connects ${domainText} step-by-step so every rule, example, and exam answer makes logical sense.`,
    topicFocusHeading: (idx, topic) => `Key Concept ${idx}: ${topic}`,
    topicIntuition: (topic, subject) =>
      `Start simply: In ${subject}, "${topic}" acts as the core building block—once its basic purpose is clear, multi-step textbook questions become straightforward.`,
    topicFocusBody: (topic, title, subject, domainText) =>
      `Within "${title}" (${subject}), "${topic}" anchors how students understand and apply the chapter (${domainText}):\n• Core Meaning: Define precisely what "${topic}" represents and where it applies.\n• Working Rule / Mechanism: Trace step-by-step how "${topic}" behaves under standard textbook conditions.\n• Applied Check: Connect the concept to a concrete example so you can verify answers independently.`,
    summaryHeading: 'Quick Revision & Self-Check Summary',
    summaryIntuition: (title) =>
      `Before solving exercises on "${title}", keep the 3-step ladder ready: Core Definition → Governing Rule/Procedure → Verified Example.`,
    summaryText: (title, topics) =>
      `Connect all subtopics of "${title}" (${topics.join(', ')}) together and practice writing structured 2, 3, and 4 Marks answers using the "How to Understand & Frame This Answer" cards below each question.`,
    vocabMeaning: (term, subject, title) =>
      `"${term}" — Essential syllabus concept in ${subject} ("${title}") used to state definitions, laws, or practical procedures accurately.`,
    vocabUsage: (term, title) =>
      `Directly tested in textbook explanations, short notes, and application problems within "${title}".`,
    antonymFallback: 'Opposite / Contrasting concept',
    synonymFallback: (term) => `${term} (Equivalent term)`,
    examTip1: (title) => `In "${title}", pair every core definition with numbered analytical points and one concrete syllabus example.`,
    examTip2: 'Highlight key terms, units, or governing rules/formulas cleanly in 2, 3, and 4 Marks responses.',
    examTip3: 'In MCQs and Statement I & II drills, check extreme qualifiers such as "only", "always", or "never".',
    examTip4: 'Use the "Answer Logic" breakdown beneath every question to learn why the answer is framed that way instead of rote-memorizing.',
    factLine: (idx, topic, title, domainText) =>
      `Key Fact ${idx}: "${topic}" in "${title}" establishes essential principles covering ${domainText}.`,
    highlightLine: (idx, topic, title) =>
      `Section Walkthrough ${idx}: In "${title}", "${topic}" moves progressively from intuitive observation to formal rules and practical verification.`,
    realLifeList: (primary, secondary, title, subject) => [
      `Everyday Connection 1: "${primary}" in ${subject} explains common real-world tools, observations, or civic/workplace decisions.`,
      `Everyday Connection 2: Applying "${secondary}" from "${title}" helps troubleshoot practical cases systematically instead of guessing.`,
      `Exam Application: Board and competitive papers frequently test "${primary}" through scenario-based questions.`,
    ],
    formulaPrefix: (idx, topic, domainText) =>
      `Core Rule / Framework ${idx} (${topic}): Structure ${domainText} as Condition/Input → Governing Rule → Verified Output.`,
    q2Stem: (topic, title) => `With reference to "${title}", explain "${topic}" clearly with one supporting example. (2 Marks)`,
    q2Ans: (topic, title, subject, domainText) =>
      `In ${subject} ("${title}"), "${topic}" is a core syllabus concept built around ${domainText}.\n\nKey Answer:\n1) Definition: "${topic}" describes the specific rule, property, or process governing this subtopic under standard conditions.\n2) Example / Significance: Applying it to a textbook case demonstrates how input conditions reliably produce the expected result.`,
    q3Stem: (topic, title) => `Explain three key features or steps of "${topic}" from "${title}". (3 Marks)`,
    q3Ans: (topic, title, topics, domainText) =>
      `Three major aspects of "${topic}" in "${title}" (${domainText}) are:\n1) Foundational Principle: Exact meaning and scope of "${topic}" within the unit.\n2) Functional Rule / Process: Step-by-step relation linking "${topic}" with ${topics[1] || 'core rules'}.\n3) Practical / Exam Application: Verified outcome shown through ${topics[2] || 'a concrete example'}.`,
    q4Stem: (topic, title) => `Discuss "${topic}" and its connected principles in "${title}" in detail. (4 Marks)`,
    q4Ans: (topic, title, overview, topics, domainText) =>
      `Introduction: "${topic}" forms a central pillar of "${title}". ${overview}\n\nDetailed Breakdown (${domainText}):\n• Core Foundation: Clear explanation and standard conditions of ${topics[0] || topic}.\n• Mechanism & Execution: How ${topics[1] || topic} operates step-by-step in real or exam scenarios.\n• Key Distinction & Caution: Important boundaries involving ${topics[2] || topic} that prevent common errors.\n\nConclusion: Combining definition, logical workflow, and concrete example delivers a complete, exam-ready explanation.`,
    mcqStem: (idx, title, topic) => `Question ${idx}: Regarding "${topic}" in "${title}", which statement is factually accurate?`,
    mcqCorrect: (topic, domainText) => `"${topic}" serves as a core unit concept involving ${domainText}`,
    mcqDistractors: [
      'It has no connection to the textbook syllabus or objectives',
      'It applies only as an untested guess with no governing rule',
      'None of the syllabus principles relate to it',
    ],
    mcqExplain: (topic, title, domainText) =>
      `Correct Option: "${topic}" belongs directly to "${title}" and operates through ${domainText}.`,
    conceptStem: (topic, title) => `Concept-Based Question (${title}): Why and how does "${topic}" govern problem outcomes?`,
    conceptPrinciple: (topic, subject) => `Core Principle of ${topic} in ${subject}`,
    conceptAns: (topic, title, domainText) =>
      `In "${title}", "${topic}" is not an isolated fact—it connects cause and effect through ${domainText}. Whenever conditions change, understanding this underlying principle lets you predict the correct result logically.`,
    conceptApp: (domainText) => `Exam Relevance: Directly tested in reasoning questions and numerical/case applications involving ${domainText}.`,
    stmtLead: (title, topic) => `Consider the following two statements regarding "${topic}" in "${title}":`,
    stmt1: (title, topic) => `Statement I: "${topic}" is an essential core subtopic of "${title}" that supports later concepts in the chapter.`,
    stmt1Verify: 'True — this subtopic is directly anchored in the chapter syllabus index.',
    stmt2: (topic, domainText) => `Statement II: Analyzing "${topic}" through ${domainText} helps verify answers logically rather than by guesswork.`,
    stmt2Verify: 'True — connecting principles, conditions, and examples ensures accurate verification.',
    stmtOptions: ['Only Statement I is correct', 'Only Statement II is correct', 'Both Statements I and II are correct', 'Neither Statement I nor II is correct'],
    stmtExplain: (title, topic) =>
      `Both Statement I and II are correct because "${topic}" is integral to "${title}" and systematic analysis leads to reliable answers.`,
    logicAsks: {
      '2m': (topic) => `The question asks for a crisp definition of "${topic}" paired with one supporting example or condition.`,
      '3m': (topic, title) => `The question expects 3 distinct, well-explained features or steps from "${title}" (${topic}).`,
      '4m': (topic, title) => `The question demands an in-depth breakdown of "${title}" (${topic}) covering concept, mechanism/example, and conclusion.`,
      mcq: (topic) => `You must identify the factually accurate textbook property about "${topic}" while eliminating distractors.`,
      concept: (topic) => `This tests whether you know the underlying "why" and practical rule behind "${topic}".`,
      statement: (title) => `You must evaluate each statement independently against "${title}" facts before picking the combined option.`,
    },
    logicPoints: {
      '2m': (topic) => [`Exact textbook definition of ${topic} (1 mark)`, 'One valid example or condition (1 mark)'],
      '3m': (topic) => [`Core definition of ${topic}`, '3 distinct numbered points', 'Brief justification or example per point'],
      '4m': (topic) => ['Clear introduction & definition', `Detailed mechanism/rules of ${topic}`, 'Concrete worked example or evidence', 'Concise concluding takeaway'],
      mcq: (topic) => [`Recall the primary rule of ${topic}`, 'Eliminate options with extreme or unrelated claims'],
      concept: (topic) => [`State the core principle of ${topic}`, 'Link cause -> effect -> exam application'],
      statement: () => ['Verify Statement I independently', 'Check Statement II for qualifiers like "only" or "always"'],
    },
    logicFrame: {
      '2m': (topic) => `Write a clear definition of "${topic}" in 1–2 sentences first, then add an "Example:" line below it to secure full 2/2 marks.`,
      '3m': () => 'Present 3 clean numbered bullets with bold/underlined keywords so each point earns 1 full mark.',
      '4m': (topic, subject) => `Follow ${subject} examiner structure: Introduction → Core Analytical Points on "${topic}" → Example → Conclusion.`,
      mcq: () => 'Cross out obviously false distractors first, then match the remaining option directly to the textbook rule.',
      concept: (topic) => `Begin with "Core Principle:", explain why "${topic}" governs the outcome, and end with one application.`,
      statement: () => 'Mark each statement True or False separately before matching with the four option combinations.',
    },
    mathGiven: (topic, title) => `Identify all given numerical quantities, variables, and conditions from "${title}" (${topic}) before calculating.`,
    mathFormula: (topic) => `Governing formula / theorem for ${topic} linking the known values to the required unknown.`,
    mathSteps: (topic, title) => [
      `Step 1 (Given): List every known quantity, symbol, and unit cleanly from "${title}".`,
      `Step 2 (Formula / Theorem): State the exact formula or geometric/algebraic rule for "${topic}".`,
      'Step 3 (Substitution & Simplification): Substitute known values carefully and simplify line by line without skipping arithmetic.',
      'Step 4 (Verification & Final Answer): Check signs and standard units, then present the final answer clearly.',
    ],
    mathUnits: 'Include standard SI, geometric, or currency/unit labels (cm, m², units, etc.) as required by the problem.',
    mathFinalAnswer: (topic) => `Verified exact mathematical result for "${topic}" with proper units.`,
    mathPractice: (topic, title) => `Self-Practice: Solve one textbook exercise problem on "${topic}" from "${title}" using this exact 4-step layout.`,
  },
};

export function buildAnswerLogicFallback(
  kind: '2m' | '3m' | '4m' | 'mcq' | 'concept' | 'statement',
  topic: string,
  chapterTitle: string,
  subjectName: string,
  language: LanguageCode
): AnswerLogicBreakdown {
  const tpl = LOCALE_TEMPLATES[language] || LOCALE_TEMPLATES.en;
  return {
    whatQuestionAsks: tpl.logicAsks[kind](topic, chapterTitle),
    requiredKeyPoints: tpl.logicPoints[kind](topic, chapterTitle),
    howAnswerIsFramed: tpl.logicFrame[kind](topic, subjectName),
  };
}

export function buildMathStepsFallback(
  topic: string,
  chapterTitle: string,
  language: LanguageCode
): MathSolutionSteps {
  const tpl = LOCALE_TEMPLATES[language] || LOCALE_TEMPLATES.en;
  return {
    given: tpl.mathGiven(topic, chapterTitle),
    formulaOrRule: tpl.mathFormula(topic),
    stepByStepSolution: tpl.mathSteps(topic, chapterTitle),
    units: tpl.mathUnits,
    finalAnswer: tpl.mathFinalAnswer(topic),
    practiceProblem: tpl.mathPractice(topic, chapterTitle),
  };
}

export function buildLocalFallbackTeachingLesson(input: FallbackLessonInput): AITeachingLesson {
  if (isLetterToGodChapter(input.chapterId, input.chapterTitle)) {
    return sanitizeTeachingLesson(
      buildLetterToGodFallbackLesson({
        chapterId: input.chapterId,
        chapterTitle: input.chapterTitle,
        track: input.track,
        classLabel: input.classLabel,
        subjectName: input.subjectName,
        language: input.language,
      })
    );
  }
  const tpl = LOCALE_TEMPLATES[input.language] || LOCALE_TEMPLATES.en;
  const languageName =
    LANGUAGES.find((l) => l.code === input.language)?.nativeName || 'English';

  const domain = detectSubjectDomain(input.subjectName, input.chapterId, input.track);
  const domainText = DOMAIN_CONTEXT[domain][input.language] || DOMAIN_CONTEXT[domain].en;

  const cleanSubtopics = (input.subtopics || [])
    .map((s) => s.trim())
    .filter(Boolean);
  const effectiveTopics =
    cleanSubtopics.length > 0
      ? cleanSubtopics.slice(0, 6)
      : [input.chapterTitle, input.subjectName];

  const t1 = effectiveTopics[0] || input.chapterTitle;
  const t2 = effectiveTopics[1] || effectiveTopics[0] || input.chapterTitle;
  const t3 = effectiveTopics[2] || effectiveTopics[1] || effectiveTopics[0] || input.chapterTitle;
  const topicCycle = [t1, t2, t3];

  const safeOverview =
    input.briefOverview?.trim() ||
    `${input.chapterTitle} (${input.subjectName} — ${input.classLabel})`;

  const includeSynonymsAntonyms = isEnglishOrAssameseMilSubject(
    input.subjectName,
    input.chapterId
  );
  const englishOnlySubject = isEnglishSubjectOnly(input.subjectName, input.chapterId);
  const isMath = isMathSubject(input.subjectName, input.chapterId);

  const vocabTerms = Array.from(
    new Set([...effectiveTopics, input.chapterTitle, input.subjectName])
  ).slice(0, 6);

  const wordMeanings = vocabTerms.map((term, idx) => ({
    id: `wm-fb-${idx + 1}`,
    term,
    englishWord: term,
    meaning: tpl.vocabMeaning(term, input.subjectName, input.chapterTitle),
    ...(includeSynonymsAntonyms
      ? englishOnlySubject
        ? {
            antonym: 'Opposite / Contrasting English term',
            synonym: `${term} (Equivalent English word)`,
          }
        : {
            antonym: tpl.antonymFallback,
            synonym: tpl.synonymFallback(term),
          }
      : {}),
    usageContext: tpl.vocabUsage(term, input.chapterTitle),
    examImportant: idx < 4,
  }));

  const stepByStepExplanation = [
    {
      heading: tpl.overviewHeading,
      simpleIntuition: tpl.overviewIntuition(input.chapterTitle, input.subjectName),
      explanation: tpl.overviewText(input.chapterTitle, safeOverview, input.subjectName, domainText),
      ...(isMath
        ? {
            mathSteps: buildMathStepsFallback(t1, input.chapterTitle, input.language),
          }
        : {}),
    },
    ...topicCycle.map((topic, idx) => ({
      heading: tpl.topicFocusHeading(idx + 1, topic),
      simpleIntuition: tpl.topicIntuition(topic, input.subjectName),
      explanation: tpl.topicFocusBody(topic, input.chapterTitle, input.subjectName, domainText),
      ...(isMath
        ? {
            mathSteps: buildMathStepsFallback(topic, input.chapterTitle, input.language),
          }
        : {}),
    })),
    {
      heading: tpl.summaryHeading,
      simpleIntuition: tpl.summaryIntuition(input.chapterTitle),
      explanation: tpl.summaryText(input.chapterTitle, effectiveTopics),
    },
  ];

  const qa2Marks: AITeachingQA[] = topicCycle.map((topic, idx) => ({
    id: `fb-2m-${idx + 1}`,
    marks: 2,
    question: tpl.q2Stem(topic, input.chapterTitle),
    answer: tpl.q2Ans(topic, input.chapterTitle, input.subjectName, domainText),
    keyPoints: [topic, effectiveTopics[(idx + 1) % effectiveTopics.length] || input.chapterTitle],
    difficulty: idx === 0 ? 'Easy' : 'Medium',
    topicTag: topic,
    answerLogic: buildAnswerLogicFallback('2m', topic, input.chapterTitle, input.subjectName, input.language),
    ...(isMath ? { mathSteps: buildMathStepsFallback(topic, input.chapterTitle, input.language) } : {}),
  }));

  const qa3Marks: AITeachingQA[] = [t1, t2].map((topic, idx) => ({
    id: `fb-3m-${idx + 1}`,
    marks: 3,
    question: tpl.q3Stem(topic, input.chapterTitle),
    answer: tpl.q3Ans(topic, input.chapterTitle, effectiveTopics, domainText),
    keyPoints: effectiveTopics.slice(0, 3),
    difficulty: idx === 0 ? 'Medium' : 'Board-Hard',
    topicTag: topic,
    answerLogic: buildAnswerLogicFallback('3m', topic, input.chapterTitle, input.subjectName, input.language),
    ...(isMath ? { mathSteps: buildMathStepsFallback(topic, input.chapterTitle, input.language) } : {}),
  }));

  const qa4Marks: AITeachingQA[] = [t1, t3].map((topic, idx) => ({
    id: `fb-4m-${idx + 1}`,
    marks: 4,
    question: tpl.q4Stem(topic, input.chapterTitle),
    answer: tpl.q4Ans(topic, input.chapterTitle, safeOverview, effectiveTopics, domainText),
    keyPoints: effectiveTopics.slice(0, 4),
    difficulty: 'Board-Hard',
    topicTag: topic,
    answerLogic: buildAnswerLogicFallback('4m', topic, input.chapterTitle, input.subjectName, input.language),
    ...(isMath ? { mathSteps: buildMathStepsFallback(topic, input.chapterTitle, input.language) } : {}),
  }));

  const mcqs: AITeachingLesson['mcqs'] = topicCycle.map((topic, idx) => ({
    id: `fb-mcq-${idx + 1}`,
    question: tpl.mcqStem(idx + 1, input.chapterTitle, topic),
    options: [
      tpl.mcqCorrect(topic, domainText),
      tpl.mcqDistractors[0],
      tpl.mcqDistractors[1],
      tpl.mcqDistractors[2],
    ],
    correctIndex: 0,
    explanation: tpl.mcqExplain(topic, input.chapterTitle, domainText),
    difficulty: idx === 0 ? 'Easy' : idx === 1 ? 'Medium' : 'Board-Hard',
    topicTag: topic,
    answerLogic: buildAnswerLogicFallback('mcq', topic, input.chapterTitle, input.subjectName, input.language),
    ...(isMath ? { mathSteps: buildMathStepsFallback(topic, input.chapterTitle, input.language) } : {}),
  }));

  const conceptQuestions: AITeachingLesson['conceptQuestions'] = [t1, t2].map((topic, idx) => ({
    id: `fb-concept-${idx + 1}`,
    question: tpl.conceptStem(topic, input.chapterTitle),
    corePrinciple: tpl.conceptPrinciple(topic, input.subjectName),
    answer: tpl.conceptAns(topic, input.chapterTitle, domainText),
    examApplication: tpl.conceptApp(domainText),
    difficulty: idx === 0 ? 'Medium' : 'Board-Hard',
    topicTag: topic,
    answerLogic: buildAnswerLogicFallback('concept', topic, input.chapterTitle, input.subjectName, input.language),
    ...(isMath ? { mathSteps: buildMathStepsFallback(topic, input.chapterTitle, input.language) } : {}),
  }));

  const statementQuestions: AITeachingLesson['statementQuestions'] = [t1, t2].map((topic, idx) => ({
    id: `fb-stmt-${idx + 1}`,
    style: idx === 0 ? 'Statement I & II' : 'Assertion-Reason',
    leadQuestion: tpl.stmtLead(input.chapterTitle, topic),
    statements: [
      {
        label: idx === 0 ? 'I' : 'Assertion (A)',
        text: tpl.stmt1(input.chapterTitle, topic),
        isTrue: true,
        verification: tpl.stmt1Verify,
      },
      {
        label: idx === 0 ? 'II' : 'Reason (R)',
        text: tpl.stmt2(topic, domainText),
        isTrue: true,
        verification: tpl.stmt2Verify,
      },
    ],
    options: [...tpl.stmtOptions],
    correctIndex: 2,
    stepByStepExplanation: tpl.stmtExplain(input.chapterTitle, topic),
    difficulty: idx === 0 ? 'Medium' : 'Board-Hard',
    topicTag: topic,
    answerLogic: buildAnswerLogicFallback('statement', topic, input.chapterTitle, input.subjectName, input.language),
    ...(isMath ? { mathSteps: buildMathStepsFallback(topic, input.chapterTitle, input.language) } : {}),
  }));

  return {
    chapterId: input.chapterId,
    chapterTitle: input.chapterTitle,
    subject: input.subjectName,
    track: input.track,
    classLabel: input.classLabel,
    languageName,
    teacherIntro: tpl.teacherIntro(input.chapterTitle, input.subjectName, input.classLabel, domainText),
    wordMeanings,
    boardExamTips: [
      tpl.examTip1(input.chapterTitle),
      tpl.examTip2,
      tpl.examTip3,
      tpl.examTip4,
    ],
    datesRulesAndFacts: [
      ...effectiveTopics.slice(0, 4).map((t, idx) =>
        tpl.factLine(idx + 1, t, input.chapterTitle, domainText)
      ),
      tpl.factLine(5, input.chapterTitle, input.subjectName, domainText),
    ],
    lineByLineHighlights: [
      ...topicCycle.map((t, idx) => tpl.highlightLine(idx + 1, t, input.chapterTitle)),
      tpl.highlightLine(4, input.chapterTitle, input.subjectName),
    ],
    stepByStepExplanation,
    realLifeExamples: tpl.realLifeList(t1, t2, input.chapterTitle, input.subjectName),
    keyDefinitionsAndFormulas: [
      ...topicCycle.map((t, idx) => tpl.formulaPrefix(idx + 1, t, domainText)),
      tpl.formulaPrefix(4, input.chapterTitle, domainText),
    ],
    qa2Marks,
    qa3Marks,
    qa4Marks,
    mcqs,
    conceptQuestions,
    statementQuestions,
  };
}

/**
 * Generates deterministic, non-repetitive additional practice questions when expanding Q&As
 * if AI generation is temporarily unavailable or rate-limited.
 */
export function buildAdditionalQuestionsBatch(params: {
  chapterId: string;
  chapterTitle: string;
  subjectName: string;
  track: ExamTrack;
  classLabel: string;
  subtopics?: string[];
  focusTopic?: string;
  questionType: 'all' | '2m' | '3m' | '4m' | 'mcq' | 'concept' | 'statement';
  difficulty?: 'Mixed' | 'Easy' | 'Medium' | 'Board-Hard';
  batchNumber: number;
  language: LanguageCode;
  uid: string;
}): {
  qa2Marks: AITeachingQA[];
  qa3Marks: AITeachingQA[];
  qa4Marks: AITeachingQA[];
  mcqs: AITeachingLesson['mcqs'];
  conceptQuestions: AITeachingLesson['conceptQuestions'];
  statementQuestions: AITeachingLesson['statementQuestions'];
} {
  const tpl = LOCALE_TEMPLATES[params.language] || LOCALE_TEMPLATES.en;
  const domain = detectSubjectDomain(params.subjectName, params.chapterId, params.track);
  const domainText = DOMAIN_CONTEXT[domain][params.language] || DOMAIN_CONTEXT[domain].en;
  const isMath = isMathSubject(params.subjectName, params.chapterId);

  const topicsPool = [
    ...(params.focusTopic ? [params.focusTopic] : []),
    ...(params.subtopics || []).filter(Boolean),
    params.chapterTitle,
  ];
  const pickTopic = (offset: number) =>
    topicsPool[(params.batchNumber + offset) % topicsPool.length] || params.chapterTitle;

  const pickDiff = (offset: number): 'Easy' | 'Medium' | 'Board-Hard' => {
    if (params.difficulty && params.difficulty !== 'Mixed') return params.difficulty;
    const cycle: Array<'Easy' | 'Medium' | 'Board-Hard'> = ['Easy', 'Medium', 'Board-Hard'];
    return cycle[(params.batchNumber + offset) % 3];
  };

  const want = (t: '2m' | '3m' | '4m' | 'mcq' | 'concept' | 'statement') =>
    params.questionType === 'all' || params.questionType === t;

  const batchTag = `Set #${params.batchNumber}`;

  const qa2Marks: AITeachingQA[] = want('2m')
    ? [0, 1, 2].map((i) => {
        const topic = pickTopic(i);
        return {
          id: `${params.chapterId}-2m-${params.uid}-${i + 1}`,
          marks: 2,
          question: `[${batchTag}.${i + 1}] ${tpl.q2Stem(topic, params.chapterTitle)}`,
          answer: tpl.q2Ans(topic, params.chapterTitle, params.subjectName, domainText),
          keyPoints: [topic, params.chapterTitle],
          difficulty: pickDiff(i),
          topicTag: topic,
          answerLogic: buildAnswerLogicFallback('2m', topic, params.chapterTitle, params.subjectName, params.language),
          ...(isMath ? { mathSteps: buildMathStepsFallback(topic, params.chapterTitle, params.language) } : {}),
        };
      })
    : [];

  const qa3Marks: AITeachingQA[] = want('3m')
    ? [0, 1, 2].map((i) => {
        const topic = pickTopic(i + 1);
        return {
          id: `${params.chapterId}-3m-${params.uid}-${i + 1}`,
          marks: 3,
          question: `[${batchTag}.${i + 1}] ${tpl.q3Stem(topic, params.chapterTitle)}`,
          answer: tpl.q3Ans(topic, params.chapterTitle, topicsPool, domainText),
          keyPoints: topicsPool.slice(0, 3),
          difficulty: pickDiff(i + 1),
          topicTag: topic,
          answerLogic: buildAnswerLogicFallback('3m', topic, params.chapterTitle, params.subjectName, params.language),
          ...(isMath ? { mathSteps: buildMathStepsFallback(topic, params.chapterTitle, params.language) } : {}),
        };
      })
    : [];

  const qa4Marks: AITeachingQA[] = want('4m')
    ? [0, 1].map((i) => {
        const topic = pickTopic(i + 2);
        return {
          id: `${params.chapterId}-4m-${params.uid}-${i + 1}`,
          marks: 4,
          question: `[${batchTag}.${i + 1}] ${tpl.q4Stem(topic, params.chapterTitle)}`,
          answer: tpl.q4Ans(topic, params.chapterTitle, `${params.chapterTitle} (${params.subjectName})`, topicsPool, domainText),
          keyPoints: topicsPool.slice(0, 4),
          difficulty: pickDiff(i + 2),
          topicTag: topic,
          answerLogic: buildAnswerLogicFallback('4m', topic, params.chapterTitle, params.subjectName, params.language),
          ...(isMath ? { mathSteps: buildMathStepsFallback(topic, params.chapterTitle, params.language) } : {}),
        };
      })
    : [];

  const mcqs: AITeachingLesson['mcqs'] = want('mcq')
    ? [0, 1, 2, 3].map((i) => {
        const topic = pickTopic(i);
        return {
          id: `${params.chapterId}-mcq-${params.uid}-${i + 1}`,
          question: `[${batchTag}.${i + 1}] ${tpl.mcqStem(params.batchNumber * 4 + i + 1, params.chapterTitle, topic)}`,
          options: [
            tpl.mcqCorrect(topic, domainText),
            tpl.mcqDistractors[0],
            tpl.mcqDistractors[1],
            tpl.mcqDistractors[2],
          ],
          correctIndex: 0,
          explanation: tpl.mcqExplain(topic, params.chapterTitle, domainText),
          difficulty: pickDiff(i),
          topicTag: topic,
          answerLogic: buildAnswerLogicFallback('mcq', topic, params.chapterTitle, params.subjectName, params.language),
          ...(isMath ? { mathSteps: buildMathStepsFallback(topic, params.chapterTitle, params.language) } : {}),
        };
      })
    : [];

  const conceptQuestions: AITeachingLesson['conceptQuestions'] = want('concept')
    ? [0, 1, 2].map((i) => {
        const topic = pickTopic(i);
        return {
          id: `${params.chapterId}-con-${params.uid}-${i + 1}`,
          question: `[${batchTag}.${i + 1}] ${tpl.conceptStem(topic, params.chapterTitle)}`,
          corePrinciple: tpl.conceptPrinciple(topic, params.subjectName),
          answer: tpl.conceptAns(topic, params.chapterTitle, domainText),
          examApplication: tpl.conceptApp(domainText),
          difficulty: pickDiff(i + 1),
          topicTag: topic,
          answerLogic: buildAnswerLogicFallback('concept', topic, params.chapterTitle, params.subjectName, params.language),
          ...(isMath ? { mathSteps: buildMathStepsFallback(topic, params.chapterTitle, params.language) } : {}),
        };
      })
    : [];

  const statementQuestions: AITeachingLesson['statementQuestions'] = want('statement')
    ? [0, 1, 2].map((i) => {
        const topic = pickTopic(i);
        const isAR = i % 2 === 1;
        return {
          id: `${params.chapterId}-stmt-${params.uid}-${i + 1}`,
          style: isAR ? 'Assertion-Reason' : 'Statement I & II',
          leadQuestion: `[${batchTag}.${i + 1}] ${tpl.stmtLead(params.chapterTitle, topic)}`,
          statements: [
            {
              label: isAR ? 'Assertion (A)' : 'I',
              text: tpl.stmt1(params.chapterTitle, topic),
              isTrue: true,
              verification: tpl.stmt1Verify,
            },
            {
              label: isAR ? 'Reason (R)' : 'II',
              text: tpl.stmt2(topic, domainText),
              isTrue: true,
              verification: tpl.stmt2Verify,
            },
          ],
          options: [...tpl.stmtOptions],
          correctIndex: 2,
          stepByStepExplanation: tpl.stmtExplain(params.chapterTitle, topic),
          difficulty: pickDiff(i + 1),
          topicTag: topic,
          answerLogic: buildAnswerLogicFallback('statement', topic, params.chapterTitle, params.subjectName, params.language),
          ...(isMath ? { mathSteps: buildMathStepsFallback(topic, params.chapterTitle, params.language) } : {}),
        };
      })
    : [];

  return {
    qa2Marks,
    qa3Marks,
    qa4Marks,
    mcqs,
    conceptQuestions,
    statementQuestions,
  };
}

/**
 * Ensures any AI-generated or cached lesson always contains complete non-empty
 * syllabus & exercise sections grounded in the selected chapter/subject, enforces
 * strict Synonyms & Antonyms policy (English & Assamese MIL only), enforces Math
 * step-by-step methodology when relevant, and populates answerLogic everywhere.
 */
export function hydrateTeachingLessonWithFallback(
  rawLesson: Partial<AITeachingLesson> | null | undefined,
  input: FallbackLessonInput
): AITeachingLesson {
  const fb = buildLocalFallbackTeachingLesson(input);
  if (!rawLesson) return fb;

  const effSubject = rawLesson.subject || input.subjectName;
  const effChapterId = rawLesson.chapterId || input.chapterId;
  const effChapterTitle = rawLesson.chapterTitle || input.chapterTitle;

  const allowSynAnt = isEnglishOrAssameseMilSubject(effSubject, effChapterId);
  const englishOnlySubject = isEnglishSubjectOnly(effSubject, effChapterId);
  const isMath = isMathSubject(effSubject, effChapterId);

  const fallbackMeanings = fb.wordMeanings ?? [];
  const rawWordMeanings = Array.isArray(rawLesson.wordMeanings)
    ? rawLesson.wordMeanings
    : [];
  const hydratedWordMeanings = (
    rawWordMeanings.length > 0 ? rawWordMeanings : fallbackMeanings
  ).map((wm, idx) => {
    const cleaned = {
      ...wm,
      id: wm.id || `wm-${idx + 1}`,
      term: wm.term || wm.englishWord || effChapterTitle,
      meaning: wm.meaning || fallbackMeanings[0]?.meaning || '',
      usageContext: wm.usageContext || '',
      examImportant: Boolean(wm.examImportant),
    };
    if (!allowSynAnt) {
      delete cleaned.antonym;
      delete cleaned.synonym;
    } else if (englishOnlySubject) {
      if (cleaned.antonym && !/[a-zA-Z]/.test(cleaned.antonym)) {
        cleaned.antonym = fallbackMeanings[idx]?.antonym || 'Opposite / Contrasting English word';
      }
      if (cleaned.synonym && !/[a-zA-Z]/.test(cleaned.synonym)) {
        cleaned.synonym = fallbackMeanings[idx]?.synonym || `${cleaned.englishWord || cleaned.term} (Similar English word)`;
      }
    }
    return cleaned;
  });

  const rawSteps =
    Array.isArray(rawLesson.stepByStepExplanation) && rawLesson.stepByStepExplanation.length > 0
      ? rawLesson.stepByStepExplanation
      : fb.stepByStepExplanation;

  const hydratedSteps = rawSteps.map((step, idx) => {
    const topicHint = step.heading || effChapterTitle;
    const fbIntuition =
      fb.stepByStepExplanation[idx]?.simpleIntuition ||
      LOCALE_TEMPLATES[input.language]?.topicIntuition(topicHint, effSubject) ||
      LOCALE_TEMPLATES.en.topicIntuition(topicHint, effSubject);
    return {
      ...step,
      simpleIntuition: step.simpleIntuition?.trim() ? step.simpleIntuition : fbIntuition,
      ...(isMath && !step.mathSteps
        ? { mathSteps: buildMathStepsFallback(topicHint, effChapterTitle, input.language) }
        : {}),
    };
  });

  const hydrateQAList = (
    items: AITeachingLesson['qa2Marks'] | undefined,
    fallbackList: AITeachingLesson['qa2Marks'],
    kind: '2m' | '3m' | '4m'
  ) => {
    const src = Array.isArray(items) && items.length > 0 ? items : fallbackList;
    return src.map((q) => {
      const topic = q.topicTag || q.question.slice(0, 48) || effChapterTitle;
      const al = q.answerLogic;
      const validAl =
        al && al.whatQuestionAsks?.trim() && al.howAnswerIsFramed?.trim()
          ? {
              whatQuestionAsks: al.whatQuestionAsks,
              requiredKeyPoints:
                Array.isArray(al.requiredKeyPoints) && al.requiredKeyPoints.length > 0
                  ? al.requiredKeyPoints
                  : buildAnswerLogicFallback(kind, topic, effChapterTitle, effSubject, input.language).requiredKeyPoints,
              howAnswerIsFramed: al.howAnswerIsFramed,
            }
          : buildAnswerLogicFallback(kind, topic, effChapterTitle, effSubject, input.language);

      return {
        ...q,
        answerLogic: validAl,
        ...(isMath && !q.mathSteps
          ? { mathSteps: buildMathStepsFallback(topic, effChapterTitle, input.language) }
          : {}),
      };
    });
  };

  const rawMcqs =
    Array.isArray(rawLesson.mcqs) && rawLesson.mcqs.length > 0 ? rawLesson.mcqs : fb.mcqs;
  const hydratedMcqs = rawMcqs.map((m) => {
    const topic = m.topicTag || effChapterTitle;
    const al = m.answerLogic;
    return {
      ...m,
      answerLogic:
        al && al.whatQuestionAsks?.trim() && al.howAnswerIsFramed?.trim()
          ? al
          : buildAnswerLogicFallback('mcq', topic, effChapterTitle, effSubject, input.language),
      ...(isMath && !m.mathSteps
        ? { mathSteps: buildMathStepsFallback(topic, effChapterTitle, input.language) }
        : {}),
    };
  });

  const rawConcepts =
    Array.isArray(rawLesson.conceptQuestions) && rawLesson.conceptQuestions.length > 0
      ? rawLesson.conceptQuestions
      : fb.conceptQuestions;
  const hydratedConcepts = rawConcepts.map((c) => {
    const topic = c.topicTag || c.corePrinciple || effChapterTitle;
    const al = c.answerLogic;
    return {
      ...c,
      answerLogic:
        al && al.whatQuestionAsks?.trim() && al.howAnswerIsFramed?.trim()
          ? al
          : buildAnswerLogicFallback('concept', topic, effChapterTitle, effSubject, input.language),
      ...(isMath && !c.mathSteps
        ? { mathSteps: buildMathStepsFallback(topic, effChapterTitle, input.language) }
        : {}),
    };
  });

  const rawStatements =
    Array.isArray(rawLesson.statementQuestions) && rawLesson.statementQuestions.length > 0
      ? rawLesson.statementQuestions
      : fb.statementQuestions;
  const hydratedStatements = rawStatements.map((s) => {
    const topic = s.topicTag || effChapterTitle;
    const al = s.answerLogic;
    return {
      ...s,
      answerLogic:
        al && al.whatQuestionAsks?.trim() && al.howAnswerIsFramed?.trim()
          ? al
          : buildAnswerLogicFallback('statement', topic, effChapterTitle, effSubject, input.language),
      ...(isMath && !s.mathSteps
        ? { mathSteps: buildMathStepsFallback(topic, effChapterTitle, input.language) }
        : {}),
    };
  });

  return sanitizeTeachingLesson({
    ...fb,
    ...rawLesson,
    chapterId: effChapterId,
    chapterTitle: effChapterTitle,
    subject: effSubject,
    track: rawLesson.track || fb.track,
    classLabel: rawLesson.classLabel || fb.classLabel,
    languageName: rawLesson.languageName || fb.languageName,
    teacherIntro: rawLesson.teacherIntro?.trim() ? rawLesson.teacherIntro : fb.teacherIntro,
    wordMeanings: hydratedWordMeanings,
    boardExamTips:
      Array.isArray(rawLesson.boardExamTips) && rawLesson.boardExamTips.length > 0
        ? rawLesson.boardExamTips
        : fb.boardExamTips,
    datesRulesAndFacts:
      Array.isArray(rawLesson.datesRulesAndFacts) && rawLesson.datesRulesAndFacts.length > 0
        ? rawLesson.datesRulesAndFacts
        : fb.datesRulesAndFacts,
    lineByLineHighlights:
      Array.isArray(rawLesson.lineByLineHighlights) && rawLesson.lineByLineHighlights.length > 0
        ? rawLesson.lineByLineHighlights
        : fb.lineByLineHighlights,
    stepByStepExplanation: hydratedSteps,
    realLifeExamples:
      Array.isArray(rawLesson.realLifeExamples) && rawLesson.realLifeExamples.length > 0
        ? rawLesson.realLifeExamples
        : fb.realLifeExamples,
    keyDefinitionsAndFormulas:
      Array.isArray(rawLesson.keyDefinitionsAndFormulas) &&
      rawLesson.keyDefinitionsAndFormulas.length > 0
        ? rawLesson.keyDefinitionsAndFormulas
        : fb.keyDefinitionsAndFormulas,
    qa2Marks: hydrateQAList(rawLesson.qa2Marks, fb.qa2Marks, '2m'),
    qa3Marks: hydrateQAList(rawLesson.qa3Marks, fb.qa3Marks, '3m'),
    qa4Marks: hydrateQAList(rawLesson.qa4Marks, fb.qa4Marks, '4m'),
    mcqs: hydratedMcqs,
    conceptQuestions: hydratedConcepts,
    statementQuestions: hydratedStatements,
  });
}
