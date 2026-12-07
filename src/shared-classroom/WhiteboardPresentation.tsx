import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Captions,
  CheckCircle2,
  Circle,
  Clock,
  Eye,
  EyeOff,
  ListChecks,
  Pause,
  PenTool,
  Play,
  Presentation,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { LANGUAGES, TRACK_META } from '../data/translations';
import {
  AITeachingLesson,
  CachedPresentationScene,
  ExamTrack,
  LanguageCode,
  MathSolutionSteps,
  PracticeDemoStep,
  PresentationSceneGroup,
  SpeechLanguageCode,
} from '../types/edu';
import {
  getCachedPresentationScenesFirst,
  savePresentationScenesToCache,
} from '../utils/cacheStorage';
import { getSpeechChunkLimit } from '../utils/speechTextNormalizer';
import { isEnglishOrAssameseMilSubject, isEnglishSubjectOnly } from '../utils/subjectPolicy';
import {
  isVisualDiagramValidForSubject,
  resolveSceneVisualDiagram,
  TeacherStageVisualDiagram,
} from '../components/TeacherStageVisualDiagram';
import {
  jumpClassroomSentence,
  normalizeClassroomSpeechText,
  splitClassroomSpeechChunks,
} from './voiceNarration';

export type VideoClassMode = 'recorded' | 'live';
export type SlideSectionFilter = 'all' | PresentationSceneGroup;
export type ClassroomSlide = CachedPresentationScene;

export interface VideoPresentationJumpRequest {
  slideId?: string;
  sourceItemId?: string;
  sceneGroup?: SlideSectionFilter;
  subClass?: 'course' | 'qa';
  openPopUp?: boolean;
  autoPlay?: boolean;
  nonce: number;
}

export interface ClassroomChapterMeta {
  chapterNumber?: number;
  author?: string;
  pageNumber?: number;
  textbookTitle?: string;
}

export interface ClassroomCacheMeta {
  board: ExamTrack | string;
  classLevel: string;
  subject: string;
  chapterKey: string;
}

export interface ClassroomTopicItem {
  id: string;
  title: string;
  subtitle?: string;
}

export interface LiveBoardFeedItem {
  id: string;
  question: string;
  answer: string;
  imageDataUrl?: string;
}

export const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

export interface LocalizedSlideDictionary {
  teacherName: string;
  teacherRole: string;
  recordedMode: string;
  liveMode: string;
  allSlides: string;
  syllabusTab: string;
  exerciseTab: string;
  presentationPanel: string;
  whiteboardPanel: string;
  startLiveClass: string;
  playClass: string;
  pauseClass: string;
  resumeClass: string;
  replaySlide: string;
  nextTopic: string;
  prevTopic: string;
  askDoubtToggle: string;
  stopAudio: string;
  askLivePlaceholder: string;
  askLiveBtn: string;
  liveBoardTitle: string;
  liveDoubtDeskTitle: string;
  captionsTitle: string;
  speakingState: string;
  listeningState: string;
  pausedState: string;
  readyState: string;
  preparingVoice: string;
  syllabusRefLabel: string;
  exerciseRefLabel: string;
  jumpLabel: string;
  quickPrompts: [string, string, string];
  introCat: string;
  refPrefixLabel: string;
  authorLabel: string;
  welcomePrefix: string;
  teacherNoteBadge: string;
  exampleBadge: string;
  wordMeaningsCat: string;
  wordMeaningsSlideTitle: string;
  wordMeaningsBoardHeading: string;
  wordMeaningsSlideTitleTermsOnly: string;
  wordMeaningsBoardHeadingTermsOnly: string;
  examImportantBadge: string;
  vocabBadge: string;
  antonymLabel: string;
  synonymLabel: string;
  usageLabel: string;
  wordMeaningsNarrationLead: string;
  wordMeaningsNarrationLeadTermsOnly: string;
  lineByLineCat: string;
  lineByLineSlideTitle: string;
  lineByLineBoardHeading: string;
  sectionBadge: string;
  lineByLineNarrationLead: string;
  conceptCat: string;
  stepPrefix: string;
  boardExpBadge: string;
  keyFormulaBadge: string;
  strategyCat: string;
  strategySlideTitle: string;
  strategyBoardHeading: string;
  formulaDefBadge: string;
  dateFactBadge: string;
  marksTipBadge: string;
  strategyNarrationLead: string;
  marksLabel: string;
  modelAnswerBoardHeading: string;
  modelAnswerBadge: string;
  conclusionBadge: string;
  pointBadge: string;
  markingStepBadge: string;
  checklistBadge: string;
  marksTipShort: string;
  marksTipWritingBadge: string;
  exerciseLabel: string;
  questionLabel: string;
  answerLabel: string;
  mcqCat: string;
  mcqBoardHeading: string;
  correctBadge: string;
  whyWrongBadge: string;
  correctOptionSpeech: string;
  conceptQCat: string;
  conceptQBoardHeading: string;
  corePrincipleLabel: string;
  examAppLabel: string;
  conceptAnswerBadge: string;
  statementBoardHeading: string;
  trueBadge: string;
  falseBadge: string;
  answerBadge: string;
  correctOptionIs: string;
  studentLabel: string;
  retryDoubtLabel: string;
  doubtNetworkErr: string;
  doubtUnavailableErr: string;
  micUnavailableErr: string;
}

export const STAGE_COPY: Record<LanguageCode, LocalizedSlideDictionary> = {
  as: {
    teacherName: 'আমাৰ সপোন · শ্লাইডশ্ব’',
    teacherRole: 'কণ্ঠ-বৰ্ণিত ভিডিঅ’ শ্লাইডশ্ব’',
    recordedMode: 'ৰেকৰ্ডেড ভিডিঅ’ শ্লাইডশ্ব’',
    liveMode: 'লাইভ ভিডিঅ’ শ্লাইডশ্ব’',
    allSlides: 'সকলো শ্লাইড',
    syllabusTab: 'সূচীপত্ৰ (পাঠ্যক্ৰম)',
    exerciseTab: 'অনুশীলনী (প্ৰশ্নোত্তৰ)',
    presentationPanel: 'ভিডিঅ’ শ্লাইডশ্ব’',
    whiteboardPanel: 'ইণ্টাৰেক্টিভ হোৱাইটবৰ্ড',
    startLiveClass: 'লাইভ শ্লাইডশ্ব’ আৰম্ভ কৰক',
    playClass: 'ভিডিঅ’ শ্লাইডশ্ব’ চলাওক',
    pauseClass: 'বিৰতি দিয়ক',
    resumeClass: 'পুনৰ আৰম্ভ কৰক',
    replaySlide: 'পুনৰ শুনাওক',
    nextTopic: 'পৰৱৰ্তী শ্লাইড',
    prevTopic: 'পূৰ্বৱৰ্তী',
    askDoubtToggle: 'সন্দেহ সোধক',
    stopAudio: 'বন্ধ কৰক',
    askLivePlaceholder: 'সূচীপত্ৰ বা অনুশীলনীৰ যিকোনো সন্দেহ সোধক...',
    askLiveBtn: 'সোধক',
    liveBoardTitle: 'লাইভ হোৱাইটবৰ্ড সমাধান',
    liveDoubtDeskTitle: 'লাইভ সন্দেহ নিবাৰণ ডেস্ক',
    captionsTitle: 'লাইভ কণ্ঠ কেপচন (অসমীয়া)',
    speakingState: 'বৰ্ণনা চলি আছে',
    listeningState: 'শুনি আছে · সন্দেহ ম’ড',
    pausedState: 'বিৰতি দিয়া হৈছে',
    readyState: 'সাজু',
    preparingVoice: 'অসমীয়া কণ্ঠ সাজু কৰা হৈছে...',
    syllabusRefLabel: 'পাঠ্যপুথি সূচীপত্ৰ',
    exerciseRefLabel: 'পাঠ্যপুথি অনুশীলনী',
    jumpLabel: 'যিকোনো সূচীপত্ৰ বা অনুশীলনী শ্লাইডলৈ যাওক:',
    quickPrompts: [
      'এই শ্লাইডটো সহজকৈ বুজাই দিয়ক',
      'অনুশীলনীৰ উত্তৰটো ধাপে ধাপে বুজাওক',
      'পৰীক্ষাত মনত ৰখাৰ সহজ কৌশল কওক',
    ],
    introCat: 'সূচীপত্ৰ · পৰিচয়',
    refPrefixLabel: 'উৎস',
    authorLabel: 'লেখক / কবি',
    welcomePrefix: 'স্বাগতম',
    teacherNoteBadge: 'পাঠ টোকা',
    exampleBadge: 'উদাহৰণ',
    wordMeaningsCat: 'সূচীপত্ৰ · শব্দাৰ্থ',
    wordMeaningsSlideTitle: 'শব্দাৰ্থ, বিপৰীত ও সমার্থক শব্দ',
    wordMeaningsBoardHeading: 'শব্দাৰ্থ · বিপৰীত শব্দ ও সমার্থক শব্দ',
    wordMeaningsSlideTitleTermsOnly: 'শব্দাৰ্থ · মূল পৰিভাষা ও ধাৰণা',
    wordMeaningsBoardHeadingTermsOnly: 'শব্দাৰ্থ · মূল পৰিভাষা (Key Terms)',
    examImportantBadge: 'পৰীক্ষাত গুৰুত্বপূৰ্ণ',
    vocabBadge: 'শব্দভাণ্ডাৰ',
    antonymLabel: 'বিপৰীত শব্দ',
    synonymLabel: 'সমার্থক শব্দ',
    usageLabel: 'বাক্য প্ৰয়োগ',
    wordMeaningsNarrationLead: 'আহক আমি এই অধ্যায়ৰ গুৰুত্বপূৰ্ণ শব্দাৰ্থ, বিপৰীত শব্দ আৰু সমার্থক শব্দবোৰ শিকোঁ।',
    wordMeaningsNarrationLeadTermsOnly: 'আহক আমি এই অধ্যায়ৰ গুৰুত্বপূৰ্ণ শব্দাৰ্থ আৰু মূল পৰিভাষাসমূহ শিকোঁ।',
    lineByLineCat: 'সূচীপত্ৰ · শাৰী অনুসৰি ব্যাখ্যা',
    lineByLineSlideTitle: 'পাঠ্যপুথিৰ শাৰী অনুসৰি মূল ব্যাখ্যা',
    lineByLineBoardHeading: 'শাৰী অনুসৰি বিশদ ব্যাখ্যা',
    sectionBadge: 'অংশ',
    lineByLineNarrationLead: 'এতিয়া আমি পাঠটোৰ গুৰুত্বপূৰ্ণ অংশসমূহ শাৰী অনুসৰি আলোচনা কৰোঁ।',
    conceptCat: 'সূচীপত্ৰ · মূল ধাৰণা',
    stepPrefix: 'ধাপ',
    boardExpBadge: 'ব’ৰ্ডৰ ব্যাখ্যা',
    keyFormulaBadge: 'মূল সূত্ৰ / নিয়ম',
    strategyCat: 'সূচীপত্ৰ · ১০০% নম্বৰ কৌশল',
    strategySlideTitle: 'গুৰুত্বপূৰ্ণ তাৰিখ, নিয়ম, সূত্ৰ ও নম্বৰ কৌশল',
    strategyBoardHeading: 'পুনৰালোচনা: তাৰিখ, সূত্ৰ আৰু ১০০% নম্বৰৰ টিপছ',
    formulaDefBadge: 'সূত্ৰ / সংজ্ঞা',
    dateFactBadge: 'গুৰুত্বপূৰ্ণ তথ্য',
    marksTipBadge: '১০০% নম্বৰ টিপছ',
    strategyNarrationLead: 'আহক আমি মূল তাৰিখ, নিয়ম, সূত্ৰ আৰু পৰীক্ষাৰ গুৰুত্বপূৰ্ণ টিপছসমূহ পুনৰালোচনা কৰোঁ।',
    marksLabel: 'নম্বৰ',
    modelAnswerBoardHeading: 'অনুশীলনী · ১০০% নম্বৰৰ আদৰ্শ উত্তৰ',
    modelAnswerBadge: 'আদৰ্শ উত্তৰ',
    conclusionBadge: 'উপসংহাৰ',
    pointBadge: 'মুখ্য বিন্দু',
    markingStepBadge: 'মূল্যায়ন ধাপ',
    checklistBadge: 'পৰীক্ষাৰ বিন্দু',
    marksTipShort: 'টিপছ',
    marksTipWritingBadge: '১০০% নম্বৰ লিখনি কৌশল',
    exerciseLabel: 'অনুশীলনী',
    questionLabel: 'প্ৰশ্ন',
    answerLabel: 'উত্তৰ',
    mcqCat: 'অনুশীলনী · MCQ',
    mcqBoardHeading: 'অনুশীলনী · সঠিক উত্তৰ আৰু বিশ্লেষণ',
    correctBadge: 'সঠিক উত্তৰ',
    whyWrongBadge: 'অন্য বিকল্প কিয় ভুল',
    correctOptionSpeech: 'সঠিক উত্তৰ হৈছে বিকল্প',
    conceptQCat: 'অনুশীলনী · ধাৰণাগত প্ৰশ্ন',
    conceptQBoardHeading: 'অনুশীলনী · কিয় আৰু কেনেকৈ বিশ্লেষণ',
    corePrincipleLabel: 'মূল নীতি',
    examAppLabel: 'পৰীক্ষাত প্ৰয়োগ',
    conceptAnswerBadge: 'ধাৰণাগত উত্তৰ',
    statementBoardHeading: 'অনুশীলনী · বিবৃতি পৰীক্ষা',
    trueBadge: 'সত্য',
    falseBadge: 'অসত্য',
    answerBadge: 'উত্তৰ',
    correctOptionIs: 'সঠিক বিকল্প হৈছে',
    studentLabel: 'শিক্ষাৰ্থী',
    retryDoubtLabel: 'পুনৰ চেষ্টা কৰক',
    doubtNetworkErr: 'লাইভ সহায়কৰ সৈতে সংযোগত সমস্যা হৈছে। অনুগ্ৰহ কৰি পুনৰ চেষ্টা কৰক।',
    doubtUnavailableErr: 'লাইভ উত্তৰ পোৱা নগ’ল। অনুগ্ৰহ কৰি পুনৰ চেষ্টা কৰক।',
    micUnavailableErr: 'এই ব্ৰাউজাৰত মাইক্ৰ’ফোনৰ অনুমতি উপলব্ধ নহয়।',
  },
  hi: {
    teacherName: 'আমাৰ সপোন · स्लाइडशो',
    teacherRole: 'वॉइस-नैरेटेड वीडियो स्लाइडशो',
    recordedMode: 'रिकॉर्डेड वीडियो स्लाइडशो',
    liveMode: 'लाइव वीडियो स्लाइडशो',
    allSlides: 'सभी स्लाइड्स',
    syllabusTab: 'সূচীপত্ৰ (पाठ्यक्रम)',
    exerciseTab: 'অনুশীলনী (अभ्यास)',
    presentationPanel: 'वीडियो स्लाइडशो',
    whiteboardPanel: 'इंटरैक्टिव व्हाइटबोर्ड',
    startLiveClass: 'लाइव स्लाइडशो शुरू करें',
    playClass: 'वीडियो स्लाइडशो चलाएं',
    pauseClass: 'रोकें',
    resumeClass: 'फिर से शुरू करें',
    replaySlide: 'फिर से सुनें',
    nextTopic: 'अगली स्लाइड',
    prevTopic: 'पिछला',
    askDoubtToggle: 'संदेह पूछें',
    stopAudio: 'बंद करें',
    askLivePlaceholder: 'लाइव क्लास में पाठ्यक्रम या अभ्यास का संदेह पूछें...',
    askLiveBtn: 'पूछें',
    liveBoardTitle: 'लाइव व्हाइटबोर्ड उत्तर',
    liveDoubtDeskTitle: 'लाइव संदेह निवारण डेस्क',
    captionsTitle: 'लाइव वॉइस कैप्शन (हिन्दी)',
    speakingState: 'बोल रहा है',
    listeningState: 'सुन रहा है · संदेह मोड',
    pausedState: 'रोका गया',
    readyState: 'तैयार',
    preparingVoice: 'हिन्दी आवाज़ तैयार की जा रही है...',
    syllabusRefLabel: 'पाठ्यक्रम (সূচীপত্ৰ)',
    exerciseRefLabel: 'अभ्यास (অনুশীলনী)',
    jumpLabel: 'किसी भी पाठ्यक्रम या अभ्यास स्लाइड पर जाएं:',
    quickPrompts: [
      'इस स्लाइड को आसान भाषा में समझाएं',
      'अभ्यास के उत्तर को चरण-दर-चरण समझाएं',
      'परीक्षा के लिए याद रखने की ट्रिक बताएं',
    ],
    introCat: 'সূচীপত্ৰ · परिचय',
    refPrefixLabel: 'संदर्भ',
    authorLabel: 'लेखक / कवि',
    welcomePrefix: 'स्वागत है',
    teacherNoteBadge: 'पाठ नोट',
    exampleBadge: 'उदाहरण',
    wordMeaningsCat: 'সূচীপত্ৰ · शब्दार्थ',
    wordMeaningsSlideTitle: 'शब्दार्थ, विलोम एवं पर्यायवाची शब्द',
    wordMeaningsBoardHeading: 'शब्दार्थ · मुख्य शब्द, विलोम व पर्यायवाची',
    wordMeaningsSlideTitleTermsOnly: 'शब्दार्थ · मुख्य शब्दावली एवं अवधारणाएँ',
    wordMeaningsBoardHeadingTermsOnly: 'शब्दार्थ · मुख्य शब्द एवं परिभाषाएँ',
    examImportantBadge: 'परीक्षा के लिए महत्वपूर्ण',
    vocabBadge: 'शब्दावली',
    antonymLabel: 'विलोम शब्द',
    synonymLabel: 'पर्यायवाची शब्द',
    usageLabel: 'प्रयोग',
    wordMeaningsNarrationLead: 'आइए इस अध्याय के महत्वपूर्ण शब्दार्थ, विलोम और पर्यायवाची शब्द सीखते हैं।',
    wordMeaningsNarrationLeadTermsOnly: 'आइए इस अध्याय के महत्वपूर्ण शब्दार्थ और मुख्य शब्दावली सीखते हैं।',
    lineByLineCat: 'সূচীপত্ৰ · पंक्ति-दर-पंक्ति',
    lineByLineSlideTitle: 'पाठ्यपुस्तक की पंक्ति-दर-पंक्ति व्याख्या',
    lineByLineBoardHeading: 'पंक्ति-दर-पंक्ति स्पष्टीकरण',
    sectionBadge: 'खंड',
    lineByLineNarrationLead: 'अब आइए इस पाठ के मुख्य भागों को पंक्ति-दर-पंक्ति समझते हैं।',
    conceptCat: 'সূচীপত্ৰ · अवधारणा',
    stepPrefix: 'चरण',
    boardExpBadge: 'बोर्ड व्याख्या',
    keyFormulaBadge: 'मुख्य सूत्र / नियम',
    strategyCat: 'সূচীপত্ৰ · १००% अंक रणनीति',
    strategySlideTitle: 'तिथियां, नियम, सूत्र एवं बोर्ड परीक्षा टिप्स',
    strategyBoardHeading: 'पुनरावृत्ति: सूत्र, तथ्य और १००% अंक टिप्स',
    formulaDefBadge: 'सूत्र / परिभाषा',
    dateFactBadge: 'महत्वपूर्ण तथ्य',
    marksTipBadge: '१००% अंक टिप',
    strategyNarrationLead: 'आइए प्रमुख तिथियों, नियमों, सूत्रों और परीक्षा टिप्स का दोहराव करें।',
    marksLabel: 'अंक',
    modelAnswerBoardHeading: 'অনুশীলনী · १००% अंक आदर्श उत्तर',
    modelAnswerBadge: 'आदर्श उत्तर',
    conclusionBadge: 'निष्कर्ष',
    pointBadge: 'मुख्य बिंदु',
    markingStepBadge: 'अंकन चरण',
    checklistBadge: 'परीक्षा बिंदु',
    marksTipShort: 'टिप',
    marksTipWritingBadge: '१००% अंक लेखन टिप',
    exerciseLabel: 'अभ्यास',
    questionLabel: 'प्रश्न',
    answerLabel: 'उत्तर',
    mcqCat: 'অনুশীলনী · बहुविकल्पीय',
    mcqBoardHeading: 'অনুশীলনী · सही उत्तर और विश्लेषण',
    correctBadge: 'सही उत्तर',
    whyWrongBadge: 'अन्य विकल्प गलत क्यों हैं',
    correctOptionSpeech: 'सही उत्तर विकल्प है',
    conceptQCat: 'অনুশীলনী · अवधारणा प्रश्न',
    conceptQBoardHeading: 'অনুশীলনী · क्यों और कैसे विश्लेषण',
    corePrincipleLabel: 'मूल सिद्धांत',
    examAppLabel: 'परीक्षा उपयोग',
    conceptAnswerBadge: 'अवधारणा उत्तर',
    statementBoardHeading: 'অনুশীলনী · कथन जांच',
    trueBadge: 'सत्य',
    falseBadge: 'असत्य',
    answerBadge: 'उत्तर',
    correctOptionIs: 'सही विकल्प है',
    studentLabel: 'छात्र',
    retryDoubtLabel: 'पुनः प्रयास करें',
    doubtNetworkErr: 'लाइव संदेह समाधान से जुड़ने में समस्या हुई। कृपया पुनः प्रयास करें।',
    doubtUnavailableErr: 'लाइव उत्तर नहीं मिल सका। कृपया पुनः प्रयास करें।',
    micUnavailableErr: 'इस ब्राउज़र में माइक्रोफ़ोन की अनुमति उपलब्ध नहीं है।',
  },
  bn: {
    teacherName: 'আমাৰ সপোন · স্লাইডশো',
    teacherRole: 'ভয়েস-ন্যারেটেড ভিডিও স্লাইডশো',
    recordedMode: 'রেকর্ডেড ভিডিও স্লাইডশো',
    liveMode: 'লাইভ ভিডিও স্লাইডশো',
    allSlides: 'সমস্ত স্লাইড',
    syllabusTab: 'সূচীপত্ৰ (সিলেবাস)',
    exerciseTab: 'অনুশীলনী (অনুশীলন)',
    presentationPanel: 'ভিডিও স্লাইডশো',
    whiteboardPanel: 'ইন্টারেক্টিভ হোয়াইটবোর্ড',
    startLiveClass: 'লাইভ স্লাইডশো শুরু করুন',
    playClass: 'ভিডিও স্লাইডশো চালান',
    pauseClass: 'বিরতি দিন',
    resumeClass: 'আবার শুরু করুন',
    replaySlide: 'আবার শুনুন',
    nextTopic: 'পরবর্তী স্লাইড',
    prevTopic: 'পূর্ববর্তী',
    askDoubtToggle: 'প্রশ্ন করুন',
    stopAudio: 'বন্ধ করুন',
    askLivePlaceholder: 'লাইভ ক্লাসে পাঠ্যক্রম বা অনুশীলনীর প্রশ্ন করুন...',
    askLiveBtn: 'জিজ্ঞাসা করুন',
    liveBoardTitle: 'লাইভ হোয়াইটবোর্ড সমাধান',
    liveDoubtDeskTitle: 'লাইভ প্রশ্ন-উত্তর ডেস্ক',
    captionsTitle: 'লাইভ ভয়েস ক্যাপশন (বাংলা)',
    speakingState: 'বর্ণনা চলছে',
    listeningState: 'শুনছে · প্রশ্ন মোড',
    pausedState: 'বিরতিতে',
    readyState: 'প্রস্তুত',
    preparingVoice: 'বাংলা ভয়েস প্রস্তুত করা হচ্ছে...',
    syllabusRefLabel: 'পাঠ্যক্রম (সূচীপত্ৰ)',
    exerciseRefLabel: 'অনুশীলনী',
    jumpLabel: 'যেকোনো পাঠ্যক্রম বা অনুশীলনী স্লাইডে যান:',
    quickPrompts: [
      'এই স্লাইডটি সহজভাবে বুঝিয়ে দিন',
      'অনুশীলনীর উত্তরটি ধাপে ধাপে বলুন',
      'পরীক্ষায় মনে রাখার সহজ কৌশল দিন',
    ],
    introCat: 'সূচীপত্ৰ · পরিচিতি',
    refPrefixLabel: 'উৎস',
    authorLabel: 'লেখক / কবি',
    welcomePrefix: 'স্বাগতম',
    teacherNoteBadge: 'পাঠ নোট',
    exampleBadge: 'উদাহরণ',
    wordMeaningsCat: 'সূচীপত্ৰ · শব্দার্থ',
    wordMeaningsSlideTitle: 'শব্দার্থ, বিপরীত ও সমার্থক শব্দ',
    wordMeaningsBoardHeading: 'শব্দার্থ · মূল শব্দ, বিপরীত ও সমার্থক',
    wordMeaningsSlideTitleTermsOnly: 'শব্দার্থ · মূল পরিভাষা ও ধারণা',
    wordMeaningsBoardHeadingTermsOnly: 'শব্দার্থ · মূল পরিভাষা (Key Terms)',
    examImportantBadge: 'পরীক্ষার জন্য গুরুত্বপূর্ণ',
    vocabBadge: 'শব্দভাণ্ডার',
    antonymLabel: 'বিপরীত শব্দ',
    synonymLabel: 'সমার্থক শব্দ',
    usageLabel: 'ব্যবহার',
    wordMeaningsNarrationLead: 'চলুন আমরা এই অধ্যায়ের গুরুত্বপূর্ণ শব্দার্থ, বিপরীত শব্দ এবং সমার্থক শব্দগুলো শিখি।',
    wordMeaningsNarrationLeadTermsOnly: 'চলুন আমরা এই অধ্যায়ের গুরুত্বপূর্ণ শব্দার্থ ও মূল পরিভাষাগুলো শিখি।',
    lineByLineCat: 'সূচীপত্ৰ · লাইন-বাই-লাইন',
    lineByLineSlideTitle: 'পাঠ্যবইয়ের লাইন-বাই-লাইন মূল ব্যাখ্যা',
    lineByLineBoardHeading: 'লাইন-বাই-লাইন ব্যাখ্যা',
    sectionBadge: 'অংশ',
    lineByLineNarrationLead: 'এবার আমরা পাঠের মূল অংশগুলো লাইন ধরে আলোচনা করি।',
    conceptCat: 'সূচীপত্ৰ · মূল ধারণা',
    stepPrefix: 'ধাপ',
    boardExpBadge: 'বোর্ড ব্যাখ্যা',
    keyFormulaBadge: 'মূল সূত্র / নিয়ম',
    strategyCat: 'সূচীপত্ৰ · ১০০% নম্বর কৌশল',
    strategySlideTitle: 'গুরুত্বপূর্ণ তারিখ, নিয়ম, সূত্র ও টিপস',
    strategyBoardHeading: 'পুনরালোচনা: তারিখ, সূত্র ও ১০০% নম্বরের টিপস',
    formulaDefBadge: 'সূত্র / সংজ্ঞা',
    dateFactBadge: 'গুরুত্বপূর্ণ তথ্য',
    marksTipBadge: '১০০% নম্বর টিপস',
    strategyNarrationLead: 'চলুন গুরুত্বপূর্ণ তারিখ, নিয়ম, সূত্র এবং পরীক্ষার টিপসগুলো ঝালিয়ে নিই।',
    marksLabel: 'নম্বর',
    modelAnswerBoardHeading: 'অনুশীলনী · ১০০% নম্বরের আদর্শ উত্তর',
    modelAnswerBadge: 'আদর্শ উত্তর',
    conclusionBadge: 'উপসংহার',
    pointBadge: 'মূল পয়েন্ট',
    markingStepBadge: 'মূল্যায়ন ধাপ',
    checklistBadge: 'পরীক্ষার পয়েন্ট',
    marksTipShort: 'টিপস',
    marksTipWritingBadge: '১০০% নম্বর লেখার কৌশল',
    exerciseLabel: 'অনুশীলনী',
    questionLabel: 'প্রশ্ন',
    answerLabel: 'উত্তর',
    mcqCat: 'অনুশীলনী · MCQ',
    mcqBoardHeading: 'অনুশীলনী · সঠিক উত্তর ও বিশ্লেষণ',
    correctBadge: 'সঠিক উত্তর',
    whyWrongBadge: 'অন্য বিকল্প কেন ভুল',
    correctOptionSpeech: 'সঠিক উত্তর হলো বিকল্প',
    conceptQCat: 'অনুশীলনী · ধারণামূলক প্রশ্ন',
    conceptQBoardHeading: 'অনুশীলনী · কেন ও কীভাবে বিশ্লেষণ',
    corePrincipleLabel: 'মূল নীতি',
    examAppLabel: 'পরীক্ষায় প্রয়োগ',
    conceptAnswerBadge: 'ধারণামূলক উত্তর',
    statementBoardHeading: 'অনুশীলনী · বিবৃতি যাচাই',
    trueBadge: 'সত্য',
    falseBadge: 'মিথ্যা',
    answerBadge: 'উত্তর',
    correctOptionIs: 'সঠিক বিকল্প হলো',
    studentLabel: 'শিক্ষার্থী',
    retryDoubtLabel: 'আবার চেষ্টা করুন',
    doubtNetworkErr: 'লাইভ সমাধানের সাথে সংযোগে সমস্যা হয়েছে। আবার চেষ্টা করুন।',
    doubtUnavailableErr: 'লাইভ উত্তর পাওয়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।',
    micUnavailableErr: 'এই ব্রাউজারে মাইক্রোফোনের অনুমতি নেই।',
  },
  en: {
    teacherName: 'আমাৰ সপোন · Slideshow',
    teacherRole: 'Voice-Narrated Video Slideshow',
    recordedMode: 'Recorded Video Slideshow',
    liveMode: 'Live Video Slideshow',
    allSlides: 'All Slides',
    syllabusTab: 'সূচীপত্ৰ (Syllabus)',
    exerciseTab: 'অনুশীলনী (Exercise)',
    presentationPanel: 'Video Slideshow',
    whiteboardPanel: 'Interactive Whiteboard',
    startLiveClass: 'Start Live Slideshow',
    playClass: 'Play Video Slideshow',
    pauseClass: 'Pause',
    resumeClass: 'Resume Slideshow',
    replaySlide: 'Replay Slide',
    nextTopic: 'Next Slide',
    prevTopic: 'Prev',
    askDoubtToggle: 'Ask Doubt',
    stopAudio: 'Stop',
    askLivePlaceholder: 'Ask your live doubt from সূচীপত্ৰ or অনুশীলনী...',
    askLiveBtn: 'Ask Live',
    liveBoardTitle: 'Live Whiteboard Answer',
    liveDoubtDeskTitle: 'Live Doubt Desk',
    captionsTitle: 'Live Voice Captions (English)',
    speakingState: 'Narrating',
    listeningState: 'Listening · Doubt Mode',
    pausedState: 'Paused',
    readyState: 'Ready',
    preparingVoice: 'Preparing English voice...',
    syllabusRefLabel: 'Reference Syllabus (সূচীপত্ৰ)',
    exerciseRefLabel: 'Reference Exercise (অনুশীলনী)',
    jumpLabel: 'Jump to any সূচীপত্ৰ (Syllabus) or অনুশীলনী (2/3/4 Marks, MCQ, Concept & Statement) Slide:',
    quickPrompts: [
      'Explain this slide step-by-step',
      'Explain the অনুশীলনী answer simply',
      'Give an exam memory trick',
    ],
    introCat: 'সূচীপত্ৰ · Introduction',
    refPrefixLabel: 'Reference',
    authorLabel: 'Author / Poet',
    welcomePrefix: 'Welcome to',
    teacherNoteBadge: 'Lesson Note',
    exampleBadge: 'Example',
    wordMeaningsCat: 'সূচীপত্ৰ · শব্দাৰ্থ (Word Meanings)',
    wordMeaningsSlideTitle: 'Word Meanings, Antonyms & Synonyms',
    wordMeaningsBoardHeading: 'Vocabulary, Antonyms & Synonyms',
    wordMeaningsSlideTitleTermsOnly: 'Word Meanings & Key Terms',
    wordMeaningsBoardHeadingTermsOnly: 'Key Terms & Word Meanings (শব্দাৰ্থ)',
    examImportantBadge: 'Exam Important',
    vocabBadge: 'Vocabulary',
    antonymLabel: 'Antonym',
    synonymLabel: 'Synonym',
    usageLabel: 'Usage',
    wordMeaningsNarrationLead: 'Let us learn the key word meanings with antonyms and synonyms.',
    wordMeaningsNarrationLeadTermsOnly: 'Let us learn the key word meanings and essential subject terms for this chapter.',
    lineByLineCat: 'সূচীপত্ৰ · Line-by-Line',
    lineByLineSlideTitle: 'Line-by-Line Textbook Highlights',
    lineByLineBoardHeading: 'Line-by-Line Textbook Explanation',
    sectionBadge: 'Section',
    lineByLineNarrationLead: 'Now let us go line by line through the key sections of this chapter.',
    conceptCat: 'সূচীপত্ৰ · Concept',
    stepPrefix: 'Step',
    boardExpBadge: 'Board Explanation',
    keyFormulaBadge: 'Key Formula / Rule',
    strategyCat: 'সূচীপত্ৰ · 100% Marks Strategy',
    strategySlideTitle: 'Dates, Rules, Formulas & 100% Board Marks Tips',
    strategyBoardHeading: 'Revision: Rules, Key Dates & 100% Board Marks Checklist',
    formulaDefBadge: 'Formula / Definition',
    dateFactBadge: 'Key Date / Fact',
    marksTipBadge: '100% Marks Tip',
    strategyNarrationLead: 'Let us revise the key dates, rules, formulas, and board exam scoring tips.',
    marksLabel: 'Marks',
    modelAnswerBoardHeading: 'অনুশীলনী · 100% Marks Model Answer',
    modelAnswerBadge: 'Model Answer',
    conclusionBadge: 'Concluding Line',
    pointBadge: 'Point',
    markingStepBadge: 'Marking Step',
    checklistBadge: 'Checklist',
    marksTipShort: '100% Marks Tip',
    marksTipWritingBadge: '100% Marks Writing Tip',
    exerciseLabel: 'Exercise',
    questionLabel: 'Question',
    answerLabel: 'Answer',
    mcqCat: 'অনুশীলনী · MCQ',
    mcqBoardHeading: 'অনুশীলনী · Verified Answer & Distractor Check',
    correctBadge: 'Correct',
    whyWrongBadge: 'Why Others Are Wrong',
    correctOptionSpeech: 'Correct answer is option',
    conceptQCat: 'অনুশীলনী · Concept Q',
    conceptQBoardHeading: 'অনুশীলনী · Why & How Breakdown',
    corePrincipleLabel: 'Core Principle',
    examAppLabel: 'Exam Application',
    conceptAnswerBadge: 'Conceptual Answer',
    statementBoardHeading: 'অনুশীলনী · Statement Truth Check',
    trueBadge: 'TRUE',
    falseBadge: 'FALSE',
    answerBadge: 'Answer',
    correctOptionIs: 'Correct option is',
    studentLabel: 'Student',
    retryDoubtLabel: 'Retry',
    doubtNetworkErr: 'Network error while connecting to live doubt solver. Please retry.',
    doubtUnavailableErr: 'Could not reach live doubt response. Please retry.',
    micUnavailableErr: 'Microphone permission unavailable in this browser.',
  },
};

const SLIDE_METHOD_COPY: Record<
  LanguageCode,
  {
    simpleIntuitionBadge: string;
    mathGivenBadge: string;
    mathFormulaBadge: string;
    mathStepsBadge: string;
    mathUnitsBadge: string;
    mathFinalBadge: string;
    mathPracticeBadge: string;
    answerLogicBadge: string;
    whatAsksLabel: string;
    keyPointsLabel: string;
    framingLabel: string;
  }
> = {
  as: {
    simpleIntuitionBadge: 'সহজ ধাৰণা (Simple Intuition)',
    mathGivenBadge: 'প্ৰদত্ত (Given)',
    mathFormulaBadge: 'সূত্ৰ / নিয়ম (Formula / Rule)',
    mathStepsBadge: 'ধাপে ধাপে সমাধান',
    mathUnitsBadge: 'একক (Units)',
    mathFinalBadge: 'চূড়ান্ত উত্তৰ (Final Answer)',
    mathPracticeBadge: 'অনুশীলনৰ প্ৰশ্ন',
    answerLogicBadge: 'নিজে উত্তৰ বুজি লওক (Answer Logic)',
    whatAsksLabel: 'প্ৰশ্নই কি বিচাৰিছে',
    keyPointsLabel: 'মূল বিন্দু',
    framingLabel: 'উত্তৰ কেনেকৈ লিখিব',
  },
  hi: {
    simpleIntuitionBadge: 'सरल समझ (Simple Intuition)',
    mathGivenBadge: 'दिया गया (Given)',
    mathFormulaBadge: 'सूत्र / नियम (Formula)',
    mathStepsBadge: 'चरण-दर-चरण हल',
    mathUnitsBadge: 'मात्रक (Units)',
    mathFinalBadge: 'अंतिम उत्तर (Final Answer)',
    mathPracticeBadge: 'अभ्यास प्रश्न',
    answerLogicBadge: 'स्वयं उत्तर समझें (Answer Logic)',
    whatAsksLabel: 'प्रश्न क्या पूछता है',
    keyPointsLabel: 'मुख्य बिंदु',
    framingLabel: 'उत्तर कैसे लिखें',
  },
  bn: {
    simpleIntuitionBadge: 'সহজ ধারণা (Simple Intuition)',
    mathGivenBadge: 'প্রদত্ত (Given)',
    mathFormulaBadge: 'সূত্র / নিয়ম (Formula)',
    mathStepsBadge: 'ধাপে ধাপে সমাধান',
    mathUnitsBadge: 'একক (Units)',
    mathFinalBadge: 'চূড়ান্ত উত্তর (Final Answer)',
    mathPracticeBadge: 'অনুশীলনের প্রশ্ন',
    answerLogicBadge: 'নিজে উত্তর বুঝে নিন (Answer Logic)',
    whatAsksLabel: 'প্রশ্ন কী জানতে চাইছে',
    keyPointsLabel: 'মূল পয়েন্ট',
    framingLabel: 'উত্তর কীভাবে সাজাবেন',
  },
  en: {
    simpleIntuitionBadge: 'Simple Intuition',
    mathGivenBadge: 'Given',
    mathFormulaBadge: 'Formula / Rule',
    mathStepsBadge: 'Step-by-Step Solution',
    mathUnitsBadge: 'Units',
    mathFinalBadge: 'Final Answer',
    mathPracticeBadge: 'Practice Problem',
    answerLogicBadge: 'How to Understand & Frame Answer',
    whatAsksLabel: 'What It Asks',
    keyPointsLabel: 'Key Points',
    framingLabel: 'How to Frame',
  },
};

export interface SceneFlowCopy {
  checklistPhaseTab: string;
  explanationPhaseTab: string;
  practiceQAPhaseTab: string;
  marksQAPhaseTab: string;
  practiceDemoPhaseTab: string;
  checklistCat: string;
  checklistSlideTitle: string;
  checklistBoardHeading: string;
  checklistTopicBadge: string;
  checklistNarrationLead: string;
  autoAdvanceOn: string;
  autoAdvanceOff: string;
  verifyStatementsBtn: string;
  sceneLabel: string;
  cachedLabel: string;
}

export const SCENE_FLOW_COPY: Record<LanguageCode, SceneFlowCopy> = {
  as: {
    checklistPhaseTab: '১. পৰিচয় ও বিষয় সূচী',
    explanationPhaseTab: '২. ধাপে ধাপে ব্যাখ্যা',
    practiceQAPhaseTab: '৩. MCQ ও ধাৰণা প্ৰশ্ন',
    marksQAPhaseTab: '৪. ২/৩/৪ নম্বৰ উত্তৰ',
    practiceDemoPhaseTab: '৫. ভিডিঅ’ত প্ৰেক্টিছ',
    checklistCat: 'সূচীপত্ৰ · অধ্যায় বিষয় সূচী',
    checklistSlideTitle: 'অধ্যায়ৰ বিষয় সূচী (Chapter Topic Checklist)',
    checklistBoardHeading: 'এই ভিডিঅ’ ক্লাছত শিকিবলগীয়া মূল বিষয়সমূহ',
    checklistTopicBadge: 'মূল বিষয়',
    checklistNarrationLead: 'আহক প্ৰথমে এই অধ্যায়ৰ সম্পূৰ্ণ বিষয় সূচী বা টপিক চেকলিষ্ট চাই লওঁ।',
    autoAdvanceOn: 'স্বয়ংক্ৰিয় পৰৱৰ্তী: অন',
    autoAdvanceOff: 'স্বয়ংক্ৰিয় পৰৱৰ্তী: অফ',
    verifyStatementsBtn: 'বিবৃতি পৰীক্ষা কৰক',
    sceneLabel: 'দৃশ্য',
    cachedLabel: 'কেশ্ব কৰা',
  },
  hi: {
    checklistPhaseTab: '1. परिचय व विषय सूची',
    explanationPhaseTab: '2. चरण-दर-चरण व्याख्या',
    practiceQAPhaseTab: '3. MCQ व कथन प्रश्न',
    marksQAPhaseTab: '4. 2/3/4 अंक उत्तर',
    practiceDemoPhaseTab: '5. वीडियो प्रैक्टिस डेमो',
    checklistCat: 'सूचीपत्र · अध्याय विषय सूची',
    checklistSlideTitle: 'अध्याय विषय चेकलिस्ट (Topic Checklist)',
    checklistBoardHeading: 'इस वीडियो क्लास में पढ़ाए जाने वाले मुख्य विषय',
    checklistTopicBadge: 'मुख्य विषय',
    checklistNarrationLead: 'आइए सबसे पहले इस अध्याय की पूरी विषय सूची और मुख्य बिंदु देखते हैं।',
    autoAdvanceOn: 'ऑटो-प्ले अगला: चालू',
    autoAdvanceOff: 'ऑटो-प्ले अगला: बंद',
    verifyStatementsBtn: 'कथन जांचें',
    sceneLabel: 'दृश्य',
    cachedLabel: 'कैश किया गया',
  },
  bn: {
    checklistPhaseTab: '১. পরিচিতি ও বিষয় সূচি',
    explanationPhaseTab: '২. ধাপে ধাপে ব্যাখ্যা',
    practiceQAPhaseTab: '৩. MCQ ও বিবৃতি প্রশ্ন',
    marksQAPhaseTab: '৪. ২/৩/৪ নম্বর উত্তর',
    practiceDemoPhaseTab: '৫. ভিডিও প্র্যাকটিস ডেমো',
    checklistCat: 'সূচীপত্র · অধ্যায় বিষয় সূচি',
    checklistSlideTitle: 'অধ্যায়ের টপিক চেকলিস্ট (Topic Checklist)',
    checklistBoardHeading: 'এই ভিডিও ক্লাসে শেখানো মূল বিষয়সমূহ',
    checklistTopicBadge: 'মূল বিষয়',
    checklistNarrationLead: 'চলুন প্রথমে এই অধ্যায়ের সম্পূর্ণ টপিক চেকলিস্ট ও মূল বিষয়গুলো দেখে নিই।',
    autoAdvanceOn: 'অটো-প্লে পরের স্লাইড: চালু',
    autoAdvanceOff: 'অটো-প্লে পরের স্লাইড: বন্ধ',
    verifyStatementsBtn: 'বিবৃতি যাচাই করুন',
    sceneLabel: 'দৃশ্য',
    cachedLabel: 'ক্যাশ করা',
  },
  en: {
    checklistPhaseTab: '1. Intro & Checklist',
    explanationPhaseTab: '2. Step Explanation',
    practiceQAPhaseTab: '3. MCQs & Q&As',
    marksQAPhaseTab: '4. 2/3/4 Marks',
    practiceDemoPhaseTab: '5. Practice Demo',
    checklistCat: 'সূচীপত্ৰ · Chapter Topic Checklist',
    checklistSlideTitle: 'Chapter Topic Checklist & Lesson Roadmap',
    checklistBoardHeading: 'All Topics Taught in This Video Presentation',
    checklistTopicBadge: 'Checklist Topic',
    checklistNarrationLead: 'Let us begin with the complete Chapter Topic Checklist so you know every concept we will master.',
    autoAdvanceOn: 'Auto-Advance: On',
    autoAdvanceOff: 'Auto-Advance: Off',
    verifyStatementsBtn: 'Verify Statements',
    sceneLabel: 'Scene',
    cachedLabel: 'Cached',
  },
};

interface PracticeDemoLocaleCopy {
  demoCat: string;
  mathDemoBadge: string;
  mcqDemoBadge: string;
  writtenDemoBadge: string;
  boardDemoHeading: string;
  problemNoteBadge: string;
  tryBadge: string;
  tryCountdownPrefix: string;
  tryPromptMath: string;
  tryPromptMcq: string;
  tryPromptWritten: string;
  introPrefixMath: string;
  introPrefixMcq: string;
  introPrefixWritten: string;
  introTryPauseSpeech: string;
  revealSolutionBtn: string;
  resetPracticeBtn: string;
  pauseTimerBtn: string;
  resumeTimerBtn: string;
  addTimeBtn: string;
  nextStepBtn: string;
  showAllStepsBtn: string;
  eliminatedTag: string;
  verifiedTag: string;
  eliminateLabel: string;
  ruleOutReason: string;
  stepProgressLabel: string;
  waitingSolutionPlaceholder: string;
  howToFrameHeading: string;
  bonusDrillBadge: string;
}

const PRACTICE_DEMO_COPY: Record<LanguageCode, PracticeDemoLocaleCopy> = {
  as: {
    demoCat: 'অনুশীলন · ভিডিঅ’ত প্ৰেক্টিছ',
    mathDemoBadge: 'প্ৰেক্টিছ ডেম’ · গণিত / নিয়ম সমাধান',
    mcqDemoBadge: 'প্ৰেক্টিছ ডেম’ · MCQ বিকল্প বাদ দিয়া কৌশল',
    writtenDemoBadge: 'প্ৰেক্টিছ ডেম’ · পৰীক্ষাৰ উত্তৰ লিখনি অনুশীলন',
    boardDemoHeading: 'অনুশীলন · ধাপে ধাপে সমাধান অনুশীলন (Practice Walkthrough)',
    problemNoteBadge: 'অনুশীলনৰ প্ৰশ্ন',
    tryBadge: 'নিজে চেষ্টা কৰক (Try Yourself)',
    tryCountdownPrefix: 'স্বয়ংক্ৰিয় সমাধান আৰম্ভ হ’ব',
    tryPromptMath: 'প্ৰথমে প্ৰদত্ত তথ্য, প্ৰয়োজনীয় সূত্ৰ আৰু গণনাটো নিজে মনতে বা বহীত চেষ্টা কৰি চাওক।',
    tryPromptMcq: 'প্ৰথমে ভুল বিকল্পবোৰ বাদ দি সঠিক উত্তৰটো নিজে বাছনি কৰিবলৈ চেষ্টা কৰক।',
    tryPromptWritten: 'প্ৰথমে প্ৰশ্নটোৱে কি বিচাৰিছে আৰু কোনবোৰ মুখ্য বিন্দু লিখিব লাগিব সেয়া ভাবি চাওক।',
    introPrefixMath: 'ভিডিঅ’ত প্ৰেক্টিছ গণিত প্ৰশ্ন:',
    introPrefixMcq: 'ভিডিঅ’ত প্ৰেক্টিছ MCQ প্ৰশ্ন:',
    introPrefixWritten: 'ভিডিঅ’ত প্ৰেক্টিছ লিখনি প্ৰশ্ন:',
    introTryPauseSpeech: 'এতিয়া ৫ ছেকেণ্ড সময় লৈ নিজে সমাধান কৰিবলৈ চেষ্টা কৰক।',
    revealSolutionBtn: 'উত্তৰ সমাধান চাওক (Reveal Step-by-Step)',
    resetPracticeBtn: 'পুনৰ চেষ্টা কৰক',
    pauseTimerBtn: 'টাইমাৰ ৰখাওক',
    resumeTimerBtn: 'টাইমাৰ চলাওক',
    addTimeBtn: '+১০ ছেকেণ্ড',
    nextStepBtn: 'পৰৱৰ্তী ধাপ চাওক',
    showAllStepsBtn: 'সকলো ধাপ চাওক',
    eliminatedTag: 'বাদ দিয়া হৈছে',
    verifiedTag: 'সঠিক উত্তৰ',
    eliminateLabel: 'ভুল বিকল্প বাদ',
    ruleOutReason: 'মূল পাঠ্য ধাৰণাৰ সৈতে নিমিলে বাবে বিকল্প',
    stepProgressLabel: 'ধাপে ধাপে সমাধান',
    waitingSolutionPlaceholder: 'নিজে চেষ্টা কৰক বা "উত্তৰ সমাধান চাওক" বুটামত ক্লিক কৰিলে ইয়াত ধাপে ধাপে সমাধান লেখা হ’ব।',
    howToFrameHeading: 'নিজে উত্তৰ বুজি লওক / How to Frame the Answer',
    bonusDrillBadge: 'অতিৰিক্ত অনুশীলনৰ প্ৰশ্ন',
  },
  hi: {
    demoCat: 'अभ्यास · वीडियो प्रैक्टिस डेमो',
    mathDemoBadge: 'प्रैक्टिस डेमो · गणित / सूत्र हल',
    mcqDemoBadge: 'प्रैक्टिस डेमो · MCQ विकल्प उन्मूलन',
    writtenDemoBadge: 'प्रैक्टिस डेमो · उत्तर लेखन अभ्यास',
    boardDemoHeading: 'अभ्यास · चरण-दर-चरण प्रैक्टिस वॉकथ्रू',
    problemNoteBadge: 'अभ्यास प्रश्न',
    tryBadge: 'स्वयं प्रयास करें (Try Yourself)',
    tryCountdownPrefix: 'हल स्वतः शुरू होगा',
    tryPromptMath: 'पहले दिए गए मान, उपयुक्त सूत्र और गणना स्वयं कॉपी पर हल करने का प्रयास करें।',
    tryPromptMcq: 'पहले गलत विकल्पों को हटाकर सही उत्तर चुनने का प्रयास करें।',
    tryPromptWritten: 'पहले सोचें कि प्रश्न क्या पूछ रहा है और मुख्य बिंदु क्या होंगे।',
    introPrefixMath: 'वीडियो प्रैक्टिस गणित प्रश्न:',
    introPrefixMcq: 'वीडियो प्रैक्टिस MCQ प्रश्न:',
    introPrefixWritten: 'वीडियो प्रैक्टिस लेखन प्रश्न:',
    introTryPauseSpeech: 'अब 5 सेकंड रुककर स्वयं हल करने का प्रयास करें।',
    revealSolutionBtn: 'चरण-दर-चरण हल देखें (Reveal Solution)',
    resetPracticeBtn: 'फिर से प्रयास करें',
    pauseTimerBtn: 'टाइमर रोकें',
    resumeTimerBtn: 'टाइमर चलाएं',
    addTimeBtn: '+10 सेकंड',
    nextStepBtn: 'अगला चरण',
    showAllStepsBtn: 'सभी चरण देखें',
    eliminatedTag: 'हटाया गया',
    verifiedTag: 'सही उत्तर',
    eliminateLabel: 'विकल्प हटाएं',
    ruleOutReason: 'अध्याय के मुख्य नियम से मेल न खाने के कारण विकल्प',
    stepProgressLabel: 'चरण-दर-चरण हल',
    waitingSolutionPlaceholder: 'स्वयं प्रयास समाप्त होने या "हल देखें" दबाने पर यहाँ चरण-दर-चरण उत्तर लिखा जाएगा।',
    howToFrameHeading: 'स्वयं उत्तर समझें / How to Frame the Answer',
    bonusDrillBadge: 'अतिरिक्त अभ्यास प्रश्न',
  },
  bn: {
    demoCat: 'অনুশীলন · ভিডিও প্র্যাকটিস ডেমো',
    mathDemoBadge: 'প্র্যাকটিস ডেমো · গণিত ও সূত্র সমাধান',
    mcqDemoBadge: 'প্র্যাকটিস ডেমো · MCQ বিকল্প বাতিল কৌশল',
    writtenDemoBadge: 'প্র্যাকটিস ডেমো · উত্তর লেখার অনুশীলন',
    boardDemoHeading: 'অনুশীলন · ধাপে ধাপে প্র্যাকটিস ওয়াকথ্রু',
    problemNoteBadge: 'অনুশীলনের প্রশ্ন',
    tryBadge: 'নিজে চেষ্টা করুন (Try Yourself)',
    tryCountdownPrefix: 'সমাধান স্বয়ংক্রিয়ভাবে শুরু হবে',
    tryPromptMath: 'প্রথমে প্রদত্ত তথ্য, সূত্র এবং ধাপগুলো নিজে খাতায় সমাধান করার চেষ্টা করুন।',
    tryPromptMcq: 'প্রথমে ভুল বিকল্পগুলো বাদ দিয়ে সঠিক উত্তর বেছে নেওয়ার চেষ্টা করুন।',
    tryPromptWritten: 'প্রথমে ভাবুন প্রশ্নটি কী জানতে চাইছে এবং কোন মূল পয়েন্টগুলো লিখতে হবে।',
    introPrefixMath: 'ভিডিও প্র্যাকটিস গণিত প্রশ্ন:',
    introPrefixMcq: 'ভিডিও প্র্যাকটিস MCQ প্রশ্ন:',
    introPrefixWritten: 'ভিডিও প্র্যাকটিস রচনামূলক প্রশ্ন:',
    introTryPauseSpeech: 'এখন ৫ সেকেন্ড সময় নিয়ে নিজে সমাধান করার চেষ্টা করুন।',
    revealSolutionBtn: 'ধাপে ধাপে সমাধান দেখুন (Reveal Solution)',
    resetPracticeBtn: 'আবার চেষ্টা করুন',
    pauseTimerBtn: 'টাইমার থামান',
    resumeTimerBtn: 'টাইমার চালান',
    addTimeBtn: '+১০ সেকেন্ড',
    nextStepBtn: 'পরের ধাপ',
    showAllStepsBtn: 'সব ধাপ দেখুন',
    eliminatedTag: 'বাদ দেওয়া হয়েছে',
    verifiedTag: 'সঠিক উত্তর',
    eliminateLabel: 'ভুল বিকল্প বাদ',
    ruleOutReason: 'অধ্যায়ের মূল তথ্যের সাথে না মেলায় বিকল্প',
    stepProgressLabel: 'ধাপে ধাপে সমাধান',
    waitingSolutionPlaceholder: 'নিজে চেষ্টা শেষ হলে বা "সমাধান দেখুন" চাপলে এখানে ধাপে ধাপে সমাধান লেখা হবে।',
    howToFrameHeading: 'নিজে উত্তর বুঝে নিন / How to Frame the Answer',
    bonusDrillBadge: 'অতিরিক্ত অনুশীলন প্রশ্ন',
  },
  en: {
    demoCat: 'Practice · Video Demo',
    mathDemoBadge: 'Practice Demo · Math & Rule Walkthrough',
    mcqDemoBadge: 'Practice Demo · MCQ Elimination Drill',
    writtenDemoBadge: 'Practice Demo · Exam Answer Framing Drill',
    boardDemoHeading: 'Guided Practice · Step-by-Step Solving Walkthrough',
    problemNoteBadge: 'Practice Problem',
    tryBadge: 'Try Yourself',
    tryCountdownPrefix: 'Auto-solving starts in',
    tryPromptMath: 'Take a moment to identify the Given values, Formula, and solve step-by-step on your own first.',
    tryPromptMcq: 'Eliminate the wrong options mentally and try picking the right choice before revealing.',
    tryPromptWritten: 'Think about what the question asks and list the scoring key points before revealing.',
    introPrefixMath: 'Practice Math Problem:',
    introPrefixMcq: 'Practice MCQ Question:',
    introPrefixWritten: 'Practice Exam Question:',
    introTryPauseSpeech: 'Pause for 5 seconds and try solving this on your own.',
    revealSolutionBtn: 'Reveal Step-by-Step Solution',
    resetPracticeBtn: 'Try Again',
    pauseTimerBtn: 'Pause Timer',
    resumeTimerBtn: 'Resume Timer',
    addTimeBtn: '+10s',
    nextStepBtn: 'Next Step',
    showAllStepsBtn: 'Show All Steps',
    eliminatedTag: 'Eliminated',
    verifiedTag: 'Verified Right',
    eliminateLabel: 'Eliminate Option',
    ruleOutReason: 'Does not satisfy the core chapter condition so option',
    stepProgressLabel: 'Step-by-Step Solution',
    waitingSolutionPlaceholder: 'Complete Try Yourself or click Reveal Step-by-Step Solution to watch each step appear on the board.',
    howToFrameHeading: 'How to Understand & Frame the Answer',
    bonusDrillBadge: 'Bonus Self-Practice Problem',
  },
};

export const SubjectWhiteboardSketch: React.FC<{
  subjectName: string;
  isWriting: boolean;
}> = ({ subjectName, isWriting }) => {
  const s = String(subjectName || '').toLowerCase();
  const isLang =
    s.includes('english') ||
    s.includes('assamese') ||
    s.includes('mil') ||
    s.includes('hindi') ||
    s.includes('bengali') ||
    s.includes('bangla') ||
    s.includes('language') ||
    s.includes('grammar') ||
    s.includes('literature');
  const isGeography =
    !isLang &&
    (s.includes('geography') ||
      s.includes('ভূগোল') ||
      s.includes('भूगोल') ||
      s.includes('भुगोल'));
  const isStem =
    !isLang &&
    (s.includes('physics') ||
      s.includes('math') ||
      s.includes('quant') ||
      s.includes('algebra') ||
      s.includes('reasoning'));
  const isScience =
    !isLang &&
    (s.includes('chem') || s.includes('bio') || s.includes('science') || s.includes('botany'));

  const animClass = isWriting ? 'board-sketch-draw' : '';

  if (isLang) {
    return (
      <svg
        viewBox="0 0 120 56"
        fill="none"
        className="h-11 w-24 shrink-0 text-indigo-700 dark:text-indigo-400"
        aria-hidden="true"
      >
        <path
          d="M12 42L44 16L74 28L108 14"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={animClass}
        />
        <circle cx="12" cy="42" r="3" fill="currentColor" />
        <circle cx="44" cy="16" r="3" fill="#0D9488" />
        <circle cx="74" cy="28" r="3" fill="#D97706" />
        <circle cx="108" cy="14" r="3" fill="currentColor" />
      </svg>
    );
  }

  if (isGeography) {
    return (
      <svg
        viewBox="0 0 120 56"
        fill="none"
        className="h-11 w-24 shrink-0 text-emerald-700 dark:text-emerald-400"
        aria-hidden="true"
      >
        <path
          d="M10 44L34 16L54 34L74 20L98 44"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={animClass}
        />
        <path
          d="M14 48C38 40 62 52 108 42"
          stroke="#0284C7"
          strokeWidth="2.1"
          strokeLinecap="round"
          className={animClass}
        />
        <circle cx="96" cy="16" r="7" stroke="#D97706" strokeWidth="1.5" />
        <path d="M96 10V22M90 16H102" stroke="#D97706" strokeWidth="1.3" strokeLinecap="round" />
      </svg>
    );
  }

  if (isStem) {
    return (
      <svg
        viewBox="0 0 120 56"
        fill="none"
        className="h-11 w-24 shrink-0 text-blue-700 dark:text-blue-400"
        aria-hidden="true"
      >
        <path d="M8 46H112M16 8V50" stroke="currentColor" strokeOpacity="0.4" strokeWidth="1.5" strokeLinecap="round" />
        <path
          d="M16 40C30 14 48 14 62 32C76 50 92 22 108 12"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          className={animClass}
        />
        <circle cx="62" cy="32" r="3" fill="#0D9488" />
        <text x="72" y="14" fontSize="8" fill="currentColor" fontFamily="monospace">
          f(x)=dx
        </text>
      </svg>
    );
  }

  if (isScience) {
    return (
      <svg
        viewBox="0 0 120 56"
        fill="none"
        className="h-11 w-24 shrink-0 text-teal-700 dark:text-teal-400"
        aria-hidden="true"
      >
        <polygon
          points="36,10 52,19 52,37 36,46 20,37 20,19"
          stroke="currentColor"
          strokeWidth="2"
          className={animClass}
        />
        <ellipse
          cx="86"
          cy="28"
          rx="22"
          ry="10"
          transform="rotate(-24 86 28)"
          stroke="#1E3A8A"
          strokeOpacity="0.7"
          strokeWidth="1.7"
          className={animClass}
        />
        <circle cx="86" cy="28" r="3.5" fill="currentColor" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 120 56"
      fill="none"
      className="h-11 w-24 shrink-0 text-amber-700 dark:text-amber-400"
      aria-hidden="true"
    >
      <path d="M12 28H108" stroke="currentColor" strokeOpacity="0.55" strokeWidth="2" strokeLinecap="round" />
      <circle cx="24" cy="28" r="4" fill="currentColor" />
      <circle cx="60" cy="28" r="4" fill="#1E3A8A" />
      <circle cx="96" cy="28" r="4" fill="#0D9488" />
      <path d="M24 24V12M60 32V44M96 24V12" stroke="currentColor" strokeWidth="1.6" className={animClass} />
    </svg>
  );
};

export function buildClassroomSlides(
  lesson: AITeachingLesson,
  language: LanguageCode,
  chapterMeta?: ClassroomChapterMeta,
  topicChecklist?: ClassroomTopicItem[]
): ClassroomSlide[] {
  const c = STAGE_COPY[language] || STAGE_COPY.en;
  const flow = SCENE_FLOW_COPY[language] || SCENE_FLOW_COPY.en;
  const mCopy = SLIDE_METHOD_COPY[language] || SLIDE_METHOD_COPY.en;
  const slides: ClassroomSlide[] = [];

  const appendMathNotes = (
    notes: ClassroomSlide['whiteboardNotes'],
    mathSteps?: AITeachingLesson['stepByStepExplanation'][number]['mathSteps']
  ) => {
    if (!mathSteps) return;
    if (mathSteps.given) {
      notes.push({ badge: mCopy.mathGivenBadge, text: mathSteps.given, tone: 'normal' });
    }
    if (mathSteps.formulaOrRule) {
      notes.push({ badge: mCopy.mathFormulaBadge, text: mathSteps.formulaOrRule, tone: 'formula' });
    }
    if (Array.isArray(mathSteps.stepByStepSolution) && mathSteps.stepByStepSolution.length > 0) {
      notes.push({
        badge: mCopy.mathStepsBadge,
        text: mathSteps.stepByStepSolution.map((s, i) => `${i + 1}. ${s}`).join('\n'),
        tone: 'highlight',
      });
    }
    if (mathSteps.units) {
      notes.push({ badge: mCopy.mathUnitsBadge, text: mathSteps.units, tone: 'normal' });
    }
    if (mathSteps.finalAnswer) {
      notes.push({ badge: mCopy.mathFinalBadge, text: mathSteps.finalAnswer, tone: 'true' });
    }
    if (mathSteps.practiceProblem) {
      notes.push({ badge: mCopy.mathPracticeBadge, text: mathSteps.practiceProblem, tone: 'normal' });
    }
  };

  const appendAnswerLogicNote = (
    notes: ClassroomSlide['whiteboardNotes'],
    answerLogic?: AITeachingLesson['qa2Marks'][number]['answerLogic']
  ) => {
    if (!answerLogic) return;
    const lines: string[] = [];
    if (answerLogic.whatQuestionAsks) {
      lines.push(`${mCopy.whatAsksLabel}: ${answerLogic.whatQuestionAsks}`);
    }
    if (Array.isArray(answerLogic.requiredKeyPoints) && answerLogic.requiredKeyPoints.length > 0) {
      lines.push(`${mCopy.keyPointsLabel}: ${answerLogic.requiredKeyPoints.join(' · ')}`);
    }
    if (answerLogic.howAnswerIsFramed) {
      lines.push(`${mCopy.framingLabel}: ${answerLogic.howAnswerIsFramed}`);
    }
    if (lines.length > 0) {
      notes.push({
        badge: mCopy.answerLogicBadge,
        text: lines.join('\n'),
        tone: 'highlight',
      });
    }
  };

  const refPrefix = [
    TRACK_META[lesson.track].shortLabel,
    lesson.classLabel,
    lesson.subject,
    chapterMeta?.textbookTitle ? `${chapterMeta.textbookTitle}` : '',
    chapterMeta?.pageNumber ? `p. ${chapterMeta.pageNumber}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const resolvedChecklist =
    topicChecklist && topicChecklist.length > 0
      ? topicChecklist
      : lesson.stepByStepExplanation.map((s, idx) => ({
          id: `${lesson.chapterId}-step-topic-${idx}`,
          title: s.heading,
          subtitle: `Step ${idx + 1}`,
        }));

  const attachDiagram = (slideTitle: string, slideBody: string) =>
    resolveSceneVisualDiagram({
      lesson,
      slideTitle,
      slideBody,
      language,
    });

  // Phase a-1. Introduction & Chapter Overview
  slides.push({
    id: `${lesson.chapterId}-intro`,
    section: 'syllabus',
    sceneGroup: 'checklist',
    sourceItemId: 'intro',
    categoryLabel: c.introCat,
    slideTitle: lesson.chapterTitle,
    slidePoints: [
      `${c.refPrefixLabel}: ${refPrefix}`,
      ...(chapterMeta?.author ? [`${c.authorLabel}: ${chapterMeta.author}`] : []),
      ...(lesson.realLifeExamples.slice(0, 2) || []),
    ],
    whiteboardHeading: `${c.welcomePrefix}: ${lesson.chapterTitle}`,
    whiteboardNotes: [
      { badge: c.teacherNoteBadge, text: lesson.teacherIntro, tone: 'highlight' },
      ...lesson.realLifeExamples.slice(0, 2).map((ex, i) => ({
        badge: `${c.exampleBadge} ${i + 1}`,
        text: ex,
        tone: 'normal' as const,
      })),
    ],
    spokenNarration: `${lesson.chapterTitle}. ${lesson.teacherIntro}`,
    visualDiagram: attachDiagram(lesson.chapterTitle, lesson.teacherIntro),
  });

  // Phase a-2. Chapter Topic Checklist Scene
  if (resolvedChecklist.length > 0) {
    slides.push({
      id: `${lesson.chapterId}-checklist`,
      section: 'syllabus',
      sceneGroup: 'checklist',
      sourceItemId: 'checklist',
      categoryLabel: flow.checklistCat,
      slideTitle: `${flow.checklistSlideTitle} — ${lesson.chapterTitle}`,
      slidePoints: resolvedChecklist.slice(0, 6).map((t) => t.title),
      whiteboardHeading: flow.checklistBoardHeading,
      whiteboardNotes: resolvedChecklist.slice(0, 8).map((topic, tIdx) => ({
        badge: `${flow.checklistTopicBadge} ${tIdx + 1}`,
        text: topic.subtitle ? `${topic.title} (${topic.subtitle})` : topic.title,
        tone: tIdx === 0 ? ('highlight' as const) : ('normal' as const),
      })),
      spokenNarration: `${flow.checklistNarrationLead} ${resolvedChecklist
        .map((t, idx) => `${idx + 1}. ${t.title}`)
        .join('। ')}`,
      checklistTopics: resolvedChecklist,
    });
  }

  // Phase b-1. Medium-Wise Word Meanings (শব্দাৰ্থ)
  if (lesson.wordMeanings && lesson.wordMeanings.length > 0) {
    const allowSynAnt = isEnglishOrAssameseMilSubject(lesson.subject, lesson.chapterId);
    const englishOnlySubject = isEnglishSubjectOnly(lesson.subject, lesson.chapterId);
    const importantFirst = [
      ...lesson.wordMeanings.filter((w) => w.examImportant),
      ...lesson.wordMeanings.filter((w) => !w.examImportant),
    ];
    const synDisplayLabel = englishOnlySubject ? 'Synonyms (English)' : c.synonymLabel;
    const antDisplayLabel = englishOnlySubject ? 'Antonyms (English)' : c.antonymLabel;
    const formatWmLine = (w: NonNullable<AITeachingLesson['wordMeanings']>[number]) => {
      const head = w.englishWord && w.englishWord !== w.term ? `${w.term} (${w.englishWord})` : w.term;
      const extras = allowSynAnt
        ? [
            w.synonym ? `${synDisplayLabel}: ${w.synonym}` : '',
            w.antonym ? `${antDisplayLabel}: ${w.antonym}` : '',
          ]
            .filter(Boolean)
            .join(' · ')
        : '';
      return `${w.examImportant ? '★ ' : ''}${head}: ${w.meaning}${extras ? ` — ${extras}` : ''}`;
    };

    const slideTitleText = allowSynAnt
      ? c.wordMeaningsSlideTitle
      : c.wordMeaningsSlideTitleTermsOnly;
    const boardHeadingText = allowSynAnt
      ? c.wordMeaningsBoardHeading
      : c.wordMeaningsBoardHeadingTermsOnly;
    const narrationLead = allowSynAnt
      ? c.wordMeaningsNarrationLead
      : c.wordMeaningsNarrationLeadTermsOnly;

    slides.push({
      id: `${lesson.chapterId}-word-meanings`,
      section: 'syllabus',
      sceneGroup: 'explanation',
      sourceItemId: 'vocab-all',
      categoryLabel: c.wordMeaningsCat,
      slideTitle: `${slideTitleText} (${lesson.languageName}) — ${lesson.chapterTitle}`,
      slidePoints: importantFirst.slice(0, 5).map(formatWmLine),
      whiteboardHeading: `${boardHeadingText} (${lesson.languageName})`,
      whiteboardNotes: importantFirst.slice(0, 8).map((w) => ({
        badge: w.examImportant ? c.examImportantBadge : c.vocabBadge,
        text: `${formatWmLine(w)}${w.usageContext ? `\n${c.usageLabel}: ${w.usageContext}` : ''}`,
        tone: w.examImportant ? ('highlight' as const) : ('normal' as const),
      })),
      spokenNarration: `${narrationLead} ${importantFirst
        .slice(0, 5)
        .map(formatWmLine)
        .join('। ')}`,
    });
  }

  // Phase b-2. Line-by-Line / Section-Wise Textbook Walkthrough
  if (lesson.lineByLineHighlights && lesson.lineByLineHighlights.length > 0) {
    slides.push({
      id: `${lesson.chapterId}-line-by-line`,
      section: 'syllabus',
      sceneGroup: 'explanation',
      sourceItemId: 'line-by-line-all',
      categoryLabel: c.lineByLineCat,
      slideTitle: `${c.lineByLineSlideTitle} — ${lesson.chapterTitle}`,
      slidePoints: lesson.lineByLineHighlights.slice(0, 5),
      whiteboardHeading: c.lineByLineBoardHeading,
      whiteboardNotes: lesson.lineByLineHighlights.map((line, i) => ({
        badge: `${c.sectionBadge} ${i + 1}`,
        text: line,
        tone: 'highlight' as const,
      })),
      spokenNarration: `${c.lineByLineNarrationLead} ${lesson.lineByLineHighlights.join('। ')}`,
      visualDiagram: attachDiagram(
        `${c.lineByLineSlideTitle} — ${lesson.chapterTitle}`,
        lesson.lineByLineHighlights.join(' ')
      ),
    });
  }

  // Phase b-3. Step-by-Step Explanations
  lesson.stepByStepExplanation.forEach((step, idx) => {
    const sentences = step.explanation
      .split(/(?<=[।.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const notes: ClassroomSlide['whiteboardNotes'] = [];
    if (step.simpleIntuition) {
      notes.push({
        badge: mCopy.simpleIntuitionBadge,
        text: step.simpleIntuition,
        tone: 'highlight',
      });
    }
    notes.push({ badge: c.boardExpBadge, text: step.explanation, tone: 'normal' });
    if (lesson.keyDefinitionsAndFormulas[idx]) {
      notes.push({
        badge: c.keyFormulaBadge,
        text: lesson.keyDefinitionsAndFormulas[idx],
        tone: 'formula',
      });
    }
    appendMathNotes(notes, step.mathSteps);

    const speechParts = [
      `${c.stepPrefix} ${idx + 1}: ${step.heading}`,
      step.simpleIntuition || '',
      step.explanation,
      step.mathSteps?.formulaOrRule ? `${mCopy.mathFormulaBadge}: ${step.mathSteps.formulaOrRule}` : '',
      step.mathSteps?.finalAnswer ? `${mCopy.mathFinalBadge}: ${step.mathSteps.finalAnswer}` : '',
    ].filter(Boolean);

    slides.push({
      id: `${lesson.chapterId}-concept-${idx + 1}`,
      section: 'syllabus',
      sceneGroup: 'explanation',
      sourceItemId: `step-${idx}`,
      categoryLabel: `${c.conceptCat} ${idx + 1}`,
      slideTitle: step.heading,
      slidePoints: [
        ...(step.simpleIntuition ? [step.simpleIntuition] : []),
        ...(sentences.slice(0, 2).length > 0 ? sentences.slice(0, 2) : [step.explanation]),
        ...(step.mathSteps?.finalAnswer ? [`${mCopy.mathFinalBadge}: ${step.mathSteps.finalAnswer}`] : []),
      ],
      whiteboardHeading: `${c.stepPrefix} ${idx + 1}: ${step.heading}`,
      whiteboardNotes: notes,
      spokenNarration: speechParts.join('। '),
      visualDiagram: attachDiagram(step.heading, step.explanation),
    });
  });

  // Phase b-4. Key Definitions, Dates, Formulas & 100% Board Marks Strategy
  if (
    lesson.keyDefinitionsAndFormulas.length > 0 ||
    (lesson.datesRulesAndFacts && lesson.datesRulesAndFacts.length > 0) ||
    (lesson.boardExamTips && lesson.boardExamTips.length > 0)
  ) {
    const strategyBody = [
      ...lesson.keyDefinitionsAndFormulas,
      ...(lesson.datesRulesAndFacts || []),
      ...(lesson.boardExamTips || []),
    ].join(' ');
    slides.push({
      id: `${lesson.chapterId}-formulas`,
      section: 'syllabus',
      sceneGroup: 'explanation',
      sourceItemId: 'formulas-all',
      categoryLabel: c.strategyCat,
      slideTitle: `${c.strategySlideTitle} — ${lesson.chapterTitle}`,
      slidePoints: [
        ...lesson.keyDefinitionsAndFormulas.slice(0, 2),
        ...(lesson.datesRulesAndFacts?.slice(0, 2) || []),
        ...(lesson.boardExamTips?.slice(0, 2) || []),
      ],
      whiteboardHeading: c.strategyBoardHeading,
      whiteboardNotes: [
        ...lesson.keyDefinitionsAndFormulas.map((f, i) => ({
          badge: `${c.formulaDefBadge} ${i + 1}`,
          text: f,
          tone: 'formula' as const,
        })),
        ...(lesson.datesRulesAndFacts || []).map((fact, fIdx) => ({
          badge: `${c.dateFactBadge} ${fIdx + 1}`,
          text: fact,
          tone: 'highlight' as const,
        })),
        ...(lesson.boardExamTips || []).map((tip, tIdx) => ({
          badge: `${c.marksTipBadge} ${tIdx + 1}`,
          text: tip,
          tone: 'true' as const,
        })),
      ],
      spokenNarration: `${c.strategyNarrationLead} ${[
        ...lesson.keyDefinitionsAndFormulas,
        ...(lesson.datesRulesAndFacts || []),
        ...(lesson.boardExamTips || []),
      ].join('। ')}`,
      visualDiagram: attachDiagram(c.strategySlideTitle, strategyBody),
    });
  }

  // Phase c-1. MCQs Presentation Scenes
  lesson.mcqs.forEach((mcq, idx) => {
    const rightLetter = OPTION_LETTERS[mcq.correctIndex] || 'A';
    const rightText = mcq.options[mcq.correctIndex] || '';
    const qKey = mcq.id || `m-${idx}`;
    const mcqNotes: ClassroomSlide['whiteboardNotes'] = [
      {
        badge: `${c.correctBadge} (${rightLetter})`,
        text: `${rightText} — ${mcq.explanation}`,
        tone: 'true',
      },
      ...(mcq.distractorNote
        ? [{ badge: c.whyWrongBadge, text: mcq.distractorNote, tone: 'false' as const }]
        : []),
    ];
    appendMathNotes(mcqNotes, mcq.mathSteps);
    appendAnswerLogicNote(mcqNotes, mcq.answerLogic);

    slides.push({
      id: `${lesson.chapterId}-ex-mcq-${idx + 1}`,
      section: 'exercise',
      sceneGroup: 'practice_qa',
      sourceItemId: `mcq-${qKey}`,
      categoryLabel: `${c.mcqCat} ${idx + 1}`,
      slideTitle: mcq.question,
      slidePoints: mcq.options.map((opt, oi) => `${OPTION_LETTERS[oi]}. ${opt}`),
      whiteboardHeading: `${c.mcqBoardHeading} (${idx + 1})`,
      whiteboardNotes: mcqNotes,
      spokenNarration: `${c.mcqCat} ${idx + 1}: ${mcq.question}। ${c.correctOptionSpeech} ${rightLetter}, ${rightText}। ${mcq.explanation}${
        mcq.answerLogic?.howAnswerIsFramed ? `। ${mcq.answerLogic.howAnswerIsFramed}` : ''
      }`,
      mcqData: mcq,
    });
  });

  // Phase c-2. Concept Q&As Presentation Scenes
  lesson.conceptQuestions.forEach((cq, idx) => {
    const conceptNotes: ClassroomSlide['whiteboardNotes'] = [
      { badge: c.corePrincipleLabel, text: cq.corePrinciple, tone: 'formula' },
      { badge: c.conceptAnswerBadge, text: cq.answer, tone: 'highlight' },
      { badge: c.examAppLabel, text: cq.examApplication, tone: 'true' },
    ];
    appendMathNotes(conceptNotes, cq.mathSteps);
    appendAnswerLogicNote(conceptNotes, cq.answerLogic);

    slides.push({
      id: `${lesson.chapterId}-ex-concept-${idx + 1}`,
      section: 'exercise',
      sceneGroup: 'practice_qa',
      sourceItemId: `concept-${cq.id || idx}`,
      categoryLabel: `${c.conceptQCat} ${idx + 1}`,
      slideTitle: cq.question,
      slidePoints: [
        `${c.corePrincipleLabel}: ${cq.corePrinciple}`,
        `${c.examAppLabel}: ${cq.examApplication}`,
      ],
      whiteboardHeading: `${c.conceptQBoardHeading} (${idx + 1})`,
      whiteboardNotes: conceptNotes,
      spokenNarration: `${c.conceptQCat} ${idx + 1}: ${cq.question}। ${c.corePrincipleLabel}: ${cq.corePrinciple}। ${cq.answer}`,
      visualDiagram: attachDiagram(cq.question, `${cq.corePrinciple} ${cq.answer}`),
    });
  });

  // Phase c-3. Statement Q&As Presentation Scenes
  lesson.statementQuestions.forEach((sq, idx) => {
    const rightLetter = OPTION_LETTERS[sq.correctIndex] || 'A';
    const sKey = sq.id || `stmt-${idx}`;
    const stmtNotes: ClassroomSlide['whiteboardNotes'] = [
      ...sq.statements.map((st) => ({
        badge: `${st.label} · ${st.isTrue ? c.trueBadge : c.falseBadge}`,
        text: `${st.text} — ${st.verification}`,
        tone: (st.isTrue ? 'true' : 'false') as 'true' | 'false',
      })),
      {
        badge: `${c.answerBadge} (${rightLetter})`,
        text: sq.stepByStepExplanation,
        tone: 'highlight',
      },
    ];
    appendMathNotes(stmtNotes, sq.mathSteps);
    appendAnswerLogicNote(stmtNotes, sq.answerLogic);

    slides.push({
      id: `${lesson.chapterId}-ex-stmt-${idx + 1}`,
      section: 'exercise',
      sceneGroup: 'practice_qa',
      sourceItemId: `stmt-${sKey}`,
      categoryLabel: `${c.exerciseLabel} · ${sq.style} Q${idx + 1}`,
      slideTitle: sq.leadQuestion,
      slidePoints: [
        ...sq.statements.map((st) => `${st.label}: ${st.text}`),
        ...sq.options.map((opt, oi) => `${OPTION_LETTERS[oi]}. ${opt}`),
      ],
      whiteboardHeading: `${c.statementBoardHeading} (${sq.style})`,
      whiteboardNotes: stmtNotes,
      spokenNarration: `${sq.style} ${c.questionLabel} ${idx + 1}: ${sq.leadQuestion}। ${c.correctOptionIs} ${rightLetter}। ${sq.stepByStepExplanation}`,
      statementData: sq,
    });
  });

  // Phase c-4. Vocabulary, Grammar & Usage Exercise Drill inside অনুশীলনী (Question & Answer Video Class)
  if (lesson.wordMeanings && lesson.wordMeanings.length > 0) {
    const allowSynAntEx = isEnglishOrAssameseMilSubject(lesson.subject, lesson.chapterId);
    const englishOnlyEx = isEnglishSubjectOnly(lesson.subject, lesson.chapterId);
    const vocabTitleByLang: Record<LanguageCode, string> = {
      as: allowSynAntEx
        ? 'অনুশীলনী · শব্দাৰ্থ, বিপৰীত ও সমার্থক আৰু বাক্য প্ৰয়োগ'
        : 'অনুশীলনী · মূল শব্দ ও বাক্য প্ৰয়োগ অনুশীলন',
      hi: allowSynAntEx
        ? 'অনুশীলনী · शब्दार्थ, विलोम, पर्यायवाची एवं वाक्य प्रयोग'
        : 'অনুশীলনী · मुख्य शब्द एवं वाक्य प्रयोग अभ्यास',
      bn: allowSynAntEx
        ? 'অনুশীলনী · শব্দার্থ, বিপরীত ও সমার্থক এবং বাক্য প্রয়োগ'
        : 'অনুশীলনী · মূল শব্দ ও বাক্য প্রয়োগ অনুশীলন',
      en: allowSynAntEx
        ? 'Exercise · Vocabulary, Synonyms, Antonyms & Sentence Usage'
        : 'Exercise · Key Terms & Usage Drill',
    };
    const vocabBoardByLang: Record<LanguageCode, string> = {
      as: 'অনুশীলনী · শব্দভাণ্ডাৰ ও প্ৰয়োগ প্ৰশ্নোত্তৰ',
      hi: 'অনুশীলনী · शब्दावली एवं प्रयोग प्रश्नोत्तर',
      bn: 'অনুশীলনী · শব্দভাণ্ডার ও প্রয়োগ প্রশ্নোত্তর',
      en: 'অনুশীলনী · Vocabulary, Grammar & Usage Practice Q&A',
    };
    const vocabItems = lesson.wordMeanings.slice(0, 6);
    const synLbl = englishOnlyEx ? 'Synonym' : c.synonymLabel;
    const antLbl = englishOnlyEx ? 'Antonym' : c.antonymLabel;
    const vocabDrillLines = vocabItems.map((w, vIdx) => {
      const head = w.englishWord && w.englishWord !== w.term ? `${w.term} (${w.englishWord})` : w.term;
      const synAntText = allowSynAntEx
        ? [w.synonym ? `${synLbl}: ${w.synonym}` : '', w.antonym ? `${antLbl}: ${w.antonym}` : '']
            .filter(Boolean)
            .join(' · ')
        : '';
      return `${vIdx + 1}. ${head} -> ${w.meaning}${synAntText ? ` [${synAntText}]` : ''}${
        w.usageContext ? `\n${c.usageLabel}: ${w.usageContext}` : ''
      }`;
    });

    slides.push({
      id: `${lesson.chapterId}-ex-vocab-grammar`,
      section: 'exercise',
      sceneGroup: 'practice_qa',
      sourceItemId: 'ex-vocab-grammar',
      categoryLabel: `${c.exerciseLabel} · ${c.vocabBadge}`,
      slideTitle: `${vocabTitleByLang[language] || vocabTitleByLang.en} — ${lesson.chapterTitle}`,
      slidePoints: vocabItems.slice(0, 4).map((w) => `${w.term}: ${w.meaning}`),
      whiteboardHeading: vocabBoardByLang[language] || vocabBoardByLang.en,
      whiteboardNotes: vocabDrillLines.map((line, lIdx) => ({
        badge: `${c.exerciseLabel} Q${lIdx + 1}`,
        text: line,
        tone: lIdx === 0 ? ('highlight' as const) : ('normal' as const),
      })),
      spokenNarration: `${vocabTitleByLang[language] || vocabTitleByLang.en}। ${vocabDrillLines
        .map((ln) => ln.replace(/\n/g, '। '))
        .join('। ')}`,
    });
  }

  // Phase d. 2/3/4 Marks Exam Answer Presentation Scenes
  const buildQaSlides = (
    items: AITeachingLesson['qa2Marks'],
    marks: 2 | 3 | 4,
    pointBadgeLabel: string
  ) => {
    items.forEach((qa, idx) => {
      const qaNotes: ClassroomSlide['whiteboardNotes'] = [
        { badge: c.modelAnswerBadge, text: qa.answer, tone: 'highlight' },
        ...(qa.conclusion
          ? [{ badge: c.conclusionBadge, text: qa.conclusion, tone: 'formula' as const }]
          : []),
        ...qa.keyPoints.map((kp, kIdx) => ({
          badge: `${pointBadgeLabel} ${kIdx + 1}`,
          text: kp,
          tone: 'true' as const,
        })),
        ...(qa.examTip
          ? [{ badge: c.marksTipWritingBadge, text: qa.examTip, tone: 'true' as const }]
          : []),
      ];
      appendMathNotes(qaNotes, qa.mathSteps);
      appendAnswerLogicNote(qaNotes, qa.answerLogic);

      slides.push({
        id: `${lesson.chapterId}-ex-${marks}m-${idx + 1}`,
        section: 'exercise',
        sceneGroup: 'marks_qa',
        sourceItemId: `qa-${qa.id}`,
        categoryLabel: `${c.exerciseLabel} · ${marks} ${c.marksLabel} Q${idx + 1}`,
        slideTitle: qa.question,
        slidePoints: [
          ...(qa.keyPoints.length > 0 ? qa.keyPoints : [qa.answer.slice(0, 140)]),
          ...(qa.examTip ? [`${c.marksTipShort}: ${qa.examTip}`] : []),
        ],
        whiteboardHeading: `${c.modelAnswerBoardHeading} (${marks} ${c.marksLabel})`,
        whiteboardNotes: qaNotes,
        spokenNarration: `${c.exerciseLabel} ${marks} ${c.marksLabel} ${c.questionLabel} ${idx + 1}: ${qa.question}। ${c.answerLabel}: ${qa.answer}${
          qa.conclusion ? `। ${c.conclusionBadge}: ${qa.conclusion}` : ''
        }${qa.examTip ? `। ${c.marksTipShort}: ${qa.examTip}` : ''}`,
        visualDiagram: attachDiagram(qa.question, `${qa.answer} ${qa.keyPoints.join(' ')}`),
      });
    });
  };

  buildQaSlides(lesson.qa2Marks, 2, c.pointBadge);
  buildQaSlides(lesson.qa3Marks, 3, c.markingStepBadge);
  buildQaSlides(lesson.qa4Marks, 4, c.checklistBadge);

  // Phase e. Hands-on Guided Practice Demonstration Slides ("ভিডিঅ'ত প্ৰেক্টিছ / Practice Demo")
  const pdCopy = PRACTICE_DEMO_COPY[language] || PRACTICE_DEMO_COPY.en;
  const endPun = language === 'en' ? '.' : '।';
  const cleanSeg = (rawText: string): string => {
    const t = String(rawText || '').trim();
    if (!t) return '';
    return /[।.!?]$/.test(t) ? t : `${t}${endPun}`;
  };

  // e-1. Math / Numerical / Rule Guided Practice Demo (if any mathSteps exists in QAs, MCQs, Concept Qs, or Explanations)
  const mathCandidate: { prompt: string; math: MathSolutionSteps } | null = (() => {
    const qaWithMath =
      lesson.qa3Marks.find((q) => q.mathSteps) ||
      lesson.qa4Marks.find((q) => q.mathSteps) ||
      lesson.qa2Marks.find((q) => q.mathSteps);
    if (qaWithMath?.mathSteps) {
      return { prompt: qaWithMath.question, math: qaWithMath.mathSteps };
    }
    const conceptWithMath = lesson.conceptQuestions.find((q) => q.mathSteps);
    if (conceptWithMath?.mathSteps) {
      return { prompt: conceptWithMath.question, math: conceptWithMath.mathSteps };
    }
    const mcqWithMath = lesson.mcqs.find((q) => q.mathSteps);
    if (mcqWithMath?.mathSteps) {
      return { prompt: mcqWithMath.question, math: mcqWithMath.mathSteps };
    }
    const expWithMath = lesson.stepByStepExplanation.find((s) => s.mathSteps);
    if (expWithMath?.mathSteps) {
      return {
        prompt: expWithMath.mathSteps.given
          ? `${expWithMath.heading} — ${expWithMath.mathSteps.given}`
          : expWithMath.heading,
        math: expWithMath.mathSteps,
      };
    }
    return null;
  })();

  if (mathCandidate) {
    const { prompt, math } = mathCandidate;
    const mathDemoSteps: PracticeDemoStep[] = [];
    if (math.given) {
      mathDemoSteps.push({
        id: 'math-given',
        label: mCopy.mathGivenBadge,
        text: math.given,
        tone: 'given',
        narrationSegment: cleanSeg(`${mCopy.mathGivenBadge}: ${math.given}`),
      });
    }
    if (math.formulaOrRule) {
      mathDemoSteps.push({
        id: 'math-formula',
        label: mCopy.mathFormulaBadge,
        text: math.formulaOrRule,
        tone: 'formula',
        narrationSegment: cleanSeg(`${mCopy.mathFormulaBadge}: ${math.formulaOrRule}`),
      });
    }
    (math.stepByStepSolution || []).forEach((calcStep, sIdx) => {
      if (!calcStep?.trim()) return;
      mathDemoSteps.push({
        id: `math-step-${sIdx + 1}`,
        label: `${c.stepPrefix} ${sIdx + 1}`,
        text: calcStep,
        tone: 'step',
        narrationSegment: cleanSeg(`${c.stepPrefix} ${sIdx + 1}: ${calcStep}`),
      });
    });
    if (math.units) {
      mathDemoSteps.push({
        id: 'math-units',
        label: mCopy.mathUnitsBadge,
        text: math.units,
        tone: 'units',
        narrationSegment: cleanSeg(`${mCopy.mathUnitsBadge}: ${math.units}`),
      });
    }
    if (math.finalAnswer) {
      mathDemoSteps.push({
        id: 'math-final',
        label: mCopy.mathFinalBadge,
        text: math.finalAnswer,
        tone: 'final',
        narrationSegment: cleanSeg(`${mCopy.mathFinalBadge}: ${math.finalAnswer}`),
      });
    }

    if (mathDemoSteps.length > 0) {
      const introNarration = `${cleanSeg(`${pdCopy.introPrefixMath} ${prompt}`)} ${pdCopy.introTryPauseSpeech}`;
      const mathBoardNotes: ClassroomSlide['whiteboardNotes'] = [
        { badge: pdCopy.problemNoteBadge, text: prompt, tone: 'highlight' },
        ...mathDemoSteps.map((st) => ({
          badge: st.label,
          text: st.text,
          tone: (st.tone === 'formula'
            ? 'formula'
            : st.tone === 'final'
              ? 'true'
              : 'normal') as 'normal' | 'formula' | 'true',
        })),
      ];
      if (math.practiceProblem && math.practiceProblem !== prompt) {
        mathBoardNotes.push({
          badge: pdCopy.bonusDrillBadge,
          text: math.practiceProblem,
          tone: 'normal',
        });
      }

      slides.push({
        id: `${lesson.chapterId}-practice-demo-math`,
        section: 'exercise',
        sceneGroup: 'practice_demo',
        sourceItemId: 'practice-demo-math',
        categoryLabel: `${pdCopy.demoCat} · 1`,
        slideTitle: prompt,
        slidePoints: mathDemoSteps.map((st) => `${st.label}: ${st.text}`),
        whiteboardHeading: pdCopy.boardDemoHeading,
        whiteboardNotes: mathBoardNotes,
        spokenNarration: [introNarration, ...mathDemoSteps.map((st) => st.narrationSegment)].join(' '),
        visualDiagram: attachDiagram(prompt, `${math.formulaOrRule || ''} ${math.finalAnswer || ''}`),
        practiceDemo: {
          kind: 'math_problem',
          problemBadge: pdCopy.mathDemoBadge,
          problemStatement: prompt,
          tryPrompt: pdCopy.tryPromptMath,
          tryDurationSec: 5,
          introNarration,
          steps: mathDemoSteps,
        },
      });
    }
  }

  // e-2. MCQ Guided Practice Demo (progressive wrong-option elimination + verified selection)
  if (lesson.mcqs.length > 0) {
    const demoMcq =
      lesson.mcqs.find((m) => m.difficulty === 'Board-Hard') ||
      lesson.mcqs[1] ||
      lesson.mcqs[0];
    const mcqDemoSteps: PracticeDemoStep[] = [];
    const wrongIndices = demoMcq.options
      .map((_, oi) => oi)
      .filter((oi) => oi !== demoMcq.correctIndex);

    wrongIndices.forEach((wrongIdx, wPos) => {
      const optLetter = OPTION_LETTERS[wrongIdx] || String(wrongIdx + 1);
      const optText = demoMcq.options[wrongIdx] || '';
      const reasonText =
        wPos === 0 && demoMcq.distractorNote
          ? `${optLetter}. ${optText} — ${demoMcq.distractorNote}`
          : `${pdCopy.ruleOutReason} ${optLetter} (${optText}) ${pdCopy.eliminatedTag}`;
      mcqDemoSteps.push({
        id: `mcq-elim-${wrongIdx}`,
        label: `${pdCopy.eliminateLabel} ${optLetter}`,
        text: reasonText,
        tone: 'eliminate',
        eliminatedOptionIndex: wrongIdx,
        narrationSegment: cleanSeg(`${pdCopy.eliminateLabel} ${optLetter}: ${reasonText}`),
      });
    });

    const rightLetter = OPTION_LETTERS[demoMcq.correctIndex] || 'A';
    const rightText = demoMcq.options[demoMcq.correctIndex] || '';
    mcqDemoSteps.push({
      id: 'mcq-verify',
      label: `${c.correctBadge} (${rightLetter})`,
      text: `${rightText} — ${demoMcq.explanation}`,
      tone: 'verify',
      highlightOptionIndex: demoMcq.correctIndex,
      narrationSegment: cleanSeg(
        `${c.correctOptionSpeech} ${rightLetter}, ${rightText}${endPun} ${demoMcq.explanation}`
      ),
    });

    if (demoMcq.answerLogic?.howAnswerIsFramed) {
      mcqDemoSteps.push({
        id: 'mcq-logic',
        label: mCopy.answerLogicBadge,
        text: demoMcq.answerLogic.howAnswerIsFramed,
        tone: 'logic',
        highlightOptionIndex: demoMcq.correctIndex,
        narrationSegment: cleanSeg(`${mCopy.framingLabel}: ${demoMcq.answerLogic.howAnswerIsFramed}`),
      });
    }

    const mcqIntro = `${cleanSeg(`${pdCopy.introPrefixMcq} ${demoMcq.question}`)} ${pdCopy.introTryPauseSpeech}`;
    slides.push({
      id: `${lesson.chapterId}-practice-demo-mcq`,
      section: 'exercise',
      sceneGroup: 'practice_demo',
      sourceItemId: 'practice-demo-mcq',
      categoryLabel: `${pdCopy.demoCat} · MCQ`,
      slideTitle: demoMcq.question,
      slidePoints: demoMcq.options.map((opt, oi) => `${OPTION_LETTERS[oi]}. ${opt}`),
      whiteboardHeading: pdCopy.boardDemoHeading,
      whiteboardNotes: [
        { badge: pdCopy.problemNoteBadge, text: demoMcq.question, tone: 'highlight' },
        ...mcqDemoSteps.map((st) => ({
          badge: st.label,
          text: st.text,
          tone: (st.tone === 'eliminate'
            ? 'false'
            : st.tone === 'verify'
              ? 'true'
              : 'highlight') as 'false' | 'true' | 'highlight',
        })),
      ],
      spokenNarration: [mcqIntro, ...mcqDemoSteps.map((st) => st.narrationSegment)].join(' '),
      practiceDemo: {
        kind: 'mcq',
        problemBadge: pdCopy.mcqDemoBadge,
        problemStatement: demoMcq.question,
        tryPrompt: pdCopy.tryPromptMcq,
        tryDurationSec: 5,
        introNarration: mcqIntro,
        options: demoMcq.options,
        correctIndex: demoMcq.correctIndex,
        steps: mcqDemoSteps,
        answerLogic: demoMcq.answerLogic,
      },
    });
  }

  // e-3. 2/3/4 Marks or Concept Written Practice Demo (Marking Key Points + "How to Frame the Answer")
  const writtenSource =
    lesson.qa3Marks.find((q) => !q.mathSteps) ||
    lesson.qa4Marks.find((q) => !q.mathSteps) ||
    lesson.qa2Marks.find((q) => !q.mathSteps) ||
    lesson.qa3Marks[0] ||
    lesson.qa2Marks[0];
  const fallbackConcept = !writtenSource ? lesson.conceptQuestions[0] : undefined;

  if (writtenSource || fallbackConcept) {
    const qText = writtenSource ? writtenSource.question : fallbackConcept!.question;
    const ansLogic = writtenSource?.answerLogic || fallbackConcept?.answerLogic;
    const writtenSteps: PracticeDemoStep[] = [];

    if (ansLogic?.whatQuestionAsks) {
      writtenSteps.push({
        id: 'written-asks',
        label: mCopy.whatAsksLabel,
        text: ansLogic.whatQuestionAsks,
        tone: 'given',
        narrationSegment: cleanSeg(`${mCopy.whatAsksLabel}: ${ansLogic.whatQuestionAsks}`),
      });
    }

    const keyPointsSource = writtenSource
      ? writtenSource.keyPoints.slice(0, 3)
      : [fallbackConcept!.corePrinciple, fallbackConcept!.examApplication].filter(Boolean);

    keyPointsSource.forEach((kp, kpIdx) => {
      if (!kp?.trim()) return;
      writtenSteps.push({
        id: `written-kp-${kpIdx + 1}`,
        label: `${c.pointBadge} ${kpIdx + 1}`,
        text: kp,
        tone: 'step',
        narrationSegment: cleanSeg(`${c.pointBadge} ${kpIdx + 1}: ${kp}`),
      });
    });

    const framingText =
      ansLogic?.howAnswerIsFramed ||
      (writtenSource
        ? `${writtenSource.answer}${writtenSource.conclusion ? ` ${writtenSource.conclusion}` : ''}`
        : fallbackConcept!.answer);

    if (framingText?.trim()) {
      writtenSteps.push({
        id: 'written-frame',
        label: mCopy.answerLogicBadge,
        text: framingText,
        tone: 'logic',
        narrationSegment: cleanSeg(`${mCopy.answerLogicBadge}: ${framingText}`),
      });
    }

    if (writtenSteps.length > 0) {
      const writtenIntro = `${cleanSeg(`${pdCopy.introPrefixWritten} ${qText}`)} ${pdCopy.introTryPauseSpeech}`;
      slides.push({
        id: `${lesson.chapterId}-practice-demo-written`,
        section: 'exercise',
        sceneGroup: 'practice_demo',
        sourceItemId: 'practice-demo-written',
        categoryLabel: `${pdCopy.demoCat} · ${writtenSource ? `${writtenSource.marks} ${c.marksLabel}` : c.conceptQCat}`,
        slideTitle: qText,
        slidePoints: writtenSteps.map((st) => `${st.label}: ${st.text}`),
        whiteboardHeading: pdCopy.boardDemoHeading,
        whiteboardNotes: [
          { badge: pdCopy.problemNoteBadge, text: qText, tone: 'highlight' },
          ...writtenSteps.map((st) => ({
            badge: st.label,
            text: st.text,
            tone: (st.tone === 'logic' ? 'true' : st.tone === 'step' ? 'highlight' : 'normal') as
              | 'true'
              | 'highlight'
              | 'normal',
          })),
        ],
        spokenNarration: [writtenIntro, ...writtenSteps.map((st) => st.narrationSegment)].join(' '),
        practiceDemo: {
          kind: 'written_qa',
          problemBadge: pdCopy.writtenDemoBadge,
          problemStatement: qText,
          tryPrompt: pdCopy.tryPromptWritten,
          tryDurationSec: 5,
          introNarration: writtenIntro,
          steps: writtenSteps,
          answerLogic: ansLogic,
        },
      });
    }
  }

  return slides;
}

export function useCachedClassroomScenes(params: {
  lesson: AITeachingLesson;
  language: LanguageCode;
  builtSlides: ClassroomSlide[];
  cacheMeta?: ClassroomCacheMeta;
  modePrefix?: 'recorded' | 'live';
}): { allSlides: ClassroomSlide[]; scenesCachedReady: boolean } {
  const { lesson, language, builtSlides, cacheMeta, modePrefix = 'recorded' } = params;
  const [cachedScenesOverride, setCachedScenesOverride] = useState<ClassroomSlide[] | null>(null);
  const [scenesCachedReady, setScenesCachedReady] = useState(false);

  const sceneFingerprint = useMemo(
    () =>
      [
        'strict_subject_v7',
        modePrefix,
        lesson.chapterId,
        lesson.subject,
        language,
        builtSlides.length,
        lesson.wordMeanings?.length || 0,
        lesson.stepByStepExplanation.length,
        lesson.mcqs.length,
        lesson.conceptQuestions.length,
        lesson.statementQuestions.length,
        lesson.qa2Marks.length,
        lesson.qa3Marks.length,
        lesson.qa4Marks.length,
      ].join('|'),
    [modePrefix, lesson, language, builtSlides.length]
  );

  useEffect(() => {
    let cancelled = false;
    const board = cacheMeta?.board || lesson.track;
    const classLevel = cacheMeta?.classLevel || lesson.classLabel;
    const subject = cacheMeta?.subject || lesson.subject;
    const chapterKey = `${modePrefix}__${cacheMeta?.chapterKey || lesson.chapterId}`;

    const scrubSceneDiagrams = (scenes: ClassroomSlide[]): ClassroomSlide[] =>
      scenes.map((scene) => {
        if (
          scene.visualDiagram &&
          !isVisualDiagramValidForSubject(
            lesson.subject,
            lesson.chapterTitle,
            scene.visualDiagram.diagramKind
          )
        ) {
          return { ...scene, visualDiagram: undefined };
        }
        return scene;
      });

    // Never reuse pre-built presentationScenes if the lesson object's language mismatches the selected medium
    const selectedLangMeta = LANGUAGES.find((l) => l.code === language);
    const normalizedLessonLang = (lesson.languageName || '').trim().toLowerCase();
    const lessonLangMatches =
      !normalizedLessonLang ||
      normalizedLessonLang === language.toLowerCase() ||
      normalizedLessonLang === (selectedLangMeta?.name || '').toLowerCase() ||
      normalizedLessonLang === (selectedLangMeta?.nativeName || '').toLowerCase();

    if (
      lessonLangMatches &&
      Array.isArray(lesson.presentationScenes) &&
      lesson.presentationScenes.length === builtSlides.length &&
      lesson.presentationScenes.length > 0 &&
      lesson.presentationScenes.every((s, idx) =>
        builtSlides[idx]?.practiceDemo ? Boolean(s.practiceDemo) : true
      )
    ) {
      setCachedScenesOverride(scrubSceneDiagrams(lesson.presentationScenes));
      setScenesCachedReady(true);
    } else {
      setCachedScenesOverride(null);
      setScenesCachedReady(false);
    }

    void getCachedPresentationScenesFirst({
      board,
      classLevel,
      subject,
      chapter: chapterKey,
      language,
      fingerprint: sceneFingerprint,
    }).then((hit) => {
      if (cancelled) return;
      if (hit && hit.length > 0) {
        setCachedScenesOverride(scrubSceneDiagrams(hit));
        setScenesCachedReady(true);
      } else {
        void savePresentationScenesToCache({
          board,
          classLevel,
          subject,
          chapter: chapterKey,
          language,
          fingerprint: sceneFingerprint,
          scenes: builtSlides,
          lessonData: lesson,
        }).then(() => {
          if (!cancelled) setScenesCachedReady(true);
        });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    builtSlides,
    sceneFingerprint,
    language,
    modePrefix,
    cacheMeta?.board,
    cacheMeta?.classLevel,
    cacheMeta?.subject,
    cacheMeta?.chapterKey,
    lesson,
  ]);

  const allSlides = useMemo(
    () => (cachedScenesOverride && cachedScenesOverride.length > 0 ? cachedScenesOverride : builtSlides),
    [cachedScenesOverride, builtSlides]
  );

  return { allSlides, scenesCachedReady };
}

interface WhiteboardPresentationProps {
  lesson: AITeachingLesson;
  stageVoiceLang: SpeechLanguageCode;
  activeLangName: string;
  currentSlide: ClassroomSlide;
  safeIndex: number;
  visibleSlidesLength: number;
  scenesCachedReady: boolean;
  isPlaying: boolean;
  isAudioActive: boolean;
  isAudioPaused: boolean;
  isVoiceSpeaking?: boolean;
  boundaryCharIndex?: number;
  boundaryLength?: number;
  revealAllNotes: boolean;
  onToggleRevealAllNotes: () => void;
  captionChunks: string[];
  activeCaptionChunkIndex: number;
  hasMatchingActiveChunks: boolean;
  completedTopicIds: string[];
  onToggleTopic?: (topicId: string) => void;
  labels: LocalizedSlideDictionary;
  flowLabels: SceneFlowCopy;
  liveFeed?: LiveBoardFeedItem[];
  onResumeClassFromFeed?: () => void;
  onPauseVoiceForTry?: () => void;
  onResumeOrJumpSlideChunk?: (chunkIndex: number) => void;
}

export const WhiteboardPresentation: React.FC<WhiteboardPresentationProps> = ({
  lesson,
  stageVoiceLang,
  activeLangName,
  currentSlide,
  safeIndex,
  visibleSlidesLength,
  scenesCachedReady,
  isPlaying,
  isAudioActive,
  isAudioPaused,
  isVoiceSpeaking,
  boundaryCharIndex,
  boundaryLength,
  revealAllNotes,
  onToggleRevealAllNotes,
  captionChunks,
  activeCaptionChunkIndex,
  hasMatchingActiveChunks,
  completedTopicIds,
  onToggleTopic,
  labels,
  flowLabels,
  liveFeed = [],
  onResumeClassFromFeed,
  onPauseVoiceForTry,
  onResumeOrJumpSlideChunk,
}) => {
  const [pickedMcqOption, setPickedMcqOption] = useState<Record<string, number>>({});
  const [pickedStmtOption, setPickedStmtOption] = useState<Record<string, number>>({});
  const [revealedStmtSlides, setRevealedStmtSlides] = useState<Record<string, boolean>>({});
  const [pickedDemoMcq, setPickedDemoMcq] = useState<Record<string, number>>({});
  const [solutionRevealedSlides, setSolutionRevealedSlides] = useState<Record<string, boolean>>({});
  const [manualStepCountSlides, setManualStepCountSlides] = useState<Record<string, number>>({});
  const [tryCountdownSec, setTryCountdownSec] = useState<number | null>(null);
  const [tryTimerPaused, setTryTimerPaused] = useState<boolean>(false);
  const tryWindowTriggeredRef = useRef<Record<string, boolean>>({});
  const captionScrollContainerRef = useRef<HTMLDivElement | null>(null);
  const activeCaptionLineRef = useRef<HTMLSpanElement | null>(null);

  const pdLang: LanguageCode =
    stageVoiceLang in PRACTICE_DEMO_COPY ? (stageVoiceLang as LanguageCode) : 'as';
  const pdCopy = PRACTICE_DEMO_COPY[pdLang] || PRACTICE_DEMO_COPY.en;

  useEffect(() => {
    setTryCountdownSec(null);
    setTryTimerPaused(false);
  }, [currentSlide.id]);

  const practiceChunkMap = useMemo(() => {
    const demo = currentSlide.practiceDemo;
    if (!demo) return null;
    const chunkLimit = getSpeechChunkLimit(stageVoiceLang);
    const introNorm = normalizeClassroomSpeechText(demo.introNarration, stageVoiceLang);
    const introCount = Math.max(
      1,
      splitClassroomSpeechChunks(introNorm, chunkLimit, stageVoiceLang).length
    );
    let cursor = introCount;
    const stepRanges = demo.steps.map((st) => {
      const stNorm = normalizeClassroomSpeechText(st.narrationSegment, stageVoiceLang);
      const len = Math.max(
        1,
        splitClassroomSpeechChunks(stNorm, chunkLimit, stageVoiceLang).length
      );
      const range = { startChunk: cursor, endChunk: cursor + len - 1 };
      cursor += len;
      return range;
    });
    const maxChunk = Math.max(0, captionChunks.length - 1);
    return {
      solutionStartChunk: Math.min(maxChunk, introCount),
      stepRanges: stepRanges.map((r) => ({
        startChunk: Math.min(maxChunk, r.startChunk),
        endChunk: Math.min(maxChunk, r.endChunk),
      })),
    };
  }, [currentSlide.practiceDemo, stageVoiceLang, captionChunks.length]);

  useEffect(() => {
    const demo = currentSlide.practiceDemo;
    if (!demo || !practiceChunkMap) return;
    if (solutionRevealedSlides[currentSlide.id]) return;
    if (
      isPlaying &&
      isAudioActive &&
      !isAudioPaused &&
      hasMatchingActiveChunks &&
      activeCaptionChunkIndex >= practiceChunkMap.solutionStartChunk &&
      !tryWindowTriggeredRef.current[currentSlide.id]
    ) {
      tryWindowTriggeredRef.current[currentSlide.id] = true;
      onPauseVoiceForTry?.();
      setTryTimerPaused(false);
      setTryCountdownSec(demo.tryDurationSec || 5);
    }
  }, [
    currentSlide.id,
    currentSlide.practiceDemo,
    practiceChunkMap,
    solutionRevealedSlides,
    isPlaying,
    isAudioActive,
    isAudioPaused,
    hasMatchingActiveChunks,
    activeCaptionChunkIndex,
    onPauseVoiceForTry,
  ]);

  useEffect(() => {
    if (tryCountdownSec === null || tryCountdownSec <= 0 || tryTimerPaused) return;
    const id = window.setInterval(() => {
      setTryCountdownSec((prev) => {
        if (prev === null) return null;
        if (prev <= 1) return 0;
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [tryCountdownSec, tryTimerPaused]);

  useEffect(() => {
    if (tryCountdownSec !== 0 || !currentSlide.practiceDemo || !practiceChunkMap) return;
    setTryCountdownSec(null);
    setSolutionRevealedSlides((prev) => ({ ...prev, [currentSlide.id]: true }));
    setManualStepCountSlides((prev) => ({
      ...prev,
      [currentSlide.id]: Math.max(1, prev[currentSlide.id] || 1),
    }));
    onResumeOrJumpSlideChunk?.(practiceChunkMap.solutionStartChunk);
  }, [
    tryCountdownSec,
    currentSlide.id,
    currentSlide.practiceDemo,
    practiceChunkMap,
    onResumeOrJumpSlideChunk,
  ]);

  const demoRevealedState = useMemo(() => {
    const demo = currentSlide.practiceDemo;
    if (!demo || !practiceChunkMap) {
      return { count: 0, activeIdx: -1, isRevealed: false };
    }
    const audioDriven =
      (isAudioActive || isAudioPaused) &&
      hasMatchingActiveChunks &&
      activeCaptionChunkIndex >= practiceChunkMap.solutionStartChunk;
    if (audioDriven) {
      let count = 0;
      let activeIdx = 0;
      practiceChunkMap.stepRanges.forEach((rng, idx) => {
        if (activeCaptionChunkIndex >= rng.startChunk) {
          count = idx + 1;
          activeIdx = idx;
        }
      });
      return {
        count: Math.max(1, Math.min(demo.steps.length, count)),
        activeIdx,
        isRevealed: true,
      };
    }
    if (solutionRevealedSlides[currentSlide.id]) {
      const count = Math.max(
        1,
        Math.min(demo.steps.length, manualStepCountSlides[currentSlide.id] || 1)
      );
      return { count, activeIdx: count - 1, isRevealed: true };
    }
    return { count: 0, activeIdx: -1, isRevealed: false };
  }, [
    currentSlide.id,
    currentSlide.practiceDemo,
    practiceChunkMap,
    isAudioActive,
    isAudioPaused,
    hasMatchingActiveChunks,
    activeCaptionChunkIndex,
    solutionRevealedSlides,
    manualStepCountSlides,
  ]);

  const handleRevealDemoSolution = () => {
    if (!currentSlide.practiceDemo) return;
    tryWindowTriggeredRef.current[currentSlide.id] = true;
    setTryCountdownSec(null);
    setTryTimerPaused(false);
    setSolutionRevealedSlides((prev) => ({ ...prev, [currentSlide.id]: true }));
    setManualStepCountSlides((prev) => ({
      ...prev,
      [currentSlide.id]: Math.max(1, prev[currentSlide.id] || 1),
    }));
    if ((isAudioActive || isAudioPaused) && practiceChunkMap) {
      onResumeOrJumpSlideChunk?.(practiceChunkMap.solutionStartChunk);
    }
  };

  const handleResetDemoPractice = () => {
    if (!currentSlide.practiceDemo) return;
    delete tryWindowTriggeredRef.current[currentSlide.id];
    setTryCountdownSec(null);
    setTryTimerPaused(false);
    setSolutionRevealedSlides((prev) => ({ ...prev, [currentSlide.id]: false }));
    setManualStepCountSlides((prev) => ({ ...prev, [currentSlide.id]: 0 }));
    setPickedDemoMcq((prev) => {
      const next = { ...prev };
      delete next[currentSlide.id];
      return next;
    });
  };

  const handleManualNextDemoStep = () => {
    const demo = currentSlide.practiceDemo;
    if (!demo) return;
    setSolutionRevealedSlides((prev) => ({ ...prev, [currentSlide.id]: true }));
    setManualStepCountSlides((prev) => ({
      ...prev,
      [currentSlide.id]: Math.min(demo.steps.length, (prev[currentSlide.id] || 1) + 1),
    }));
  };

  const handleManualShowAllDemoSteps = () => {
    const demo = currentSlide.practiceDemo;
    if (!demo) return;
    setTryCountdownSec(null);
    setSolutionRevealedSlides((prev) => ({ ...prev, [currentSlide.id]: true }));
    setManualStepCountSlides((prev) => ({
      ...prev,
      [currentSlide.id]: demo.steps.length,
    }));
  };

  const activeSlideVisualDiagram = useMemo(() => {
    if (
      currentSlide.visualDiagram &&
      isVisualDiagramValidForSubject(
        lesson.subject,
        lesson.chapterTitle,
        currentSlide.visualDiagram.diagramKind
      )
    ) {
      return currentSlide.visualDiagram;
    }
    return resolveSceneVisualDiagram({
      lesson,
      slideTitle: currentSlide.slideTitle,
      slideBody: [
        currentSlide.whiteboardHeading,
        ...(currentSlide.slidePoints || []),
        ...currentSlide.whiteboardNotes.map((n) => n.text),
      ].join(' '),
      language: stageVoiceLang,
    });
  }, [currentSlide, lesson, stageVoiceLang]);

  const totalBoardNotes = currentSlide.whiteboardNotes.length;
  const revealedNotesCount = useMemo(() => {
    if (currentSlide.practiceDemo) {
      if (revealAllNotes) return totalBoardNotes;
      if (!demoRevealedState.isRevealed) return Math.min(1, totalBoardNotes);
      return Math.min(totalBoardNotes, 1 + demoRevealedState.count);
    }
    if (revealAllNotes || (!isAudioActive && !isAudioPaused)) {
      return totalBoardNotes;
    }
    if (totalBoardNotes <= 1) return totalBoardNotes;
    const ratio =
      activeCaptionChunkIndex >= 0
        ? (activeCaptionChunkIndex + 1) / Math.max(1, captionChunks.length)
        : 0.25;
    return Math.max(1, Math.min(totalBoardNotes, Math.ceil(ratio * totalBoardNotes)));
  }, [
    currentSlide.practiceDemo,
    demoRevealedState.isRevealed,
    demoRevealedState.count,
    revealAllNotes,
    isAudioActive,
    isAudioPaused,
    totalBoardNotes,
    activeCaptionChunkIndex,
    captionChunks.length,
  ]);

  const effectiveSpeaking =
    typeof isVoiceSpeaking === 'boolean'
      ? isVoiceSpeaking
      : Boolean(isPlaying && isAudioActive && !isAudioPaused);

  const activeBoardNoteIdx = useMemo(() => {
    if (currentSlide.practiceDemo) {
      return demoRevealedState.isRevealed && demoRevealedState.activeIdx >= 0
        ? Math.min(revealedNotesCount - 1, 1 + demoRevealedState.activeIdx)
        : 0;
    }
    if (!effectiveSpeaking || activeCaptionChunkIndex < 0 || totalBoardNotes <= 0) {
      return -1;
    }
    const idx = Math.floor(
      ((activeCaptionChunkIndex + 0.35) / Math.max(1, captionChunks.length)) * totalBoardNotes
    );
    return Math.max(0, Math.min(revealedNotesCount - 1, idx));
  }, [
    currentSlide.practiceDemo,
    demoRevealedState.isRevealed,
    demoRevealedState.activeIdx,
    effectiveSpeaking,
    activeCaptionChunkIndex,
    totalBoardNotes,
    captionChunks.length,
    revealedNotesCount,
  ]);

  const activeSlidePointIdx = useMemo(() => {
    const ptsCount = currentSlide.slidePoints?.length || 0;
    if (!effectiveSpeaking || activeCaptionChunkIndex < 0 || ptsCount <= 0) {
      return -1;
    }
    const idx = Math.floor(
      ((activeCaptionChunkIndex + 0.35) / Math.max(1, captionChunks.length)) * ptsCount
    );
    return Math.max(0, Math.min(ptsCount - 1, idx));
  }, [effectiveSpeaking, activeCaptionChunkIndex, currentSlide.slidePoints, captionChunks.length]);

  useEffect(() => {
    const container = captionScrollContainerRef.current;
    const lineEl = activeCaptionLineRef.current;
    if (activeCaptionChunkIndex < 0 || !container || !lineEl) return;
    const targetTop = Math.max(
      0,
      lineEl.offsetTop - container.offsetTop - container.clientHeight / 3
    );
    container.scrollTo({ top: targetTop, behavior: 'smooth' });
  }, [activeCaptionChunkIndex]);

  return (
    <>
      {/* 1. Interactive Classroom Digital Whiteboard */}
      <div
        key={`board-stage-${currentSlide.id}`}
        className="slide-stage-enter overflow-hidden rounded-2xl border-2 border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-[#F8FAFC] px-5 py-3.5 dark:border-slate-800 dark:bg-slate-950">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#1E3A8A] dark:text-blue-400">
              <BookOpen className="h-4 w-4 shrink-0" />
              <span>
                {labels.whiteboardPanel} · {labels.teacherRole}
              </span>
              {effectiveSpeaking && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0D9488] dark:text-teal-300">
                  <PenTool className="teacher-stylus-write h-3 w-3" />
                  <span>Writing on board</span>
                </span>
              )}
            </div>
            <h4 className="mt-1 text-base font-bold text-slate-900 dark:text-white">
              {currentSlide.whiteboardHeading}
            </h4>
          </div>

          <div className="flex items-center gap-3">
            <SubjectWhiteboardSketch subjectName={lesson.subject} isWriting={effectiveSpeaking} />
            {totalBoardNotes > 1 && (
              <button
                type="button"
                onClick={onToggleRevealAllNotes}
                className="whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {revealAllNotes ? 'Sync Writing' : 'Show All Notes'}
              </button>
            )}
          </div>
        </div>

        <div className="space-y-3 p-5 sm:p-6">
          {activeSlideVisualDiagram && (
            <TeacherStageVisualDiagram
              key={`${currentSlide.id}-${stageVoiceLang}`}
              spec={activeSlideVisualDiagram}
              language={stageVoiceLang}
              isPlaying={effectiveSpeaking}
              activeChunkIndex={activeCaptionChunkIndex}
              totalChunks={captionChunks.length}
            />
          )}

          {currentSlide.whiteboardNotes.slice(0, revealedNotesCount).map((note, ni) => {
            const isActivelyWritingNote = effectiveSpeaking && ni === activeBoardNoteIdx;
            const containerClass =
              note.tone === 'true'
                ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-100'
                : note.tone === 'false'
                  ? 'border-rose-200 bg-rose-50/60 text-rose-950 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-100'
                  : note.tone === 'formula'
                    ? 'border-amber-200 bg-amber-50/65 font-mono text-slate-900 dark:border-amber-900/60 dark:bg-amber-950/25 dark:text-amber-100'
                    : note.tone === 'highlight'
                      ? 'border-indigo-200 bg-indigo-50/70 text-slate-900 dark:border-indigo-900/60 dark:bg-indigo-950/35 dark:text-slate-100'
                      : 'border-slate-200 bg-[#F8FAFC] text-slate-800 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-200';
            return (
              <div
                key={`${currentSlide.id}-note-${ni}`}
                className={`board-note-handwrite rounded-xl border p-3.5 text-sm transition-shadow duration-200 ${containerClass} ${
                  isActivelyWritingNote ? 'ring-2 ring-[#0D9488]/45 dark:ring-teal-500/45' : ''
                }`}
              >
                <div className="mb-1 flex items-center justify-between gap-2">
                  {note.badge && <p className="text-xs font-bold opacity-90">{note.badge}</p>}
                  {isActivelyWritingNote && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#1E3A8A] dark:text-blue-300">
                      <PenTool className="teacher-stylus-write h-3 w-3" />
                      <span>Live Note</span>
                    </span>
                  )}
                </div>
                <p className="whitespace-pre-line leading-relaxed">{note.text}</p>
              </div>
            );
          })}

          {currentSlide.practiceDemo && !demoRevealedState.isRevealed && !revealAllNotes && (
            <div className="flex items-center gap-2.5 rounded-xl border border-dashed border-amber-300 bg-amber-50/60 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/25 dark:text-amber-200">
              <Clock className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>{pdCopy.waitingSolutionPlaceholder}</span>
            </div>
          )}

          {liveFeed.length > 0 && (
            <div className="mt-5 border-t border-slate-200 pt-4 dark:border-slate-800">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <h5 className="text-xs font-bold text-indigo-900 dark:text-indigo-300">
                  {labels.liveBoardTitle} ({liveFeed.length})
                </h5>
                {onResumeClassFromFeed && (
                  <button
                    type="button"
                    onClick={onResumeClassFromFeed}
                    className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-900 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-200"
                  >
                    <Play className="h-3 w-3" />
                    <span>{labels.resumeClass}</span>
                  </button>
                )}
              </div>
              <div className="space-y-2.5">
                {liveFeed.slice(0, 4).map((item) => (
                  <div
                    key={item.id}
                    className="board-note-handwrite rounded-lg border border-indigo-200 bg-indigo-50/50 p-3 text-xs dark:border-indigo-900 dark:bg-indigo-950/30"
                  >
                    {item.imageDataUrl && (
                      <img
                        src={item.imageDataUrl}
                        alt="Student uploaded question"
                        className="mb-2 max-h-28 rounded-md border border-indigo-200 object-contain dark:border-indigo-800"
                      />
                    )}
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {labels.studentLabel}: {item.question}
                    </p>
                    <p className="mt-1 whitespace-pre-line text-slate-700 dark:text-slate-200">
                      {labels.teacherName}: {item.answer}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-100/80 px-5 py-2 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
          <span>
            {currentSlide.section === 'syllabus'
              ? labels.syllabusRefLabel
              : labels.exerciseRefLabel}
          </span>
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="h-1.5 w-6 rounded-xs bg-[#1E3A8A]" />
            <span className="h-1.5 w-6 rounded-xs bg-[#0D9488]" />
            <span className="h-1.5 w-6 rounded-xs bg-[#D97706]" />
          </div>
        </div>
      </div>

      {/* 2. Presentation Slide & Synchronized Lip-Sync Captions Panel */}
      <div
        key={`slide-stage-${currentSlide.id}`}
        className="slide-stage-enter rounded-2xl border border-slate-800 bg-slate-900 p-5 text-white shadow-sm sm:p-6 dark:border-slate-700 dark:bg-slate-950"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3 text-xs text-slate-300">
          <span className="inline-flex items-center gap-1.5 font-semibold text-amber-300">
            <Presentation className="h-3.5 w-3.5" />
            <span>
              {labels.presentationPanel} · {currentSlide.categoryLabel}
            </span>
          </span>
          <span className="tabular-nums text-slate-400">
            {flowLabels.sceneLabel} {safeIndex + 1}/{visibleSlidesLength} ·{' '}
            {TRACK_META[lesson.track].shortLabel} · {lesson.classLabel}
            {scenesCachedReady ? ` · ${flowLabels.cachedLabel}` : ''}
          </span>
        </div>

        <h3 className="mt-3 text-lg font-bold leading-snug text-white sm:text-xl">
          {currentSlide.slideTitle}
        </h3>

        {currentSlide.practiceDemo ? (() => {
          const demo = currentSlide.practiceDemo!;
          const revealedSteps = demo.steps.slice(0, demoRevealedState.count);
          const eliminatedSet = new Set<number>();
          let verifiedOptionIdx: number | undefined;
          revealedSteps.forEach((st) => {
            if (typeof st.eliminatedOptionIndex === 'number') {
              eliminatedSet.add(st.eliminatedOptionIndex);
            }
            if (typeof st.highlightOptionIndex === 'number') {
              verifiedOptionIdx = st.highlightOptionIndex;
            }
          });
          const userPickedMcq = pickedDemoMcq[currentSlide.id];
          const isCountdownActive = tryCountdownSec !== null && tryCountdownSec > 0;

          return (
            <div className="mt-3.5 space-y-3.5">
              {/* Step 1: Practice Problem Presentation */}
              <div className="rounded-xl border border-slate-700 bg-slate-800/75 p-4">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-amber-300">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>{demo.problemBadge}</span>
                  </span>
                  <span className="tabular-nums text-slate-400">
                    {pdCopy.stepProgressLabel}: {demoRevealedState.count}/{demo.steps.length}
                  </span>
                </div>
                <p className="text-sm font-medium leading-relaxed text-slate-100">
                  {demo.problemStatement}
                </p>

                {demo.kind === 'mcq' && demo.options && (
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {demo.options.map((opt, oi) => {
                      const isEliminated = eliminatedSet.has(oi);
                      const isVerified = verifiedOptionIdx === oi;
                      const isUserPicked = userPickedMcq === oi;
                      const isRight = oi === demo.correctIndex;
                      return (
                        <button
                          key={oi}
                          type="button"
                          onClick={() =>
                            setPickedDemoMcq((prev) => ({ ...prev, [currentSlide.id]: oi }))
                          }
                          className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-all duration-200 ${
                            isVerified
                              ? 'border-emerald-400 bg-emerald-950/70 text-emerald-100 ring-1 ring-emerald-400/50'
                              : isEliminated
                                ? 'border-rose-900/60 bg-slate-900/45 text-slate-400 line-through opacity-60'
                                : isUserPicked
                                  ? isRight
                                    ? 'border-emerald-500 bg-emerald-950/60 text-emerald-100'
                                    : 'border-rose-500 bg-rose-950/60 text-rose-100'
                                  : 'border-slate-700 bg-slate-900/70 text-slate-200 hover:border-teal-400'
                          }`}
                        >
                          <span>
                            <strong className="mr-1.5">{OPTION_LETTERS[oi]}.</strong>
                            {opt}
                          </span>
                          {isVerified && (
                            <span className="inline-flex shrink-0 items-center gap-1 text-[10px] font-bold text-emerald-300 no-underline">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>{pdCopy.verifiedTag}</span>
                            </span>
                          )}
                          {!isVerified && isEliminated && (
                            <span className="inline-flex shrink-0 items-center gap-1 text-[10px] font-semibold text-rose-400 no-underline">
                              <XCircle className="h-3.5 w-3.5" />
                              <span>{pdCopy.eliminatedTag}</span>
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Step 2: Interactive Try Yourself Pause / Reveal Control Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-amber-500/35 bg-amber-950/25 px-3.5 py-2.5 text-xs">
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2 font-semibold text-amber-200">
                    <Clock className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                    <span>{pdCopy.tryBadge}</span>
                    {isCountdownActive && (
                      <span className="tabular-nums rounded bg-amber-400/20 px-1.5 py-0.5 text-[11px] font-bold text-amber-200">
                        {pdCopy.tryCountdownPrefix}: {tryCountdownSec}s
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-300">{demo.tryPrompt}</p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {isCountdownActive && (
                    <>
                      <button
                        type="button"
                        onClick={() => setTryTimerPaused((p) => !p)}
                        className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg border border-amber-400/40 bg-slate-900/70 px-2.5 py-1.5 text-[11px] font-semibold text-amber-100 hover:bg-slate-800"
                      >
                        {tryTimerPaused ? (
                          <Play className="h-3 w-3" />
                        ) : (
                          <Pause className="h-3 w-3" />
                        )}
                        <span>
                          {tryTimerPaused ? pdCopy.resumeTimerBtn : pdCopy.pauseTimerBtn}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTryCountdownSec((s) => (s ?? 0) + 10)}
                        className="whitespace-nowrap shrink-0 rounded-lg border border-amber-400/40 bg-slate-900/70 px-2 py-1.5 text-[11px] font-semibold text-amber-100 hover:bg-slate-800"
                      >
                        {pdCopy.addTimeBtn}
                      </button>
                    </>
                  )}

                  {!demoRevealedState.isRevealed ? (
                    <button
                      type="button"
                      onClick={handleRevealDemoSolution}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#0D9488] px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-teal-600"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>{pdCopy.revealSolutionBtn}</span>
                    </button>
                  ) : (
                    <>
                      {!isAudioActive && demoRevealedState.count < demo.steps.length && (
                        <>
                          <button
                            type="button"
                            onClick={handleManualNextDemoStep}
                            className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg bg-[#0D9488] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-teal-600"
                          >
                            <span>{pdCopy.nextStepBtn}</span>
                            <ArrowRight className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={handleManualShowAllDemoSteps}
                            className="whitespace-nowrap shrink-0 rounded-lg border border-teal-400/40 bg-slate-900/70 px-2.5 py-1.5 text-[11px] font-semibold text-teal-200 hover:bg-slate-800"
                          >
                            {pdCopy.showAllStepsBtn}
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={handleResetDemoPractice}
                        className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg border border-slate-600 bg-slate-900/70 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-slate-800"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>{pdCopy.resetPracticeBtn}</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Step 3: Progressive On-Screen Solving Walkthrough */}
              {demoRevealedState.isRevealed ? (
                <div className="space-y-2">
                  {revealedSteps.map((step, sIdx) => {
                    const isActiveStep = sIdx === demoRevealedState.activeIdx;
                    const stepBoxTone =
                      step.tone === 'final' || step.tone === 'verify'
                        ? 'border-emerald-500/60 bg-emerald-950/45 text-emerald-100'
                        : step.tone === 'eliminate'
                          ? 'border-rose-500/50 bg-rose-950/35 text-rose-100'
                          : step.tone === 'formula'
                            ? 'border-amber-400/50 bg-amber-950/30 text-amber-100 font-mono'
                            : step.tone === 'logic'
                              ? 'border-indigo-400/55 bg-indigo-950/40 text-indigo-100'
                              : 'border-slate-700 bg-slate-800/70 text-slate-100';
                    return (
                      <div
                        key={step.id}
                        style={{ animationDelay: `${Math.min(sIdx * 55, 260)}ms` }}
                        className={`slide-point-reveal rounded-xl border px-3.5 py-2.5 text-xs transition-all duration-200 ${stepBoxTone} ${
                          isActiveStep ? 'ring-2 ring-teal-400/70' : ''
                        }`}
                      >
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-bold">
                            <span className="tabular-nums opacity-75">
                              {String(sIdx + 1).padStart(2, '0')}.
                            </span>
                            <span>{step.label}</span>
                          </span>
                          {isActiveStep && effectiveSpeaking && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-teal-300">
                              <PenTool className="teacher-stylus-write h-3 w-3" />
                              <span>Solving</span>
                            </span>
                          )}
                        </div>
                        <p className="whitespace-pre-line leading-relaxed">{step.text}</p>
                      </div>
                    );
                  })}

                  {demo.answerLogic && demoRevealedState.count >= demo.steps.length && (
                    <div className="slide-point-reveal rounded-xl border border-indigo-400/45 bg-indigo-950/35 px-3.5 py-2.5 text-xs text-indigo-100">
                      <p className="font-bold text-indigo-200">{pdCopy.howToFrameHeading}</p>
                      {demo.answerLogic.requiredKeyPoints.length > 0 && (
                        <p className="mt-1 text-[11px] text-slate-200">
                          {demo.answerLogic.requiredKeyPoints.join(' · ')}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-xl border border-dashed border-slate-700 bg-slate-950/60 px-3.5 py-3 text-xs text-slate-400">
                  <EyeOff className="h-4 w-4 shrink-0 text-slate-500" />
                  <span>{pdCopy.waitingSolutionPlaceholder}</span>
                </div>
              )}
            </div>
          );
        })() : currentSlide.checklistTopics && currentSlide.checklistTopics.length > 0 ? (
          <div className="mt-3.5 grid gap-2 sm:grid-cols-2">
            {currentSlide.checklistTopics.map((topic, tIdx) => {
              const isDone = completedTopicIds.includes(topic.id);
              return (
                <button
                  key={topic.id}
                  type="button"
                  onClick={() => onToggleTopic?.(topic.id)}
                  className={`flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-left text-xs transition-colors ${
                    isDone
                      ? 'border-emerald-500/70 bg-emerald-950/50 text-emerald-100'
                      : 'border-slate-700 bg-slate-800/70 text-slate-100 hover:border-teal-400'
                  }`}
                >
                  {isDone ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  ) : (
                    <Circle className="mt-0.5 h-4 w-4 shrink-0 text-teal-400" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-snug">
                      <span className="tabular-nums mr-1.5 text-teal-300">
                        {String(tIdx + 1).padStart(2, '0')}.
                      </span>
                      {topic.title}
                    </p>
                    {topic.subtitle && (
                      <p className="mt-0.5 text-[11px] text-slate-400">{topic.subtitle}</p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        ) : !currentSlide.statementData ? (
          <ul className="mt-3 space-y-2 text-sm text-slate-200">
            {currentSlide.slidePoints.map((pt, i) => {
              const isActivePoint = i === activeSlidePointIdx;
              return (
                <li
                  key={`${currentSlide.id}-pt-${i}`}
                  style={{ animationDelay: `${Math.min(i * 45, 240)}ms` }}
                  className={`slide-point-reveal flex items-start gap-2.5 rounded-lg px-2 py-1 transition-colors duration-200 ${
                    isActivePoint ? 'bg-teal-500/15 text-white ring-1 ring-teal-400/50' : ''
                  }`}
                >
                  <span className="tabular-nums mt-0.5 text-xs font-bold text-teal-400">
                    {String(i + 1).padStart(2, '0')}.
                  </span>
                  <span className="leading-relaxed">{pt}</span>
                </li>
              );
            })}
          </ul>
        ) : null}

        {currentSlide.statementData && (() => {
          const stmt = currentSlide.statementData!;
          const picked = pickedStmtOption[currentSlide.id];
          const isRevealed = picked !== undefined || Boolean(revealedStmtSlides[currentSlide.id]);
          return (
            <div className="mt-3.5 space-y-3">
              <div className="space-y-2">
                {stmt.statements.map((st, sIdx) => (
                  <div
                    key={sIdx}
                    className="rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-2 text-xs text-slate-100"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span>
                        <strong className="mr-1.5 text-teal-300">{st.label}:</strong>
                        {st.text}
                      </span>
                      {isRevealed && (
                        <span
                          className={`shrink-0 font-bold ${
                            st.isTrue ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {st.isTrue ? labels.trueBadge : labels.falseBadge}
                        </span>
                      )}
                    </div>
                    {isRevealed && st.verification && (
                      <p className="mt-1 text-[11px] text-slate-300">{st.verification}</p>
                    )}
                  </div>
                ))}
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                {stmt.options.map((opt, oi) => {
                  const isPicked = picked === oi;
                  const isRight = oi === stmt.correctIndex;
                  return (
                    <button
                      key={oi}
                      type="button"
                      onClick={() =>
                        setPickedStmtOption((prev) => ({ ...prev, [currentSlide.id]: oi }))
                      }
                      className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                        !isRevealed
                          ? 'border-slate-700 bg-slate-800/70 text-slate-200 hover:border-blue-400'
                          : isRight
                            ? 'border-emerald-500 bg-emerald-950/60 text-emerald-100'
                            : isPicked
                              ? 'border-rose-500 bg-rose-950/60 text-rose-100'
                              : 'border-slate-800 bg-slate-900/50 text-slate-400'
                      }`}
                    >
                      <span>
                        <strong className="mr-1.5">{OPTION_LETTERS[oi]}.</strong>
                        {opt}
                      </span>
                      {isRevealed && isRight && (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      )}
                      {isRevealed && isPicked && !isRight && (
                        <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                      )}
                    </button>
                  );
                })}
              </div>

              {!isRevealed && (
                <button
                  type="button"
                  onClick={() =>
                    setRevealedStmtSlides((prev) => ({ ...prev, [currentSlide.id]: true }))
                  }
                  className="text-xs font-semibold text-teal-300 hover:underline"
                >
                  {flowLabels.verifyStatementsBtn}
                </button>
              )}
            </div>
          );
        })()}

        {currentSlide.mcqData && (
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {currentSlide.mcqData.options.map((opt, oi) => {
              const picked = pickedMcqOption[currentSlide.id];
              const answered = picked !== undefined;
              const isPicked = picked === oi;
              const isRight = oi === currentSlide.mcqData!.correctIndex;
              return (
                <button
                  key={oi}
                  type="button"
                  onClick={() =>
                    setPickedMcqOption((prev) => ({ ...prev, [currentSlide.id]: oi }))
                  }
                  className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                    !answered
                      ? 'border-slate-700 bg-slate-800/70 text-slate-200 hover:border-blue-400'
                      : isRight
                        ? 'border-emerald-500 bg-emerald-950/60 text-emerald-100'
                        : isPicked
                          ? 'border-rose-500 bg-rose-950/60 text-rose-100'
                          : 'border-slate-800 bg-slate-900/50 text-slate-400'
                  }`}
                >
                  <span>
                    <strong className="mr-1.5">{OPTION_LETTERS[oi]}.</strong>
                    {opt}
                  </span>
                  {answered && isRight && (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  )}
                  {answered && isPicked && !isRight && (
                    <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                  )}
                </button>
              );
            })}
          </div>
        )}

        <div
          aria-live="polite"
          className="mt-4 rounded-xl border border-slate-800 bg-slate-950/90 px-3.5 py-2.5 text-xs text-slate-100"
        >
          <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px] font-semibold text-teal-300">
            <span className="inline-flex items-center gap-1.5">
              <Captions className="h-3.5 w-3.5" />
              <span>{labels.captionsTitle}</span>
            </span>
            <span className="tabular-nums text-slate-400">
              {activeLangName}
              {activeCaptionChunkIndex >= 0 && captionChunks.length > 1
                ? ` · ${activeCaptionChunkIndex + 1}/${captionChunks.length}`
                : ''}
            </span>
          </div>
          <div
            ref={captionScrollContainerRef}
            className="smooth-scroll-region max-h-40 pr-1 leading-relaxed"
          >
            {captionChunks.map((chunk, cIdx) => {
              const isActiveLine = cIdx === activeCaptionChunkIndex;
              const isPastLine = activeCaptionChunkIndex >= 0 && cIdx < activeCaptionChunkIndex;
              const hasWordBoundary =
                isActiveLine &&
                effectiveSpeaking &&
                typeof boundaryCharIndex === 'number' &&
                typeof boundaryLength === 'number' &&
                boundaryLength > 0 &&
                boundaryCharIndex >= 0 &&
                boundaryCharIndex < chunk.length;

              const wordStart = hasWordBoundary ? boundaryCharIndex! : 0;
              const wordEnd = hasWordBoundary
                ? Math.min(chunk.length, wordStart + boundaryLength!)
                : 0;

              return (
                <span
                  key={cIdx}
                  ref={isActiveLine ? activeCaptionLineRef : undefined}
                  role={hasMatchingActiveChunks ? 'button' : undefined}
                  tabIndex={hasMatchingActiveChunks ? 0 : undefined}
                  onClick={() => {
                    if (hasMatchingActiveChunks) {
                      jumpClassroomSentence(cIdx);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (hasMatchingActiveChunks && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      jumpClassroomSentence(cIdx);
                    }
                  }}
                  title={hasMatchingActiveChunks ? 'Click to jump to this sentence' : undefined}
                  className={`mr-1.5 inline transition-colors duration-200 ${
                    hasMatchingActiveChunks ? 'cursor-pointer hover:text-teal-200' : ''
                  } ${
                    isActiveLine
                      ? 'rounded bg-teal-500/25 px-1.5 py-0.5 font-semibold text-white ring-1 ring-teal-400/60'
                      : isPastLine
                        ? 'text-slate-400'
                        : 'text-slate-200'
                  }`}
                >
                  {hasWordBoundary ? (
                    <>
                      {chunk.slice(0, wordStart)}
                      <mark className="rounded-xs bg-amber-300/95 px-0.5 text-slate-950 transition-colors duration-100">
                        {chunk.slice(wordStart, wordEnd)}
                      </mark>
                      {chunk.slice(wordEnd)}
                    </>
                  ) : (
                    chunk
                  )}
                </span>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
};

interface StoryboardNavigatorProps {
  visibleSlides: ClassroomSlide[];
  safeIndex: number;
  onSelectSlide: (idx: number) => void;
  labels: LocalizedSlideDictionary;
  flowLabels: SceneFlowCopy;
}

export const ClassroomStoryboardNavigator: React.FC<StoryboardNavigatorProps> = ({
  visibleSlides,
  safeIndex,
  onSelectSlide,
  labels,
  flowLabels,
}) => (
  <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
      <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
        <ListChecks className="h-3.5 w-3.5 text-[#1E3A8A] dark:text-blue-400" />
        <span>{labels.jumpLabel}</span>
      </p>
      <span className="tabular-nums text-[11px] font-medium text-slate-500 dark:text-slate-400">
        {safeIndex + 1} / {visibleSlides.length} {flowLabels.sceneLabel}s
      </span>
    </div>
    <div className="flex flex-wrap gap-1.5">
      {visibleSlides.map((slide, idx) => (
        <button
          key={slide.id}
          type="button"
          onClick={() => onSelectSlide(idx)}
          className={`max-w-[240px] truncate rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
            idx === safeIndex
              ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white dark:border-blue-500 dark:bg-blue-600'
              : slide.sceneGroup === 'checklist'
                ? 'border-indigo-200 bg-indigo-50/70 text-indigo-900 hover:bg-indigo-100 dark:border-indigo-900/60 dark:bg-indigo-950/35 dark:text-indigo-200'
                : slide.sceneGroup === 'practice_demo'
                  ? 'border-amber-300 bg-amber-50/80 text-amber-900 hover:bg-amber-100 dark:border-amber-800/70 dark:bg-amber-950/35 dark:text-amber-200'
                  : slide.sceneGroup === 'marks_qa' || slide.sceneGroup === 'practice_qa'
                    ? 'border-[#0D9488]/25 bg-[#0D9488]/8 text-[#0D9488] hover:bg-[#0D9488]/15 dark:border-teal-900/60 dark:bg-teal-950/25 dark:text-teal-200'
                    : 'border-slate-200 bg-[#F8FAFC] text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
          }`}
          title={`${slide.categoryLabel}: ${slide.slideTitle}`}
        >
          <span className="tabular-nums mr-1 font-bold">{idx + 1}.</span>
          {slide.categoryLabel.replace('অনুশীলনী · ', '').replace('সূচীপত্ৰ · ', '')}
        </button>
      ))}
    </div>
  </div>
);
