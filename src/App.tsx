import React, { useCallback, useEffect, useState } from 'react';
import { Globe, Menu, Moon, Sparkles, Sun, X } from 'lucide-react';
import { AdSlot } from './components/AdSlot';
import { AdminAccessDenied, AdminDashboard } from './components/AdminDashboard';
import { AssamMapBackdrop } from './components/AssamMapBackdrop';
import { BlogSection } from './components/BlogSection';
import { BrandLogo } from './components/BrandLogo';
import { ClassesHub } from './components/ClassesHub';
import { DoubtSolverWorkspace } from './components/DoubtSolverWorkspace';
import { GlobalPrintWatermark } from './components/GlobalPrintWatermark';
import { AuthModal, PlansSection } from './components/PlansAndAuth';
import { StaticPages } from './components/StaticPages';
import { SyllabusWorkspace } from './components/SyllabusWorkspace';
import { SYLLABUS_CHAPTERS } from './data/syllabusData';
import { LANGUAGES, TRACK_META, UI_TRANSLATIONS } from './data/translations';
import {
  AppSection,
  BlogArticlePost,
  BlogVideoLaunchRequest,
  DoubtRecord,
  ExamTrack,
  LanguageCode,
  SavedQAEntry,
  SubscriptionTier,
  SyllabusChapter,
  UserProfile,
} from './types/edu';
import type { User as FirebaseUser } from 'firebase/auth';
import { signOutFirebase, subscribeFirebaseAuth, syncFirebaseUserProfile } from './lib/firebase';
import { stopAllAppAudio } from './utils/audioPlayer';

const TRACK_KEYS: ExamTrack[] = ['SEBA', 'CBSE', 'JEE', 'NEET', 'UPSC', 'APSC', 'GOVT_JOBS'];

export default function App() {
  const [initialBlogSlug, setInitialBlogSlug] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    return params.get('article');
  });
  const [section, setSection] = useState<AppSection>(() => {
    if (typeof window === 'undefined') return 'syllabus';
    const params = new URLSearchParams(window.location.search);
    if (params.get('article') || params.get('section') === 'blog') return 'blog';
    return 'syllabus';
  });
  const [blogVideoLaunch, setBlogVideoLaunch] = useState<BlogVideoLaunchRequest | null>(null);
  const [selectedTrack, setSelectedTrack] = useState<ExamTrack>('SEBA');
  const [language, setLanguage] = useState<LanguageCode>('as');
  const [autoTranslateAI, setAutoTranslateAI] = useState<boolean>(true);
  const [darkMode, setDarkMode] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  // Live chapters loaded from backend (with static initial seed fallback)
  const [chapters, setChapters] = useState<SyllabusChapter[]>(SYLLABUS_CHAPTERS);

  // Auth & persisted student/admin profile (token held strictly in React memory)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);

  // Guest / local state before sign-in
  const [guestCompletedTopics, setGuestCompletedTopics] = useState<string[]>(['seba-sci-10-t1']);
  const [guestSavedQAs, setGuestSavedQAs] = useState<SavedQAEntry[]>([]);
  const [guestDoubts, setGuestDoubts] = useState<DoubtRecord[]>([]);

  useEffect(() => {
    const unsubscribe = subscribeFirebaseAuth((fbUser) => {
      setFirebaseUser(fbUser);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [darkMode]);

  const fetchChapters = useCallback(async (token: string | null) => {
    try {
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch('/api/chapters', { headers });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.chapters)) {
          setChapters(data.chapters);
        }
      }
    } catch {
      // keep initial chapters on transient error
    }
  }, []);

  useEffect(() => {
    void fetchChapters(authToken);
  }, [authToken, user?.subscriptionTier, user?.role, fetchChapters]);

  const ui = UI_TRANSLATIONS[language];
  const subscriptionTier: SubscriptionTier = user?.subscriptionTier ?? 'free';
  const isAdmin = user?.role === 'admin';
  const completedTopicIds = user ? user.completedTopicIds : guestCompletedTopics;
  const savedQAs = user ? user.savedQAs : guestSavedQAs;
  const doubtHistory = user ? user.doubtHistory : guestDoubts;

  const syncPreferences = async (
    nextTrack: ExamTrack,
    nextLang: LanguageCode,
    nextAutoTranslate: boolean
  ) => {
    if (firebaseUser) {
      void syncFirebaseUserProfile(firebaseUser, {
        preferredTrack: nextTrack,
        preferredLanguage: nextLang,
        autoTranslateAI: nextAutoTranslate,
      }).catch(() => {});
    }
    if (!authToken) return;
    try {
      const res = await fetch('/api/user/preferences', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          preferredTrack: nextTrack,
          preferredLanguage: nextLang,
          autoTranslateAI: nextAutoTranslate,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.user) setUser(data.user);
      }
    } catch {
      // ignore transient network sync error
    }
  };

  const handleTrackChange = (track: ExamTrack) => {
    stopAllAppAudio();
    setSelectedTrack(track);
    void syncPreferences(track, language, autoTranslateAI);
  };

  const handleLanguageChange = (lang: LanguageCode) => {
    stopAllAppAudio();
    setLanguage(lang);
    void syncPreferences(selectedTrack, lang, autoTranslateAI);
  };

  const handleAutoTranslateToggle = () => {
    const next = !autoTranslateAI;
    setAutoTranslateAI(next);
    void syncPreferences(selectedTrack, language, next);
  };

  const handleToggleTopic = async (topicId: string) => {
    const exists = completedTopicIds.includes(topicId);
    const nextIds = exists
      ? completedTopicIds.filter((id) => id !== topicId)
      : [...completedTopicIds, topicId];

    if (user && authToken) {
      setUser({ ...user, completedTopicIds: nextIds });
      try {
        const res = await fetch('/api/user/progress', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ completedTopicIds: nextIds }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.user) setUser(data.user);
        }
      } catch {
        // local optimistic state remains
      }
    } else {
      setGuestCompletedTopics(nextIds);
    }
  };

  const handleToggleSaveQA = async (entry: SavedQAEntry) => {
    const exists = savedQAs.some((s) => s.id === entry.id);
    const nextSaved = exists
      ? savedQAs.filter((s) => s.id !== entry.id)
      : [entry, ...savedQAs];

    if (user && authToken) {
      setUser({ ...user, savedQAs: nextSaved });
      try {
        const res = await fetch('/api/user/saved-qa', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ savedQAs: nextSaved }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.user) setUser(data.user);
        }
      } catch {
        // local optimistic state remains
      }
    } else {
      setGuestSavedQAs(nextSaved);
    }
  };

  const handleDoubtResolved = (record: DoubtRecord, updatedUser: UserProfile | null) => {
    if (updatedUser) {
      setUser(updatedUser);
    } else {
      setGuestDoubts((prev) => [record, ...prev]);
    }
  };

  const handleAuthenticated = (token: string, authedUser: UserProfile) => {
    setAuthToken(token);
    const validLang: LanguageCode =
      authedUser.preferredLanguage === 'as' ||
      authedUser.preferredLanguage === 'hi' ||
      authedUser.preferredLanguage === 'bn' ||
      authedUser.preferredLanguage === 'en'
        ? authedUser.preferredLanguage
        : 'as';
    setUser({ ...authedUser, preferredLanguage: validLang });
    setSelectedTrack(authedUser.preferredTrack);
    setLanguage(validLang);
    setAutoTranslateAI(authedUser.autoTranslateAI);
    if (authedUser.role === 'admin') {
      setSection('admin');
    }
  };

  const handleSignOut = () => {
    setAuthToken(null);
    setUser(null);
    if (firebaseUser) {
      void signOutFirebase().catch(() => {});
    }
    if (section === 'admin') {
      setSection('syllabus');
    }
  };

  const navigateTo = (target: AppSection) => {
    stopAllAppAudio();
    setSection(target);
    setMobileMenuOpen(false);
    if (typeof window !== 'undefined' && target !== 'blog') {
      const url = new URL(window.location.href);
      url.searchParams.delete('article');
      url.searchParams.delete('section');
      window.history.replaceState(null, '', url.toString());
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenVideoFrameFromBlog = (post: BlogArticlePost) => {
    stopAllAppAudio();
    setSelectedTrack(post.track);
    setLanguage(post.language);
    setBlogVideoLaunch({
      track: post.track,
      classLabel: post.classLabel,
      subject: post.subject,
      chapterId: post.linkedChapterId,
      chapterTitle: post.linkedChapterTitle,
      language: post.language,
      openPopUpNonce: Date.now(),
    });
    setSection('classes');
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navItems: Array<{ id: AppSection; label: string }> = [
    { id: 'syllabus', label: ui.navSyllabus },
    { id: 'doubt_solver', label: ui.navDoubtSolver },
    { id: 'classes', label: ui.navClasses },
    { id: 'blog', label: ui.navBlog },
    { id: 'plans', label: ui.navPlans },
    isAdmin ? { id: 'admin', label: 'Admin' } : { id: 'about', label: ui.navAbout },
  ];

  const isPrimaryWorkspace =
    section === 'syllabus' || section === 'doubt_solver' || section === 'classes';

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Top Bar: Prominent Brand — Clean Single-Line Nav — Built-in Medium Switcher & Auth CTA */}
      <header className="no-print sticky top-0 z-40 border-b border-slate-200/90 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/95">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:gap-5">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              navigateTo('syllabus');
            }}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 sm:gap-3"
          >
            <BrandLogo className="h-9 w-9 sm:h-10 sm:w-10" />
            <span className="flex flex-col leading-none">
              <span className="brand-wordmark text-xl font-extrabold tracking-normal sm:text-[26px]">
                আমাৰ সপোন
              </span>
              <span className="mt-1 hidden text-[10.5px] font-medium tracking-wide text-slate-600 xl:block dark:text-slate-300">
                SEBA • CBSE • JEE • NEET • UPSC • APSC • Govt Jobs
              </span>
            </span>
          </a>

          <nav className="hidden items-center gap-4 lg:gap-5 md:flex">
            {navItems.map((item) => {
              const active =
                section === item.id ||
                (item.id === 'about' &&
                  ['about', 'contact', 'privacy', 'terms', 'disclaimer'].includes(section));
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`whitespace-nowrap shrink-0 rounded-lg px-2 py-1.5 text-[13px] font-semibold transition-colors ${
                    active
                      ? 'bg-[#1E3A8A]/8 text-[#1E3A8A] underline decoration-2 underline-offset-8 dark:bg-blue-950/60 dark:text-blue-300'
                      : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0 sm:gap-2.5">
            {/* Built-in Compact Medium Switcher in Header */}
            <div className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5 sm:flex dark:border-slate-800 dark:bg-slate-900">
              <Globe className="h-3.5 w-3.5 text-[#1E3A8A] dark:text-blue-400" />
              <select
                aria-label="Select Medium"
                value={language}
                onChange={(e) => handleLanguageChange(e.target.value as LanguageCode)}
                className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none dark:text-slate-100"
              >
                {LANGUAGES.map((lang) => (
                  <option
                    key={lang.code}
                    value={lang.code}
                    className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {lang.nativeName}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label="Toggle light or dark theme"
              className="hidden items-center justify-center rounded-lg border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-50 sm:inline-flex dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>

            {user || firebaseUser ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                {(user?.name || firebaseUser?.displayName || firebaseUser?.email || 'Student').split(' ')[0]} · {ui.signOut}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="whitespace-nowrap shrink-0 rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#1D4ED8] dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                {ui.signIn}
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((o) => !o)}
              aria-label="Toggle navigation menu"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden dark:border-slate-800 dark:bg-slate-950">
            <div className="flex flex-col gap-1.5">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`rounded-lg px-3 py-2 text-left text-sm font-semibold ${
                    section === item.id
                      ? 'bg-[#1E3A8A]/10 text-[#1E3A8A] dark:bg-blue-950/60 dark:text-blue-200'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="mt-3 border-t border-slate-200 pt-3 dark:border-slate-800">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {ui.mediumLabel}
                </span>
                <button
                  type="button"
                  onClick={() => setDarkMode((d) => !d)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 dark:border-slate-800 dark:text-slate-200"
                >
                  {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                  <span>{darkMode ? 'Light' : 'Dark'}</span>
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {LANGUAGES.map((lang) => (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => handleLanguageChange(lang.code)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                      language === lang.code
                        ? 'bg-[#1E3A8A] text-white dark:bg-blue-600'
                        : 'border border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                    }`}
                  >
                    {lang.nativeName}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Workspace Control Toolbar: All 7 Exam Tracks + Instant Medium Switcher + Auto-Translate AI */}
      {isPrimaryWorkspace && (
        <div className="no-print border-b border-slate-200 bg-[#FBFBFD] dark:border-slate-800 dark:bg-slate-950">
          <div className="mx-auto flex max-w-6xl flex-col justify-between gap-3 px-4 py-2.5 sm:px-6 lg:flex-row lg:items-center">
            {/* Track Segmented Controls */}
            <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200/80 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-slate-900">
              {TRACK_KEYS.map((track) => (
                <button
                  key={track}
                  type="button"
                  onClick={() => {
                    handleTrackChange(track);
                    if (section === 'syllabus') {
                      window.setTimeout(() => {
                        document.getElementById('study-navigator')?.scrollIntoView({
                          behavior: 'smooth',
                          block: 'start',
                        });
                      }, 40);
                    }
                  }}
                  className={`whitespace-nowrap shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all ${
                    selectedTrack === track
                      ? 'bg-[#1E3A8A] text-white shadow-xs dark:bg-blue-600'
                      : 'text-slate-600 hover:bg-white/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
                  }`}
                >
                  {TRACK_META[track].shortLabel}
                </button>
              ))}
            </div>

            {/* Instant 5-Language Medium Switcher + Auto-Translate Toggle */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
                <span className="inline-flex items-center gap-1 px-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <Globe className="h-3 w-3 text-[#0D9488] dark:text-teal-400" />
                  <span>{ui.mediumLabel}:</span>
                </span>
                {LANGUAGES.map((lang) => (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => handleLanguageChange(lang.code)}
                    className={`whitespace-nowrap shrink-0 rounded-lg px-2 py-1 text-xs font-semibold transition-colors ${
                      language === lang.code
                        ? 'bg-[#0D9488] text-white dark:bg-teal-600'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    {lang.nativeName}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleAutoTranslateToggle}
                aria-pressed={autoTranslateAI}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  autoTranslateAI
                    ? 'border-[#1E3A8A]/25 bg-[#1E3A8A]/8 text-[#1E3A8A] dark:border-blue-700 dark:bg-blue-950/60 dark:text-blue-200'
                    : 'border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 text-[#D97706]" />
                <span>
                  {ui.autoTranslateLabel}: {autoTranslateAI ? 'ON' : 'OFF'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hero Section (Warm-Ivory Academic Surface + Subtle Assam Map Motif) */}
      {section === 'syllabus' && (
        <section className="no-print relative overflow-hidden border-b border-slate-200 bg-gradient-to-br from-[#FBFBFD] via-[#F8FAFC] to-white dark:border-slate-800 dark:from-slate-900 dark:via-slate-950 dark:to-slate-950">
          <AssamMapBackdrop
            variant="hero"
            className="absolute -right-14 top-1/2 z-0 h-[310px] w-[520px] -translate-y-1/2 opacity-90 sm:right-0 lg:h-[380px] lg:w-[660px]"
          />
          <div className="relative z-10 mx-auto grid max-w-6xl items-center gap-7 px-4 py-7 sm:px-6 lg:grid-cols-12 lg:py-8">
            <div className="flex flex-col justify-center lg:col-span-7">
              <div className="mb-2.5">
                <div className="flex items-center gap-3.5 sm:gap-4">
                  <BrandLogo className="h-12 w-12 sm:h-14 sm:w-14" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                      <span className="brand-wordmark text-3xl font-extrabold tracking-normal sm:text-4xl lg:text-[44px]">
                        আমাৰ সপোন
                      </span>
                      <span className="font-display text-sm font-bold tracking-wide text-[#1E3A8A] sm:text-base dark:text-blue-300">
                        Amar Sapon
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs font-semibold tracking-wide text-[#0D9488] dark:text-teal-300">
                      SEBA • CBSE • JEE • NEET • UPSC • APSC • Govt Jobs
                    </p>
                  </div>
                </div>
                <div className="mt-3 h-0.5 w-28 rounded-full bg-gradient-to-r from-[#1E3A8A] via-[#0D9488] to-[#D97706] dark:from-blue-400 dark:via-teal-400 dark:to-amber-300" />
              </div>
              <h1 className="balance-text mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl lg:text-[32px] lg:leading-[1.18] dark:text-white">
                {ui.heroTitle}
              </h1>
              <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {ui.heroSubtitle}
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    document.getElementById('study-navigator')?.scrollIntoView({
                      behavior: 'smooth',
                      block: 'start',
                    })
                  }
                  className="whitespace-nowrap shrink-0 rounded-lg bg-[#1E3A8A] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#1D4ED8] dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  Explore Tracks &amp; সূচীপত্ৰ
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('classes')}
                  className="whitespace-nowrap shrink-0 rounded-lg border border-[#0D9488]/30 bg-[#0D9488]/10 px-4 py-2.5 text-xs font-semibold text-[#0D9488] transition-colors hover:bg-[#0D9488]/15 dark:border-teal-700 dark:bg-teal-950/50 dark:text-teal-300"
                >
                  {ui.navClasses}
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('doubt_solver')}
                  className="whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  {ui.openDoubtSolver}
                </button>
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
              <img
                src="/src/assets/images/hero_edubharat_study_1796062546336.jpg"
                alt="Students preparing for SEBA, CBSE, JEE, NEET, UPSC, APSC and government exams"
                referrerPolicy="no-referrer"
                className="h-44 w-full rounded-xl object-cover lg:h-56"
              />
            </div>
          </div>
        </section>
      )}

      {/* Main Content Area with Subtle Anchored Assam Map Canvas */}
      <main className="relative overflow-x-clip pb-24">
        <AssamMapBackdrop
          variant="canvas"
          className="fixed inset-x-0 top-28 z-0 mx-auto h-[500px] w-[94vw] max-w-5xl opacity-90 dark:opacity-75"
        />
        <div className="relative z-10">
        {section === 'syllabus' && (
          <SyllabusWorkspace
            chapters={chapters}
            selectedTrack={selectedTrack}
            language={language}
            autoTranslateAI={autoTranslateAI}
            subscriptionTier={subscriptionTier}
            authToken={authToken}
            completedTopicIds={completedTopicIds}
            savedQAs={savedQAs}
            onToggleTopic={(id) => void handleToggleTopic(id)}
            onToggleSaveQA={(entry) => void handleToggleSaveQA(entry)}
            onSelectTrack={handleTrackChange}
            onLanguageChange={handleLanguageChange}
            onUpgradeClick={() => navigateTo('plans')}
          />
        )}

        {section === 'doubt_solver' && (
          <DoubtSolverWorkspace
            selectedTrack={selectedTrack}
            language={language}
            authToken={authToken}
            user={user}
            subscriptionTier={subscriptionTier}
            localDoubts={doubtHistory}
            onDoubtResolved={handleDoubtResolved}
            onUpgradeClick={() => navigateTo('plans')}
          />
        )}

        {section === 'classes' && (
          <ClassesHub
            chapters={chapters}
            selectedTrack={selectedTrack}
            language={language}
            autoTranslateAI={autoTranslateAI}
            subscriptionTier={subscriptionTier}
            authToken={authToken}
            completedTopicIds={completedTopicIds}
            savedQAs={savedQAs}
            onToggleTopic={(id) => void handleToggleTopic(id)}
            onToggleSaveQA={(entry) => void handleToggleSaveQA(entry)}
            onSelectTrack={handleTrackChange}
            onLanguageChange={handleLanguageChange}
            onUpgradeClick={() => navigateTo('plans')}
            launchRequest={blogVideoLaunch}
            onLaunchRequestHandled={() => setBlogVideoLaunch(null)}
          />
        )}

        {section === 'blog' && (
          <BlogSection
            selectedTrack={selectedTrack}
            language={language}
            subscriptionTier={subscriptionTier}
            authToken={authToken}
            initialArticleSlug={initialBlogSlug}
            onClearInitialArticleSlug={() => setInitialBlogSlug(null)}
            onOpenVideoFrame={handleOpenVideoFrameFromBlog}
            onUpgradeClick={() => navigateTo('plans')}
            onLanguageChange={handleLanguageChange}
          />
        )}

        {/* Non-intrusive AdSense Header/Mid Slot (hidden automatically for Pro subscribers) */}
        {(isPrimaryWorkspace || section === 'blog') && (
          <div className="px-4 sm:px-6">
            <AdSlot
              variant="leaderboard"
              subscriptionTier={subscriptionTier}
              onUpgradeClick={() => navigateTo('plans')}
            />
          </div>
        )}

        {section === 'plans' && (
          <PlansSection
            language={language}
            selectedTrack={selectedTrack}
            currentTier={subscriptionTier}
            user={user}
            authToken={authToken}
            onSubscriptionUpdated={(updated) => setUser(updated)}
            onOpenAuthModal={() => setAuthModalOpen(true)}
          />
        )}

        {section === 'admin' &&
          (isAdmin && authToken ? (
            <AdminDashboard
              authToken={authToken}
              onChaptersChanged={() => void fetchChapters(authToken)}
            />
          ) : (
            <AdminAccessDenied onGoHome={() => navigateTo('syllabus')} />
          ))}

        {(section === 'about' ||
          section === 'contact' ||
          section === 'privacy' ||
          section === 'terms' ||
          section === 'disclaimer') && (
          <StaticPages section={section} onNavigate={navigateTo} />
        )}

        {/* Content-End AdSense Slot */}
        {(isPrimaryWorkspace || section === 'blog') && (
          <div className="mx-auto max-w-6xl px-4 pb-10 sm:px-6">
            <AdSlot
              variant="rectangle"
              subscriptionTier={subscriptionTier}
              onUpgradeClick={() => navigateTo('plans')}
            />
          </div>
        )}
        </div>
      </main>

      {/* Footer with Required AdSense Compliance Links */}
      <footer className="no-print border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-4 px-4 py-8 text-xs text-slate-500 sm:flex-row sm:items-center sm:px-6 dark:text-slate-400">
          <div className="flex items-start gap-3">
            <BrandLogo className="mt-0.5 h-8 w-8" />
            <div>
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="brand-wordmark text-xl font-extrabold tracking-normal">
                  আমাৰ সপোন
                </span>
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Amar Sapon © 2026
                </span>
              </div>
              <p className="mt-1">
                SEBA • CBSE • JEE • NEET • UPSC • APSC • Govt Jobs · Assamese, Hindi, Bangla &amp; English
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            {(
              [
                ['blog', 'Study Blog'],
                ['about', 'About Us'],
                ['contact', 'Contact Us'],
                ['privacy', 'Privacy Policy'],
                ['terms', 'Terms & Conditions'],
                ['disclaimer', 'Disclaimer'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => navigateTo(key)}
                className="whitespace-nowrap hover:text-slate-900 hover:underline dark:hover:text-white"
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </footer>

      <AuthModal
        open={authModalOpen}
        defaultTrack={selectedTrack}
        defaultLanguage={language}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />

      <GlobalPrintWatermark />
    </div>
  );
}
