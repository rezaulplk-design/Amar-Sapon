import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Clock,
  Code2,
  Copy,
  Database,
  Download,
  Edit3,
  Eye,
  HardDrive,
  KeyRound,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldAlert,
  Sparkles,
  Terminal,
  Trash2,
  Upload,
  Volume2,
  Wand2,
  X,
  XCircle,
} from 'lucide-react';
import {
  TRACK_CLASSES_AND_STAGES,
  getDefaultSyllabusIndex,
  getSubjectsForTrackAndClass,
} from '../data/curriculumCatalog';
import { TRACK_META } from '../data/translations';
import {
  DEFAULT_PAYMENT_CONFIG,
  PAID_TIER_ORDER,
  formatPlanDisplayName,
  normalizePaymentConfig,
} from '../data/subscriptionConfig';
import {
  AITeachingLesson,
  AdminAnalytics,
  AdminPatchLogEntry,
  BlogArticlePost,
  BlogCategory,
  ExamTrack,
  LanguageCode,
  PaidSubscriptionTier,
  PaymentConfigState,
  PaymentRequest,
  QABankItem,
  SyllabusChapter,
  UnlockCode,
  VoiceAdminOverview,
  VoiceGender,
} from '../types/edu';
import { BrowserVoiceInfo, inspectVoiceAvailability } from '../utils/audioPlayer';
import { buildLocalFallbackTeachingLesson } from '../utils/fallbackLesson';
import { isEnglishOrAssameseMilSubject, isMathSubject } from '../utils/subjectPolicy';

interface AdminDashboardProps {
  authToken: string;
  onChaptersChanged: () => void;
}

type AdminTab =
  | 'analytics'
  | 'payments'
  | 'syllabus'
  | 'blog'
  | 'codes'
  | 'voice'
  | 'datastudio'
  | 'codeassistant';

interface DataStudioCatalogRow {
  key: string;
  chapterId: string;
  chapterTitle: string;
  track: ExamTrack;
  classLabel: string;
  subject: string;
  languageName: string;
  stepCount: number;
  qaCount: number;
}

const CODE_ASSISTANT_AREAS = [
  {
    id: 'Recorded Video Slideshow',
    files:
      'src/recorded-video/RecordedVideoSection.tsx, src/shared-classroom/WhiteboardPresentation.tsx, src/shared-classroom/voiceNarration.ts',
    notes: 'Synchronized slide progression, auto-advance with voice, 1-hour Assamese sync.',
  },
  {
    id: 'Live Video & Doubt Desk',
    files: 'src/live-video/LiveVideoSection.tsx, server.ts (/api/ai/live-class-ask, /api/ai/solve-doubt)',
    notes: 'Live Voice-Narrated Slideshow + Photo/Voice/Text interactive doubt solver.',
  },
  {
    id: 'Full Syllabus & Vocational Electives',
    files:
      'src/data/curriculumCatalog.ts, src/data/vocationalCatalog.ts, src/data/boardPresets.ts, src/components/AITeachingWorkspace.tsx',
    notes: 'SEBA, CBSE, JEE, NEET, UPSC, APSC, Govt Jobs & NSQF Vocational Elective subjects.',
  },
  {
    id: 'Math Methodology & Answer Logic',
    files:
      'src/utils/fallbackLesson.ts, src/utils/subjectPolicy.ts, src/types/edu.ts, src/components/AITeachingWorkspace.tsx',
    notes: 'Given/Formula/Step-by-Step/Units/Final Answer + self-guided answerLogic breakdown.',
  },
  {
    id: 'Medium Switcher & Bilingual Grammar',
    files: 'src/data/translations.ts, src/components/BilingualLearningStudio.tsx',
    notes: 'Assamese default with instant switch across as, hi, bn, en (never Bodo).',
  },
  {
    id: 'PDF Export & Watermark',
    files: 'src/utils/pdfExport.ts',
    notes: 'Full syllabus + answerLogic + mathSteps export with "আমাৰ সপোন" watermark on every page.',
  },
  {
    id: 'Admin Panel, Security & Subscriptions',
    files: 'src/components/AdminDashboard.tsx, server.ts (requireAdmin, ADMIN_PASSCODE, 403 gating)',
    notes: 'Preserve ADMIN_PASSCODE security, 403 Pro gating, and AdSense placements.',
  },
] as const;

const STUDIO_MEDIUM_OPTIONS: Array<{ code: LanguageCode; label: string }> = [
  { code: 'as', label: 'অসমীয়া (Assamese — Default)' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
  { code: 'bn', label: 'বাংলা (Bangla)' },
  { code: 'en', label: 'English' },
];

const ADMIN_TTS_MODELS = [
  { id: 'gemini-3.8-flash-lite-tts', label: 'Gemini 3.8 Flash-Lite TTS (Low Cost / Fast)' },
  { id: 'gemini-3.8-flash-tts', label: 'Gemini 3.8 Flash TTS (Balanced Quality)' },
];

function formatDurationSec(sec: number): string {
  const safe = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatSyncCountdown(nextRunAt?: string | null, nowMs = Date.now()): string {
  if (!nextRunAt) return '60:00';
  const diff = Math.max(0, Math.floor((new Date(nextRunAt).getTime() - nowMs) / 1000));
  const m = Math.floor(diff / 60);
  const s = diff % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const EMPTY_QA_DRAFT = (): QABankItem => ({
  id: `qa_${Math.random().toString(36).slice(2, 9)}`,
  marks: 2,
  question: '',
  answer: '',
  keyPoints: [],
  examYearTag: 'Board / Exam',
});

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  authToken,
  onChaptersChanged,
}) => {
  const [tab, setTab] = useState<AdminTab>('payments');
  const [analytics, setAnalytics] = useState<AdminAnalytics>({
    totalUsers: 0,
    activeSubscribers: 0,
    pendingPayments: 0,
    totalChapters: 0,
    totalQAs: 0,
  });
  const [payments, setPayments] = useState<PaymentRequest[]>([]);
  const [chapters, setChapters] = useState<SyllabusChapter[]>([]);
  const [unlockCodes, setUnlockCodes] = useState<UnlockCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [previewScreenshot, setPreviewScreenshot] = useState<string | null>(null);

  // Syllabus Editor State
  const [chapterFilterTrack, setChapterFilterTrack] = useState<ExamTrack | 'ALL'>('ALL');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [chTrack, setChTrack] = useState<ExamTrack>('SEBA');
  const [chSubject, setChSubject] = useState('');
  const [chLevel, setChLevel] = useState('');
  const [chNum, setChNum] = useState(1);
  const [chTitle, setChTitle] = useState('');
  const [chIsFree, setChIsFree] = useState(false);
  const [chTopicsText, setChTopicsText] = useState('');
  const [chOverview, setChOverview] = useState('');
  const [chFormulasText, setChFormulasText] = useState('');
  const [chMistakesText, setChMistakesText] = useState('');
  const [chQAs, setChQAs] = useState<QABankItem[]>([EMPTY_QA_DRAFT()]);

  // Unlock Code Generator & Editable UPI/Plan Fees State
  const [paymentConfigDraft, setPaymentConfigDraft] = useState<PaymentConfigState>(DEFAULT_PAYMENT_CONFIG);
  const [savingPlanConfig, setSavingPlanConfig] = useState(false);
  const [ucCustomCode, setUcCustomCode] = useState('');
  const [ucPlan, setUcPlan] = useState<PaidSubscriptionTier>('pro_monthly');
  const [ucDays, setUcDays] = useState(30);
  const [ucMaxUses, setUcMaxUses] = useState(1);

  // Voice Engine & Auto-Sync State
  const [voiceOverview, setVoiceOverview] = useState<VoiceAdminOverview | null>(null);
  const [voiceLoading, setVoiceLoading] = useState(false);
  const [syncingNow, setSyncingNow] = useState(false);
  const [selectedSyncChapterId, setSelectedSyncChapterId] = useState('');
  const [browserVoiceChecks, setBrowserVoiceChecks] = useState<Partial<Record<LanguageCode, BrowserVoiceInfo>>>({});
  const [selectedModelDraft, setSelectedModelDraft] = useState('gemini-3.8-flash-lite-tts');
  const [selectedGenderDraft, setSelectedGenderDraft] = useState<VoiceGender>('female');
  const [sampleLang, setSampleLang] = useState<LanguageCode>('as');
  const [sampleText, setSampleText] = useState('নমস্কাৰ ছাত্ৰ-ছাত্ৰীসকল, আমাৰ সপোন ডিজিটেল শ্ৰেণীকোঠালৈ স্বাগতম।');
  const [testingSample, setTestingSample] = useState(false);
  const [sampleAudioResult, setSampleAudioResult] = useState<{
    audioUrl: string;
    durationSeconds: number;
    byteSize: number;
    voiceModel: string;
  } | null>(null);
  const [playingAssetUrl, setPlayingAssetUrl] = useState<string | null>(null);
  const [regeneratingAssetId, setRegeneratingAssetId] = useState<string | null>(null);
  const [clockNowMs, setClockNowMs] = useState<number>(() => Date.now());

  // AI Data Studio State
  const [dsTrack, setDsTrack] = useState<ExamTrack>('SEBA');
  const [dsVocationalOnly, setDsVocationalOnly] = useState(false);
  const [dsClassId, setDsClassId] = useState<string>('X');
  const [dsSubjectId, setDsSubjectId] = useState<string>('assamese');
  const [dsChapterId, setDsChapterId] = useState<string>('');
  const [dsCustomChapterId, setDsCustomChapterId] = useState<string>('');
  const [dsCustomTitle, setDsCustomTitle] = useState<string>('');
  const [dsLanguage, setDsLanguage] = useState<LanguageCode>('as');
  const [dsPrompt, setDsPrompt] = useState<string>('');
  const [dsLessonDraft, setDsLessonDraft] = useState<AITeachingLesson | null>(null);
  const [dsRawJson, setDsRawJson] = useState<string>('');
  const [dsJsonError, setDsJsonError] = useState<string | null>(null);
  const [dsEditorView, setDsEditorView] = useState<'preview' | 'json'>('preview');
  const [dsLessonSource, setDsLessonSource] = useState<'server' | 'template'>('template');
  const [dsLoadingLesson, setDsLoadingLesson] = useState(false);
  const [dsAiGenerating, setDsAiGenerating] = useState(false);
  const [dsSavingLesson, setDsSavingLesson] = useState(false);
  const [dsCatalog, setDsCatalog] = useState<DataStudioCatalogRow[]>([]);
  const [dsImportModalOpen, setDsImportModalOpen] = useState(false);
  const [dsImportText, setDsImportText] = useState('');
  const dsFileInputRef = useRef<HTMLInputElement | null>(null);

  // AI Code Assistant State
  const [caAreaId, setCaAreaId] = useState<string>(CODE_ASSISTANT_AREAS[0].id);
  const [caSummary, setCaSummary] = useState<string>('');
  const [caDescription, setCaDescription] = useState<string>('');
  const [caGeneratedPrompt, setCaGeneratedPrompt] = useState<string>('');
  const [caCopied, setCaCopied] = useState(false);
  const [caLogs, setCaLogs] = useState<AdminPatchLogEntry[]>([]);
  const [caLoadingLogs, setCaLoadingLogs] = useState(false);
  const [caSavingLog, setCaSavingLog] = useState(false);

  // Blog / Study Articles Manager State
  const [blogPosts, setBlogPosts] = useState<BlogArticlePost[]>([]);
  const [blogLoading, setBlogLoading] = useState(false);
  const [blogEditingId, setBlogEditingId] = useState<string | null>(null);
  const [blogTitle, setBlogTitle] = useState('');
  const [blogTrack, setBlogTrack] = useState<ExamTrack>('SEBA');
  const [blogIsVocational, setBlogIsVocational] = useState(false);
  const [blogClassLabel, setBlogClassLabel] = useState('Class X (HSLC)');
  const [blogSubject, setBlogSubject] = useState('Science');
  const [blogLanguage, setBlogLanguage] = useState<LanguageCode>('as');
  const [blogCategory, setBlogCategory] = useState<BlogCategory>('Chapter Guide');
  const [blogIsFree, setBlogIsFree] = useState(true);
  const [blogPublished, setBlogPublished] = useState(true);
  const [blogMetaDesc, setBlogMetaDesc] = useState('');
  const [blogExcerpt, setBlogExcerpt] = useState('');
  const [blogSectionsText, setBlogSectionsText] = useState('');
  const [blogTakeawaysText, setBlogTakeawaysText] = useState('');
  const [blogHowToPrompt, setBlogHowToPrompt] = useState('');
  const [blogHowToStepsText, setBlogHowToStepsText] = useState('');
  const [blogHowToFinal, setBlogHowToFinal] = useState('');
  const [blogLinkedChapterTitle, setBlogLinkedChapterTitle] = useState('');
  const [blogLinkedChapterId, setBlogLinkedChapterId] = useState('');
  const [blogTagsText, setBlogTagsText] = useState('');
  const [blogAiTopic, setBlogAiTopic] = useState('');
  const [blogAiDrafting, setBlogAiDrafting] = useState(false);
  const [blogSaving, setBlogSaving] = useState(false);

  const fetchBlogPosts = useCallback(async () => {
    setBlogLoading(true);
    try {
      const res = await fetch('/api/admin/blog/posts', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        setBlogPosts(Array.isArray(data.posts) ? (data.posts as BlogArticlePost[]) : []);
      }
    } catch {
      setStatusMsg({ type: 'err', text: 'Failed to load blog posts.' });
    } finally {
      setBlogLoading(false);
    }
  }, [authToken]);

  const resetBlogForm = () => {
    setBlogEditingId(null);
    setBlogTitle('');
    setBlogTrack('SEBA');
    setBlogIsVocational(false);
    setBlogClassLabel('Class X (HSLC)');
    setBlogSubject('Science');
    setBlogLanguage('as');
    setBlogCategory('Chapter Guide');
    setBlogIsFree(true);
    setBlogPublished(true);
    setBlogMetaDesc('');
    setBlogExcerpt('');
    setBlogSectionsText('');
    setBlogTakeawaysText('');
    setBlogHowToPrompt('');
    setBlogHowToStepsText('');
    setBlogHowToFinal('');
    setBlogLinkedChapterTitle('');
    setBlogLinkedChapterId('');
    setBlogTagsText('');
    setBlogAiTopic('');
  };

  const startEditBlogPost = (post: BlogArticlePost) => {
    setBlogEditingId(post.id);
    setBlogTitle(post.title);
    setBlogTrack(post.track);
    setBlogIsVocational(Boolean(post.isVocational));
    setBlogClassLabel(post.classLabel);
    setBlogSubject(post.subject);
    setBlogLanguage(post.language);
    setBlogCategory(post.category);
    setBlogIsFree(post.isFreeSample);
    setBlogPublished(post.published);
    setBlogMetaDesc(post.metaDescription);
    setBlogExcerpt(post.excerpt);
    setBlogSectionsText(
      post.headings.map((h) => `${h.heading}\n${h.body}`).join('\n---\n')
    );
    setBlogTakeawaysText((post.keyTakeaways || []).join('\n'));
    const firstHowTo = post.howToUnderstand?.[0];
    setBlogHowToPrompt(firstHowTo?.prompt || '');
    setBlogHowToStepsText((firstHowTo?.logicSteps || []).join('\n'));
    setBlogHowToFinal(firstHowTo?.finalTakeaway || '');
    setBlogLinkedChapterTitle(post.linkedChapterTitle || '');
    setBlogLinkedChapterId(post.linkedChapterId || '');
    setBlogTagsText((post.tags || []).join(', '));
  };

  const handleGenerateAiBlogDraft = async () => {
    setBlogAiDrafting(true);
    try {
      const res = await fetch('/api/admin/blog/ai-draft', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          track: blogTrack,
          classLabel: blogClassLabel,
          subject: blogSubject,
          language: blogLanguage,
          category: blogCategory,
          isVocational: blogIsVocational,
          topicPrompt: blogAiTopic.trim() || blogTitle.trim() || `${blogSubject} Study Guide`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({ type: 'err', text: data.error || 'AI draft generation failed.' });
        return;
      }
      const draft = data.draft || {};
      if (draft.title) setBlogTitle(String(draft.title));
      if (draft.metaDescription) setBlogMetaDesc(String(draft.metaDescription));
      if (draft.excerpt) setBlogExcerpt(String(draft.excerpt));
      if (Array.isArray(draft.headings)) {
        setBlogSectionsText(
          draft.headings
            .map((h: { heading?: string; body?: string }) => `${h.heading || ''}\n${h.body || ''}`)
            .join('\n---\n')
        );
      }
      if (Array.isArray(draft.keyTakeaways)) {
        setBlogTakeawaysText(draft.keyTakeaways.join('\n'));
      }
      if (Array.isArray(draft.howToUnderstand) && draft.howToUnderstand[0]) {
        setBlogHowToPrompt(String(draft.howToUnderstand[0].prompt || ''));
        setBlogHowToStepsText((draft.howToUnderstand[0].logicSteps || []).join('\n'));
        setBlogHowToFinal(String(draft.howToUnderstand[0].finalTakeaway || ''));
      }
      if (Array.isArray(draft.tags)) {
        setBlogTagsText(draft.tags.join(', '));
      }
      setStatusMsg({
        type: 'ok',
        text: `SEO study article drafted in ${blogLanguage.toUpperCase()} (${data.source === 'gemini' ? 'Gemini AI' : 'Template'}). Review & click Publish.`,
      });
    } catch {
      setStatusMsg({ type: 'err', text: 'Failed to draft AI blog article.' });
    } finally {
      setBlogAiDrafting(false);
    }
  };

  const handleSaveBlogPost = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedHeadings = blogSectionsText
      .split(/\n---+\n/)
      .map((block) => {
        const lines = block.trim().split('\n');
        const heading = (lines[0] || '').trim();
        const body = lines.slice(1).join('\n').trim();
        return { heading, body: body || heading };
      })
      .filter((h) => h.heading && h.body);

    if (parsedHeadings.length === 0) {
      setStatusMsg({
        type: 'err',
        text: 'Please provide at least one section (first line heading, remaining lines body; separate multiple sections with ---).',
      });
      return;
    }

    const howToUnderstand = blogHowToPrompt.trim()
      ? [
          {
            prompt: blogHowToPrompt.trim(),
            logicSteps: blogHowToStepsText
              .split('\n')
              .map((s) => s.trim())
              .filter(Boolean),
            finalTakeaway: blogHowToFinal.trim(),
          },
        ]
      : [];

    setBlogSaving(true);
    try {
      const payload = {
        title: blogTitle.trim(),
        track: blogTrack,
        isVocational: blogIsVocational,
        classLabel: blogClassLabel.trim(),
        subject: blogSubject.trim(),
        language: blogLanguage,
        category: blogCategory,
        isFreeSample: blogIsFree,
        published: blogPublished,
        metaDescription: blogMetaDesc.trim() || blogExcerpt.trim(),
        excerpt: blogExcerpt.trim() || blogTitle.trim(),
        headings: parsedHeadings,
        keyTakeaways: blogTakeawaysText
          .split('\n')
          .map((t) => t.trim())
          .filter(Boolean),
        howToUnderstand,
        linkedChapterTitle: blogLinkedChapterTitle.trim() || undefined,
        linkedChapterId: blogLinkedChapterId.trim() || undefined,
        tags: blogTagsText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
      };

      const res = await fetch(
        blogEditingId ? `/api/admin/blog/posts/${blogEditingId}` : '/api/admin/blog/posts',
        {
          method: blogEditingId ? 'PUT' : 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({ type: 'err', text: data.error || 'Could not save blog article.' });
        return;
      }
      setBlogPosts(Array.isArray(data.posts) ? data.posts : []);
      setStatusMsg({
        type: 'ok',
        text: blogEditingId ? 'Study blog article updated.' : 'New study blog article published.',
      });
      resetBlogForm();
    } catch {
      setStatusMsg({ type: 'err', text: 'Network error saving blog article.' });
    } finally {
      setBlogSaving(false);
    }
  };

  const handleDeleteBlogPost = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/blog/posts/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        setBlogPosts(Array.isArray(data.posts) ? data.posts : []);
        if (blogEditingId === id) resetBlogForm();
        setStatusMsg({ type: 'ok', text: 'Study blog article deleted.' });
      }
    } catch {
      setStatusMsg({ type: 'err', text: 'Failed to delete blog article.' });
    }
  };

  const fetchVoiceOverview = useCallback(async () => {
    setVoiceLoading(true);
    try {
      const res = await fetch('/api/admin/voice/overview', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const data = (await res.json()) as VoiceAdminOverview;
        setVoiceOverview(data);
        setSelectedModelDraft(data.config.primaryModel);
        setSelectedGenderDraft(data.config.voiceGenderDefault);
      }
    } catch {
      setStatusMsg({ type: 'err', text: 'Failed to load AI Voice engine overview.' });
    } finally {
      setVoiceLoading(false);
    }
  }, [authToken]);

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const headers = { Authorization: `Bearer ${authToken}` };
      const [aRes, pRes, cRes, uRes, pcRes] = await Promise.all([
        fetch('/api/admin/analytics', { headers }),
        fetch('/api/admin/payments', { headers }),
        fetch('/api/admin/chapters', { headers }),
        fetch('/api/admin/unlock-codes', { headers }),
        fetch('/api/admin/plans/config', { headers }),
      ]);
      if (aRes.ok) {
        const aData = await aRes.json();
        setAnalytics(aData.analytics);
      }
      if (pRes.ok) {
        const pData = await pRes.json();
        setPayments(pData.paymentRequests || []);
      }
      if (cRes.ok) {
        const cData = await cRes.json();
        const chList = (cData.chapters || []) as SyllabusChapter[];
        setChapters(chList);
        if (chList.length > 0) {
          setSelectedSyncChapterId((prev) => prev || chList[0].id);
        }
      }
      if (uRes.ok) {
        const uData = await uRes.json();
        setUnlockCodes(uData.unlockCodes || []);
      }
      if (pcRes.ok) {
        const pcData = await pcRes.json();
        if (pcData?.paymentConfig) {
          setPaymentConfigDraft(normalizePaymentConfig(pcData.paymentConfig));
        }
      }
    } catch {
      setStatusMsg({ type: 'err', text: 'Failed to load admin records.' });
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  const fetchDataStudioCatalog = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/data-studio/catalog', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        setDsCatalog(Array.isArray(data.lessons) ? (data.lessons as DataStudioCatalogRow[]) : []);
      }
    } catch {
      // non-fatal catalog refresh
    }
  }, [authToken]);

  const fetchPatchLogs = useCallback(async () => {
    setCaLoadingLogs(true);
    try {
      const res = await fetch('/api/admin/code-assistant/logs', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        setCaLogs(Array.isArray(data.logs) ? (data.logs as AdminPatchLogEntry[]) : []);
      }
    } catch {
      setStatusMsg({ type: 'err', text: 'Failed to load AI Code Assistant patch logs.' });
    } finally {
      setCaLoadingLogs(false);
    }
  }, [authToken]);

  useEffect(() => {
    void loadAdminData();
    void fetchVoiceOverview();
    void fetchDataStudioCatalog();
    void fetchPatchLogs();
  }, [loadAdminData, fetchVoiceOverview, fetchDataStudioCatalog, fetchPatchLogs]);

  useEffect(() => {
    if (tab !== 'voice') return;
    const timer = window.setInterval(() => {
      setClockNowMs(Date.now());
    }, 1000);
    let cancelled = false;
    void Promise.all(
      (['as', 'bn', 'hi', 'en'] as LanguageCode[]).map(async (lang) => {
        const info = await inspectVoiceAvailability(lang);
        return [lang, info] as const;
      })
    ).then((pairs) => {
      if (cancelled) return;
      const map: Partial<Record<LanguageCode, BrowserVoiceInfo>> = {};
      for (const [lang, info] of pairs) {
        map[lang] = info;
      }
      setBrowserVoiceChecks(map);
    });
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [tab]);

  const handleReviewPayment = async (paymentId: string, decision: 'approve' | 'reject') => {
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/admin/payments/${paymentId}/review`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ decision }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({ type: 'err', text: data.error || 'Could not update payment request.' });
        return;
      }
      setStatusMsg({
        type: 'ok',
        text:
          decision === 'approve'
            ? 'Payment approved. Student subscription is now active and ad-free.'
            : 'Payment request marked as rejected.',
      });
      await loadAdminData();
    } catch {
      setStatusMsg({ type: 'err', text: 'Network error reviewing payment.' });
    }
  };

  const handleSavePaymentConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPlanConfig(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/admin/plans/config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          upiId: paymentConfigDraft.upiId,
          payeeName: paymentConfigDraft.payeeName,
          plans: paymentConfigDraft.plans,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({ type: 'err', text: data.error || 'Could not update UPI ID and plan fees.' });
        return;
      }
      if (data?.paymentConfig) {
        setPaymentConfigDraft(normalizePaymentConfig(data.paymentConfig));
      }
      setStatusMsg({
        type: 'ok',
        text: 'UPI ID and all 4 subscription plan fees updated live across the app.',
      });
    } catch {
      setStatusMsg({ type: 'err', text: 'Network error saving UPI ID and plan fees.' });
    } finally {
      setSavingPlanConfig(false);
    }
  };

  const openNewChapterForm = () => {
    setEditingId(null);
    setChTrack('SEBA');
    setChSubject('');
    setChLevel('Class 10 (HSLC)');
    setChNum(chapters.length + 1);
    setChTitle('');
    setChIsFree(false);
    setChTopicsText('');
    setChOverview('');
    setChFormulasText('');
    setChMistakesText('');
    setChQAs([EMPTY_QA_DRAFT()]);
    setFormOpen(true);
  };

  const openEditChapterForm = (ch: SyllabusChapter) => {
    setEditingId(ch.id);
    setChTrack(ch.track);
    setChSubject(ch.subject);
    setChLevel(ch.classOrLevel);
    setChNum(ch.chapterNumber);
    setChTitle(ch.title);
    setChIsFree(ch.isFreeSample);
    setChTopicsText(ch.topics.map((t) => t.title).join('\n'));
    setChOverview(ch.notes.overview);
    setChFormulasText(ch.notes.formulasAndRules.join('\n'));
    setChMistakesText(ch.notes.commonMistakes.join('\n'));
    setChQAs(ch.qaBank.length > 0 ? ch.qaBank : [EMPTY_QA_DRAFT()]);
    setFormOpen(true);
  };

  const handleSaveChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    const topics = chTopicsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((title, idx) => ({
        id: `top_${Date.now()}_${idx}`,
        title,
        estimatedMinutes: 25,
      }));

    const payload = {
      track: chTrack,
      subject: chSubject.trim(),
      classOrLevel: chLevel.trim() || chTrack,
      chapterNumber: chNum,
      title: chTitle.trim(),
      isFreeSample: chIsFree,
      topics: topics.length > 0 ? topics : [{ id: `top_${Date.now()}`, title: chTitle.trim(), estimatedMinutes: 25 }],
      notes: {
        overview: chOverview.trim(),
        formulasAndRules: chFormulasText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        commonMistakes: chMistakesText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
      },
      qaBank: chQAs
        .filter((q) => q.question.trim() && q.answer.trim())
        .map((q) => ({
          ...q,
          keyPoints: q.keyPoints.filter(Boolean),
        })),
    };

    try {
      const url = editingId ? `/api/admin/chapters/${editingId}` : '/api/admin/chapters';
      const method = editingId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({ type: 'err', text: data.error || 'Could not save chapter.' });
        return;
      }
      setFormOpen(false);
      setStatusMsg({
        type: 'ok',
        text: editingId ? 'Chapter updated across syllabus.' : 'New chapter published to syllabus.',
      });
      await loadAdminData();
      onChaptersChanged();
    } catch {
      setStatusMsg({ type: 'err', text: 'Network error saving chapter.' });
    }
  };

  const handleDeleteChapter = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/chapters/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        setStatusMsg({ type: 'ok', text: 'Chapter removed from syllabus.' });
        await loadAdminData();
        onChaptersChanged();
      }
    } catch {
      setStatusMsg({ type: 'err', text: 'Could not delete chapter.' });
    }
  };

  const handleGenerateCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    try {
      const res = await fetch('/api/admin/unlock-codes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          customCode: ucCustomCode,
          planTier: ucPlan,
          durationDays: ucDays,
          maxUses: ucMaxUses,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({ type: 'err', text: data.error || 'Could not generate unlock code.' });
        return;
      }
      setUcCustomCode('');
      setStatusMsg({ type: 'ok', text: `Generated unlock code: ${data.unlockCode.code}` });
      await loadAdminData();
    } catch {
      setStatusMsg({ type: 'err', text: 'Network error generating unlock code.' });
    }
  };

  const handleDeleteCode = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/unlock-codes/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        await loadAdminData();
      }
    } catch {
      // ignore
    }
  };

  const handleUpdateVoiceConfig = async (patch: {
    enabledLanguages?: Partial<Record<LanguageCode, boolean>>;
    primaryModel?: string;
    voiceGenderDefault?: VoiceGender;
    autoSyncEnabled?: boolean;
  }) => {
    setStatusMsg(null);
    try {
      const res = await fetch('/api/admin/voice/config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setStatusMsg({ type: 'err', text: err.error || 'Could not update voice configuration.' });
        return;
      }
      setStatusMsg({ type: 'ok', text: 'AI Voice & Auto-Sync settings updated.' });
      await fetchVoiceOverview();
    } catch {
      setStatusMsg({ type: 'err', text: 'Network error updating voice configuration.' });
    }
  };

  const handleTriggerSyncNow = async (chapterId?: string) => {
    setSyncingNow(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/admin/voice/sync-now', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          chapterId: chapterId || undefined,
          language: 'as',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatusMsg({ type: 'err', text: data.error || 'Auto-Sync execution failed.' });
        return;
      }
      setStatusMsg({
        type: 'ok',
        text: data.autoSync?.lastSummary || 'Assamese voice & recorded lesson sync completed.',
      });
      await fetchVoiceOverview();
    } catch {
      setStatusMsg({ type: 'err', text: 'Network error running Assamese Auto-Sync.' });
    } finally {
      setSyncingNow(false);
    }
  };

  const handleRunVoiceSampleTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setTestingSample(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/admin/voice/test-sample', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          language: sampleLang,
          text: sampleText,
          voiceGender: selectedGenderDraft,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatusMsg({ type: 'err', text: data.error || 'Voice sample synthesis failed.' });
        await fetchVoiceOverview();
        return;
      }
      setSampleAudioResult({
        audioUrl: data.audioUrl,
        durationSeconds: Number(data.durationSeconds || 0),
        byteSize: Number(data.byteSize || 0),
        voiceModel: String(data.voiceModel || selectedModelDraft),
      });
      setStatusMsg({ type: 'ok', text: `Synthesized ${sampleLang.toUpperCase()} sample WAV successfully.` });
      await fetchVoiceOverview();
    } catch {
      setStatusMsg({ type: 'err', text: 'Network error synthesizing sample voice.' });
    } finally {
      setTestingSample(false);
    }
  };

  const handleRegenerateAsset = async (audioId: string) => {
    setRegeneratingAssetId(audioId);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/admin/voice/regenerate/${encodeURIComponent(audioId)}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatusMsg({ type: 'err', text: data.error || 'Regeneration failed.' });
      } else {
        setStatusMsg({ type: 'ok', text: `Regenerated audio clip ${audioId}.` });
      }
      await fetchVoiceOverview();
    } catch {
      setStatusMsg({ type: 'err', text: 'Network error regenerating audio asset.' });
    } finally {
      setRegeneratingAssetId(null);
    }
  };

  const handleDeleteAsset = async (audioId: string) => {
    try {
      const res = await fetch(`/api/admin/voice/assets/${encodeURIComponent(audioId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        if (playingAssetUrl?.includes(audioId)) setPlayingAssetUrl(null);
        setStatusMsg({ type: 'ok', text: `Deleted audio asset ${audioId}.` });
        await fetchVoiceOverview();
      }
    } catch {
      setStatusMsg({ type: 'err', text: 'Failed to delete audio asset.' });
    }
  };

  const handleClearVoiceErrors = async () => {
    try {
      const res = await fetch('/api/admin/voice/errors', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        setStatusMsg({ type: 'ok', text: 'Cleared voice engine error logs.' });
        await fetchVoiceOverview();
      }
    } catch {
      setStatusMsg({ type: 'err', text: 'Failed to clear voice error logs.' });
    }
  };

  const filteredChapters =
    chapterFilterTrack === 'ALL'
      ? chapters
      : chapters.filter((c) => c.track === chapterFilterTrack);

  // Derived AI Data Studio selector lists
  const dsClassOptions = useMemo(() => {
    const base = TRACK_CLASSES_AND_STAGES[dsTrack] || [];
    if (dsVocationalOnly && (dsTrack === 'SEBA' || dsTrack === 'CBSE')) {
      return base.filter((cls) => ['IX', 'X', 'XI', 'XII'].includes(cls.id));
    }
    return base;
  }, [dsTrack, dsVocationalOnly]);

  const dsSubjectOptions = useMemo(() => {
    const all = getSubjectsForTrackAndClass(dsTrack, dsClassId);
    if (dsVocationalOnly) {
      const voc = all.filter((s) => s.isVocational);
      if (voc.length > 0) return voc;
    }
    return all;
  }, [dsTrack, dsClassId, dsVocationalOnly]);

  const dsActiveSubject = useMemo(
    () => dsSubjectOptions.find((s) => s.id === dsSubjectId) || dsSubjectOptions[0],
    [dsSubjectOptions, dsSubjectId]
  );

  const dsChapterOptions = useMemo(() => {
    if (!dsActiveSubject) return [];
    const baseIndex = getDefaultSyllabusIndex(dsTrack, dsClassId, dsActiveSubject);
    const matchingCustom = chapters
      .filter(
        (c) =>
          c.track === dsTrack &&
          c.subject.toLowerCase() === dsActiveSubject.name.toLowerCase() &&
          !baseIndex.some((b) => b.id === c.id)
      )
      .map((c) => ({
        id: c.id,
        chapterNumber: c.chapterNumber,
        title: c.title,
        briefOverview: c.notes.overview,
        subtopics: c.topics.map((t) => t.title),
        isFreeSample: c.isFreeSample,
      }));
    return [...baseIndex, ...matchingCustom];
  }, [dsTrack, dsClassId, dsActiveSubject, chapters]);

  const dsEffectiveChapter = useMemo(() => {
    const found = dsChapterOptions.find((c) => c.id === dsChapterId) || dsChapterOptions[0];
    const effectiveId = dsCustomChapterId.trim() || found?.id || `${dsTrack.toLowerCase()}-${dsClassId.toLowerCase()}-custom`;
    const effectiveTitle = dsCustomTitle.trim() || found?.title || 'Untitled Chapter';
    return {
      id: effectiveId,
      title: effectiveTitle,
      briefOverview: found?.briefOverview || '',
      subtopics: found?.subtopics || [effectiveTitle],
    };
  }, [dsChapterOptions, dsChapterId, dsCustomChapterId, dsCustomTitle, dsTrack, dsClassId]);

  const dsActiveClassLabel = useMemo(
    () => dsClassOptions.find((c) => c.id === dsClassId)?.label || dsClassId,
    [dsClassOptions, dsClassId]
  );

  // Sync Data Studio cascading dropdown selections safely
  useEffect(() => {
    if (dsClassOptions.length > 0 && !dsClassOptions.some((c) => c.id === dsClassId)) {
      setDsClassId(dsClassOptions[0].id);
    }
  }, [dsClassOptions, dsClassId]);

  useEffect(() => {
    if (dsSubjectOptions.length > 0 && !dsSubjectOptions.some((s) => s.id === dsSubjectId)) {
      setDsSubjectId(dsSubjectOptions[0].id);
    }
  }, [dsSubjectOptions, dsSubjectId]);

  useEffect(() => {
    if (dsChapterOptions.length > 0 && !dsChapterOptions.some((c) => c.id === dsChapterId)) {
      setDsChapterId(dsChapterOptions[0].id);
    }
  }, [dsChapterOptions, dsChapterId]);

  const loadDataStudioLesson = useCallback(async () => {
    if (!dsEffectiveChapter.id || !dsActiveSubject) return;
    setDsLoadingLesson(true);
    setDsJsonError(null);
    try {
      const res = await fetch(
        `/api/admin/data-studio/lesson?chapterId=${encodeURIComponent(
          dsEffectiveChapter.id
        )}&language=${encodeURIComponent(dsLanguage)}`,
        { headers: { Authorization: `Bearer ${authToken}` } }
      );
      let loaded: AITeachingLesson | null = null;
      if (res.ok) {
        const data = await res.json();
        if (data.lesson) {
          loaded = data.lesson as AITeachingLesson;
          setDsLessonSource('server');
        }
      }
      if (!loaded) {
        loaded = buildLocalFallbackTeachingLesson({
          chapterId: dsEffectiveChapter.id,
          chapterTitle: dsEffectiveChapter.title,
          briefOverview: dsEffectiveChapter.briefOverview,
          subtopics: dsEffectiveChapter.subtopics,
          track: dsTrack,
          classLabel: dsActiveClassLabel,
          subjectName: dsActiveSubject.name,
          language: dsLanguage,
        });
        setDsLessonSource('template');
      }
      setDsLessonDraft(loaded);
      setDsRawJson(JSON.stringify(loaded, null, 2));
    } catch {
      const fallback = buildLocalFallbackTeachingLesson({
        chapterId: dsEffectiveChapter.id,
        chapterTitle: dsEffectiveChapter.title,
        briefOverview: dsEffectiveChapter.briefOverview,
        subtopics: dsEffectiveChapter.subtopics,
        track: dsTrack,
        classLabel: dsActiveClassLabel,
        subjectName: dsActiveSubject.name,
        language: dsLanguage,
      });
      setDsLessonSource('template');
      setDsLessonDraft(fallback);
      setDsRawJson(JSON.stringify(fallback, null, 2));
    } finally {
      setDsLoadingLesson(false);
    }
  }, [
    authToken,
    dsEffectiveChapter.id,
    dsEffectiveChapter.title,
    dsEffectiveChapter.briefOverview,
    dsEffectiveChapter.subtopics,
    dsLanguage,
    dsTrack,
    dsActiveClassLabel,
    dsActiveSubject,
  ]);

  useEffect(() => {
    if (tab === 'datastudio') {
      void loadDataStudioLesson();
    }
  }, [tab, loadDataStudioLesson]);

  const handleDataStudioAiRun = async (mode: 'generate' | 'expand' | 'rewrite') => {
    if (!dsActiveSubject || !dsEffectiveChapter.id) return;
    setDsAiGenerating(true);
    setStatusMsg(null);
    setDsJsonError(null);
    try {
      let currentDraftObj = dsLessonDraft;
      if (dsEditorView === 'json' && dsRawJson.trim()) {
        try {
          currentDraftObj = JSON.parse(dsRawJson) as AITeachingLesson;
        } catch {
          // use last parsed draft
        }
      }
      const res = await fetch('/api/admin/data-studio/ai-generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          track: dsTrack,
          classLabel: dsActiveClassLabel,
          subjectName: dsActiveSubject.name,
          chapterId: dsEffectiveChapter.id,
          chapterTitle: dsEffectiveChapter.title,
          subtopics: dsEffectiveChapter.subtopics,
          language: dsLanguage,
          mode,
          instruction: dsPrompt,
          currentLessonJson: currentDraftObj,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.draftLesson) {
        setStatusMsg({ type: 'err', text: data.error || 'AI Data Studio generation failed.' });
        return;
      }
      const nextLesson = data.draftLesson as AITeachingLesson;
      setDsLessonDraft(nextLesson);
      setDsRawJson(JSON.stringify(nextLesson, null, 2));
      setStatusMsg({
        type: 'ok',
        text: `AI ${mode.toUpperCase()} completed for "${nextLesson.chapterTitle}" (${dsLanguage.toUpperCase()}). Review and click Save & Publish.`,
      });
    } catch {
      setStatusMsg({ type: 'err', text: 'Network error running AI Data Studio generation.' });
    } finally {
      setDsAiGenerating(false);
    }
  };

  const handleApplyRawJsonToPreview = (): AITeachingLesson | null => {
    try {
      const parsed = JSON.parse(dsRawJson) as AITeachingLesson;
      setDsJsonError(null);
      setDsLessonDraft(parsed);
      return parsed;
    } catch (err) {
      setDsJsonError(err instanceof Error ? err.message : 'Invalid JSON syntax');
      return null;
    }
  };

  const handleSaveDataStudioLesson = async () => {
    let payloadLesson = dsLessonDraft;
    if (dsEditorView === 'json') {
      const parsed = handleApplyRawJsonToPreview();
      if (!parsed) {
        setStatusMsg({ type: 'err', text: 'Fix invalid JSON syntax before saving.' });
        return;
      }
      payloadLesson = parsed;
    }
    if (!payloadLesson || !dsEffectiveChapter.id) return;

    setDsSavingLesson(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/admin/data-studio/save', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          chapterId: dsEffectiveChapter.id,
          language: dsLanguage,
          lesson: {
            ...payloadLesson,
            chapterId: dsEffectiveChapter.id,
            chapterTitle: payloadLesson.chapterTitle || dsEffectiveChapter.title,
            track: dsTrack,
            classLabel: payloadLesson.classLabel || dsActiveClassLabel,
            subject: payloadLesson.subject || dsActiveSubject?.name || 'Subject',
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatusMsg({ type: 'err', text: data.error || 'Failed to save lesson.' });
        return;
      }
      const saved = data.lesson as AITeachingLesson;
      setDsLessonDraft(saved);
      setDsRawJson(JSON.stringify(saved, null, 2));
      setDsLessonSource('server');
      setStatusMsg({
        type: 'ok',
        text: `Saved & published lesson (${data.savedKey}). Live across classroom, slideshow & PDF export.`,
      });
      await fetchDataStudioCatalog();
      onChaptersChanged();
    } catch {
      setStatusMsg({ type: 'err', text: 'Network error saving lesson.' });
    } finally {
      setDsSavingLesson(false);
    }
  };

  const handleResetDataStudioLesson = async () => {
    if (!dsEffectiveChapter.id) return;
    setStatusMsg(null);
    try {
      const res = await fetch('/api/admin/data-studio/reset', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ chapterId: dsEffectiveChapter.id, language: dsLanguage }),
      });
      if (res.ok) {
        setStatusMsg({
          type: 'ok',
          text: `Reset ${dsEffectiveChapter.id} (${dsLanguage.toUpperCase()}) back to default syllabus template.`,
        });
        await fetchDataStudioCatalog();
        await loadDataStudioLesson();
        onChaptersChanged();
      }
    } catch {
      setStatusMsg({ type: 'err', text: 'Failed to reset chapter override.' });
    }
  };

  const handleExportDataStudioJson = () => {
    const content = dsRawJson || JSON.stringify(dsLessonDraft || {}, null, 2);
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `amar-sapon-${dsEffectiveChapter.id}-${dsLanguage}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportDataStudioPayload = async (rawText: string) => {
    setStatusMsg(null);
    try {
      const parsed = JSON.parse(rawText);
      const res = await fetch('/api/admin/data-studio/import', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ payload: parsed, defaultLanguage: dsLanguage }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatusMsg({ type: 'err', text: data.error || 'Import failed.' });
        return;
      }
      setDsImportModalOpen(false);
      setDsImportText('');
      setStatusMsg({
        type: 'ok',
        text: `Imported ${data.importedCount} lesson(s): ${(data.keys || []).slice(0, 3).join(', ')}`,
      });
      await fetchDataStudioCatalog();
      await loadDataStudioLesson();
      onChaptersChanged();
    } catch {
      setStatusMsg({ type: 'err', text: 'Invalid JSON file or text provided for import.' });
    }
  };

  const handleGenerateCodePrompt = () => {
    const areaMeta =
      CODE_ASSISTANT_AREAS.find((a) => a.id === caAreaId) || CODE_ASSISTANT_AREAS[0];
    const reqText = caDescription.trim() || 'Implement requested feature enhancement safely.';
    const titleLine = caSummary.trim() || `${areaMeta.id} Update`;

    const promptText = [
      `# আমাৰ সপোন (Amar Sapon) Engineering Change Specification`,
      `## Change Summary: ${titleLine}`,
      `## Target Module: ${areaMeta.id}`,
      `## Primary Files: ${areaMeta.files}`,
      `## Architecture Focus: ${areaMeta.notes}`,
      ``,
      `### Requested Change (Admin Brief):`,
      reqText,
      ``,
      `### Mandatory App Invariants (DO NOT BREAK):`,
      `1. Brand & Aesthetic: Keep "আমাৰ সপোন" title/logo, subtle AssamMapBackdrop, and PDF "আমাৰ সপোন" watermark on every exported page.`,
      `2. Languages: Assamese ("as") is ALWAYS default. Instant switching ONLY across as, hi, bn, en (NO Bodo). Grammar retains English, Assamese, Bangla, Hindi.`,
      `3. Classroom UI: Deliver classes via Voice-Narrated Video Slideshow + Whiteboard + Captions (NO Sir/Ma'am teacher avatar/character). Keep src/recorded-video/ and src/live-video/ modular.`,
      `4. Pedagogical Rules: Synonyms & Antonyms strictly ONLY for Assamese & English subjects; Math chapters must include structured mathSteps (Given, Formula, Step-by-Step, Units, Final Answer); every Q&A includes self-guided answerLogic.`,
      `5. Security & Monetization: Enforce requireAdmin / ADMIN_PASSCODE on all admin endpoints, preserve 403 Pro subscription gating, AdSense placements, no hardcoded secrets, and no window.alert/window.open.`,
      ``,
      `### Verification Checklist:`,
      `- Run compile_applet + lint_applet cleanly with 0 TypeScript or ESLint errors.`,
      `- Verify modified UI & API routes via HTTP checks before finishing.`,
    ].join('\n');

    setCaGeneratedPrompt(promptText);
    if (!caSummary.trim()) {
      setCaSummary(titleLine);
    }
  };

  const handleSavePatchLog = async () => {
    const promptToSave = caGeneratedPrompt.trim();
    const summaryToSave = caSummary.trim() || `${caAreaId} Change Note`;
    if (!promptToSave) {
      setStatusMsg({ type: 'err', text: 'Generate a context-aware prompt before saving to the Patch Log.' });
      return;
    }
    setCaSavingLog(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/admin/code-assistant/logs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          targetArea: caAreaId,
          summary: summaryToSave,
          generatedPrompt: promptToSave,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatusMsg({ type: 'err', text: data.error || 'Could not save patch note.' });
        return;
      }
      setCaLogs(Array.isArray(data.logs) ? (data.logs as AdminPatchLogEntry[]) : []);
      setStatusMsg({ type: 'ok', text: `Saved "${summaryToSave}" to persistent Patch Change Log.` });
    } catch {
      setStatusMsg({ type: 'err', text: 'Network error saving patch log.' });
    } finally {
      setCaSavingLog(false);
    }
  };

  const handleDeletePatchLog = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/code-assistant/logs/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        setCaLogs((prev) => prev.filter((l) => l.id !== id));
      }
    } catch {
      // ignore
    }
  };

  const handleDownloadPatchMarkdown = () => {
    const lines = [
      '# আমাৰ সপোন (Amar Sapon) — Admin Patch Notes & AI Prompts',
      `Exported: ${new Date().toISOString()}`,
      '',
    ];
    if (caGeneratedPrompt.trim()) {
      lines.push('## Active Draft Specification', caGeneratedPrompt.trim(), '', '---', '');
    }
    for (const log of caLogs) {
      lines.push(
        `## ${log.summary}`,
        `- Area: ${log.targetArea}`,
        `- Created: ${log.createdAt}${log.createdByEmail ? ` (${log.createdByEmail})` : ''}`,
        '',
        '```markdown',
        log.generatedPrompt,
        '```',
        ''
      );
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `amar-sapon-patch-notes-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end dark:border-slate-800">
        <div>
          <p className="text-xs font-semibold text-[#1E3A8A] dark:text-blue-400">
            Protected Operations Console · SEBA • CBSE • JEE • NEET • UPSC • APSC • Govt Jobs
          </p>
          <h1 className="mt-1 flex flex-wrap items-baseline gap-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            <span className="brand-wordmark text-2xl font-extrabold sm:text-3xl">আমাৰ সপোন</span>
            <span>(Amar Sapon) Admin Dashboard</span>
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Manage syllabus chapters, verify QR/UTR payments, issue unlock codes, and monitor platform growth.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          {(
            [
              ['analytics', 'Analytics'],
              ['payments', `Payments (${analytics.pendingPayments})`],
              ['syllabus', 'Syllabus Manager'],
              ['blog', 'Blog / Articles'],
              ['codes', 'Unlock Codes'],
              ['voice', 'AI Voice & Auto-Sync'],
              ['datastudio', 'AI Data Studio'],
              ['codeassistant', 'AI Code Assistant'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setTab(key);
                if (key === 'voice') {
                  void fetchVoiceOverview();
                } else if (key === 'datastudio') {
                  void fetchDataStudioCatalog();
                } else if (key === 'codeassistant') {
                  void fetchPatchLogs();
                } else if (key === 'blog') {
                  void fetchBlogPosts();
                }
              }}
              className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                tab === key
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {statusMsg && (
        <div
          className={`mb-6 flex items-center justify-between rounded-lg border px-4 py-3 text-xs ${
            statusMsg.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200'
              : 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200'
          }`}
        >
          <span>{statusMsg.text}</span>
          <button type="button" onClick={() => setStatusMsg(null)} aria-label="Dismiss message">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Always-visible 4-card KPI overview strip */}
      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ['Registered Students', analytics.totalUsers, 'All student accounts'],
          ['Active Paid Subscribers', analytics.activeSubscribers, 'Ad-free & full access'],
          ['Pending QR Payments', analytics.pendingPayments, 'Awaiting UTR verification'],
          [
            'Syllabus Content',
            `${analytics.totalChapters} / ${analytics.totalQAs}`,
            'Chapters / 2-3-4M Q&As',
          ],
        ].map(([label, val, sub]) => (
          <div
            key={String(label)}
            className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
            <p className="tabular-nums mt-2 text-2xl font-bold text-slate-900 dark:text-white">
              {loading ? '—' : val}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{sub}</p>
          </div>
        ))}
      </div>

      {/* TAB 1: ANALYTICS BREAKDOWN */}
      {tab === 'analytics' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Curriculum Distribution by Exam Track
          </h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5 pr-4">Track</th>
                  <th className="py-2.5 px-4">Total Chapters</th>
                  <th className="py-2.5 px-4">Free Samples</th>
                  <th className="py-2.5 px-4">Paid Modules</th>
                  <th className="py-2.5 pl-4 text-right">Total Q&amp;As</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm dark:divide-slate-800">
                {(['SEBA', 'CBSE', 'JEE', 'NEET', 'UPSC', 'APSC', 'GOVT_JOBS'] as ExamTrack[]).map((tr) => {
                  const list = chapters.filter((c) => c.track === tr);
                  const freeCount = list.filter((c) => c.isFreeSample).length;
                  const qaCount = list.reduce((a, c) => a + c.qaBank.length, 0);
                  return (
                    <tr key={tr}>
                      <td className="py-3 pr-4 font-semibold text-slate-900 dark:text-white">
                        {TRACK_META[tr].shortLabel}
                      </td>
                      <td className="tabular-nums py-3 px-4 text-slate-600 dark:text-slate-300">
                        {list.length}
                      </td>
                      <td className="tabular-nums py-3 px-4 text-emerald-700 dark:text-emerald-400">
                        {freeCount}
                      </td>
                      <td className="tabular-nums py-3 px-4 text-indigo-800 dark:text-indigo-300">
                        {list.length - freeCount}
                      </td>
                      <td className="tabular-nums py-3 pl-4 text-right font-medium text-slate-900 dark:text-white">
                        {qaCount}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: UPI & PLAN SETTINGS + PAYMENT VERIFICATION QUEUE */}
      {tab === 'payments' && (
        <div className="space-y-6">
          <form
            onSubmit={handleSavePaymentConfig}
            className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  UPI ID &amp; Subscription Plan Fees
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Changes apply immediately to the student QR code, Copy UPI ID button, and all 4 subscription cards.
                </p>
              </div>
              <button
                type="submit"
                disabled={savingPlanConfig}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-indigo-900 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-60 dark:bg-indigo-600"
              >
                {savingPlanConfig ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                <span>{savingPlanConfig ? 'Saving...' : 'Save UPI & Plan Fees'}</span>
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Active Merchant / Receiving UPI ID
                </label>
                <input
                  type="text"
                  required
                  value={paymentConfigDraft.upiId}
                  onChange={(e) =>
                    setPaymentConfigDraft((prev) => ({ ...prev, upiId: e.target.value }))
                  }
                  placeholder="e.g. 8638715012@ptsbi or yourname@okicici"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-indigo-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Payee Display Name (shown in UPI apps)
                </label>
                <input
                  type="text"
                  required
                  value={paymentConfigDraft.payeeName}
                  onChange={(e) =>
                    setPaymentConfigDraft((prev) => ({ ...prev, payeeName: e.target.value }))
                  }
                  placeholder="Amar Sapon"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              {PAID_TIER_ORDER.map((tier) => {
                const plan = paymentConfigDraft.plans[tier];
                return (
                  <div
                    key={tier}
                    className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wide text-indigo-800 dark:text-indigo-300">
                        {plan.shortLabel}
                      </span>
                      <span className="tabular-nums text-xs font-medium text-slate-500 dark:text-slate-400">
                        {plan.durationLabel}
                      </span>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                        Plan Name
                      </label>
                      <input
                        type="text"
                        required
                        value={plan.name}
                        onChange={(e) =>
                          setPaymentConfigDraft((prev) => ({
                            ...prev,
                            plans: {
                              ...prev.plans,
                              [tier]: { ...prev.plans[tier], name: e.target.value },
                            },
                          }))
                        }
                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                          Fee (₹ INR)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={99999}
                          required
                          value={plan.priceInr}
                          onChange={(e) =>
                            setPaymentConfigDraft((prev) => ({
                              ...prev,
                              plans: {
                                ...prev.plans,
                                [tier]: {
                                  ...prev.plans[tier],
                                  priceInr: Number(e.target.value) || 0,
                                },
                              },
                            }))
                          }
                          className="tabular-nums w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                          Days
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={730}
                          required
                          value={plan.durationDays}
                          onChange={(e) =>
                            setPaymentConfigDraft((prev) => ({
                              ...prev,
                              plans: {
                                ...prev.plans,
                                [tier]: {
                                  ...prev.plans[tier],
                                  durationDays: Number(e.target.value) || 1,
                                },
                              },
                            }))
                          }
                          className="tabular-nums w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                        Savings / Value Tag
                      </label>
                      <input
                        type="text"
                        value={plan.savingsTag}
                        onChange={(e) =>
                          setPaymentConfigDraft((prev) => ({
                            ...prev,
                            plans: {
                              ...prev.plans,
                              [tier]: { ...prev.plans[tier], savingsTag: e.target.value },
                            },
                          }))
                        }
                        placeholder="e.g. Save 25%"
                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                QR Code / UTR Payment Verification Queue
              </h2>
              <span className="tabular-nums text-xs text-slate-500 dark:text-slate-400">
                {payments.length} total submissions
              </span>
            </div>

            {payments.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                No payment requests submitted yet. Student QR/UTR requests will appear here for verification.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {payments.map((pay) => (
                  <div
                    key={pay.id}
                    className="flex flex-col justify-between gap-4 py-4 first:pt-0 last:pb-0 md:flex-row md:items-center"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span
                          className={`font-semibold uppercase ${
                            pay.status === 'approved'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : pay.status === 'rejected'
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {pay.status}
                        </span>
                        <span>·</span>
                        <span className="tabular-nums">
                          {formatPlanDisplayName(pay.planTier, paymentConfigDraft)} (₹{pay.amountInr})
                        </span>
                        <span>·</span>
                        <span>{pay.track}</span>
                        <span>·</span>
                        <span className="tabular-nums">
                          {new Date(pay.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {pay.userName} ({pay.userEmail})
                      </p>
                      <p className="font-mono text-xs text-slate-700 dark:text-slate-300">
                        UTR / Txn ID: <strong>{pay.utrNumber}</strong>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {pay.screenshotDataUrl && (
                        <button
                          type="button"
                          onClick={() => setPreviewScreenshot(pay.screenshotDataUrl || null)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>View Screenshot</span>
                        </button>
                      )}

                      {pay.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleReviewPayment(pay.id, 'approve')}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-600"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Approve</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleReviewPayment(pay.id, 'reject')}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 px-3.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-400 dark:hover:bg-rose-950/50"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            <span>Reject</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: CONTENT & SYLLABUS MANAGER */}
      {tab === 'syllabus' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              {(['ALL', 'SEBA', 'CBSE', 'JEE', 'NEET', 'UPSC', 'APSC', 'GOVT_JOBS'] as const).map((tr) => (
                <button
                  key={tr}
                  type="button"
                  onClick={() => setChapterFilterTrack(tr)}
                  className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium ${
                    chapterFilterTrack === tr
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {tr === 'ALL' ? 'All Tracks' : TRACK_META[tr].shortLabel}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={openNewChapterForm}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-900 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800 dark:bg-indigo-600"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Chapter / Module</span>
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                  <th className="px-4 py-3">Track &amp; Subject</th>
                  <th className="px-4 py-3">Chapter Title</th>
                  <th className="px-4 py-3">Access Level</th>
                  <th className="px-4 py-3">Q&amp;As</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm dark:divide-slate-800">
                {filteredChapters.map((chap) => (
                  <tr key={chap.id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {TRACK_META[chap.track].shortLabel}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{chap.subject}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900 dark:text-white">
                        Ch. {chap.chapterNumber}: {chap.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {chap.topics.length} topics
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`text-xs font-semibold ${
                          chap.isFreeSample
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {chap.isFreeSample ? 'Free Sample' : 'Paid'}
                      </span>
                    </td>
                    <td className="tabular-nums px-4 py-3 text-slate-600 dark:text-slate-300">
                      {chap.qaBank.length}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditChapterForm(chap)}
                          aria-label="Edit chapter"
                          className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteChapter(chap.id)}
                          aria-label="Delete chapter"
                          className="rounded-md border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: UNLOCK CODE GENERATOR */}
      {tab === 'codes' && (
        <div className="grid gap-8 lg:grid-cols-12">
          <form
            onSubmit={handleGenerateCode}
            className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-indigo-800 dark:text-indigo-400" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Generate Unlock Code
              </h2>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Custom Code (leave blank to auto-generate)
              </label>
              <input
                type="text"
                value={ucCustomCode}
                onChange={(e) => setUcCustomCode(e.target.value.toUpperCase())}
                placeholder="e.g. SEBA2026PRO"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-indigo-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Subscription Plan
              </label>
              <select
                value={ucPlan}
                onChange={(e) => {
                  const nextTier = e.target.value as PaidSubscriptionTier;
                  setUcPlan(nextTier);
                  setUcDays(paymentConfigDraft.plans[nextTier]?.durationDays || 30);
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {PAID_TIER_ORDER.map((tier) => {
                  const plan = paymentConfigDraft.plans[tier];
                  return (
                    <option key={tier} value={tier}>
                      {plan.shortLabel} — {plan.name} (₹{plan.priceInr} / {plan.durationDays}d)
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Duration (Days)
                </label>
                <input
                  type="number"
                  min={1}
                  max={730}
                  value={ucDays}
                  onChange={(e) => setUcDays(Number(e.target.value))}
                  className="tabular-nums w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Max Uses (1 = One-Time)
                </label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={ucMaxUses}
                  onChange={(e) => setUcMaxUses(Number(e.target.value))}
                  className="tabular-nums w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full rounded-lg bg-indigo-900 py-2.5 text-xs font-semibold text-white hover:bg-indigo-800 dark:bg-indigo-600"
            >
              Create Unlock Code
            </button>
          </form>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white p-6 lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-4 text-base font-bold text-slate-900 dark:text-white">
              Issued Unlock Codes ({unlockCodes.length})
            </h3>
            {unlockCodes.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No unlock codes issued yet. Generate one on the left for instant student activation.
              </p>
            ) : (
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="py-2 pr-3">Code</th>
                    <th className="py-2 px-3">Plan &amp; Duration</th>
                    <th className="py-2 px-3">Usage</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 pl-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {unlockCodes.map((uc) => (
                    <tr key={uc.id}>
                      <td className="py-3 pr-3 font-mono font-semibold text-slate-900 dark:text-white">
                        {uc.code}
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-300">
                        {formatPlanDisplayName(uc.planTier, paymentConfigDraft)} ·{' '}
                        <span className="tabular-nums">{uc.durationDays}d</span>
                      </td>
                      <td className="tabular-nums py-3 px-3 text-xs text-slate-600 dark:text-slate-300">
                        {uc.usedCount}/{uc.maxUses}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`text-xs font-semibold ${
                            uc.isActive && uc.usedCount < uc.maxUses
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {uc.isActive && uc.usedCount < uc.maxUses ? 'Active' : 'Used'}
                        </span>
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void navigator.clipboard?.writeText(uc.code)}
                            title="Copy code"
                            className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteCode(uc.id)}
                            title="Revoke code"
                            className="rounded border border-rose-200 p-1 text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: AI VOICE ENGINE & 1-HOUR ASSAMESE AUTO-SYNC */}
      {tab === 'voice' && (
        <div className="space-y-6">
          {/* 1-Hour Assamese Auto-Sync Scheduler Card */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-[#0D9488] dark:text-teal-400">
                  <Clock className="h-4 w-4" />
                  <span>Scheduled Every-1-Hour Assamese Pre-Generation Engine</span>
                </div>
                <h2 className="mt-1 text-base font-bold text-slate-900 dark:text-white">
                  Auto-Sync: Assamese Voice &amp; Recorded Video Class
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Automatically pre-generates Assamese lessons and WAV narration clips every 60 minutes so Recorded Video Classes play instantaneously.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void handleUpdateVoiceConfig({
                      autoSyncEnabled: !(voiceOverview?.config.autoSyncEnabled ?? true),
                    })
                  }
                  className={`whitespace-nowrap shrink-0 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                    voiceOverview?.config.autoSyncEnabled
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200'
                      : 'border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  {voiceOverview?.config.autoSyncEnabled
                    ? 'Scheduler Active (Pause)'
                    : 'Scheduler Paused (Resume)'}
                </button>
                <button
                  type="button"
                  disabled={syncingNow}
                  onClick={() => void handleTriggerSyncNow()}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#1E3A8A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50 dark:bg-blue-600"
                >
                  {syncingNow ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" />
                  )}
                  <span>{syncingNow ? 'Generating Now...' : 'Generate Now'}</span>
                </button>
              </div>
            </div>

            {voiceOverview && (
              <div className="mt-4 grid gap-3 sm:grid-cols-4">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Scheduler Status
                  </p>
                  <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                    {voiceOverview.autoSync.isRunning
                      ? 'Syncing...'
                      : voiceOverview.autoSync.enabled
                        ? 'Every 1 Hour'
                        : 'Paused'}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Next Scheduled Run
                  </p>
                  <p className="tabular-nums mt-1 text-sm font-bold text-slate-900 dark:text-white">
                    {voiceOverview.autoSync.enabled
                      ? formatSyncCountdown(voiceOverview.autoSync.nextRunAt, clockNowMs)
                      : 'Paused'}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Last Run Completed
                  </p>
                  <p className="tabular-nums mt-1 text-sm font-bold text-slate-900 dark:text-white">
                    {voiceOverview.autoSync.lastRunAt
                      ? new Date(voiceOverview.autoSync.lastRunAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : 'Not run yet'}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Lessons / Audio Synced
                  </p>
                  <p className="tabular-nums mt-1 text-sm font-bold text-slate-900 dark:text-white">
                    {voiceOverview.autoSync.generatedLessonsCount} /{' '}
                    {voiceOverview.autoSync.generatedAudioClipsCount} clips
                  </p>
                </div>
              </div>
            )}

            {/* Specific Chapter Pre-Generation Trigger */}
            {chapters.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                <label
                  htmlFor="admin-sync-chapter-select"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Pre-generate specific Assamese chapter:
                </label>
                <select
                  id="admin-sync-chapter-select"
                  value={selectedSyncChapterId}
                  onChange={(e) => setSelectedSyncChapterId(e.target.value)}
                  className="min-w-[220px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {chapters.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      [{ch.track}] {ch.subject} — Ch {ch.chapterNumber}: {ch.title}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={syncingNow || !selectedSyncChapterId}
                  onClick={() => void handleTriggerSyncNow(selectedSyncChapterId)}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-900 hover:bg-teal-100 disabled:opacity-50 dark:border-teal-800 dark:bg-teal-950/40 dark:text-teal-200"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>Pre-generate Chapter</span>
                </button>
              </div>
            )}

            {voiceOverview && voiceOverview.autoSync.recentChapters.length > 0 && (
              <div className="mt-4 space-y-1.5">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Recently Synced Recorded Video Chapters
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {voiceOverview.autoSync.recentChapters.slice(0, 6).map((rc) => (
                    <div
                      key={`${rc.chapterId}-${rc.language}`}
                      className="flex items-center justify-between rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950/70"
                    >
                      <div className="min-w-0 pr-2">
                        <p className="truncate font-semibold text-slate-900 dark:text-white">
                          {rc.title}
                        </p>
                        <p className="tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                          {rc.audioClipsReady} clips · {formatDurationSec(rc.totalDurationSeconds)}
                        </p>
                      </div>
                      <span className="shrink-0 rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                        Ready
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Language Toggles + TTS Provider / Model Settings */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Supported Voice Languages &amp; Browser Readiness
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Enable or disable specific languages without silent cross-language substitution.
              </p>

              <div className="mt-4 space-y-2.5">
                {(voiceOverview?.languages || []).map((lang) => {
                  const browserCheck = browserVoiceChecks[lang.code];
                  return (
                    <div
                      key={lang.code}
                      className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/60"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          {lang.nativeName} · <span className="font-mono text-[11px]">{lang.bcp47}</span>
                        </p>
                        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {browserCheck?.statusNote || 'AI TTS Engine supported'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          void handleUpdateVoiceConfig({
                            enabledLanguages: {
                              [lang.code]: !lang.enabled,
                            },
                          })
                        }
                        className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                          lang.enabled
                            ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                            : 'border border-slate-300 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                        }`}
                      >
                        {lang.enabled ? 'Enabled' : 'Disabled'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                TTS Model Configuration &amp; Live Sample Tester
              </h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Primary Gemini TTS Model
                  </label>
                  <select
                    value={selectedModelDraft}
                    onChange={(e) => setSelectedModelDraft(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    {ADMIN_TTS_MODELS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Default Educator Voice
                  </label>
                  <select
                    value={selectedGenderDraft}
                    onChange={(e) => setSelectedGenderDraft(e.target.value as VoiceGender)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value="female">Female (Standard Warm Narrator)</option>
                    <option value="male">Male (Standard Clear Narrator)</option>
                  </select>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  void handleUpdateVoiceConfig({
                    primaryModel: selectedModelDraft,
                    voiceGenderDefault: selectedGenderDraft,
                  })
                }
                className="mt-3 rounded-lg bg-[#1E3A8A] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] dark:bg-blue-600"
              >
                Save Voice Model Settings
              </button>

              {/* Live Sample Tester */}
              <form
                onSubmit={handleRunVoiceSampleTest}
                className="mt-5 space-y-2.5 border-t border-slate-100 pt-4 dark:border-slate-800"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Live Backend Voice Sample Tester
                  </span>
                  <select
                    aria-label="Sample voice language"
                    value={sampleLang}
                    onChange={(e) => {
                      const next = e.target.value as LanguageCode;
                      setSampleLang(next);
                      const defaults: Record<LanguageCode, string> = {
                        as: 'নমস্কাৰ ছাত্ৰ-ছাত্ৰীসকল, আমাৰ সপোন ডিজিটেল শ্ৰেণীকোঠালৈ স্বাগতম।',
                        bn: 'নমস্কার ছাত্র-ছাত্রীরা, আমার স্বপন ডিজিটাল শ্রেণিকক্ষে স্বাগতম।',
                        hi: 'नमस्कार विद्यार्थियों, आमार सपोन डिजिटल कक्षा में आपका स्वागत है।',
                        en: 'Hello students, welcome to the Amar Sapon digital classroom.',
                      };
                      setSampleText(defaults[next]);
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value="as">অসমীয়া (Assamese)</option>
                    <option value="bn">বাংলা (Bengali)</option>
                    <option value="hi">हिन्दी (Hindi)</option>
                    <option value="en">English (India)</option>
                  </select>
                </div>
                <textarea
                  rows={2}
                  value={sampleText}
                  onChange={(e) => setSampleText(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="submit"
                    disabled={testingSample}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#0D9488] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
                  >
                    {testingSample ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                    <span>{testingSample ? 'Synthesizing...' : 'Synthesize & Play Sample'}</span>
                  </button>
                  {sampleAudioResult && (
                    <span className="tabular-nums text-[11px] text-slate-600 dark:text-slate-300">
                      {sampleAudioResult.durationSeconds}s ·{' '}
                      {(sampleAudioResult.byteSize / 1024).toFixed(1)} KB ·{' '}
                      {sampleAudioResult.voiceModel}
                    </span>
                  )}
                </div>
                {sampleAudioResult && (
                  <audio
                    controls
                    autoPlay
                    src={sampleAudioResult.audioUrl}
                    className="mt-2 h-9 w-full"
                  />
                )}
              </form>
            </div>
          </div>

          {/* API Usage / Cost Analytics & Storage Metrics */}
          {voiceOverview && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Stored Audio Files
                </p>
                <p className="tabular-nums mt-1.5 text-xl font-bold text-slate-900 dark:text-white">
                  {voiceOverview.storage.totalFiles} WAVs
                </p>
                <p className="tabular-nums mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {(voiceOverview.storage.totalBytes / (1024 * 1024)).toFixed(2)} MB ·{' '}
                  {formatDurationSec(voiceOverview.storage.totalDurationSeconds)} total
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  TTS Requests / Cache Hits
                </p>
                <p className="tabular-nums mt-1.5 text-xl font-bold text-slate-900 dark:text-white">
                  {voiceOverview.usage.totalTtsRequests} / {voiceOverview.usage.cacheHits}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Reuse saves repeat API billing
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Synthesized Characters
                </p>
                <p className="tabular-nums mt-1.5 text-xl font-bold text-slate-900 dark:text-white">
                  {voiceOverview.usage.totalCharactersSynthesized.toLocaleString()}
                </p>
                <p className="tabular-nums mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Failed requests: {voiceOverview.usage.failedRequests}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Estimated TTS Cost
                </p>
                <p className="tabular-nums mt-1.5 text-xl font-bold text-slate-900 dark:text-white">
                  ${voiceOverview.usage.estimatedCostUsd.toFixed(4)}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Based on Gemini TTS character usage
                </p>
              </div>
            </div>
          )}

          {/* Persistent Audio Storage List */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <HardDrive className="h-4 w-4 text-[#1E3A8A] dark:text-blue-400" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Stored Audio Assets ({voiceOverview?.storage.totalFiles ?? 0})
                </h3>
              </div>
              <button
                type="button"
                disabled={voiceLoading}
                onClick={() => void fetchVoiceOverview()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${voiceLoading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>

            {playingAssetUrl && (
              <div className="mb-4 flex items-center gap-3 rounded-lg border border-indigo-200 bg-indigo-50/70 p-2.5 dark:border-indigo-900 dark:bg-indigo-950/30">
                <audio controls autoPlay src={playingAssetUrl} className="h-9 flex-1" />
                <button
                  type="button"
                  onClick={() => setPlayingAssetUrl(null)}
                  className="rounded px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-white dark:text-slate-300"
                >
                  Close
                </button>
              </div>
            )}

            {!voiceOverview || voiceOverview.storage.assets.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No audio clips saved yet. Click "Generate Now" or play any lesson audio to cache WAV assets.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      <th className="py-2 pr-3">Lang / Gender</th>
                      <th className="py-2 px-3">Text Preview</th>
                      <th className="py-2 px-3">Duration / Size</th>
                      <th className="py-2 px-3">Model</th>
                      <th className="py-2 pl-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {voiceOverview.storage.assets.slice(0, 40).map((asset) => (
                      <tr key={asset.audioId}>
                        <td className="py-2.5 pr-3 whitespace-nowrap font-semibold text-slate-900 dark:text-white">
                          {asset.language.toUpperCase()} · {asset.voiceGender}
                        </td>
                        <td className="max-w-xs truncate py-2.5 px-3 text-slate-700 dark:text-slate-300">
                          {asset.textPreview}
                        </td>
                        <td className="tabular-nums whitespace-nowrap py-2.5 px-3 text-slate-600 dark:text-slate-400">
                          {asset.durationSeconds}s · {(asset.byteSize / 1024).toFixed(1)} KB
                        </td>
                        <td className="whitespace-nowrap py-2.5 px-3 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {asset.voiceModel}
                        </td>
                        <td className="py-2.5 pl-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPlayingAssetUrl(asset.audioUrl)}
                              title="Play WAV"
                              className="rounded border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                            >
                              Play
                            </button>
                            <a
                              href={`${asset.audioUrl}?download=1`}
                              download={`amar-sapon-${asset.audioId}.wav`}
                              title="Download WAV"
                              className="inline-flex items-center rounded border border-teal-200 p-1 text-[#0D9488] hover:bg-teal-50 dark:border-teal-800 dark:text-teal-300"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </a>
                            <button
                              type="button"
                              disabled={regeneratingAssetId === asset.audioId}
                              onClick={() => void handleRegenerateAsset(asset.audioId)}
                              title="Regenerate clip"
                              className="rounded border border-indigo-200 p-1 text-[#1E3A8A] hover:bg-indigo-50 disabled:opacity-40 dark:border-indigo-800 dark:text-blue-300"
                            >
                              <RefreshCw
                                className={`h-3.5 w-3.5 ${
                                  regeneratingAssetId === asset.audioId ? 'animate-spin' : ''
                                }`}
                              />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteAsset(asset.audioId)}
                              title="Delete clip"
                              className="rounded border border-rose-200 p-1 text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Voice Error Logs Viewer */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Voice Engine Error Logs ({voiceOverview?.recentErrors.length ?? 0})
                </h3>
              </div>
              {voiceOverview && voiceOverview.recentErrors.length > 0 && (
                <button
                  type="button"
                  onClick={() => void handleClearVoiceErrors()}
                  className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                >
                  Clear Logs
                </button>
              )}
            </div>

            {!voiceOverview || voiceOverview.recentErrors.length === 0 ? (
              <p className="py-4 text-xs text-slate-500 dark:text-slate-400">
                No TTS generation or playback errors recorded.
              </p>
            ) : (
              <div className="space-y-2">
                {voiceOverview.recentErrors.slice(0, 20).map((err) => (
                  <div
                    key={err.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-2 text-xs text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200"
                  >
                    <div>
                      <span className="font-mono font-bold">{err.code}</span> ·{' '}
                      <span className="uppercase">{err.language}</span>
                      {err.model ? ` · ${err.model}` : ''}
                      <p className="mt-0.5 text-[11px]">{err.message}</p>
                    </div>
                    <span className="tabular-nums text-[11px] text-rose-700 dark:text-rose-300">
                      {new Date(err.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: AI DATA STUDIO (SYLLABUS, SUBJECT CONTENT, MATH & Q&A) */}
      {tab === 'datastudio' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center dark:border-slate-800">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-[#1E3A8A] dark:text-blue-400">
                  <Database className="h-4 w-4" />
                  <span>Protected AI Curriculum Studio · All Tracks &amp; Vocational Electives</span>
                </div>
                <h2 className="mt-1 text-base font-bold text-slate-900 dark:text-white">
                  AI-Assisted Data Manager (Subject Content, Math Steps &amp; Answer Understanding)
                </h2>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-900 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-200">
                <input
                  type="checkbox"
                  checked={dsVocationalOnly}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setDsVocationalOnly(checked);
                    if (checked && dsTrack !== 'SEBA' && dsTrack !== 'CBSE') {
                      setDsTrack('SEBA');
                    }
                  }}
                  className="rounded border-indigo-400 text-indigo-700"
                />
                <span>Vocational Electives (NSQF) Only</span>
              </label>
            </div>

            {/* Cascading Track / Class / Subject / Chapter / Medium Selectors */}
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Track
                </label>
                <select
                  value={dsTrack}
                  onChange={(e) => setDsTrack(e.target.value as ExamTrack)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {(['SEBA', 'CBSE', 'JEE', 'NEET', 'UPSC', 'APSC', 'GOVT_JOBS'] as ExamTrack[]).map(
                    (tr) => (
                      <option key={tr} value={tr}>
                        {TRACK_META[tr].shortLabel}
                      </option>
                    )
                  )}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Class / Exam Stage
                </label>
                <select
                  value={dsClassId}
                  onChange={(e) => setDsClassId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {dsClassOptions.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Subject
                </label>
                <select
                  value={dsSubjectId}
                  onChange={(e) => setDsSubjectId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {dsSubjectOptions.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Chapter / সূচীপত্ৰ Topic
                </label>
                <select
                  value={dsChapterId}
                  onChange={(e) => {
                    setDsChapterId(e.target.value);
                    setDsCustomChapterId('');
                    setDsCustomTitle('');
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {dsChapterOptions.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      Ch {ch.chapterNumber}: {ch.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Medium (No Bodo)
                </label>
                <select
                  value={dsLanguage}
                  onChange={(e) => setDsLanguage(e.target.value as LanguageCode)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {STUDIO_MEDIUM_OPTIONS.map((m) => (
                    <option key={m.code} value={m.code}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Optional Custom Chapter Override + Live Policy Indicators */}
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={dsCustomChapterId}
                onChange={(e) => setDsCustomChapterId(e.target.value)}
                placeholder={`Optional Custom Chapter ID (active: ${dsEffectiveChapter.id})`}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
              />
              <input
                type="text"
                value={dsCustomTitle}
                onChange={(e) => setDsCustomTitle(e.target.value)}
                placeholder={`Optional Title Override (active: ${dsEffectiveChapter.title})`}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
              <span
                className={`rounded-md px-2.5 py-1 font-semibold ${
                  dsLessonSource === 'server'
                    ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200'
                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                {dsLessonSource === 'server'
                  ? 'Loaded from Saved Server Store'
                  : 'Loaded Default Syllabus Template'}
              </span>
              <span
                className={`rounded-md px-2.5 py-1 font-semibold ${
                  isMathSubject(dsActiveSubject?.name, dsEffectiveChapter.id, dsActiveSubject?.id)
                    ? 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200'
                    : 'bg-blue-50 text-blue-900 dark:bg-blue-950 dark:text-blue-200'
                }`}
              >
                {isMathSubject(dsActiveSubject?.name, dsEffectiveChapter.id, dsActiveSubject?.id)
                  ? 'Math Methodology Active (Given / Formula / Steps / Units / Final Answer)'
                  : 'Step-by-Step Concept Teaching + Simple Intuition'}
              </span>
              <span className="rounded-md bg-teal-50 px-2.5 py-1 font-semibold text-teal-900 dark:bg-teal-950 dark:text-teal-200">
                {isEnglishOrAssameseMilSubject(
                  dsActiveSubject?.name,
                  dsEffectiveChapter.id,
                  dsActiveSubject?.id
                )
                  ? 'Synonyms & Antonyms Enabled (Assamese/English)'
                  : 'Strict Policy: No Synonyms/Antonyms (Non-Language Subject)'}
              </span>
            </div>

            {/* Natural-Language Instruction & AI Actions */}
            <div className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60">
              <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                Admin Instruction (Assamese or English)
              </label>
              <textarea
                rows={2}
                value={dsPrompt}
                onChange={(e) => setDsPrompt(e.target.value)}
                placeholder="e.g., অধ্যায়টোৰ সহজ উদাহৰণ আৰু ২টা অতিৰিক্ত ৪ নম্বৰৰ প্ৰশ্ন যোগ কৰক / Generate complete explanation with solved numericals and answerLogic..."
                className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs text-slate-900 focus:border-indigo-700 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={dsAiGenerating || dsLoadingLesson}
                  onClick={() => void handleDataStudioAiRun('generate')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
                >
                  {dsAiGenerating ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  <span>AI Generate Fresh</span>
                </button>
                <button
                  type="button"
                  disabled={dsAiGenerating || dsLoadingLesson}
                  onClick={() => void handleDataStudioAiRun('expand')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D9488] px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  <span>AI Expand Depth &amp; Q&amp;As</span>
                </button>
                <button
                  type="button"
                  disabled={dsAiGenerating || dsLoadingLesson}
                  onClick={() => void handleDataStudioAiRun('rewrite')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>AI Rewrite Simpler</span>
                </button>
              </div>
            </div>

            {/* Preview / Raw JSON Toggle + Persistence Controls */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
              <div className="inline-flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setDsEditorView('preview')}
                  className={`rounded-md px-3 py-1 text-xs font-semibold ${
                    dsEditorView === 'preview'
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Structured Preview
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (dsLessonDraft) {
                      setDsRawJson(JSON.stringify(dsLessonDraft, null, 2));
                    }
                    setDsEditorView('json');
                  }}
                  className={`rounded-md px-3 py-1 text-xs font-semibold ${
                    dsEditorView === 'json'
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Raw JSON Editor
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={dsSavingLesson || !dsLessonDraft}
                  onClick={() => void handleSaveDataStudioLesson()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-50"
                >
                  {dsSavingLesson ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  <span>Save &amp; Publish</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportDataStudioJson}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDsImportModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Import JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleResetDataStudioLesson()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-300"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset Default</span>
                </button>
                <button
                  type="button"
                  disabled={syncingNow}
                  onClick={() => void handleTriggerSyncNow(dsEffectiveChapter.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-900 hover:bg-teal-100 disabled:opacity-50 dark:border-teal-800 dark:bg-teal-950/40 dark:text-teal-200"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>Sync 1-Hr Assamese Voice</span>
                </button>
              </div>
            </div>

            {/* Editor Content Area */}
            {dsLoadingLesson ? (
              <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Loading syllabus lesson...</span>
              </div>
            ) : dsEditorView === 'json' ? (
              <div className="mt-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Editable AITeachingLesson JSON ({dsEffectiveChapter.id}::{dsLanguage})
                  </span>
                  <div className="flex items-center gap-2">
                    {dsJsonError && (
                      <span className="text-xs font-semibold text-rose-600">{dsJsonError}</span>
                    )}
                    <button
                      type="button"
                      onClick={() => handleApplyRawJsonToPreview()}
                      className="rounded border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                    >
                      Validate &amp; Sync Preview
                    </button>
                  </div>
                </div>
                <textarea
                  rows={20}
                  value={dsRawJson}
                  onChange={(e) => {
                    setDsRawJson(e.target.value);
                    setDsJsonError(null);
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-slate-950 p-3 font-mono text-xs text-emerald-300 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            ) : dsLessonDraft ? (
              <div className="mt-4 space-y-4">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950">
                  <label className="mb-1 block text-xs font-bold text-slate-800 dark:text-slate-200">
                    Slideshow Introduction (Editable)
                  </label>
                  <textarea
                    rows={2}
                    value={dsLessonDraft.teacherIntro}
                    onChange={(e) => {
                      const updated = { ...dsLessonDraft, teacherIntro: e.target.value };
                      setDsLessonDraft(updated);
                      setDsRawJson(JSON.stringify(updated, null, 2));
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="grid gap-4 lg:grid-cols-2">
                  <div className="space-y-2.5 rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                      <BookOpen className="h-4 w-4 text-[#1E3A8A]" />
                      <span>
                        Step-by-Step Teaching ({dsLessonDraft.stepByStepExplanation.length})
                      </span>
                    </div>
                    <div className="max-h-80 space-y-2.5 overflow-y-auto pr-1">
                      {dsLessonDraft.stepByStepExplanation.map((st, idx) => (
                        <div
                          key={`${st.heading}-${idx}`}
                          className="rounded-lg border border-slate-200 bg-slate-50/80 p-3 text-xs dark:border-slate-800 dark:bg-slate-950"
                        >
                          <p className="font-bold text-slate-900 dark:text-white">{st.heading}</p>
                          {st.simpleIntuition && (
                            <p className="mt-1 rounded bg-teal-50 px-2 py-1 text-[11px] text-teal-900 dark:bg-teal-950/50 dark:text-teal-200">
                              Intuition: {st.simpleIntuition}
                            </p>
                          )}
                          <p className="mt-1 text-slate-700 dark:text-slate-300">
                            {st.explanation}
                          </p>
                          {st.mathSteps && (
                            <div className="mt-1.5 rounded border border-amber-200 bg-amber-50/70 p-2 text-[11px] text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                              <p>
                                <strong>Given:</strong> {st.mathSteps.given}
                              </p>
                              <p>
                                <strong>Formula:</strong> {st.mathSteps.formulaOrRule}
                              </p>
                              <p>
                                <strong>Answer:</strong> {st.mathSteps.finalAnswer}
                              </p>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2.5 rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-white">
                      <span>
                        Q&amp;As &amp; Answer Understanding (
                        {dsLessonDraft.qa2Marks.length +
                          dsLessonDraft.qa3Marks.length +
                          dsLessonDraft.qa4Marks.length +
                          dsLessonDraft.mcqs.length +
                          dsLessonDraft.conceptQuestions.length +
                          dsLessonDraft.statementQuestions.length}
                        )
                      </span>
                      <span className="text-[11px] font-medium text-slate-500">
                        Word Meanings: {dsLessonDraft.wordMeanings?.length || 0}
                      </span>
                    </div>
                    <div className="max-h-80 space-y-2.5 overflow-y-auto pr-1 text-xs">
                      {[
                        ...dsLessonDraft.qa2Marks,
                        ...dsLessonDraft.qa3Marks,
                        ...dsLessonDraft.qa4Marks,
                      ]
                        .slice(0, 6)
                        .map((qa) => (
                          <div
                            key={qa.id}
                            className="rounded-lg border border-slate-200 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-950"
                          >
                            <p className="font-semibold text-slate-900 dark:text-white">
                              [{qa.marks}M] {qa.question}
                            </p>
                            <p className="mt-1 text-slate-700 dark:text-slate-300">{qa.answer}</p>
                            {qa.answerLogic && (
                              <div className="mt-1.5 rounded bg-indigo-50/80 p-2 text-[11px] text-indigo-950 dark:bg-indigo-950/40 dark:text-indigo-200">
                                <p>
                                  <strong>Asks:</strong> {qa.answerLogic.whatQuestionAsks}
                                </p>
                                <p>
                                  <strong>Framed:</strong> {qa.answerLogic.howAnswerIsFramed}
                                </p>
                              </div>
                            )}
                          </div>
                        ))}
                    </div>
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          {/* Saved Custom / Cached Lessons Catalog */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Saved Server Lessons ({dsCatalog.length})
              </h3>
              <button
                type="button"
                onClick={() => void fetchDataStudioCatalog()}
                className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
              >
                <RefreshCw className="h-3 w-3" />
                <span>Refresh</span>
              </button>
            </div>
            {dsCatalog.length === 0 ? (
              <p className="py-4 text-xs text-slate-500 dark:text-slate-400">
                No custom-saved lessons in store yet. Edit or AI-generate any chapter above and click Save &amp; Publish.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      <th className="py-2 pr-3">Key</th>
                      <th className="py-2 px-3">Track &amp; Subject</th>
                      <th className="py-2 px-3">Title</th>
                      <th className="py-2 px-3">Steps / Q&amp;As</th>
                      <th className="py-2 pl-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {dsCatalog.slice(0, 30).map((row) => (
                      <tr key={row.key}>
                        <td className="py-2 pr-3 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                          {row.key}
                        </td>
                        <td className="py-2 px-3 text-slate-700 dark:text-slate-300">
                          {row.track} · {row.subject}
                        </td>
                        <td className="py-2 px-3 font-semibold text-slate-900 dark:text-white">
                          {row.chapterTitle}
                        </td>
                        <td className="tabular-nums py-2 px-3 text-slate-600 dark:text-slate-400">
                          {row.stepCount} steps / {row.qaCount} Q&amp;As
                        </td>
                        <td className="py-2 pl-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              const parts = row.key.split('::');
                              const langPart = parts[1] as LanguageCode | undefined;
                              setDsTrack(row.track);
                              setDsCustomChapterId(row.chapterId);
                              setDsCustomTitle(row.chapterTitle);
                              if (langPart && ['as', 'hi', 'bn', 'en'].includes(langPart)) {
                                setDsLanguage(langPart);
                              }
                            }}
                            className="rounded border border-indigo-200 px-2.5 py-1 font-semibold text-indigo-800 hover:bg-indigo-50 dark:border-indigo-800 dark:text-indigo-300"
                          >
                            Load
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 7: AI CODE ASSISTANT & PATCH CHANGE LOG */}
      {tab === 'codeassistant' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#1E3A8A] dark:text-blue-400">
              <Code2 className="h-4 w-4" />
              <span>Safe Engineering Prompt Builder</span>
            </div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              AI Code Assistant (Context-Aware Prompt &amp; Guardrails)
            </h2>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Target Module / Feature
                </label>
                <select
                  value={caAreaId}
                  onChange={(e) => setCaAreaId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {CODE_ASSISTANT_AREAS.map((area) => (
                    <option key={area.id} value={area.id}>
                      {area.id}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Change Summary / Version Tag
                </label>
                <input
                  type="text"
                  value={caSummary}
                  onChange={(e) => setCaSummary(e.target.value)}
                  placeholder="e.g., Add Class X Geography Diagram Slide"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
              <strong>Mapped Files:</strong>{' '}
              <span className="font-mono">
                {CODE_ASSISTANT_AREAS.find((a) => a.id === caAreaId)?.files}
              </span>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Describe Desired Code / UI Change (Assamese or English)
              </label>
              <textarea
                rows={4}
                value={caDescription}
                onChange={(e) => setCaDescription(e.target.value)}
                placeholder="Describe exact UI updates, slide behavior, API endpoint, or syllabus rules to modify safely..."
                className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs text-slate-900 focus:border-indigo-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-[11px] text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
              <p className="font-bold">Protected App Invariants (Automatically Enforced in Prompt):</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4">
                <li>Assamese default; switchable ONLY across Assamese, Hindi, Bangla, English (no Bodo).</li>
                <li>Voice-Narrated Video Slideshow + Whiteboard only (no Sir/Ma&apos;am character/avatar).</li>
                <li>Synonyms &amp; Antonyms strictly ONLY for Assamese &amp; English; Math uses structured steps.</li>
                <li>Preserve ADMIN_PASSCODE controls, 403 Pro gating, PDF watermark &amp; AdSense slots.</li>
              </ul>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleGenerateCodePrompt}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
              >
                <Terminal className="h-3.5 w-3.5" />
                <span>Generate Context-Aware Prompt</span>
              </button>
              <button
                type="button"
                disabled={!caGeneratedPrompt.trim()}
                onClick={() => {
                  void navigator.clipboard?.writeText(caGeneratedPrompt);
                  setCaCopied(true);
                  window.setTimeout(() => setCaCopied(false), 1800);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>{caCopied ? 'Copied!' : 'Copy Prompt'}</span>
              </button>
              <button
                type="button"
                disabled={caSavingLog || !caGeneratedPrompt.trim()}
                onClick={() => void handleSavePatchLog()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D9488] px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-40"
              >
                {caSavingLog ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                <span>Save to Patch Log</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadPatchMarkdown}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download .md Notes</span>
              </button>
            </div>

            {caGeneratedPrompt && (
              <textarea
                rows={10}
                value={caGeneratedPrompt}
                onChange={(e) => setCaGeneratedPrompt(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-slate-950 p-3 font-mono text-xs text-slate-100"
              />
            )}
          </div>

          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Patch Change Log ({caLogs.length})
              </h3>
              <button
                type="button"
                disabled={caLoadingLogs}
                onClick={() => void fetchPatchLogs()}
                className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
              >
                <RefreshCw className={`h-3 w-3 ${caLoadingLogs ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>

            {caLogs.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No patch logs saved yet. Generate a prompt on the left and save it to maintain an audit trail.
              </p>
            ) : (
              <div className="max-h-[540px] space-y-2.5 overflow-y-auto pr-1">
                {caLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-slate-900 dark:text-white">{log.summary}</p>
                        <p className="text-[11px] font-medium text-[#1E3A8A] dark:text-blue-400">
                          {log.targetArea}
                        </p>
                        <p className="tabular-nums text-[10px] text-slate-500">
                          {new Date(log.createdAt).toLocaleString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setCaGeneratedPrompt(log.generatedPrompt)}
                          className="rounded border border-slate-300 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-white dark:border-slate-700 dark:text-slate-200"
                        >
                          Load
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeletePatchLog(log.id)}
                          aria-label="Delete patch log"
                          className="rounded border border-rose-200 p-1 text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 8: BLOG / STUDY ARTICLES MANAGER & AI SEO DRAFTER */}
      {tab === 'blog' && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Article Editor & AI Drafter */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {blogEditingId ? 'Edit Study Blog Article' : 'Publish New Study Blog Article'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Supports Assamese (default), Hindi, Bangla, English across all tracks &amp; Vocational subjects.
                </p>
              </div>
              {blogEditingId && (
                <button
                  type="button"
                  onClick={resetBlogForm}
                  className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                >
                  New Article
                </button>
              )}
            </div>

            {/* AI SEO Draft Bar */}
            <div className="mb-4 rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5 dark:border-indigo-900 dark:bg-indigo-950/30">
              <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#1E3A8A] dark:text-blue-300">
                <Sparkles className="h-3.5 w-3.5" />
                <span>AI SEO Study Article Drafter</span>
              </p>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={blogAiTopic}
                  onChange={(e) => setBlogAiTopic(e.target.value)}
                  placeholder="Enter topic/chapter hint (e.g. Quadratic Equations or A Letter to God)..."
                  className="min-w-[200px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <button
                  type="button"
                  disabled={blogAiDrafting}
                  onClick={() => void handleGenerateAiBlogDraft()}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#1E3A8A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50 dark:bg-blue-600"
                >
                  {blogAiDrafting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
                  <span>{blogAiDrafting ? 'Drafting...' : 'AI Draft Article'}</span>
                </button>
              </div>
            </div>

            <form onSubmit={handleSaveBlogPost} className="space-y-3 text-xs">
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">Track</label>
                  <select
                    value={blogTrack}
                    onChange={(e) => setBlogTrack(e.target.value as ExamTrack)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="SEBA">SEBA</option>
                    <option value="CBSE">CBSE</option>
                    <option value="JEE">JEE</option>
                    <option value="NEET">NEET</option>
                    <option value="UPSC">UPSC</option>
                    <option value="APSC">APSC</option>
                    <option value="GOVT_JOBS">Govt Jobs</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">Medium (No Bodo)</label>
                  <select
                    value={blogLanguage}
                    onChange={(e) => setBlogLanguage(e.target.value as LanguageCode)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-950"
                  >
                    {STUDIO_MEDIUM_OPTIONS.map((m) => (
                      <option key={m.code} value={m.code}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">Category</label>
                  <select
                    value={blogCategory}
                    onChange={(e) => setBlogCategory(e.target.value as BlogCategory)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="Chapter Guide">Chapter Guide</option>
                    <option value="Exam Strategy">Exam Strategy</option>
                    <option value="Solved Practice Notes">Solved Practice Notes</option>
                    <option value="Vocational Skill Guide">Vocational Skill Guide</option>
                    <option value="Notification & Syllabus">Notification &amp; Syllabus</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">Class / Exam</label>
                  <input
                    type="text"
                    required
                    value={blogClassLabel}
                    onChange={(e) => setBlogClassLabel(e.target.value)}
                    placeholder="e.g. Class X (HSLC)"
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">Subject</label>
                  <input
                    type="text"
                    required
                    value={blogSubject}
                    onChange={(e) => setBlogSubject(e.target.value)}
                    placeholder="e.g. Science / English / IT-ITeS"
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">SEO Title</label>
                <input
                  type="text"
                  required
                  value={blogTitle}
                  onChange={(e) => setBlogTitle(e.target.value)}
                  placeholder="Article headline..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">Excerpt</label>
                  <textarea
                    rows={2}
                    required
                    value={blogExcerpt}
                    onChange={(e) => setBlogExcerpt(e.target.value)}
                    placeholder="Short card summary..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">SEO Meta Description</label>
                  <textarea
                    rows={2}
                    value={blogMetaDesc}
                    onChange={(e) => setBlogMetaDesc(e.target.value)}
                    placeholder="Search snippet description (140-160 chars)..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                  Article Sections (Line 1 = Heading, next lines = Body; separate sections with --- on its own line)
                </label>
                <textarea
                  rows={5}
                  required
                  value={blogSectionsText}
                  onChange={(e) => setBlogSectionsText(e.target.value)}
                  placeholder={"1. Core Concept\nExplanation text...\n---\n2. Important Formulas\nFormula details..."}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                  Key Takeaways (One per line)
                </label>
                <textarea
                  rows={2}
                  value={blogTakeawaysText}
                  onChange={(e) => setBlogTakeawaysText(e.target.value)}
                  placeholder="Key exam point 1&#10;Key exam point 2"
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                <p className="font-bold text-[#1E3A8A] dark:text-blue-300">
                  নিজে উত্তৰ বুজি লওক / How to Understand the Answer (Solved Practice Example)
                </p>
                <input
                  type="text"
                  value={blogHowToPrompt}
                  onChange={(e) => setBlogHowToPrompt(e.target.value)}
                  placeholder="Sample question prompt..."
                  className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900"
                />
                <textarea
                  rows={2}
                  value={blogHowToStepsText}
                  onChange={(e) => setBlogHowToStepsText(e.target.value)}
                  placeholder="Given / Rule / Step-by-Step lines (one per line)..."
                  className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900"
                />
                <input
                  type="text"
                  value={blogHowToFinal}
                  onChange={(e) => setBlogHowToFinal(e.target.value)}
                  placeholder="Final Answer / Takeaway..."
                  className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">Linked Chapter Title</label>
                  <input
                    type="text"
                    value={blogLinkedChapterTitle}
                    onChange={(e) => setBlogLinkedChapterTitle(e.target.value)}
                    placeholder="e.g. A Letter to God"
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">Linked Chapter ID (optional)</label>
                  <input
                    type="text"
                    value={blogLinkedChapterId}
                    onChange={(e) => setBlogLinkedChapterId(e.target.value)}
                    placeholder="e.g. seba-sci-ch10"
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">Tags (comma separated)</label>
                  <input
                    type="text"
                    value={blogTagsText}
                    onChange={(e) => setBlogTagsText(e.target.value)}
                    placeholder="SEBA, Class X, Formula"
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={blogIsVocational}
                    onChange={(e) => setBlogIsVocational(e.target.checked)}
                  />
                  <span>NSQF Vocational</span>
                </label>
                <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={blogIsFree}
                    onChange={(e) => setBlogIsFree(e.target.checked)}
                  />
                  <span>Free Sample (Uncheck for Pro Gate)</span>
                </label>
                <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={blogPublished}
                    onChange={(e) => setBlogPublished(e.target.checked)}
                  />
                  <span>Published</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="submit"
                  disabled={blogSaving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D9488] px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{blogSaving ? 'Saving...' : blogEditingId ? 'Update Article' : 'Publish Article'}</span>
                </button>
              </div>
            </form>
          </div>

          {/* Right: Published & Draft Blog Posts List */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Manage Blog Articles ({blogPosts.length})
              </h3>
              <button
                type="button"
                onClick={() => void fetchBlogPosts()}
                className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
              >
                <RefreshCw className={`h-3 w-3 ${blogLoading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>

            <div className="max-h-[680px] space-y-2.5 overflow-y-auto pr-1">
              {blogPosts.map((post) => (
                <div
                  key={post.id}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1 text-[10px] font-semibold">
                        <span className="rounded bg-[#1E3A8A]/10 px-1.5 py-0.5 text-[#1E3A8A] dark:bg-blue-950/60 dark:text-blue-300">
                          {post.track}
                        </span>
                        <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[#0D9488] dark:bg-teal-950/60 dark:text-teal-300">
                          {post.language.toUpperCase()}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 ${
                            post.isFreeSample
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {post.isFreeSample ? 'Free' : 'Pro'}
                        </span>
                        {!post.published && (
                          <span className="rounded bg-slate-200 px-1.5 py-0.5 text-slate-700">Draft</span>
                        )}
                      </div>
                      <p className="mt-1 font-bold text-slate-900 dark:text-white">{post.title}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {post.classLabel} · {post.subject}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEditBlogPost(post)}
                        aria-label="Edit article"
                        className="rounded border border-slate-300 p-1.5 text-slate-700 hover:bg-white dark:border-slate-700 dark:text-slate-200"
                      >
                        <Edit3 className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteBlogPost(post.id)}
                        aria-label="Delete article"
                        className="rounded border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Screenshot Inspection Modal */}
      {previewScreenshot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
          <div className="max-w-lg rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Payment Screenshot Preview
              </p>
              <button
                type="button"
                onClick={() => setPreviewScreenshot(null)}
                aria-label="Close screenshot"
                className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={previewScreenshot}
              alt="Submitted UPI payment proof"
              referrerPolicy="no-referrer"
              className="max-h-[70vh] w-full rounded-lg object-contain"
            />
          </div>
        </div>
      )}

      {/* AI Data Studio Import JSON Modal */}
      {dsImportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Import Syllabus Lesson JSON
              </h3>
              <button
                type="button"
                onClick={() => setDsImportModalOpen(false)}
                aria-label="Close import modal"
                className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mb-3 text-xs text-slate-600 dark:text-slate-400">
              Upload a `.json` lesson file or paste a single lesson JSON / array / `{`{ lessons: ... }`}` export below.
            </p>
            <input
              ref={dsFileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                void file.text().then((txt) => setDsImportText(txt));
              }}
              className="mb-3 block w-full text-xs text-slate-600 dark:text-slate-300"
            />
            <textarea
              rows={8}
              value={dsImportText}
              onChange={(e) => setDsImportText(e.target.value)}
              placeholder='{"chapterId": "...", "teacherIntro": "...", ...}'
              className="w-full rounded-lg border border-slate-300 bg-slate-950 p-3 font-mono text-xs text-emerald-300"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDsImportModalOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!dsImportText.trim()}
                onClick={() => void handleImportDataStudioPayload(dsImportText)}
                className="rounded-lg bg-emerald-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-50"
              >
                Import &amp; Publish
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Chapter Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {editingId ? 'Edit Chapter & Q&A Bank' : 'Add New Chapter / Module'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Close editor"
                className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveChapter} className="space-y-4 overflow-y-auto p-6 text-sm">
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Exam Track
                  </label>
                  <select
                    value={chTrack}
                    onChange={(e) => setChTrack(e.target.value as ExamTrack)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value="SEBA">SEBA</option>
                    <option value="CBSE">CBSE</option>
                    <option value="JEE">JEE</option>
                    <option value="NEET">NEET</option>
                    <option value="UPSC">UPSC</option>
                    <option value="APSC">APSC</option>
                    <option value="GOVT_JOBS">Govt Jobs</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Subject
                  </label>
                  <input
                    type="text"
                    required
                    value={chSubject}
                    onChange={(e) => setChSubject(e.target.value)}
                    placeholder="e.g. General Science"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Access Level
                  </label>
                  <select
                    value={chIsFree ? 'free' : 'paid'}
                    onChange={(e) => setChIsFree(e.target.value === 'free')}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value="free">Free (Sample Access)</option>
                    <option value="paid">Paid (Subscription Required)</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-4">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Chapter Title
                  </label>
                  <input
                    type="text"
                    required
                    value={chTitle}
                    onChange={(e) => setChTitle(e.target.value)}
                    placeholder="e.g. Acids, Bases and Salts"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Class / Level
                  </label>
                  <input
                    type="text"
                    value={chLevel}
                    onChange={(e) => setChLevel(e.target.value)}
                    placeholder="Class 10 (HSLC)"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Chapter No.
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={chNum}
                    onChange={(e) => setChNum(Number(e.target.value))}
                    className="tabular-nums w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Syllabus Topics (one per line)
                </label>
                <textarea
                  rows={2}
                  value={chTopicsText}
                  onChange={(e) => setChTopicsText(e.target.value)}
                  placeholder="Topic 1&#10;Topic 2"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Concept Notes Overview
                </label>
                <textarea
                  rows={3}
                  required
                  value={chOverview}
                  onChange={(e) => setChOverview(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Key Formulas &amp; Rules (one per line)
                  </label>
                  <textarea
                    rows={3}
                    value={chFormulasText}
                    onChange={(e) => setChFormulasText(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Common Exam Mistakes (one per line)
                  </label>
                  <textarea
                    rows={3}
                    value={chMistakesText}
                    onChange={(e) => setChMistakesText(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </div>

              {/* 2/3/4 Marks Q&A Builder */}
              <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    2 / 3 / 4 Marks Q&amp;A Bank ({chQAs.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setChQAs((prev) => [...prev, EMPTY_QA_DRAFT()])}
                    className="inline-flex items-center gap-1 text-xs font-medium text-indigo-800 hover:underline dark:text-indigo-400"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Question</span>
                  </button>
                </div>

                <div className="space-y-4">
                  {chQAs.map((qa, idx) => (
                    <div
                      key={qa.id}
                      className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <select
                            value={qa.marks}
                            onChange={(e) =>
                              setChQAs((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, marks: Number(e.target.value) as 2 | 3 | 4 } : item
                                )
                              )
                            }
                            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                          >
                            <option value={2}>2 Marks</option>
                            <option value={3}>3 Marks</option>
                            <option value={4}>4 Marks</option>
                          </select>
                          <input
                            type="text"
                            value={qa.examYearTag}
                            onChange={(e) =>
                              setChQAs((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, examYearTag: e.target.value } : item
                                )
                              )
                            }
                            placeholder="e.g. SEBA 2025"
                            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                          />
                        </div>

                        {chQAs.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setChQAs((prev) => prev.filter((_, i) => i !== idx))}
                            className="text-xs text-rose-600 hover:underline"
                          >
                            Remove
                          </button>
                        )}
                      </div>

                      <input
                        type="text"
                        value={qa.question}
                        onChange={(e) =>
                          setChQAs((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, question: e.target.value } : item
                            )
                          )
                        }
                        placeholder="Question text..."
                        className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                      />

                      <textarea
                        rows={2}
                        value={qa.answer}
                        onChange={(e) =>
                          setChQAs((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, answer: e.target.value } : item
                            )
                          )
                        }
                        placeholder="Model answer..."
                        className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-900 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-800 dark:bg-indigo-600"
                >
                  {editingId ? 'Save Changes' : 'Publish Chapter'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};

export const AdminAccessDenied: React.FC<{ onGoHome: () => void }> = ({ onGoHome }) => (
  <section className="mx-auto max-w-xl px-4 py-16 text-center">
    <ShieldAlert className="mx-auto h-10 w-10 text-amber-600" />
    <h2 className="mt-3 text-xl font-bold text-slate-900 dark:text-white">
      Admin Access Restricted
    </h2>
    <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
      This console is protected and accessible only to authorized আমাৰ সপোন (Amar Sapon) administrators.
    </p>
    <button
      type="button"
      onClick={onGoHome}
      className="mt-5 rounded-lg bg-indigo-900 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-800"
    >
      Return to Study Dashboard
    </button>
  </section>
);
