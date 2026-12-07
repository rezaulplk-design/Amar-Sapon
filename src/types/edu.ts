export type ExamTrack = 'SEBA' | 'CBSE' | 'JEE' | 'NEET' | 'UPSC' | 'APSC' | 'GOVT_JOBS';

export type LanguageCode = 'en' | 'as' | 'hi' | 'bn';

export type ExplanationLanguageCode = 'as' | 'hi' | 'bn';

export type SpeechLanguageCode = LanguageCode;

export type SubscriptionTier =
  | 'free'
  | 'pro_monthly'
  | 'pro_quarterly'
  | 'pro_half_yearly'
  | 'ranker_annual';

export type PaidSubscriptionTier = Exclude<SubscriptionTier, 'free'>;

export type UserRole = 'student' | 'admin';

export type PaymentRequestStatus = 'pending' | 'approved' | 'rejected';

export type AppSection =
  | 'syllabus'
  | 'doubt_solver'
  | 'classes'
  | 'blog'
  | 'plans'
  | 'admin'
  | 'about'
  | 'contact'
  | 'privacy'
  | 'terms'
  | 'disclaimer';

export interface LanguageOption {
  code: LanguageCode;
  name: string;
  nativeName: string;
  scriptLabel: string;
}

export interface ClassStageOption {
  id: string;
  label: string;
  shortLabel: string;
  description: string;
}

export interface SubjectOption {
  id: string;
  name: string;
  nativeNames: Record<LanguageCode, string>;
  description: string;
  isVocational?: boolean;
  categoryTag?: string;
}

export interface SyllabusCompanionUnit {
  id: string;
  kind: 'Poem' | 'Part';
  title: string;
  author?: string;
  pageNumber?: number;
  briefOverview: string;
  subtopics: string[];
}

export interface SyllabusIndexItem {
  id: string;
  chapterNumber: number;
  title: string;
  author?: string;
  pageNumber?: number;
  textbookTitle?: string;
  briefOverview: string;
  subtopics: string[];
  isFreeSample: boolean;
  linkedChapterId?: string;
  companionUnits?: SyllabusCompanionUnit[];
}

export interface WordMeaningItem {
  id: string;
  term: string;
  englishWord?: string;
  meaning: string;
  antonym?: string;
  synonym?: string;
  usageContext: string;
  examImportant: boolean;
}

export type QuestionDifficulty = 'Easy' | 'Medium' | 'Board-Hard';

export interface AnswerLogicBreakdown {
  whatQuestionAsks: string;
  requiredKeyPoints: string[];
  howAnswerIsFramed: string;
}

export interface MathSolutionSteps {
  given: string;
  formulaOrRule: string;
  stepByStepSolution: string[];
  units?: string;
  finalAnswer: string;
  practiceProblem?: string;
}

export interface AdminPatchLogEntry {
  id: string;
  targetArea: string;
  summary: string;
  generatedPrompt: string;
  createdAt: string;
  createdByEmail?: string;
}

export interface AITeachingQA {
  id: string;
  marks: 2 | 3 | 4;
  question: string;
  answer: string;
  keyPoints: string[];
  examTip?: string;
  conclusion?: string;
  difficulty?: QuestionDifficulty;
  topicTag?: string;
  answerLogic?: AnswerLogicBreakdown;
  mathSteps?: MathSolutionSteps;
}

export interface ConceptQuestionItem {
  id: string;
  question: string;
  corePrinciple: string;
  answer: string;
  examApplication: string;
  difficulty?: QuestionDifficulty;
  topicTag?: string;
  answerLogic?: AnswerLogicBreakdown;
  mathSteps?: MathSolutionSteps;
}

export interface StatementVerificationItem {
  label: string;
  text: string;
  isTrue: boolean;
  verification: string;
}

export interface StatementQuestionItem {
  id: string;
  style: 'Statement I & II' | 'Assertion-Reason' | 'Multi-Statement';
  leadQuestion: string;
  statements: StatementVerificationItem[];
  options: string[];
  correctIndex: number;
  stepByStepExplanation: string;
  difficulty?: QuestionDifficulty;
  topicTag?: string;
  answerLogic?: AnswerLogicBreakdown;
  mathSteps?: MathSolutionSteps;
}

export type PresentationSceneGroup =
  | 'checklist'
  | 'explanation'
  | 'practice_demo'
  | 'practice_qa'
  | 'marks_qa';

export type PracticeDemoStepTone =
  | 'given'
  | 'formula'
  | 'step'
  | 'units'
  | 'final'
  | 'eliminate'
  | 'verify'
  | 'logic';

export interface PracticeDemoStep {
  id: string;
  label: string;
  text: string;
  tone: PracticeDemoStepTone;
  narrationSegment: string;
  eliminatedOptionIndex?: number;
  highlightOptionIndex?: number;
}

export interface PracticeDemoSpec {
  kind: 'math_problem' | 'mcq' | 'written_qa';
  problemBadge: string;
  problemStatement: string;
  tryPrompt: string;
  tryDurationSec: number;
  introNarration: string;
  options?: string[];
  correctIndex?: number;
  steps: PracticeDemoStep[];
  answerLogic?: AnswerLogicBreakdown;
}

export type VisualDiagramSubjectGroup =
  | 'geography'
  | 'maths'
  | 'physics'
  | 'chemistry'
  | 'biology'
  | 'general';

export type VisualDiagramKind =
  | 'geo_river_delta'
  | 'geo_landforms_mountains'
  | 'geo_earth_layers'
  | 'geo_tectonic_plates'
  | 'geo_rock_cycle'
  | 'geo_soil_profile'
  | 'geo_climate_monsoon'
  | 'geo_assam_india_map'
  | 'geo_resource_chart'
  | 'math_coordinate_geometry'
  | 'physics_optics_mechanics'
  | 'chemistry_atomic_reaction'
  | 'biology_cell_physiology';

export interface StageDiagramStep {
  id: string;
  title: string;
  caption: string;
}

export interface StageDiagramMetricBar {
  label: string;
  value: number;
  unitLabel: string;
  tone: 'blue' | 'teal' | 'amber' | 'emerald' | 'rose';
}

export interface StageVisualDiagramSpec {
  diagramKind: VisualDiagramKind;
  subjectGroup: VisualDiagramSubjectGroup;
  title: string;
  subtitle: string;
  compassLabel?: string;
  steps: StageDiagramStep[];
  labels: Record<string, string>;
  comparisonBars?: StageDiagramMetricBar[];
}

export interface CachedPresentationScene {
  id: string;
  section: 'syllabus' | 'exercise';
  sceneGroup: PresentationSceneGroup;
  sourceItemId?: string;
  categoryLabel: string;
  slideTitle: string;
  slidePoints: string[];
  whiteboardHeading: string;
  whiteboardNotes: Array<{
    badge?: string;
    text: string;
    tone?: 'normal' | 'highlight' | 'true' | 'false' | 'formula';
  }>;
  spokenNarration: string;
  checklistTopics?: Array<{
    id: string;
    title: string;
    subtitle?: string;
  }>;
  mcqData?: MCQItem;
  statementData?: StatementQuestionItem;
  visualDiagram?: StageVisualDiagramSpec;
  practiceDemo?: PracticeDemoSpec;
}

export interface AITeachingLesson {
  chapterId: string;
  chapterTitle: string;
  subject: string;
  track: ExamTrack;
  classLabel: string;
  languageName: string;
  teacherIntro: string;
  wordMeanings?: WordMeaningItem[];
  boardExamTips?: string[];
  datesRulesAndFacts?: string[];
  lineByLineHighlights?: string[];
  stepByStepExplanation: {
    heading: string;
    simpleIntuition?: string;
    explanation: string;
    mathSteps?: MathSolutionSteps;
  }[];
  realLifeExamples: string[];
  keyDefinitionsAndFormulas: string[];
  qa2Marks: AITeachingQA[];
  qa3Marks: AITeachingQA[];
  qa4Marks: AITeachingQA[];
  mcqs: MCQItem[];
  conceptQuestions: ConceptQuestionItem[];
  statementQuestions: StatementQuestionItem[];
  presentationScenes?: CachedPresentationScene[];
}

export interface BilingualDifficultWord {
  id: string;
  word: string;
  partOfSpeech: string;
  pronunciationGuide?: string;
  meaningInTarget: string;
  simpleUsageExampleEn: string;
  simpleUsageExampleTarget: string;
  synonym?: string;
  antonym?: string;
}

export interface BilingualSentenceItem {
  id: string;
  sentenceIndex: number;
  englishSentence: string;
  targetTranslation: string;
  explanationInTarget: string;
  grammarPoint?: string;
}

export interface BilingualParagraphBlock {
  id: string;
  paragraphIndex: number;
  heading?: string;
  originalEnglishParagraph: string;
  targetTranslation: string;
  sentences: BilingualSentenceItem[];
  difficultWords: BilingualDifficultWord[];
}

export interface BilingualGrammarNote {
  id: string;
  topicTitle: string;
  ruleExplanationInTarget: string;
  formulaOrPattern: string;
  examples: Array<{
    english: string;
    targetExplanation: string;
  }>;
}

export interface BilingualLessonPayload {
  chapterId: string;
  chapterTitle: string;
  subject: string;
  classLabel: string;
  track: ExamTrack;
  explanationLanguage: ExplanationLanguageCode;
  explanationLanguageName: string;
  originalLessonTitle: string;
  authorOrSource?: string;
  introNoteInTarget: string;
  paragraphs: BilingualParagraphBlock[];
  grammarNotes: BilingualGrammarNote[];
  practiceSummaryInTarget: string;
}

export interface SyllabusTopic {
  id: string;
  title: string;
  estimatedMinutes: number;
}

export interface QABankItem {
  id: string;
  marks: 2 | 3 | 4;
  question: string;
  answer: string;
  keyPoints: string[];
  examYearTag: string;
}

export interface MCQItem {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  distractorNote?: string;
  difficulty?: QuestionDifficulty;
  topicTag?: string;
  answerLogic?: AnswerLogicBreakdown;
  mathSteps?: MathSolutionSteps;
}

export interface ChapterNotes {
  overview: string;
  formulasAndRules: string[];
  commonMistakes: string[];
}

export interface SyllabusChapter {
  id: string;
  track: ExamTrack;
  subject: string;
  classOrLevel: string;
  chapterNumber: number;
  title: string;
  isFreeSample: boolean;
  isGated?: boolean;
  topics: SyllabusTopic[];
  notes: ChapterNotes;
  qaBank: QABankItem[];
  mcqs: MCQItem[];
  conceptQuestions?: ConceptQuestionItem[];
  statementQuestions?: StatementQuestionItem[];
}

export interface TranslatedChapterPayload {
  title: string;
  overview: string;
  formulasAndRules: string[];
  commonMistakes: string[];
  qaBank: {
    id: string;
    question: string;
    answer: string;
    keyPoints: string[];
  }[];
}

export interface VideoLesson {
  id: string;
  track: ExamTrack;
  chapterId: string;
  title: string;
  instructor: string;
  durationMinutes: number;
  thumbnail: string;
  isFreeSample: boolean;
  segments: {
    timestamp: string;
    heading: string;
    boardNote: string;
    spokenSummary: string;
  }[];
}

export interface LiveSession {
  id: string;
  track: ExamTrack;
  title: string;
  instructor: string;
  scheduleLabel: string;
  durationLabel: string;
  status: 'LIVE' | 'UPCOMING' | 'REPLAY';
  thumbnail: string;
  topicSummary: string;
  isPremiumOnly: boolean;
}

export interface LiveQAMessage {
  id: string;
  sessionId: string;
  sender: string;
  role: 'student' | 'mentor';
  text: string;
  timestamp: string;
}

export interface DoubtSolution {
  detectedQuestion: string;
  subjectAndTrack: string;
  coreConcept: string;
  stepByStepSolution: string[];
  finalAnswer: string;
  examFormattingTip: string;
  languageName: string;
}

export interface DoubtRecord {
  id: string;
  createdAt: string;
  track: ExamTrack;
  language: LanguageCode;
  format: string;
  hasImage: boolean;
  hasAudio: boolean;
  promptText: string;
  solution: DoubtSolution;
}

export interface SavedQAEntry {
  id: string;
  chapterId: string;
  chapterTitle: string;
  track: ExamTrack;
  marks: 2 | 3 | 4;
  question: string;
  answer: string;
  savedAt: string;
}

export interface PaymentRequest {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  track: ExamTrack;
  planTier: Exclude<SubscriptionTier, 'free'>;
  amountInr: number;
  utrNumber: string;
  screenshotDataUrl?: string;
  status: PaymentRequestStatus;
  createdAt: string;
  reviewedAt?: string;
  reviewNote?: string;
}

export interface UnlockCode {
  id: string;
  code: string;
  planTier: PaidSubscriptionTier;
  durationDays: number;
  maxUses: number;
  usedCount: number;
  usedByEmails: string[];
  isActive: boolean;
  createdAt: string;
}

export interface SubscriptionPlanConfig {
  id: PaidSubscriptionTier;
  name: string;
  shortLabel: string;
  durationLabel: string;
  durationDays: number;
  priceInr: number;
  savingsTag?: string;
  audience: string;
}

export interface PaymentConfigState {
  upiId: string;
  payeeName: string;
  plans: Record<PaidSubscriptionTier, SubscriptionPlanConfig>;
  updatedAt: string;
}

export interface AdminAnalytics {
  totalUsers: number;
  activeSubscribers: number;
  pendingPayments: number;
  totalChapters: number;
  totalQAs: number;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  preferredTrack: ExamTrack;
  preferredLanguage: LanguageCode;
  autoTranslateAI: boolean;
  subscriptionTier: SubscriptionTier;
  subscriptionStatus: 'free' | 'active' | 'expired';
  subscriptionExpiresAt?: string | null;
  completedTopicIds: string[];
  savedQAs: SavedQAEntry[];
  doubtHistory: DoubtRecord[];
  dailyDoubtsUsed: number;
  dailyDoubtsDate: string;
}

export interface AuthState {
  user: UserProfile | null;
  token: string | null;
}

export type GovtExamCategory = 'assam_state' | 'central_national';

export interface GovtExamPatternSummary {
  stages: string;
  totalQuestions: string;
  totalMarks: string;
  duration: string;
  negativeMarking: string;
}

export interface GovtExamDefinition {
  id: string;
  category: GovtExamCategory;
  shortTitle: string;
  title: string;
  nativeTitles: Record<LanguageCode, string>;
  conductingBody: string;
  postsCovered: string;
  eligibilityTag: string;
  pattern: GovtExamPatternSummary;
  highlights: string[];
}

export type GovtMockScope = 'topic' | 'subject' | 'full_length';

export type GovtMockQuestionType = 'MCQ' | 'Concept-Based' | 'Statement-Based';

export interface GovtMockQuestion {
  id: string;
  questionType: GovtMockQuestionType;
  statementStyle?: 'Statement I & II' | 'Assertion-Reason' | 'Multi-Statement';
  subjectLabel: string;
  topicTag: string;
  question: string;
  statements?: StatementVerificationItem[];
  corePrinciple?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  distractorNote?: string;
  whiteboardTrick?: string;
}

export interface GovtMockTestPaper {
  id: string;
  examId: string;
  examTitle: string;
  scope: GovtMockScope;
  scopeLabel: string;
  language: LanguageCode;
  languageName: string;
  durationMinutes: number;
  isFreeSample: boolean;
  questions: GovtMockQuestion[];
}

export type VoiceProviderId = 'gemini-tts';

export type VoiceGender = 'female' | 'male';

export type VoiceErrorCode =
  | 'OFFLINE'
  | 'LANGUAGE_NOT_SUPPORTED'
  | 'LANGUAGE_DISABLED'
  | 'GENERATION_FAILED'
  | 'AUDIO_MISSING'
  | 'STORAGE_FAILED'
  | 'PLAYBACK_FAILED';

export interface VoiceAssetRecord {
  audioId: string;
  language: LanguageCode;
  chapterId?: string;
  lessonId?: string;
  voiceProvider: VoiceProviderId | string;
  voiceModel: string;
  voiceGender: VoiceGender;
  teacherName: string;
  audioUrl: string;
  firebaseStorageUrl?: string;
  durationSeconds: number;
  format: 'audio/wav';
  byteSize: number;
  textPreview: string;
  textHash: string;
  status: 'ready' | 'failed';
  createdAt: string;
  updatedAt: string;
}

export interface VoiceLanguageSetting {
  code: LanguageCode;
  name: string;
  nativeName: string;
  bcp47: string;
  enabled: boolean;
  providerSupported: boolean;
}

export interface VoiceEngineConfig {
  provider: VoiceProviderId;
  primaryModel: string;
  fallbackModels: string[];
  voiceGenderDefault: VoiceGender;
  enabledLanguages: Record<LanguageCode, boolean>;
  autoSyncEnabled: boolean;
  autoSyncIntervalMs: number;
  updatedAt: string;
}

export interface VoiceErrorRecord {
  id: string;
  code: VoiceErrorCode | string;
  language: string;
  chapterId?: string;
  message: string;
  model?: string;
  createdAt: string;
}

export interface VoiceUsageStats {
  totalTtsRequests: number;
  cacheHits: number;
  failedRequests: number;
  totalCharactersSynthesized: number;
  estimatedCostUsd: number;
  lastUpdatedAt: string;
}

export interface AutoSyncChapterProgress {
  chapterId: string;
  title: string;
  language: LanguageCode;
  lessonReady: boolean;
  audioClipsReady: number;
  totalDurationSeconds: number;
  syncedAt: string;
}

export interface AutoSyncSchedulerState {
  enabled: boolean;
  isRunning: boolean;
  intervalMs: number;
  lastRunAt: string | null;
  nextRunAt: string | null;
  lastDurationMs: number;
  lastSummary: string;
  generatedLessonsCount: number;
  generatedAudioClipsCount: number;
  recentChapters: AutoSyncChapterProgress[];
}

export interface VoiceEnginePublicStatus {
  provider: VoiceProviderId;
  activeModel: string;
  enabledLanguages: Record<LanguageCode, boolean>;
  autoSync: AutoSyncSchedulerState;
  totalReadyAssets: number;
}

export interface VoiceAdminOverview {
  config: VoiceEngineConfig;
  languages: VoiceLanguageSetting[];
  usage: VoiceUsageStats;
  autoSync: AutoSyncSchedulerState;
  storage: {
    totalFiles: number;
    totalBytes: number;
    totalDurationSeconds: number;
    assets: VoiceAssetRecord[];
  };
  recentErrors: VoiceErrorRecord[];
}

export type BlogCategory =
  | 'Chapter Guide'
  | 'Exam Strategy'
  | 'Solved Practice Notes'
  | 'Vocational Skill Guide'
  | 'Notification & Syllabus';

export interface BlogArticleHeading {
  heading: string;
  body: string;
}

export interface BlogHowToUnderstandItem {
  prompt: string;
  logicSteps: string[];
  finalTakeaway: string;
}

export interface BlogArticlePost {
  id: string;
  slug: string;
  title: string;
  metaDescription: string;
  excerpt: string;
  track: ExamTrack;
  isVocational?: boolean;
  classLabel: string;
  subject: string;
  language: LanguageCode;
  category: BlogCategory;
  readingTimeMinutes: number;
  isFreeSample: boolean;
  published: boolean;
  headings: BlogArticleHeading[];
  keyTakeaways: string[];
  howToUnderstand: BlogHowToUnderstandItem[];
  linkedChapterId?: string;
  linkedChapterTitle?: string;
  tags: string[];
  authorLabel: string;
  createdAt: string;
  updatedAt: string;
  locked?: boolean;
}

export interface BlogVideoLaunchRequest {
  track: ExamTrack;
  classLabel?: string;
  subject?: string;
  chapterId?: string;
  chapterTitle?: string;
  language: LanguageCode;
  openPopUpNonce: number;
}


