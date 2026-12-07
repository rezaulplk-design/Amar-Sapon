import { LANGUAGES } from '../data/translations.ts';
import type { AITeachingLesson, ExamTrack, LanguageCode } from '../types/edu.ts';

export interface LetterToGodFallbackParams {
  chapterId: string;
  chapterTitle: string;
  track: ExamTrack;
  classLabel: string;
  subjectName: string;
  language: LanguageCode;
}

export function isLetterToGodChapter(chapterId?: string, chapterTitle?: string): boolean {
  const id = String(chapterId || '').toLowerCase();
  const title = String(chapterTitle || '').toLowerCase();
  return id === 'seba-x-eng-ch1' || id === 'seba-x-eng-1' || title.includes('letter to god');
}

export function buildLetterToGodFallbackLesson(
  params: LetterToGodFallbackParams
): AITeachingLesson {
  const lang = params.language || 'en';
  const languageName = LANGUAGES.find((l) => l.code === lang)?.nativeName || 'English';

  if (lang === 'as') {
    return {
      chapterId: params.chapterId,
      chapterTitle: params.chapterTitle || 'A Letter to God',
      subject: params.subjectName || 'English',
      track: params.track,
      classLabel: params.classLabel,
      languageName,
      teacherIntro:
        "নমস্কাৰ মৰমৰ শিক্ষাৰ্থীসকল! আমাৰ সপোন ডিজিটেল শ্ৰেণীকোঠালৈ স্বাগতম। আজি আমি SEBA দশম শ্ৰেণীৰ 'First Flight' ইংৰাজী পাঠ্যপুথিৰ প্ৰথমটো গদ্য 'A Letter to God' (লেখক: জি. এল. ফুৱেণ্টেছ) পঢ়িম। ইয়াত কৃষক লেঞ্চোৰ ভগৱানৰ প্ৰতি অটল বিশ্বাস, শিলাবৃষ্টিৰ ধ্বংসলীলা আৰু ডাকঘৰৰ পোষ্টমাষ্টাৰজনৰ নিঃস্বাৰ্থ মানৱীয়তাৰ এক অপূৰ্ব কাহিনী বৰ্ণনা কৰা হৈছে।",
      wordMeanings: [
        {
          id: 'ltg-as-wm-1',
          term: 'Crest',
          englishWord: 'Crest',
          meaning: 'পাহাৰৰ শীৰ্ষ বা ওখ চূড়া অংশ',
          synonym: 'Peak / Summit',
          antonym: 'Valley / Base',
          usageContext: 'The house sat on the crest of a low hill.',
          examImportant: true,
        },
        {
          id: 'ltg-as-wm-2',
          term: 'Downpour',
          englishWord: 'Downpour',
          meaning: 'প্ৰবল বা মূষলধাৰ বৰষুণ',
          synonym: 'Heavy rain / Cloudburst',
          antonym: 'Drought / Drizzle',
          usageContext: 'The only thing the earth needed was a downpour.',
          examImportant: true,
        },
        {
          id: 'ltg-as-wm-3',
          term: 'Solitary',
          englishWord: 'Solitary',
          meaning: 'অকলশৰীয়া বা একমাত্ৰ',
          synonym: 'Lonely / Single',
          antonym: 'Crowded / Together',
          usageContext: 'The house was a solitary one in the entire valley.',
          examImportant: true,
        },
        {
          id: 'ltg-as-wm-4',
          term: 'Conscience',
          englishWord: 'Conscience',
          meaning: 'বিবেক বা নৈতিক অন্তৰ্মুখী চেতনা',
          synonym: 'Moral sense / Inner voice',
          antonym: 'Immorality / Indifference',
          usageContext: 'Lencho was instructed that God sees even deep in one’s conscience.',
          examImportant: true,
        },
        {
          id: 'ltg-as-wm-5',
          term: 'Amiable',
          englishWord: 'Amiable',
          meaning: 'বন্ধুত্বপূৰ্ণ আৰু মিলা-প্ৰীতিৰ মনোভাব থকা',
          synonym: 'Friendly / Pleasant',
          antonym: 'Hostile / Unfriendly',
          usageContext: 'The postmaster was a fat, amiable fellow.',
          examImportant: false,
        },
        {
          id: 'ltg-as-wm-6',
          term: 'Resolution',
          englishWord: 'Resolution',
          meaning: 'দৃঢ় সিদ্ধান্ত বা সংকল্প',
          synonym: 'Determination / Decision',
          antonym: 'Hesitation / Indecision',
          usageContext: 'The postmaster stuck to his resolution to help Lencho.',
          examImportant: false,
        },
      ],
      datesRulesAndFacts: [
        'লেখক: জি. এল. ফুৱেণ্টেছ (G.L. Fuentes); পাঠ্যপুথি: SEBA দশম শ্ৰেণী First Flight।',
        'লেঞ্চোৰ ঘৰটো এটা চাপৰ পাহাৰৰ শৃংগত (crest of a low hill) উপত্যকাটোৰ একমাত্ৰ ঘৰ আছিল।',
        'এঘণ্টা ধৰি চলা প্ৰবল শিলাবৃষ্টিয়ে পকা মাকৈৰ খেতি সম্পূৰ্ণৰূপে ধ্বংস কৰি পথাৰখন নিমখেৰে ঢকাৰ দৰে বগা কৰি পেলাইছিল।',
        'পুনৰ খেতি কৰিবলৈ আৰু পৰিয়াল বচাবলৈ লেঞ্চোৱে ভগৱানলৈ চিঠি লিখি ১০০ পেচো (100 pesos) বিচাৰিছিল।',
        'পোষ্টমাষ্টাৰে নিজৰ দৰমহাৰ এটা অংশ আৰু সহকৰ্মীসকলৰ বৰঙণিৰে মুঠ ৭০ পেচো (70 pesos) সংগ্ৰহ কৰি খামত ভৰাই পঠিয়াইছিল।',
        'বাকী ৩০ পেচো ডাকঘৰৰ কৰ্মচাৰীসকলে চুৰি কৰা বুলি ভাবি লেঞ্চোৱে তেওঁলোকক "a bunch of crooks" বুলি লিখিছিল — ইয়েই কাহিনীটোৰ মূল ব্যংগ (Irony)।',
      ],
      lineByLineHighlights: [
        'পৰিচয় (Introduction): উপত্যকাৰ পাহাৰৰ চূড়াত থকা একমাত্ৰ ঘৰটোৰ পৰা লেঞ্চোৱে নদী আৰু ফুলেৰে ভৰা মাকৈৰ পথাৰখন চাই বৰষুণৰ আশা কৰিছিল।',
        'আশা আৰু শিলাবৃষ্টি (Rain turns to Hailstorm): ডাঙৰ বৰষুণৰ টোপালবোৰক লেঞ্চোৱে নতুন মুদ্ৰা বুলি ভাবিছিল, কিন্তু হঠাতে বলা প্ৰচণ্ড বতাহ আৰু শিলাবৃষ্টিয়ে সকলো শস্য নষ্ট কৰে।',
        'ভগৱানলৈ চিঠি (Letter to God): "ভগৱান, আপুনি সহায় নকৰিলে মোৰ পৰিয়াল অনাহাৰে থাকিব — মোক ১০০ পেচো পঠিয়াওক" বুলি লিখি ডাকঘৰত চিঠি পেলায়।',
        'পোষ্টমাষ্টাৰৰ উদাৰতা (Postmaster’s Kindness): চিঠিখন পঢ়ি প্ৰথমে হাঁহিলেও পাছত লেঞ্চোৰ বিশ্বাস অটুট ৰাখিবলৈ পোষ্টমাষ্টাৰে ৭০ পেচো সংগ্ৰহ কৰি "God" বুলি চহী কৰি পঠিয়ায়।',
        'চূড়ান্ত ব্যংগ (Ironical Ending): ৭০ পেচো পাই লেঞ্চো খঙত জ্বলি-পকি উঠে আৰু দ্বিতীয় চিঠিত বাকী ৩০ পেচো পঠিয়াবলৈ কয়, কিন্তু ডাকযোগে নহয় — কাৰণ ডাকঘৰৰ মানুহবোৰক সি "bunch of crooks" বুলি ভাৱে।',
      ],
      boardExamTips: [
        'HSLC পৰীক্ষাত G.L. Fuentes নামটো আৰু ১০০ পেচো বনাম ৭০ পেচোৰ সঠিক সংখ্যাটো স্পষ্টকৈ উল্লেখ কৰিব।',
        'বৰষুণৰ টোপালক কিয় "new coins" (১০ চেণ্ট আৰু ৫ চেণ্টৰ মুদ্ৰা) কোৱা হৈছিল তাক ব্যাখ্যা কৰিব।',
        '"A bunch of crooks" সম্পৰ্কীয় প্ৰশ্নত কাহিনীৰ পৰিস্থিতিগত ব্যংগ (Situational Irony) নিশ্চিতভাৱে লিখিব।',
        'লেঞ্চো আৰু পোষ্টমাষ্টাৰ দুয়োৰে চৰিত্ৰ বিশ্লেষণ (Character Sketch) পইণ্ট আকাৰে লিখিলে পূৰ্ণ নম্বৰ পোৱা যায়।',
      ],
      stepByStepExplanation: [
        {
          heading: '১. লেঞ্চোৰ আশা আৰু পকা মাকৈৰ পথাৰ',
          simpleIntuition: 'সহজ ধাৰণা: বৰষুণৰ ওপৰত নিৰ্ভৰশীল এজন কৃষকে যেতিয়া ফচলৰ বাবে আকাশলৈ চায়, সেই আশাই কাহিনীটোৰ আৰম্ভণি।',
          explanation:
            'লেঞ্চোৰ ঘৰটো চাপৰ পাহাৰৰ চূড়াত অৱস্থিত আছিল। তাৰ পৰা নদী আৰু পকা মাকৈৰ খেতি দেখা গৈছিল। উত্তৰ-পূব আকাশত মেঘ দেখি লেঞ্চো আনন্দিত হৈছিল আৰু বৰষুণৰ টোপালক সমৃদ্ধিৰ প্ৰতীক "নতুন মুদ্ৰা" (new coins) বুলি অভিহিত কৰিছিল।',
        },
        {
          heading: '২. শিলাবৃষ্টি আৰু সম্পূৰ্ণ শস্য ধ্বংস',
          simpleIntuition: 'সহজ ধাৰণা: বৰষুণৰ লগত যেতিয়া ডাঙৰ শিল পৰে, তেতিয়া উপকাৰী পানীয়েই খেতিৰ বাবে অভিশাপ হৈ পৰে।',
          explanation:
            'কিছু সময় পাছতে বৰষুণৰ সলনি প্ৰচণ্ড বতাহৰ সৈতে ডাঙৰ ডাঙৰ শিল (hailstones) পৰিবলৈ ধৰে। প্ৰায় এঘণ্টা ধৰি চলা শিলাবৃষ্টিয়ে গছৰ পাত, ফুল আৰু মাকৈৰ খেতি সম্পূৰ্ণৰূপে ধ্বংস কৰে। পথাৰখন যেন নিমখেৰে ঢাকি থোৱাৰ দৰে বগা হৈ পৰে।',
        },
        {
          heading: '৩. অটল বিশ্বাস আৰু ভগৱানলৈ চিঠি',
          simpleIntuition: 'সহজ ধাৰণা: সকলো হেৰুওৱাৰ পাছতো লেঞ্চোৱে কেৱল ঈশ্বৰৰ ওপৰতে একমাত্ৰ ভৰসা ৰাখিছিল।',
          explanation:
            'ৰাতিটো দুখত কটোৱাৰ পাছত লেঞ্চোৱে দেওবাৰে পুৱা ভগৱানলৈ চিঠি লিখি চহৰৰ ডাকঘৰত দিয়ে। খামৰ ওপৰত ঠিকনা লিখে "To God"। পৰৱৰ্তী ফচল নথকালৈকে জীয়াই থাকিবলৈ আৰু পুনৰ বীজ সিঁচিবলৈ তেওঁ ১০০ পেচো বিচাৰে।',
        },
        {
          heading: '৪. পোষ্টমাষ্টাৰৰ মানৱীয়তা আৰু ৭০ পেচো',
          simpleIntuition: 'সহজ ধাৰণা: অচিনাকি মানুহ এজনৰ নিষ্পাপ বিশ্বাস ভাঙি যাব নিদিবলৈ ডাকঘৰৰ কৰ্মচাৰীয়ে নিজৰ টকা আগবঢ়াইছিল।',
          explanation:
            'পিয়নজনে চিঠিখন দেখি পোষ্টমাষ্টাৰক দিয়ে। পোষ্টমাষ্টাৰজনে লেঞ্চোৰ বিশ্বাস দেখি অভিভূত হয়। তেওঁ নিজৰ দৰমহাৰ এটা অংশ আৰু সহকৰ্মীসকলৰ পৰা বৰঙণি তুলি ৭০ পেচো সংগ্ৰহ কৰে আৰু খামত ভগৱানৰ নামত পঠিয়াই দিয়ে।',
        },
        {
          heading: '৫. দ্বিতীয় চিঠি আৰু কাহিনীৰ ব্যংগ (Irony)',
          simpleIntuition: 'সহজ ধাৰণা: যিসকলে গোপনে সহায় কৰিলে, তেওঁলোককেই লেঞ্চোৱে চোৰ বুলি সন্দেহ কৰিলে।',
          explanation:
            'পিছৰ দেওবাৰে টকাখিনি গণি লেঞ্চোৱে ৭০ পেচো পায়। ঈশ্বৰে ভুল নকৰে বুলি বিশ্বাস কৰি তেওঁ ভাবিলে যে ডাকঘৰৰ মানুহবোৰে ৩০ পেচো চুৰি কৰিছে। সেয়ে দ্বিতীয় চিঠিত তেওঁ বাকী ৩০ পেচো পোনপটীয়াকৈ পঠিয়াবলৈ কৈ ডাকঘৰৰ কৰ্মচাৰীসকলক "a bunch of crooks" বুলি লিখে।',
        },
      ],
      realLifeExamples: [
        'কৃষকসকলে আজিও খৰাং বা অতিবৃষ্টিৰ সময়ত বতৰৰ ওপৰত নিৰ্ভৰ কৰে — লেঞ্চোৰ মাকৈৰ খেতি তাৰে প্ৰতীক।',
        'গোপন দান বা সাহায্য: নাম প্ৰকাশ নকৰাকৈ বিপদগ্ৰস্ত মানুহক সহায় কৰাটো পোষ্টমাষ্টাৰৰ দৰে মহান মানৱীয় গুণ।',
        'বাতৰি বা সামাজিক জীৱনত ভুল বুজাবুজিৰ বাবে কেতিয়াবা সহায়কজনো সন্দেহৰ পাত্ৰ হোৱাটো এই কাহিনীৰ জীৱন্ত ব্যংগ।',
      ],
      keyDefinitionsAndFormulas: [
        'Crest: পাহাৰৰ শীৰ্ষ অংশ (Top of a hill)।',
        'Pesos: লেটিন আমেৰিকাৰ বিভিন্ন দেশত প্ৰচলিত মুদ্ৰা।',
        'New Coins: বৰষুণৰ ডাঙৰ টোপাল = ১০ চেণ্ট আৰু সৰু টোপাল = ৫ চেণ্ট।',
        'Plague of Locusts: ফচল খোৱা পোকৰ জাক — শিল পৰাৰ পাছত ফচল ইয়াতকৈও বেছি নষ্ট হৈছিল।',
        'Situational Irony: আশা কৰা ফলৰ সম্পূৰ্ণ বিপৰীত ফল পোৱা (সহায়কাৰীক চোৰ বুলি ভবা)।',
      ],
      qa2Marks: [
        {
          id: 'ltg-as-2m-1',
          marks: 2,
          question: 'লেঞ্চোৱে কি আশা কৰিছিল আৰু বৰষুণৰ টোপালবোৰক কিহৰ লগত তুলনা কৰিছিল?',
          answer:
            '১) লেঞ্চোৱে তেওঁৰ পকা মাকৈৰ খেতিৰ বাবে এটা মূষলধাৰ বৰষুণ বা অন্ততঃ এজাক পাতল বৰষুণৰ আশা কৰিছিল।\n২) তেওঁ বৰষুণৰ ডাঙৰ টোপালবোৰক ১০ চেণ্টৰ আৰু সৰু টোপালবোৰক ৫ চেণ্টৰ নতুন মুদ্ৰাৰ (new coins) লগত তুলনা কৰিছিল।',
          keyPoints: ['মূষলধাৰ বৰষুণৰ আশা', '১০ চেণ্ট আৰু ৫ চেণ্টৰ নতুন মুদ্ৰা'],
          difficulty: 'Easy',
          topicTag: 'Lencho & Hailstorm',
          answerLogic: {
            whatQuestionAsks: 'প্ৰশ্নত লেঞ্চোৰ আশা আৰু বৰষুণৰ টোপালৰ তুলনা দুটা অংশত সুধিছে।',
            requiredKeyPoints: ['মূষলধাৰ বা পাতল বৰষুণৰ আশা', 'নতুন মুদ্ৰা (১০ চেণ্ট আৰু ৫ চেণ্ট)'],
            howAnswerIsFramed: 'প্ৰথম বাক্যত বৰষুণৰ আশা আৰু দ্বিতীয় বাক্যত ১০ ও ৫ চেণ্টৰ মুদ্ৰাৰ তুলনা স্পষ্টকৈ লিখিব।',
          },
        },
        {
          id: 'ltg-as-2m-2',
          marks: 2,
          question: 'পোষ্টমাষ্টাৰে লেঞ্চোক কিয় টকা পঠিয়াবলৈ সিদ্ধান্ত লৈছিল?',
          answer:
            'পোষ্টমাষ্টাৰে লেঞ্চোৰ ভগৱানৰ প্ৰতি থকা অটল আৰু নিষ্পাপ বিশ্বাস ভাঙি যাব নিদিবলৈ নিজৰ দৰমহাৰ এটা অংশ আৰু সহকৰ্মীৰ বৰঙণিৰে ৭০ পেচো পঠিয়াবলৈ সিদ্ধান্ত লৈছিল।',
          keyPoints: ['ভগৱানৰ প্ৰতি বিশ্বাস অটুট ৰখা', '৭০ পেচো সংগ্ৰহ'],
          difficulty: 'Easy',
          topicTag: 'Letter for 100 Pesos',
          answerLogic: {
            whatQuestionAsks: 'পোষ্টমাষ্টাৰৰ মানসিকতা আৰু সহায়ৰ কাৰণ সোধা হৈছে।',
            requiredKeyPoints: ['অটল বিশ্বাস নভঙাৰ ইচ্ছা', '৭০ পেচো সংগ্ৰহ কৰি পঠিওৱা'],
            howAnswerIsFramed: 'সহানুভূতি আৰু বিশ্বাস ৰক্ষাৰ মূল উদ্দেশ্য ১-২ বাক্যত লিখিব।',
          },
        },
        {
          id: 'ltg-as-2m-3',
          marks: 2,
          question: 'শিলাবৃষ্টিৰ পাছত লেঞ্চোৰ পথাৰখন কেনেকুৱা দেখা গৈছিল?',
          answer:
            'প্ৰায় এঘণ্টা ধৰি চলা শিলাবৃষ্টিৰ পাছত গছত এটাও পাত বাকী নাথাকিল, মাকৈৰ খেতি সম্পূৰ্ণৰূপে ধ্বংস হ’ল আৰু গোটেই পথাৰখন যেন নিমখেৰে ঢাকি থোৱাৰ দৰে বগা দেখা গৈছিল।',
          keyPoints: ['গছত পাত নাথাকিল', 'নিমখেৰে ঢকাৰ দৰে বগা'],
          difficulty: 'Medium',
          topicTag: 'Lencho & Hailstorm',
          answerLogic: {
            whatQuestionAsks: 'শিলাবৃষ্টিৰ পাছত হোৱা ক্ষয়-ক্ষতিৰ দৃশ্য বৰ্ণনা কৰিবলৈ দিছে।',
            requiredKeyPoints: ['এঘণ্টা শিলাবৃষ্টি', 'গছ-ফুল-মাকৈ ধ্বংস', 'নিমখেৰে ঢকা বগা উপমা'],
            howAnswerIsFramed: 'পাঠ্যপুথিৰ "covered with salt" উপমাটো ব্যৱহাৰ কৰি লিখিব।',
          },
        },
      ],
      qa3Marks: [
        {
          id: 'ltg-as-3m-1',
          marks: 3,
          question: 'লেঞ্চোৱে ডাকঘৰৰ কৰ্মচাৰীসকলক কিয় "a bunch of crooks" বুলি কৈছিল?',
          answer:
            '১) লেঞ্চোৱে ভগৱানৰ ওচৰত ১০০ পেচো বিচাৰিছিল, কিন্তু খামত মাত্ৰ ৭০ পেচোহে পালে।\n২) ঈশ্বৰে কেতিয়াও ভুল নকৰে বুলি তেওঁ দৃঢ় বিশ্বাস কৰিছিল।\n৩) সেয়ে তেওঁ সন্দেহ কৰিলে যে বাকী ৩০ পেচো ডাকঘৰৰ কৰ্মচাৰীসকলেই চুৰি কৰিছে আৰু সেইবাবেই দ্বিতীয় চিঠিত তেওঁলোকক "a bunch of crooks" বুলি লিখিছিল।',
          keyPoints: ['১০০ পেচো বিচাৰিছিল কিন্তু ৭০ পেচো পালে', 'ঈশ্বৰে ভুল নকৰে বুলি বিশ্বাস', '৩০ পেচো চুৰিৰ সন্দেহ'],
          difficulty: 'Medium',
          topicTag: 'Irony of "A Bunch of Crooks"',
          answerLogic: {
            whatQuestionAsks: 'লেঞ্চোৰ এই মন্তব্যৰ আঁৰৰ ৩টা কাৰণ দেখুৱাব লাগে।',
            requiredKeyPoints: ['৭০ পেচো পোৱা', 'ঈশ্বৰৰ ওপৰত অন্ধ বিশ্বাস', 'ডাকঘৰৰ কৰ্মচাৰীক ৩০ পেচো চুৰিৰ সন্দেহ'],
            howAnswerIsFramed: '৩টা স্পষ্ট পইণ্টত কাৰণ আৰু ব্যংগ বুজাই লিখিব।',
          },
        },
        {
          id: 'ltg-as-3m-2',
          marks: 3,
          question: 'পোষ্টমাষ্টাৰজন কেনে ধৰণৰ মানুহ আছিল? পাঠটোৰ আধাৰত লিখা।',
          answer:
            '১) পোষ্টমাষ্টাৰ এজন বন্ধুত্বপূৰ্ণ (amiable) আৰু দয়ালু ব্যক্তি আছিল।\n২) প্ৰথমে চিঠিখন দেখি হাঁহিলেও অতি সোনকালেই তেওঁ গম্ভীৰ হৈ লেঞ্চোৰ বিশ্বাসক সন্মান জনালে।\n৩) তেওঁ নিজৰ দৰমহাৰ এটা অংশ দি সহকৰ্মীসকলৰ পৰাও বৰঙণি তুলি ৭০ পেচো পঠিয়াই এক মহান মানৱীয় আদৰ্শ দাঙি ধৰিলে।',
          keyPoints: ['বন্ধুত্বপূৰ্ণ স্বভাৱ', 'বিশ্বাসক সন্মান', '৭০ পেচো দান'],
          difficulty: 'Medium',
          topicTag: 'Letter for 100 Pesos',
          answerLogic: {
            whatQuestionAsks: 'পোষ্টমাষ্টাৰৰ ৩টা চাৰিত্ৰিক গুণ উদাহৰণসহ লিখিব লাগে।',
            requiredKeyPoints: ['Amiable স্বভাৱ', 'ভক্তিৰ প্ৰতি শ্ৰদ্ধা', 'ত্যাপূৰ্ণ দান (৭০ পেচো)'],
            howAnswerIsFramed: '৩টা চাৰিত্ৰিক বৈশিষ্ট্য পইণ্ট আকাৰে লিখিব।',
          },
        },
      ],
      qa4Marks: [
        {
          id: 'ltg-as-4m-1',
          marks: 4,
          question: '"A Letter to God" পাঠটোৰ মূল ব্যংগ (Irony) আৰু কাহিনীৰ সাৰাংশ লিখা।',
          answer:
            'সূচনা: জি. এল. ফুৱেণ্টেছৰ "A Letter to God" হৈছে অটল বিশ্বাস আৰু মানৱীয় কৰুণাৰ এক অনন্য কাহিনী।\n• কাহিনীৰ সূত্ৰ: শিলাবৃষ্টিত খেতি ধ্বংস হোৱাত কৃষক লেঞ্চোৱে ভগৱানলৈ চিঠি লিখি ১০০ পেচো বিচাৰে।\n• পোষ্টমাষ্টাৰৰ সহায়: লেঞ্চোৰ বিশ্বাস ৰক্ষা কৰিবলৈ পোষ্টমাষ্টাৰ আৰু সহকৰ্মীসকলে কষ্টেৰে ৭০ পেচো সংগ্ৰহ কৰি খামত "God" নামেৰে পঠিয়ায়।\n• চূড়ান্ত ব্যংগ (Irony): লেঞ্চোৱে ৭০ পেচো পাই ভাবে যে বাকী ৩০ পেচো ডাকঘৰৰ মানুহে চুৰি কৰিছে। যিসকলে নিঃস্বাৰ্থভাৱে সহায় কৰিলে, তেওঁলোককেই লেঞ্চোৱে "a bunch of crooks" (ডকাইতৰ দল) আখ্যা দিয়ে — এয়াই পাঠটোৰ গভীৰ ব্যংগ।',
          keyPoints: ['১০০ পেচোৰ চিঠি', 'পোষ্টমাষ্টাৰৰ ৭০ পেচো সংগ্ৰহ', '৩০ পেচো হেৰুওৱাৰ সন্দেহ', 'সহায়ককেই চোৰ ভবাৰ Irony'],
          difficulty: 'Board-Hard',
          topicTag: 'Irony of "A Bunch of Crooks"',
          answerLogic: {
            whatQuestionAsks: 'পাঠটোৰ মূল ঘটনাৰ সৈতে অন্তিম ব্যংগটো স্পষ্টকৈ বিশ্লেষণ কৰিব লাগে।',
            requiredKeyPoints: ['লেখক ও প্ৰেক্ষাপট', '১০০ পেচো দাবী ও ৭০ পেচো প্ৰাপ্তি', 'সহায়কাৰীক চোৰ বুলি ভবাৰ Irony'],
            howAnswerIsFramed: 'সূচনা → ঘটনা → ব্যংগ → উপসংহাৰ আকাৰে ৪ নম্বৰৰ উত্তৰ লিখিব।',
          },
        },
      ],
      mcqs: [
        {
          id: 'ltg-as-mcq-1',
          question: '"A Letter to God" গদ্যটোৰ লেখক কোন?',
          options: ['G.L. Fuentes', 'Robert Frost', 'Nelson Mandela', 'Anne Frank'],
          correctIndex: 0,
          explanation: '"A Letter to God" গদ্যটো মেক্সিকান লেখক জি. এল. ফুৱেণ্টেছে (G.L. Fuentes) ৰচনা কৰিছিল।',
          difficulty: 'Easy',
          topicTag: 'Lencho & Hailstorm',
          answerLogic: {
            whatQuestionAsks: 'পাঠটোৰ সঠিক লেখক চিনাক্ত কৰিব লাগে।',
            requiredKeyPoints: ['G.L. Fuentes'],
            howAnswerIsFramed: 'First Flight গদ্য ১-ৰ লেখক G.L. Fuentes বাছনি কৰক।',
          },
        },
        {
          id: 'ltg-as-mcq-2',
          question: 'লেঞ্চোৱে ভগৱানৰ ওচৰত কিমান পেচো বিচাৰিছিল?',
          options: ['50 pesos', '70 pesos', '100 pesos', '30 pesos'],
          correctIndex: 2,
          explanation: 'খেতি পুনৰ আৰম্ভ কৰিবলৈ আৰু পৰিয়াল বচাবলৈ লেঞ্চোৱে ১০০ পেচো বিচাৰিছিল; পোষ্টমাষ্টাৰে ৭০ পেচো পঠিয়াইছিল।',
          difficulty: 'Easy',
          topicTag: 'Letter for 100 Pesos',
          answerLogic: {
            whatQuestionAsks: 'লেঞ্চোৱে দাবী কৰা মুদ্ৰাৰ পৰিমাণ চিনাক্ত কৰিব লাগে।',
            requiredKeyPoints: ['দাবী: ১০০ পেচো', 'প্ৰাপ্তি: ৭০ পেচো'],
            howAnswerIsFramed: 'দাবী কৰা ১০০ আৰু পোৱা ৭০ পেচোৰ মাজত গোলমাল নকৰিব।',
          },
        },
        {
          id: 'ltg-as-mcq-3',
          question: 'শিলাবৃষ্টিৰ পাছত লেঞ্চোৰ খেতিপথাৰখন কিহেৰে ঢাকি থোৱাৰ দৰে দেখা গৈছিল?',
          options: ['বালিৰে (Sand)', 'নিমখেৰে (Salt)', 'ছাইৰে (Ash)', 'কুঁৱলীৰে (Fog)'],
          correctIndex: 1,
          explanation: 'বগা শিলেৰে পথাৰখন সম্পূৰ্ণ ভৰি পৰাত ইয়াক "covered with salt" বা নিমখেৰে ঢকাৰ দৰে দেখা গৈছিল।',
          difficulty: 'Medium',
          topicTag: 'Lencho & Hailstorm',
          answerLogic: {
            whatQuestionAsks: 'পাঠ্যপুথিৰ উপমাটো চিনাক্ত কৰিব লাগে।',
            requiredKeyPoints: ['The field was white, as if covered with salt'],
            howAnswerIsFramed: 'পাঠ্যপুথিৰ উপমা "salt" মনত ৰাখক।',
          },
        },
        {
          id: 'ltg-as-mcq-4',
          question: 'পোষ্টমাষ্টাৰে খামত মুঠ কিমান পেচো পঠিয়াবলৈ সক্ষম হৈছিল?',
          options: ['100 pesos', '70 pesos', '60 pesos', '30 pesos'],
          correctIndex: 1,
          explanation: 'নিজৰ দৰমহাৰ এটা অংশ আৰু কৰ্মচাৰীসকলৰ সহায়ত পোষ্টমাষ্টাৰে ৭০ পেচোহে সংগ্ৰহ কৰিব পাৰিছিল।',
          difficulty: 'Easy',
          topicTag: 'Letter for 100 Pesos',
          answerLogic: {
            whatQuestionAsks: 'পোষ্টমাষ্টাৰে পঠিওৱা সঠিক ধনৰ পৰিমাণ বাছনি কৰিব লাগে।',
            requiredKeyPoints: ['৭০ পেচো (100ৰ আধাৰ ওপৰ)'],
            howAnswerIsFramed: '৭০ পেচো সঠিক বিকল্প।',
          },
        },
      ],
      conceptQuestions: [
        {
          id: 'ltg-as-con-1',
          question: 'পোষ্টমাষ্টাৰে প্ৰথমে হাঁহিলেও পাছত কিয় গম্ভীৰ হৈ লেঞ্চোক সহায় কৰিবলৈ সংকল্পবদ্ধ হ’ল?',
          corePrinciple: 'ভগৱানৰ প্ৰতি অগাধ বিশ্বাসৰ প্ৰতি শ্ৰদ্ধা (Respect for Unwavering Faith)',
          answer:
            'প্ৰথমে "To God" ঠিকনাটো দেখি পোষ্টমাষ্টাৰে হাঁহিছিল যদিও মুহূৰ্ততে তেওঁ উপলব্ধি কৰিলে যে এজন সাধাৰণ কৃষকৰ ভগৱানৰ সৈতে চিঠি-পত্ৰৰ সম্পৰ্ক গঢ়িব পৰাটো কিমান গভীৰ বিশ্বাসৰ পৰিচয়। এই বিশ্বাস নষ্ট হ’ব নিদিবলৈয়ে তেওঁ সহায়ৰ সংকল্প ল’লে।',
          examApplication: 'চৰিত্ৰ বিশ্লেষণ আৰু ৩ নম্বৰীয়া অনুধাৱনমূলক প্ৰশ্নত প্ৰায় আহে।',
          difficulty: 'Medium',
          topicTag: 'Letter for 100 Pesos',
          answerLogic: {
            whatQuestionAsks: 'পোষ্টমাষ্টাৰৰ মানসিক পৰিৱৰ্তনৰ কাৰণ বুজাব লাগে।',
            requiredKeyPoints: ['প্ৰথম হাঁহি', 'গভীৰ বিশ্বাস দেখি গম্ভীৰ হোৱা', 'বিশ্বাস অটুট ৰখাৰ সংকল্প'],
            howAnswerIsFramed: 'হাঁহিৰ পৰা গম্ভীৰ হোৱাৰ পৰিৱৰ্তনটো মূল নীতিসহ লিখিব।',
          },
        },
      ],
      statementQuestions: [
        {
          id: 'ltg-as-stmt-1',
          style: 'Statement I & II',
          leadQuestion: '"A Letter to God" পাঠৰ আধাৰত তলৰ দুটা বিবৃতি বিবেচনা কৰা:',
          statements: [
            {
              label: 'I',
              text: 'লেঞ্চোৱে ১০০ পেচো বিচাৰি চিঠি লিখিছিল কিন্তু খামত ৭০ পেচোহে পাইছিল।',
              isTrue: true,
              verification: 'সত্য — পোষ্টমাষ্টাৰে ৭০ পেচোহে সংগ্ৰহ কৰিব পাৰিছিল।',
            },
            {
              label: 'II',
              text: 'ডাকঘৰৰ কৰ্মচাৰীসকলে সঁচাকৈয়ে ৩০ পেচো চুৰি কৰি লৈছিল।',
              isTrue: false,
              verification: 'অসত্য — কৰ্মচাৰীসকলেহে নিজৰ বৰঙণিৰে ৭০ পেচো সংগ্ৰহ কৰি দিছিল।',
            },
          ],
          options: [
            'কেৱল বিবৃতি I শুদ্ধ',
            'কেৱল বিবৃতি II শুদ্ধ',
            'দুয়োটা বিবৃতি I আৰু II শুদ্ধ',
            'কোনোটোৱেই শুদ্ধ নহয়',
          ],
          correctIndex: 0,
          stepByStepExplanation:
            'বিবৃতি I সত্য কাৰণ লেঞ্চোৱে ৭০ পেচো পাইছিল; কিন্তু বিবৃতি II অসত্য কাৰণ ডাকঘৰৰ কৰ্মচাৰীসকল চোৰ নাছিল, বৰং তেৱেঁই দাতা আছিল।',
          difficulty: 'Medium',
          topicTag: 'Irony of "A Bunch of Crooks"',
          answerLogic: {
            whatQuestionAsks: 'পাঠটোৰ তথ্য অনুসৰি বিবৃতি দুটা পৃথকে সত্য নে অসত্য পৰীক্ষা কৰিব লাগে।',
            requiredKeyPoints: ['৭০ পেচো পোৱাটো সত্য', 'ডাকঘৰৰ কৰ্মচাৰী চোৰ নাছিল'],
            howAnswerIsFramed: 'বিবৃতি I শুদ্ধ আৰু II অসত্য বুলি চিহ্নিত কৰি বিকল্প A বাছনি কৰিব।',
          },
        },
      ],
    };
  }

  if (lang === 'hi') {
    return {
      chapterId: params.chapterId,
      chapterTitle: params.chapterTitle || 'A Letter to God',
      subject: params.subjectName || 'English',
      track: params.track,
      classLabel: params.classLabel,
      languageName,
      teacherIntro:
        "नमस्ते प्रिय विद्यार्थियों! 'आमार सपन' डिजिटल क्लासरूम में आपका स्वागत है। आज हम कक्षा 10 की अंग्रेजी पाठ्यपुस्तक 'First Flight' के पहले अध्याय 'A Letter to God' (लेखक: G.L. Fuentes) का अध्ययन करेंगे। यह कहानी किसान लेंचो की ईश्वर के प्रति अटूट आस्था, ओलावृष्टि के संकट और पोस्टमास्टर की निःस्वार्थ मानवता को दर्शाती है।",
      wordMeanings: [
        {
          id: 'ltg-hi-wm-1',
          term: 'Crest',
          englishWord: 'Crest',
          meaning: 'पहाड़ी की सबसे ऊँची चोटी या शिखर',
          synonym: 'Peak / Summit',
          antonym: 'Valley / Base',
          usageContext: 'The house sat on the crest of a low hill.',
          examImportant: true,
        },
        {
          id: 'ltg-hi-wm-2',
          term: 'Downpour',
          englishWord: 'Downpour',
          meaning: 'तेज़ या मूसलाधार बारिश',
          synonym: 'Heavy rain / Cloudburst',
          antonym: 'Drought / Drizzle',
          usageContext: 'The earth needed a downpour or a shower.',
          examImportant: true,
        },
        {
          id: 'ltg-hi-wm-3',
          term: 'Solitary',
          englishWord: 'Solitary',
          meaning: 'अकेला या एकमात्र',
          synonym: 'Lonely / Single',
          antonym: 'Crowded / Many',
          usageContext: 'The solitary house in the entire valley.',
          examImportant: true,
        },
        {
          id: 'ltg-hi-wm-4',
          term: 'Conscience',
          englishWord: 'Conscience',
          meaning: 'अंतरात्मा या नैतिक विवेक',
          synonym: 'Inner moral sense',
          antonym: 'Indifference',
          usageContext: 'God sees even what is deep in one’s conscience.',
          examImportant: true,
        },
        {
          id: 'ltg-hi-wm-5',
          term: 'Amiable',
          englishWord: 'Amiable',
          meaning: 'मिलनसार और मित्रवत स्वभाव वाला',
          synonym: 'Friendly / Pleasant',
          antonym: 'Hostile / Unfriendly',
          usageContext: 'The postmaster was a fat, amiable fellow.',
          examImportant: false,
        },
        {
          id: 'ltg-hi-wm-6',
          term: 'Resolution',
          englishWord: 'Resolution',
          meaning: 'दृढ़ निश्चय या संकल्प',
          synonym: 'Determination',
          antonym: 'Hesitation',
          usageContext: 'He stuck to his resolution to help Lencho.',
          examImportant: false,
        },
      ],
      datesRulesAndFacts: [
        'लेखक: जी. एल. फुएंतेस (G.L. Fuentes); पुस्तक: First Flight (Class X)।',
        'लेंचो का घर पूरी घाटी में एक निचली पहाड़ी की चोटी (crest) पर अकेला घर था।',
        'एक घंटे की ओलावृष्टि ने पके मक्के की फसल बर्बाद कर दी और खेत नमक से ढका जैसा सफेद हो गया।',
        'दोबारा बुवाई और परिवार के भरण-पोषण के लिए लेंचो ने ईश्वर से 100 पेसो (100 pesos) माँगे।',
        'पोस्टमास्टर ने अपने वेतन और कर्मचारियों के सहयोग से 70 पेसो एकत्र कर लिफाफे में भेजे।',
        'शेष 30 पेसो चोरी होने के संदेह में लेंचो ने डाक कर्मचारियों को "a bunch of crooks" कहा — यही मुख्य व्यंग्य (Irony) है।',
      ],
      lineByLineHighlights: [
        'परिचय: घाटी की पहाड़ी के ऊपर स्थित घर से लेंचो नदी और मक्के के खेत देखकर अच्छी बारिश की उम्मीद करता है।',
        'ओलावृष्टि: बारिश की बड़ी बूँदों को वह 10 सेंट और छोटी बूँदों को 5 सेंट के नए सिक्के मानता है, पर तभी ओले गिरकर सब नष्ट कर देते हैं।',
        'ईश्वर को पत्र: निराश होने के बजाय लेंचो "To God" पते पर पत्र लिखकर 100 पेसो की मदद माँगता है।',
        'पोस्टमास्टर की दयालुता: लेंचो की आस्था बचाने के लिए पोस्टमास्टर 70 पेसो इकट्ठा करके "God" के हस्ताक्षर से भेजते हैं।',
        'कहानी की विडंबना (Irony): 70 पेसो पाकर लेंचो नाराज होता है और दूसरी चिट्ठी में डाककर्मियों को "bunch of crooks" कहता है।',
      ],
      boardExamTips: [
        'लेखक G.L. Fuentes और मुद्रा की सही संख्या (100 pesos बनाम 70 pesos) स्पष्ट लिखें।',
        'बारिश की बूँदों की तुलना "new coins" से क्यों की गई, इसे 2 अंकों के उत्तर में जरूर शामिल करें।',
        '"A bunch of crooks" वाले प्रश्न में Situational Irony (परिस्थितिगत विडंबना) को रेखांकित करें।',
      ],
      stepByStepExplanation: [
        {
          heading: '1. लेंचो की उम्मीद और बारिश की प्रतीक्षा',
          simpleIntuition: 'सरल समझ: जब किसान की पूरी रोजी-रोटी खेत पर टिकी हो, तो बादल उसके लिए उम्मीद लेकर आते हैं।',
          explanation:
            'लेंचो का घर पहाड़ी की चोटी पर था जहाँ से नदी और फूलों से लदे मक्के के खेत दिखते थे। उत्तर-पूर्व आकाश में बादल देखकर वह खुश हुआ और बारिश की बूँदों को "नए सिक्के" कहने लगा।',
        },
        {
          heading: '2. अचानक आई ओलावृष्टि और फसल की तबाही',
          simpleIntuition: 'सरल समझ: कभी-कभी उम्मीद की बारिश ही तेज हवा और ओलों में बदलकर नुकसान कर देती है।',
          explanation:
            'तेज हवा के साथ बड़े-बड़े ओले एक घंटे तक गिरते रहे। पेड़ों के पत्तों से लेकर मक्के की फसल तक सब बर्बाद हो गया और खेत सफेद नमक की चादर जैसा दिखने लगा।',
        },
        {
          heading: '3. ईश्वर में अटूट विश्वास और 100 पेसो का पत्र',
          simpleIntuition: 'सरल समझ: जब कोई सहारा न बचे, तब लेंचो को सिर्फ ईश्वर पर भरोसा था।',
          explanation:
            'पूरी रात दुखी रहने के बाद लेंचो ने रविवार सुबह ईश्वर को पत्र लिखा। उसने 100 पेसो माँगे ताकि परिवार साल भर जीवित रह सके और फिर से फसल बो सके।',
        },
        {
          heading: '4. पोस्टमास्टर की करुणा और 70 पेसो की मदद',
          simpleIntuition: 'सरल समझ: किसी के निश्छल विश्वास को टूटने से बचाने के लिए पोस्टमास्टर ने गुप्त सहायता की।',
          explanation:
            'पोस्टमास्टर पहले हँसे, फिर गंभीर हो गए। उन्होंने अपने वेतन का हिस्सा दिया और मित्रों व स्टाफ से दान लेकर 70 पेसो जुटाए तथा "God" लिखकर लिफाफा रख दिया।',
        },
        {
          heading: '5. "A Bunch of Crooks" की विडंबना (Irony)',
          simpleIntuition: 'सरल समझ: मदद करने वालों को ही गलतफहमी में चोर समझ लेना कहानी की सबसे बड़ी विडंबना है।',
          explanation:
            '70 पेसो गिनकर लेंचो को लगा कि भगवान गलती नहीं कर सकते, जरूर डाकघर के लोगों ने 30 पेसो निकाल लिए। इसलिए उसने दूसरी चिट्ठी में उन्हें "a bunch of crooks" कहा।',
        },
      ],
      realLifeExamples: [
        'भारतीय किसानों की मानसून पर निर्भरता लेंचो की चिंता से मिलती-जुलती है।',
        'बिना नाम बताए जरूरतमंद की मदद करना (गुप्त दान) पोस्टमास्टर की उदारता का उदाहरण है।',
      ],
      keyDefinitionsAndFormulas: [
        'Crest: पहाड़ी का शीर्ष भाग।',
        'Pesos: लैटिन अमेरिकी देशों की मुद्रा।',
        'New Coins: बड़ी बूँद = 10 सेंट, छोटी बूँद = 5 सेंट।',
        'Situational Irony: उम्मीद से बिल्कुल उल्टा परिणाम — मददगारों को ही बेईमान मान लेना।',
      ],
      qa2Marks: [
        {
          id: 'ltg-hi-2m-1',
          marks: 2,
          question: 'लेंचो को किस बात की आशा थी और उसने बारिश की बूँदों को क्या कहा?',
          answer:
            'लेंचो को अपनी पकी मक्के की फसल के लिए मूसलाधार बारिश या हल्की बौछार की आशा थी। उसने बड़ी बूँदों को 10 सेंट और छोटी बूँदों को 5 सेंट के नए सिक्के (new coins) कहा।',
          keyPoints: ['बारिश की आशा', '10 और 5 सेंट के नए सिक्के'],
          difficulty: 'Easy',
          topicTag: 'Lencho & Hailstorm',
          answerLogic: {
            whatQuestionAsks: 'लेंचो की आशा और बारिश के प्रति उसके दृष्टिकोण के 2 बिंदु लिखने हैं।',
            requiredKeyPoints: ['Downpour/shower की आशा', 'New coins (10 & 5 cent pieces)'],
            howAnswerIsFramed: '2 छोटे और स्पष्ट वाक्यों में दोनों तथ्य लिखें।',
          },
        },
        {
          id: 'ltg-hi-2m-2',
          marks: 2,
          question: 'पोस्टमास्टर ने लेंचो को पैसे क्यों भेजे?',
          answer:
            'पोस्टमास्टर ईश्वर के प्रति लेंचो की अटूट आस्था से अत्यंत प्रभावित हुए और वे नहीं चाहते थे कि लेंचो का विश्वास टूटे। इसलिए उन्होंने 70 पेसो एकत्र कर "God" के नाम से भेजे।',
          keyPoints: ['आस्था बनाए रखना', '70 पेसो का योगदान'],
          difficulty: 'Easy',
          topicTag: 'Letter for 100 Pesos',
          answerLogic: {
            whatQuestionAsks: 'पोस्टमास्टर के मदद करने के पीछे की भावना बतानी है।',
            requiredKeyPoints: ['लेंचो की आस्था बचाना', '70 पेसो जुटाकर भेजना'],
            howAnswerIsFramed: 'कारण और राशि दोनों लिखकर पूर्ण अंक प्राप्त करें।',
          },
        },
      ],
      qa3Marks: [
        {
          id: 'ltg-hi-3m-1',
          marks: 3,
          question: 'लेंचो ने डाकघर के कर्मचारियों को "a bunch of crooks" क्यों कहा?',
          answer:
            '1) लेंचो ने भगवान से 100 पेसो माँगे थे लेकिन उसे लिफाफे में केवल 70 पेसो मिले।\n2) उसका अटूट विश्वास था कि ईश्वर न तो गलती कर सकते हैं और न ही कम पैसे भेज सकते हैं।\n3) इसलिए उसने मान लिया कि बाकी 30 पेसो डाकघर के कर्मचारियों ने चुरा लिए हैं और उन्हें "a bunch of crooks" कहा।',
          keyPoints: ['100 की जगह 70 पेसो मिलना', 'ईश्वर पर पूर्ण विश्वास', '30 पेसो चोरी का संदेह'],
          difficulty: 'Medium',
          topicTag: 'Irony of "A Bunch of Crooks"',
          answerLogic: {
            whatQuestionAsks: 'लेंचो की इस टिप्पणी के 3 मुख्य कारण लिखने हैं।',
            requiredKeyPoints: ['70 पेसो की प्राप्ति', 'ईश्वर की अचूकता पर भरोसा', 'डाककर्मियों पर संदेह'],
            howAnswerIsFramed: 'तीन क्रमबद्ध बिंदुओं में उत्तर लिखें।',
          },
        },
      ],
      qa4Marks: [
        {
          id: 'ltg-hi-4m-1',
          marks: 4,
          question: "'A Letter to God' कहानी में निहित विडंबना (Irony) को स्पष्ट कीजिए।",
          answer:
            'परिचय: G.L. Fuentes की कहानी "A Letter to God" आस्था और मानवीय विडंबना का श्रेष्ठ उदाहरण है।\n• संकट और सहायता: ओलावृष्टि से फसल नष्ट होने पर लेंचो ईश्वर से 100 पेसो माँगता है। पोस्टमास्टर अपनी टीम के साथ मिलकर 70 पेसो जुटाते हैं ताकि उसका भरोसा बना रहे।\n• विडंबना (Irony): 70 पेसो पाकर लेंचो कृतज्ञ होने के बजाय क्रोधित होता है और जिन लोगों ने उसे बचाया, उन्हीं को "a bunch of crooks" कह बैठता है।',
          keyPoints: ['100 पेसो की माँग', 'पोस्टमास्टर द्वारा 70 पेसो की मदद', 'सहायकों को ही ठग समझना'],
          difficulty: 'Board-Hard',
          topicTag: 'Irony of "A Bunch of Crooks"',
          answerLogic: {
            whatQuestionAsks: 'सहायता और लेंचो की प्रतिक्रिया के बीच के विरोधाभास को समझाना है।',
            requiredKeyPoints: ['कहानी की पृष्ठभूमि', '70 पेसो का दान', 'कृतज्ञता की जगह अविश्वास (Irony)'],
            howAnswerIsFramed: 'परिचय → घटना → विडंबना → निष्कर्ष में लिखें।',
          },
        },
      ],
      mcqs: [
        {
          id: 'ltg-hi-mcq-1',
          question: "'A Letter to God' पाठ के लेखक कौन हैं?",
          options: ['G.L. Fuentes', 'Robert Frost', 'Nelson Mandela', 'Liam O’Flaherty'],
          correctIndex: 0,
          explanation: 'इस पाठ के लेखक मैक्सिकन साहित्यकार जी. एल. फुएंतेस (G.L. Fuentes) हैं।',
          difficulty: 'Easy',
          topicTag: 'Lencho & Hailstorm',
          answerLogic: {
            whatQuestionAsks: 'अध्याय के लेखक का नाम पहचानें।',
            requiredKeyPoints: ['G.L. Fuentes'],
            howAnswerIsFramed: 'सही लेखक विकल्प A चुनें।',
          },
        },
        {
          id: 'ltg-hi-mcq-2',
          question: 'पोस्टमास्टर ने लेंचो को कुल कितने पेसो भेजे थे?',
          options: ['100 pesos', '70 pesos', '30 pesos', '50 pesos'],
          correctIndex: 1,
          explanation: 'लेंचो ने 100 पेसो माँगे थे, पर पोस्टमास्टर 70 पेसो ही एकत्र कर पाए थे।',
          difficulty: 'Easy',
          topicTag: 'Letter for 100 Pesos',
          answerLogic: {
            whatQuestionAsks: 'भेजे गए कुल पेसो की संख्या चुनें।',
            requiredKeyPoints: ['70 pesos'],
            howAnswerIsFramed: 'माँगे गए (100) और भेजे गए (70) में अंतर याद रखें।',
          },
        },
      ],
      conceptQuestions: [
        {
          id: 'ltg-hi-con-1',
          question: 'लेंचो के जीवन में "नए सिक्के" अचानक विनाश में कैसे बदल गए?',
          corePrinciple: 'प्रकृति की अनिश्चितता (Hope turning into Calamity)',
          answer:
            'लेंचो ने बारिश की बूँदों को अच्छी फसल की उम्मीद में "नए सिक्के" कहा था, पर तेज़ हवा और एक घंटे की ओलावृष्टि ने वही बारिश फसल की तबाही में बदल दी।',
          examApplication: 'बोर्ड परीक्षा के 3 अंकों के अवधारणात्मक प्रश्नों के लिए उपयोगी।',
          difficulty: 'Medium',
          topicTag: 'Lencho & Hailstorm',
          answerLogic: {
            whatQuestionAsks: 'बारिश और ओलावृष्टि के विपरीत प्रभाव को स्पष्ट करना है।',
            requiredKeyPoints: ['बारिश = नए सिक्के (आशा)', 'ओले = नमक जैसी सफेदी (तबाही)'],
            howAnswerIsFramed: 'आशा और संकट दोनों का तुलनात्मक वर्णन लिखें।',
          },
        },
      ],
      statementQuestions: [
        {
          id: 'ltg-hi-stmt-1',
          style: 'Statement I & II',
          leadQuestion: 'पाठ के आधार पर निम्नलिखित दोनों कथनों पर विचार करें:',
          statements: [
            {
              label: 'I',
              text: 'लेंचो ने अपने पत्र में ईश्वर से 100 पेसो की सहायता माँगी थी।',
              isTrue: true,
              verification: 'सत्य — यही राशि उसने अगली फसल तक गुजारे के लिए माँगी थी।',
            },
            {
              label: 'II',
              text: 'पोस्टमास्टर ने अकेले ही पूरे 100 पेसो लिफाफे में भेज दिए थे।',
              isTrue: false,
              verification: 'असत्य — सभी के योगदान से केवल 70 पेसो ही जुटाए जा सके थे।',
            },
          ],
          options: [
            'केवल कथन I सही है',
            'केवल कथन II सही है',
            'दोनों कथन I और II सही हैं',
            'न तो I और न ही II सही है',
          ],
          correctIndex: 0,
          stepByStepExplanation: 'कथन I सत्य है (100 पेसो की माँग), परंतु कथन II असत्य है क्योंकि केवल 70 पेसो भेजे गए थे।',
          difficulty: 'Medium',
          topicTag: 'Letter for 100 Pesos',
          answerLogic: {
            whatQuestionAsks: 'दोनों कथनों की सत्यता की जाँच करें।',
            requiredKeyPoints: ['माँग = 100 पेसो', 'भेजी गई राशि = 70 पेसो'],
            howAnswerIsFramed: 'विकल्प A का चयन करें।',
          },
        },
      ],
    };
  }

  if (lang === 'bn') {
    return {
      chapterId: params.chapterId,
      chapterTitle: params.chapterTitle || 'A Letter to God',
      subject: params.subjectName || 'English',
      track: params.track,
      classLabel: params.classLabel,
      languageName,
      teacherIntro:
        "নমস্কার প্রিয় শিক্ষার্থীরা! আমার সপন ডিজিটাল ক্লাসরুমে তোমাদের স্বাগতম। আজ আমরা দশম শ্রেণির 'First Flight' ইংরেজি পাঠ্যবইয়ের প্রথম গদ্য 'A Letter to God' (লেখক: G.L. Fuentes) পড়ব। এই গল্পে কৃষক লেঞ্চোর ঈশ্বরের প্রতি অটল বিশ্বাস, শিলাবৃষ্টির ধ্বংসলীলা এবং পোস্টমাস্টারের নিঃস্বার্থ মানবতার এক সুন্দর চিত্র ফুটে উঠেছে।",
      wordMeanings: [
        {
          id: 'ltg-bn-wm-1',
          term: 'Crest',
          englishWord: 'Crest',
          meaning: 'পাহাড়ের চূড়া বা শীর্ষদেশ',
          synonym: 'Peak / Summit',
          antonym: 'Valley / Base',
          usageContext: 'The house sat on the crest of a low hill.',
          examImportant: true,
        },
        {
          id: 'ltg-bn-wm-2',
          term: 'Downpour',
          englishWord: 'Downpour',
          meaning: 'প্রবল বা মুষলধারে বৃষ্টি',
          synonym: 'Heavy rain / Cloudburst',
          antonym: 'Drought / Drizzle',
          usageContext: 'The earth needed a downpour or at least a shower.',
          examImportant: true,
        },
        {
          id: 'ltg-bn-wm-3',
          term: 'Solitary',
          englishWord: 'Solitary',
          meaning: 'একাকী বা একমাত্র',
          synonym: 'Lonely / Single',
          antonym: 'Crowded / Together',
          usageContext: 'The solitary house in the entire valley.',
          examImportant: true,
        },
        {
          id: 'ltg-bn-wm-4',
          term: 'Conscience',
          englishWord: 'Conscience',
          meaning: 'বিবেক বা নৈতিক অন্তর্দৃষ্টি',
          synonym: 'Inner moral sense',
          antonym: 'Indifference',
          usageContext: 'God sees even what is deep in one’s conscience.',
          examImportant: true,
        },
        {
          id: 'ltg-bn-wm-5',
          term: 'Amiable',
          englishWord: 'Amiable',
          meaning: 'মিশুক ও বন্ধুত্বপূর্ণ',
          synonym: 'Friendly / Pleasant',
          antonym: 'Hostile',
          usageContext: 'The postmaster was a fat, amiable fellow.',
          examImportant: false,
        },
        {
          id: 'ltg-bn-wm-6',
          term: 'Resolution',
          englishWord: 'Resolution',
          meaning: 'দৃঢ় সংকল্প বা সিদ্ধান্ত',
          synonym: 'Determination',
          antonym: 'Hesitation',
          usageContext: 'He stuck to his resolution to help Lencho.',
          examImportant: false,
        },
      ],
      datesRulesAndFacts: [
        'লেখক: জি. এল. ফুয়েন্তেস (G.L. Fuentes); পাঠ্যবই: First Flight (Class X)।',
        'লেঞ্চোর বাড়িটি পুরো উপত্যকার মধ্যে একটি নিচু পাহাড়ের চূড়ায় একমাত্র বাড়ি ছিল।',
        'এক ঘণ্টার শিলাবৃষ্টিতে ভুট্টার ক্ষেত সম্পূর্ণ নষ্ট হয়ে নুনে ঢাকা মাঠের মতো সাদা হয়ে যায়।',
        'নতুন করে বীজ বোনা ও পরিবার বাঁচানোর জন্য লেঞ্চো ঈশ্বরের কাছে ১০০ পেসো (100 pesos) চেয়ে চিঠি লেখে।',
        'পোস্টমাস্টার নিজের বেতন ও সহকর্মীদের সাহায্যে ৭০ পেসো জোগাড় করে খামে ভরে পাঠান।',
        'বাকি ৩০ পেসো চুরি হয়েছে ভেবে লেঞ্চো ডাককর্মীদের "a bunch of crooks" বলে — এটাই গল্পের প্রধান বিদ্রূপ (Irony)।',
      ],
      lineByLineHighlights: [
        'সূচনা: পাহাড়ের চূড়ার বাড়ি থেকে নদী ও ভুট্টার ক্ষেত দেখে লেঞ্চো বৃষ্টির প্রত্যাশা করে।',
        'বৃষ্টির পর শিলাবৃষ্টি: বৃষ্টির ফোঁটাকে নতুন মুদ্রা ভাবলেও মুহূর্তের মধ্যেই শিলাবৃষ্টিতে সমস্ত ফসল ধ্বংস হয়।',
        'ঈশ্বরকে চিঠি: অটল বিশ্বাসে লেঞ্চো "To God" ঠিকানায় ১০০ পেসো চেয়ে চিঠি পাঠায়।',
        'পোস্টমাস্টারের উদারতা: লেঞ্চোর বিশ্বাস অটুট রাখতে পোস্টমাস্টার ৭০ পেসো সংগ্রহ করে "God" সই করে পাঠান।',
        'গল্পের পরিহাস (Irony): ৭০ পেসো পেয়ে লেঞ্চো ভাবে বাকি ৩০ পেসো ডাককর্মীরা চুরি করেছে, তাই তাদের "bunch of crooks" বলে।',
      ],
      boardExamTips: [
        'উত্তরে লেখক G.L. Fuentes এবং ১০০ বনাম ৭০ পেসোর সঠিক হিসাব উল্লেখ করবে।',
        'বৃষ্টির ফোঁটাকে কেন "new coins" (১০ ও ৫ সেন্ট) বলা হয়েছে তা পরিষ্কার লিখবে।',
        '"A bunch of crooks" প্রশ্নে Situational Irony অবশ্যই ব্যাখ্যা করবে।',
      ],
      stepByStepExplanation: [
        {
          heading: '১. লেঞ্চোর আশা ও ভুট্টার ক্ষেত',
          simpleIntuition: 'সহজ ভাবনা: বৃষ্টিনির্ভর কৃষকের কাছে আকাশের মেঘই সবচেয়ে বড় আশার প্রতীক।',
          explanation:
            'পাহাড়ের চূড়ায় থাকা ঘর থেকে লেঞ্চো তার ফুলে ভরা পাকা ভুট্টার ক্ষেত দেখত। বৃষ্টি শুরু হলে সে বড় ফোঁটাকে ১০ সেন্ট ও ছোট ফোঁটাকে ৫ সেন্টের নতুন মুদ্রা বলে আনন্দ করে।',
        },
        {
          heading: '২. প্রবল শিলাবৃষ্টি ও শস্যহানি',
          simpleIntuition: 'সহজ ভাবনা: উপকারী বৃষ্টি যখন শিলাবৃষ্টিতে বদলে যায়, তখন কৃষকের সব স্বপ্ন ভেঙে যায়।',
          explanation:
            'এক ঘণ্টা ধরে বড় বড় শিল পড়ায় গাছের পাতা, ফুল ও ভুট্টার ফসল পুরোপুরি নষ্ট হয়ে যায়। ক্ষেতটি দেখে মনে হচ্ছিল যেন নুন দিয়ে ঢাকা রয়েছে।',
        },
        {
          heading: '৩. অটল বিশ্বাস ও ঈশ্বরকে চিঠি',
          simpleIntuition: 'সহজ ভাবনা: বিপদের দিনে একমাত্র ভরসা হিসেবে লেঞ্চো ঈশ্বরের কাছেই সাহায্য চায়।',
          explanation:
            'রবিবার সকালে লেঞ্চো ঈশ্বরকে চিঠি লিখে ১০০ পেসো সাহায্য চায়, যাতে আবার চাষ শুরু করা যায় এবং পরিবার না খেয়ে না মরে।',
        },
        {
          heading: '৪. পোস্টমাস্টারের মানবতা ও ৭০ পেসো',
          simpleIntuition: 'সহজ ভাবনা: একজন মানুষের সরল বিশ্বাস বাঁচিয়ে রাখতে পোস্টমাস্টার নিজের অর্থ দান করেন।',
          explanation:
            'চিঠিটি পড়ে প্রথমে হাসলেও পরে পোস্টমাস্টার গম্ভীর হন। নিজের বেতনের অংশ এবং সহকর্মীদের কাছ থেকে চাঁদা তুলে তিনি ৭০ পেসো জোগাড় করে পাঠিয়ে দেন।',
        },
        {
          heading: '৫. দ্বিতীয় চিঠি ও গল্পের বিদ্রূপ (Irony)',
          simpleIntuition: 'সহজ ভাবনা: যারা সাহায্য করল, ভুল বোঝাবুঝিতে তাদেরকেই চোর ভাবা গল্পের আসল Irony।',
          explanation:
            'খামে ৭০ পেসো পেয়ে লেঞ্চো রেগে যায়। সে ভাবে ঈশ্বর ভুল করেননি, ডাককর্মীরাই ৩০ পেসো সরিয়ে নিয়েছে; তাই সে তাদের "a bunch of crooks" বলে।',
        },
      ],
      realLifeExamples: [
        'মৌসুমী বৃষ্টির ওপর কৃষকদের নির্ভরতা লেঞ্চোর গল্পের মূল বাস্তবতা।',
        'নাম গোপন রেখে অসহায় মানুষের পাশে দাঁড়ানো পোস্টমাস্টারের মহৎ চরিত্রের পরিচয়।',
      ],
      keyDefinitionsAndFormulas: [
        'Crest: পাহাড়ের শীর্ষ বা চূড়া।',
        'Pesos: লাতিন আমেরিকার মুদ্রা।',
        'New Coins: বড় ফোঁটা = ১০ সেন্ট, ছোট ফোঁটা = ৫ সেন্ট।',
        'Situational Irony: প্রত্যাশার সম্পূর্ণ বিপরীত ঘটনা — সাহায্যকারীদেরই চোর ভাবা।',
      ],
      qa2Marks: [
        {
          id: 'ltg-bn-2m-1',
          marks: 2,
          question: 'লেঞ্চো কী আশা করেছিল এবং বৃষ্টির ফোঁটাকে কিসের সাথে তুলনা করেছিল?',
          answer:
            'লেঞ্চো তার পাকা ভুট্টার ক্ষেতের জন্য মুষলধারে বৃষ্টি বা অন্তত এক পশলা বৃষ্টির আশা করেছিল। সে বৃষ্টির বড় ফোঁটাকে ১০ সেন্ট এবং ছোট ফোঁটাকে ৫ সেন্টের নতুন মুদ্রার (new coins) সাথে তুলনা করেছিল।',
          keyPoints: ['বৃষ্টির আশা', '১০ ও ৫ সেন্টের নতুন মুদ্রা'],
          difficulty: 'Easy',
          topicTag: 'Lencho & Hailstorm',
          answerLogic: {
            whatQuestionAsks: 'লেঞ্চোর প্রত্যাশা ও বৃষ্টির উপমা লিখতে হবে।',
            requiredKeyPoints: ['Downpour/shower', 'New coins (10 & 5 cent)'],
            howAnswerIsFramed: 'দুটি স্পষ্ট বাক্যে উত্তরটি লিখো।',
          },
        },
        {
          id: 'ltg-bn-2m-2',
          marks: 2,
          question: 'পোস্টমাস্টার কেন লেঞ্চোকে টাকা পাঠানোর সিদ্ধান্ত নিয়েছিলেন?',
          answer:
            'ঈশ্বরের প্রতি লেঞ্চোর অটল বিশ্বাস যাতে ভেঙে না যায়, সেই কারণেই পোস্টমাস্টার নিজের বেতনের অংশ ও সহকর্মীদের সাহায্যে ৭০ পেসো জোগাড় করে পাঠিয়েছিলেন।',
          keyPoints: ['বিশ্বাস অটুট রাখা', '৭০ পেসো সংগ্রহ'],
          difficulty: 'Easy',
          topicTag: 'Letter for 100 Pesos',
          answerLogic: {
            whatQuestionAsks: 'পোস্টমাস্টারের মানবিক উদ্দেশ্য লিখতে হবে।',
            requiredKeyPoints: ['বিশ্বাস রক্ষা', '৭০ পেসো পাঠানো'],
            howAnswerIsFramed: 'মূল কারণ ও অর্থের পরিমাণ উল্লেখ করো।',
          },
        },
      ],
      qa3Marks: [
        {
          id: 'ltg-bn-3m-1',
          marks: 3,
          question: 'লেঞ্চো কেন ডাককর্মীদের "a bunch of crooks" বলেছিল?',
          answer:
            '১) লেঞ্চো ১০০ পেসো চেয়েছিল কিন্তু খামে মাত্র ৭০ পেসো পেয়েছিল।\n২) তার বিশ্বাস ছিল ঈশ্বর কখনো ভুল বা কম দিতে পারেন না।\n৩) তাই সে ভেবেছিল বাকি ৩০ পেসো ডাকঘরের কর্মীরাই চুরি করেছে এবং তাদের "a bunch of crooks" বলে।',
          keyPoints: ['১০০-এর বদলে ৭০ পেসো', 'ঈশ্বরের প্রতি অটল বিশ্বাস', '৩০ পেসো চুরির সন্দেহ'],
          difficulty: 'Medium',
          topicTag: 'Irony of "A Bunch of Crooks"',
          answerLogic: {
            whatQuestionAsks: 'লেঞ্চোর এই কথার পেছনের ৩টি যুক্তি লিখতে হবে।',
            requiredKeyPoints: ['৭০ পেসো পাওয়া', 'ঈশ্বরের ওপর বিশ্বাস', 'ডাককর্মীদের সন্দেহ'],
            howAnswerIsFramed: '৩টি নম্বরযুক্ত পয়েন্টে লিখো।',
          },
        },
      ],
      qa4Marks: [
        {
          id: 'ltg-bn-4m-1',
          marks: 4,
          question: "'A Letter to God' গল্পের মূল পরিহাস বা Irony আলোচনা করো।",
          answer:
            'ভূমিকা: G.L. Fuentes-এর "A Letter to God" গল্পটি বিশ্বাস ও মানবিক পরিহাসের এক অনন্য উদাহরণ।\n• ঘটনা: শিলাবৃষ্টিতে ফসল নষ্ট হলে লেঞ্চো ঈশ্বরকে চিঠি লিখে ১০০ পেসো চায়। পোস্টমাস্টার ও তার সহকর্মীরা নিজেদের অর্থ দিয়ে ৭০ পেসো সংগ্রহ করে পাঠান।\n• পরিহাস (Irony): ৭০ পেসো পেয়ে লেঞ্চো কৃতজ্ঞ না হয়ে বরং ক্ষুব্ধ হয় এবং যে ডাককর্মীরা তাকে সাহায্য করল, তাদেরই "a bunch of crooks" বলে সন্দেহ করে।',
          keyPoints: ['১০০ পেসো প্রার্থনা', 'পোস্টমাস্টারের ৭০ পেসো দান', 'সাহায্যকারীদের চোর ভাবা (Irony)'],
          difficulty: 'Board-Hard',
          topicTag: 'Irony of "A Bunch of Crooks"',
          answerLogic: {
            whatQuestionAsks: 'সাহায্য ও লেঞ্চোর ভুল বোঝাবুঝির বৈপরীত্য ব্যাখ্যা করতে হবে।',
            requiredKeyPoints: ['প্রেক্ষাপট', '৭০ পেসো সংগ্রহ', 'Irony বিশ্লেষণ'],
            howAnswerIsFramed: 'ভূমিকা → ঘটনা → পরিহাস → উপসংহার আকারে লিখো।',
          },
        },
      ],
      mcqs: [
        {
          id: 'ltg-bn-mcq-1',
          question: "'A Letter to God' গল্পের লেখক কে?",
          options: ['G.L. Fuentes', 'Robert Frost', 'Nelson Mandela', 'Anne Frank'],
          correctIndex: 0,
          explanation: 'গল্পটির লেখক জি. এল. ফুয়েন্তেস (G.L. Fuentes)।',
          difficulty: 'Easy',
          topicTag: 'Lencho & Hailstorm',
          answerLogic: {
            whatQuestionAsks: 'গল্পের সঠিক লেখক বেছে নিতে হবে।',
            requiredKeyPoints: ['G.L. Fuentes'],
            howAnswerIsFramed: 'বিকল্প A সঠিক উত্তর।',
          },
        },
        {
          id: 'ltg-bn-mcq-2',
          question: 'পোস্টমাস্টার খামে করে কত পেসো পাঠাতে পেরেছিলেন?',
          options: ['100 pesos', '70 pesos', '30 pesos', '50 pesos'],
          correctIndex: 1,
          explanation: 'লেঞ্চো ১০০ পেসো চাইলেও পোস্টমাস্টার ৭০ পেসো সংগ্রহ করতে পেরেছিলেন।',
          difficulty: 'Easy',
          topicTag: 'Letter for 100 Pesos',
          answerLogic: {
            whatQuestionAsks: 'সংগৃহীত পেসোর পরিমাণ নির্ণয় করতে হবে।',
            requiredKeyPoints: ['৭০ পেসো'],
            howAnswerIsFramed: '১০০ (চাওয়া) ও ৭০ (পাওয়া) আলাদা করে মনে রাখো।',
          },
        },
      ],
      conceptQuestions: [
        {
          id: 'ltg-bn-con-1',
          question: 'শিলাবৃষ্টি কীভাবে লেঞ্চোর আশাকে হতাশায় পরিণত করেছিল?',
          corePrinciple: 'প্রাকৃতিক বিপর্যয় ও মানুষের অসহায়তা',
          answer:
            'প্রথমে বৃষ্টি দেখে লেঞ্চো ভালো ফসলের আশা করেছিল, কিন্তু এক ঘণ্টার শিলাবৃষ্টি সমস্ত ভুট্টার ক্ষেত ধ্বংস করে মাঠকে নুনের মতো সাদা করে দেয়।',
          examApplication: 'বোর্ড পরীক্ষার সংক্ষিপ্ত ধারণাগত প্রশ্নে আসে।',
          difficulty: 'Medium',
          topicTag: 'Lencho & Hailstorm',
          answerLogic: {
            whatQuestionAsks: 'আশা থেকে হতাশার পরিবর্তন লিখতে হবে।',
            requiredKeyPoints: ['বৃষ্টির আশা', 'এক ঘণ্টার শিলাবৃষ্টিতে ক্ষতি'],
            howAnswerIsFramed: 'ঘটনার ধারাবাহিকতা বজায় রেখে লিখো।',
          },
        },
      ],
      statementQuestions: [
        {
          id: 'ltg-bn-stmt-1',
          style: 'Statement I & II',
          leadQuestion: 'গল্প অনুসারে নিচের বিবৃতি দুটি বিবেচনা করো:',
          statements: [
            {
              label: 'I',
              text: 'লেঞ্চো ঈশ্বরের কাছে ১০০ পেসো চেয়ে চিঠি লিখেছিল।',
              isTrue: true,
              verification: 'সত্য — এটিই তার প্রথম চিঠির মূল আবেদন ছিল।',
            },
            {
              label: 'II',
              text: 'ডাকঘরের কর্মচারীরা লেঞ্চোর টাকা চুরি করেছিল।',
              isTrue: false,
              verification: 'অসত্য — বরং তারাই নিজেদের অর্থ দিয়ে ৭০ পেসো পাঠিয়েছিল।',
            },
          ],
          options: [
            'শুধুমাত্র বিবৃতি I সঠিক',
            'শুধুমাত্র বিবৃতি II সঠিক',
            'উভয় বিবৃতি I এবং II সঠিক',
            'কোনোটিই সঠিক নয়',
          ],
          correctIndex: 0,
          stepByStepExplanation: 'বিবৃতি I সত্য, কিন্তু বিবৃতি II সম্পূর্ণ অসত্য কারণ ডাককর্মীরাই সাহায্য করেছিলেন।',
          difficulty: 'Medium',
          topicTag: 'Irony of "A Bunch of Crooks"',
          answerLogic: {
            whatQuestionAsks: 'প্রতিটি বিবৃতি আলাদাভাবে যাচাই করো।',
            requiredKeyPoints: ['১০০ পেসো চাওয়া সত্য', 'চুরির অভিযোগ অসত্য'],
            howAnswerIsFramed: 'বিকল্প A সঠিক উত্তর।',
          },
        },
      ],
    };
  }

  // Default English ('en')
  return {
    chapterId: params.chapterId,
    chapterTitle: params.chapterTitle || 'A Letter to God',
    subject: params.subjectName || 'English',
    track: params.track,
    classLabel: params.classLabel,
    languageName,
    teacherIntro:
      "Hello dear students! Welcome to the Amar Sapon digital classroom. Today we are studying 'A Letter to God' by G.L. Fuentes from your Class X First Flight textbook — an unforgettable story of Lencho’s unshakable faith in God, the devastating hailstorm, and the postmaster’s quiet generosity.",
    wordMeanings: [
      {
        id: 'ltg-en-wm-1',
        term: 'Crest',
        englishWord: 'Crest',
        meaning: 'The top or highest peak of a hill or mountain',
        synonym: 'Peak / Summit',
        antonym: 'Valley / Base',
        usageContext: 'The house — the only one in the entire valley — sat on the crest of a low hill.',
        examImportant: true,
      },
      {
        id: 'ltg-en-wm-2',
        term: 'Downpour',
        englishWord: 'Downpour',
        meaning: 'A sudden, heavy fall of rain',
        synonym: 'Heavy rain / Deluge',
        antonym: 'Drought / Drizzle',
        usageContext: 'The only thing the earth needed was a downpour or at least a shower.',
        examImportant: true,
      },
      {
        id: 'ltg-en-wm-3',
        term: 'Solitary',
        englishWord: 'Solitary',
        meaning: 'Existing alone; single and isolated',
        synonym: 'Lonely / Single',
        antonym: 'Crowded / Surrounded',
        usageContext: 'In the hearts of all who lived in that solitary house in the middle of the valley.',
        examImportant: true,
      },
      {
        id: 'ltg-en-wm-4',
        term: 'Conscience',
        englishWord: 'Conscience',
        meaning: 'An inner moral sense of right and wrong',
        synonym: 'Moral sense / Inner voice',
        antonym: 'Indifference / Immorality',
        usageContext: 'God’s eyes see everything, even what is deep in one’s conscience.',
        examImportant: true,
      },
      {
        id: 'ltg-en-wm-5',
        term: 'Amiable',
        englishWord: 'Amiable',
        meaning: 'Friendly, pleasant, and good-natured',
        synonym: 'Warm / Pleasant',
        antonym: 'Hostile / Unfriendly',
        usageContext: 'The postmaster — a fat, amiable fellow — broke out laughing.',
        examImportant: false,
      },
      {
        id: 'ltg-en-wm-6',
        term: 'Resolution',
        englishWord: 'Resolution',
        meaning: 'A firm decision or commitment to act',
        synonym: 'Determination / Decision',
        antonym: 'Hesitation / Doubt',
        usageContext: 'The postmaster stuck to his resolution and gave part of his salary.',
        examImportant: false,
      },
    ],
    datesRulesAndFacts: [
      'Author: Gregorio Lopez y Fuentes (G.L. Fuentes); Textbook: First Flight (Class X English, Chapter 1).',
      'Setting: A solitary house on the crest of a low hill overlooking a river and Lencho’s ripe cornfield.',
      'Hailstorm impact: Large hailstones fell for an hour, leaving the field white "as if covered with salt".',
      'Demand vs. Collection: Lencho asked God for 100 pesos; the postmaster and staff collected 70 pesos.',
      'Postmaster’s signature: Signed the reply simply with a single word — "God" — to protect Lencho’s faith.',
      'Situational Irony: Lencho suspected the kind post office employees stole 30 pesos and called them "a bunch of crooks".',
    ],
    lineByLineHighlights: [
      'Scene 1 (Hilltop Hope): From the crest of the low hill, Lencho watches north-east clouds and calls raindrops "new coins" (10-cent and 5-cent pieces).',
      'Scene 2 (Hailstorm Ruin): Strong winds bring huge hailstones for an hour, destroying flowers, leaves, and corn — worse than a plague of locusts.',
      'Scene 3 (Letter to God): Remembering that God sees even deep inside one’s conscience, Lencho mails a letter addressed "To God" asking for 100 pesos.',
      'Scene 4 (Postmaster’s Charity): Touched by Lencho’s faith, the amiable postmaster collects 70 pesos from his salary and colleagues and sends it anonymously.',
      'Scene 5 (Ironical Twist): Counting only 70 pesos, Lencho writes a second letter asking God not to send the remaining 30 pesos by mail because the post office staff are "a bunch of crooks".',
    ],
    boardExamTips: [
      'Always cite the author G.L. Fuentes and exact figures: 100 pesos requested vs. 70 pesos sent (30 pesos short).',
      'Explain why Lencho compared raindrops to "new coins" (big drops = 10 cents, little ones = 5 cents) because rain promised a rich harvest.',
      'In questions about "a bunch of crooks", highlight the Situational Irony: Lencho doubts the very helpers who saved his family.',
      'Use crisp character traits for Lencho (hardworking, faithful, naive) and the Postmaster (amiable, empathetic, generous).',
    ],
    stepByStepExplanation: [
      {
        heading: '1. Lencho’s Hilltop House & Hope for Rain',
        simpleIntuition: 'Everyday intuition: For a farmer whose entire income depends on one harvest, timely rain literally feels like money falling from the sky.',
        explanation:
          'Lencho lived in the only house in the valley, perched on the crest of a low hill. His ripe cornfield dotted with flowers needed just a downpour or a shower. Seeing clouds in the north-east, he eagerly called large raindrops 10-cent pieces and smaller drops 5-cent pieces.',
      },
      {
        heading: '2. Sudden Hailstorm & Total Crop Destruction',
        simpleIntuition: 'Everyday intuition: Nature can turn blessing into loss within minutes when rain freezes into heavy hailstones.',
        explanation:
          'A strong wind suddenly began to blow and huge hailstones ("frozen pearls") pelted the valley for an hour. Not a single leaf remained on the trees; the corn was totally destroyed and the field looked white as if covered with salt — leaving less than a plague of locusts would have.',
      },
      {
        heading: '3. Unshakable Faith & Letter for 100 Pesos',
        simpleIntuition: 'Everyday intuition: When every worldly support collapses, deep inner faith gives Lencho the courage to write directly to God.',
        explanation:
          'Though sleepless with sorrow, Lencho clung to one hope: "No one dies of hunger." On Sunday morning he wrote a letter addressed "To God", requesting 100 pesos to sow his field again and support his family until the next crop.',
      },
      {
        heading: '4. The Postmaster’s Compassion & 70 Pesos',
        simpleIntuition: 'Everyday intuition: True kindness protects another person’s innocent faith quietly, without seeking personal credit.',
        explanation:
          'A postman showed the letter to the fat, amiable postmaster, who laughed at first but instantly turned serious out of admiration for Lencho’s faith. To answer the letter, he contributed part of his salary and gathered donations from staff and friends — managing 70 pesos in all, signed simply "God".',
      },
      {
        heading: '5. Situational Irony: "A Bunch of Crooks"',
        simpleIntuition: 'Everyday intuition: Misjudging anonymous helpers as thieves creates a sharp, unforgettable contrast between appearance and truth.',
        explanation:
          'When Lencho counted 70 pesos, he felt no surprise — only anger. Certain that God could never make a mistake, he wrote a second letter asking God to send the remaining 30 pesos directly, NOT through the mail, calling the post office employees "a bunch of crooks".',
      },
    ],
    realLifeExamples: [
      'Farmers across rural Assam and India still scan monsoon clouds just as Lencho scanned the north-east sky.',
      'Anonymous charitable relief during disasters mirrors the postmaster’s selfless collection.',
      'Jumping to conclusions without knowing behind-the-scenes effort shows why situational irony feels so relatable.',
    ],
    keyDefinitionsAndFormulas: [
      'Crest: The highest ridge or top of a low hill.',
      'Pesos: Standard currency used in several Latin American countries.',
      'New Coins Metaphor: Big raindrops = 10-cent pieces; small drops = 5-cent pieces.',
      'Plague of Locusts: Swarms of insects that strip crops — yet the hailstorm left even less.',
      'Situational Irony: Outcome opposite to expectation — Lencho blames his real benefactors as "crooks".',
    ],
    qa2Marks: [
      {
        id: 'ltg-en-2m-1',
        marks: 2,
        question: 'What did Lencho hope for, and why did he call raindrops "new coins"?',
        answer:
          'Lencho hoped for a downpour or at least a shower for his ripe cornfield. He called raindrops "new coins" (big drops = 10-cent pieces, little drops = 5-cent pieces) because rain would bring a rich harvest and money.',
        keyPoints: ['Downpour or shower', 'New coins symbolizing harvest wealth'],
        difficulty: 'Easy',
        topicTag: 'Lencho & Hailstorm',
        answerLogic: {
          whatQuestionAsks: 'Two concise facts: what Lencho hoped for and why he used the "new coins" metaphor.',
          requiredKeyPoints: ['Rain/downpour for corn', '10-cent & 5-cent coins metaphor'],
          howAnswerIsFramed: 'State his hope in sentence 1 and the coin metaphor in sentence 2.',
        },
      },
      {
        id: 'ltg-en-2m-2',
        marks: 2,
        question: 'Why did the postmaster send money to Lencho and sign the letter "God"?',
        answer:
          'Deeply moved by Lencho’s extraordinary faith, the postmaster collected 70 pesos from his salary and employees so that Lencho’s faith in God would not be shaken, signing it "God" to preserve the illusion.',
        keyPoints: ['Preserve Lencho’s faith', 'Collected 70 pesos anonymously'],
        difficulty: 'Easy',
        topicTag: 'Letter for 100 Pesos',
        answerLogic: {
          whatQuestionAsks: 'Explain the postmaster’s motive for donating and signing "God".',
          requiredKeyPoints: ['Admiration for faith', '70 pesos collected & signed "God"'],
          howAnswerIsFramed: 'Link the postmaster’s empathy directly to protecting Lencho’s faith.',
        },
      },
      {
        id: 'ltg-en-2m-3',
        marks: 2,
        question: 'How did the hailstorm affect Lencho’s field?',
        answer:
          'Hailstones fell for an hour across the valley, stripping every leaf from the trees and completely destroying the corn. The field looked white, as if covered with salt.',
        keyPoints: ['One-hour hailstorm', 'White as if covered with salt'],
        difficulty: 'Medium',
        topicTag: 'Lencho & Hailstorm',
        answerLogic: {
          whatQuestionAsks: 'Describe the visual and economic damage caused by the hailstorm.',
          requiredKeyPoints: ['No leaves or corn left', '"Covered with salt" simile'],
          howAnswerIsFramed: 'Include the key textbook simile "as if covered with salt".',
        },
      },
    ],
    qa3Marks: [
      {
        id: 'ltg-en-3m-1',
        marks: 3,
        question: 'Why was Lencho angry when he received the letter, and why did he call the staff "a bunch of crooks"?',
        answer:
          '1) Lencho had asked God for 100 pesos, but the envelope contained only 70 pesos.\n2) His faith in God was absolute—he believed God could neither make a mistake nor deny his request.\n3) Therefore, he concluded that the post office employees had stolen the missing 30 pesos and called them "a bunch of crooks".',
        keyPoints: ['70 vs 100 pesos', 'God cannot make a mistake', 'Suspected theft of 30 pesos'],
        difficulty: 'Medium',
        topicTag: 'Irony of "A Bunch of Crooks"',
        answerLogic: {
          whatQuestionAsks: 'Show the 3-step logical chain inside Lencho’s mind.',
          requiredKeyPoints: ['Found 70 pesos', 'Faith in God’s perfection', 'Blamed postal workers'],
          howAnswerIsFramed: 'Present 3 crisp numbered points connecting amount, faith, and accusation.',
        },
      },
      {
        id: 'ltg-en-3m-2',
        marks: 3,
        question: 'Write a short character sketch of the Postmaster in "A Letter to God".',
        answer:
          '1) Amiable & Good-Natured: The postmaster was a fat, friendly fellow with a warm sense of humour.\n2) Empathetic & Respectful: Though he laughed at first, he quickly admired Lencho’s unshakable faith in God.\n3) Generous & Determined: He contributed part of his own salary and organized staff donations to send 70 pesos without taking credit.',
        keyPoints: ['Amiable personality', 'Respect for faith', 'Quiet generosity (70 pesos)'],
        difficulty: 'Medium',
        topicTag: 'Letter for 100 Pesos',
        answerLogic: {
          whatQuestionAsks: 'Highlight three distinct personality traits backed by story events.',
          requiredKeyPoints: ['Amiable', 'Serious admiration for faith', 'Generous charity'],
          howAnswerIsFramed: 'Use 3 titled traits with textual evidence.',
        },
      },
    ],
    qa4Marks: [
      {
        id: 'ltg-en-4m-1',
        marks: 4,
        question: 'Discuss the central irony of G.L. Fuentes’ story "A Letter to God".',
        answer:
          'Introduction: "A Letter to God" revolves around a poignant situational irony built on innocent faith and human kindness.\n• Lencho’s Crisis & Prayer: After a hailstorm destroys his cornfield, Lencho writes to God seeking 100 pesos.\n• Silent Generosity: Moved by his trust, the postmaster and colleagues sacrifice part of their salaries to gather 70 pesos, signing the envelope "God".\n• The Ironical Climax: Instead of gratitude, Lencho feels cheated of 30 pesos and labels his generous benefactors "a bunch of crooks". The very people who preserved his faith are accused of stealing from him.\nConclusion: Thus, Fuentes highlights both the power of naive faith and the ironic blindness that can accompany it.',
        keyPoints: ['100 pesos request', 'Postmaster’s 70 pesos charity', 'Accusing benefactors as "crooks"', 'Situational irony'],
        difficulty: 'Board-Hard',
        topicTag: 'Irony of "A Bunch of Crooks"',
        answerLogic: {
          whatQuestionAsks: 'Explain how the climax reverses expectation to create situational irony.',
          requiredKeyPoints: ['Author & premise', '70 pesos charity', 'Accusation against helpers', 'Concluding insight'],
          howAnswerIsFramed: 'Structure as Introduction → Plot Evidence → Irony Analysis → Conclusion.',
        },
      },
    ],
    mcqs: [
      {
        id: 'ltg-en-mcq-1',
        question: 'Who is the author of the prose piece "A Letter to God"?',
        options: ['G.L. Fuentes', 'Robert Frost', 'Nelson Mandela', 'Ruskin Bond'],
        correctIndex: 0,
        explanation: '"A Letter to God" was written by Mexican writer Gregorio Lopez y Fuentes (G.L. Fuentes).',
        difficulty: 'Easy',
        topicTag: 'Lencho & Hailstorm',
        answerLogic: {
          whatQuestionAsks: 'Identify the author of First Flight Chapter 1.',
          requiredKeyPoints: ['G.L. Fuentes'],
          howAnswerIsFramed: 'Select option A directly.',
        },
      },
      {
        id: 'ltg-en-mcq-2',
        question: 'How much money did Lencho ask for, and how much did the postmaster manage to collect?',
        options: ['100 pesos; 50 pesos', '100 pesos; 70 pesos', '70 pesos; 30 pesos', '100 pesos; 100 pesos'],
        correctIndex: 1,
        explanation: 'Lencho requested 100 pesos; the postmaster and staff collected slightly more than half — 70 pesos.',
        difficulty: 'Easy',
        topicTag: 'Letter for 100 Pesos',
        answerLogic: {
          whatQuestionAsks: 'Match requested amount (100) with collected amount (70).',
          requiredKeyPoints: ['100 pesos requested', '70 pesos sent'],
          howAnswerIsFramed: 'Rule out mismatches and pick 100 pesos; 70 pesos.',
        },
      },
      {
        id: 'ltg-en-mcq-3',
        question: 'After the hailstorm, the cornfield looked white as if covered with —',
        options: ['snowflakes', 'salt', 'white sand', 'cotton'],
        correctIndex: 1,
        explanation: 'The text states: "The field was white, as if covered with salt."',
        difficulty: 'Easy',
        topicTag: 'Lencho & Hailstorm',
        answerLogic: {
          whatQuestionAsks: 'Recall the exact simile used for the destroyed cornfield.',
          requiredKeyPoints: ['Covered with salt'],
          howAnswerIsFramed: 'Pick "salt" as directly quoted in First Flight.',
        },
      },
      {
        id: 'ltg-en-mcq-4',
        question: 'Why did Lencho tell God not to send the remaining 30 pesos through the mail?',
        options: [
          'Mail delivery was too slow',
          'He feared another hailstorm',
          'He believed post office employees were "a bunch of crooks"',
          'He wanted coins instead of notes',
        ],
        correctIndex: 2,
        explanation: 'Lencho wrongly blamed the post office employees for taking the missing 30 pesos.',
        difficulty: 'Medium',
        topicTag: 'Irony of "A Bunch of Crooks"',
        answerLogic: {
          whatQuestionAsks: 'Identify Lencho’s ironical reason in his second letter.',
          requiredKeyPoints: ['Called post office staff "a bunch of crooks"'],
          howAnswerIsFramed: 'Select option C.',
        },
      },
    ],
    conceptQuestions: [
      {
        id: 'ltg-en-con-1',
        question: 'How does Lencho’s faith act as both his strength and his blind spot in the story?',
        corePrinciple: 'Unwavering Faith vs. Human Realism',
        answer:
          'Lencho’s absolute faith gives him hope to survive total crop ruin by writing to God, yet that same unquestioning mindset blinds him to human kindness — making him accuse the very postal workers who helped him.',
        examApplication: 'Frequently tested in SEBA HSLC value-based 3–4 Mark questions.',
        difficulty: 'Board-Hard',
        topicTag: 'Irony of "A Bunch of Crooks"',
        answerLogic: {
          whatQuestionAsks: 'Analyze both sides (strength + limitation) of Lencho’s faith.',
          requiredKeyPoints: ['Strength: hope after disaster', 'Blind spot: mistrusting real human helpers'],
          howAnswerIsFramed: 'Balance both aspects clearly in 2–3 sentences.',
        },
      },
    ],
    statementQuestions: [
      {
        id: 'ltg-en-stmt-1',
        style: 'Assertion-Reason',
        leadQuestion: 'Examine the Assertion (A) and Reason (R) about "A Letter to God":',
        statements: [
          {
            label: 'Assertion (A)',
            text: 'The postmaster contributed part of his salary and raised donations for Lencho.',
            isTrue: true,
            verification: 'True — he collected 70 pesos with help from employees and friends.',
          },
          {
            label: 'Reason (R)',
            text: 'He did not want Lencho’s firm faith in God to be shaken.',
            isTrue: true,
            verification: 'True — "In order not to shake the writer’s faith in God" is the exact reason.',
          },
        ],
        options: [
          'Only Assertion (A) is true',
          'Only Reason (R) is true',
          'Both (A) and (R) are true, and (R) explains (A)',
          'Neither (A) nor (R) is true',
        ],
        correctIndex: 2,
        stepByStepExplanation:
          'Both (A) and (R) are true directly from the story, and (R) explains why the postmaster made the donation.',
        difficulty: 'Medium',
        topicTag: 'Letter for 100 Pesos',
        answerLogic: {
          whatQuestionAsks: 'Verify both statements and check whether R causes A.',
          requiredKeyPoints: ['A is true (70 pesos)', 'R is true (preserve faith)', 'R directly explains A'],
          howAnswerIsFramed: 'Select option C.',
        },
      },
    ],
  };
}
