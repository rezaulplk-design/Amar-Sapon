import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Clock,
  FileText,
  Globe,
  HelpCircle,
  Lock,
  Maximize2,
  Search,
  Sparkles,
  Tag,
} from 'lucide-react';
import { SEED_BLOG_POSTS } from '../data/blogSeedData';
import { LANGUAGES, TRACK_META } from '../data/translations';
import {
  BlogArticlePost,
  ExamTrack,
  LanguageCode,
  SubscriptionTier,
} from '../types/edu';
import { buildBlogArticlePdfSpec } from '../utils/pdfExport';
import { syncBlogSeoMetadata } from '../utils/seoManager';
import { WatermarkedPdfModal } from './WatermarkedPdfModal';

interface BlogSectionProps {
  selectedTrack: ExamTrack;
  language: LanguageCode;
  subscriptionTier: SubscriptionTier;
  authToken: string | null;
  initialArticleSlug?: string | null;
  onClearInitialArticleSlug?: () => void;
  onOpenVideoFrame: (post: BlogArticlePost) => void;
  onUpgradeClick: () => void;
  onLanguageChange: (lang: LanguageCode) => void;
}

const BLOG_TRACKS: Array<{ id: ExamTrack | 'ALL'; label: string }> = [
  { id: 'ALL', label: 'All Tracks' },
  { id: 'SEBA', label: 'SEBA' },
  { id: 'CBSE', label: 'CBSE' },
  { id: 'JEE', label: 'JEE' },
  { id: 'NEET', label: 'NEET' },
  { id: 'UPSC', label: 'UPSC' },
  { id: 'APSC', label: 'APSC' },
  { id: 'GOVT_JOBS', label: 'Govt Jobs' },
];

export const BlogSection: React.FC<BlogSectionProps> = ({
  selectedTrack,
  language,
  subscriptionTier,
  authToken,
  initialArticleSlug,
  onClearInitialArticleSlug,
  onOpenVideoFrame,
  onUpgradeClick,
  onLanguageChange,
}) => {
  const [posts, setPosts] = useState<BlogArticlePost[]>(SEED_BLOG_POSTS);
  const [loadingList, setLoadingList] = useState<boolean>(true);
  const [trackFilter, setTrackFilter] = useState<ExamTrack | 'ALL'>('ALL');
  const [langFilter, setLangFilter] = useState<LanguageCode | 'ALL'>('ALL');
  const [vocationalOnly, setVocationalOnly] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [selectedPost, setSelectedPost] = useState<BlogArticlePost | null>(null);
  const [loadingDetail, setLoadingDetail] = useState<boolean>(false);
  const [detailLocked403, setDetailLocked403] = useState<boolean>(false);
  const [pdfOpen, setPdfOpen] = useState<boolean>(false);

  const loadPosts = useCallback(async () => {
    setLoadingList(true);
    try {
      const headers: Record<string, string> = {};
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const res = await fetch('/api/blog/posts', { headers });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.posts)) {
          setPosts(data.posts);
        }
      }
    } catch {
      // keep existing posts fallback
    } finally {
      setLoadingList(false);
    }
  }, [authToken]);

  useEffect(() => {
    void loadPosts();
  }, [loadPosts, subscriptionTier]);

  const openArticle = useCallback(
    async (postSummary: BlogArticlePost | string) => {
      const slugOrId = typeof postSummary === 'string' ? postSummary : postSummary.slug || postSummary.id;
      if (typeof postSummary !== 'string') {
        setSelectedPost(postSummary);
      }
      setDetailLocked403(false);
      setLoadingDetail(true);

      try {
        const headers: Record<string, string> = {};
        if (authToken) headers.Authorization = `Bearer ${authToken}`;
        const res = await fetch(`/api/blog/posts/${encodeURIComponent(slugOrId)}`, { headers });
        if (res.status === 403) {
          const data = await res.json().catch(() => ({}));
          setDetailLocked403(true);
          if (data.post) setSelectedPost(data.post);
        } else if (res.ok) {
          const data = await res.json();
          if (data.post) {
            setSelectedPost(data.post);
            setDetailLocked403(Boolean(data.post.locked));
          }
        }
      } catch {
        // retain summary fallback
      } finally {
        setLoadingDetail(false);
      }
    },
    [authToken]
  );

  // Open initial article if loaded via ?article=<slug> SEO link
  useEffect(() => {
    if (!initialArticleSlug) return;
    void openArticle(initialArticleSlug);
    onClearInitialArticleSlug?.();
  }, [initialArticleSlug, openArticle, onClearInitialArticleSlug]);

  // Sync document SEO title, meta description, OG tags, canonical & Schema.org JSON-LD
  useEffect(() => {
    syncBlogSeoMetadata(selectedPost, true);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (selectedPost) {
        url.searchParams.set('article', selectedPost.slug);
      } else {
        url.searchParams.delete('article');
      }
      window.history.replaceState(null, '', url.toString());
    }
  }, [selectedPost]);

  useEffect(() => {
    return () => {
      syncBlogSeoMetadata(null, false);
    };
  }, []);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((p) => {
      if (trackFilter !== 'ALL' && p.track !== trackFilter) return false;
      if (langFilter !== 'ALL' && p.language !== langFilter) return false;
      if (vocationalOnly && !p.isVocational) return false;
      if (q) {
        const hay = `${p.title} ${p.excerpt} ${p.subject} ${p.classLabel} ${p.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [posts, trackFilter, langFilter, vocationalOnly, searchQuery]);

  const getMediumNativeName = (code: LanguageCode): string =>
    LANGUAGES.find((l) => l.code === code)?.nativeName || 'অসমীয়া';

  const isLockedPost = Boolean(
    selectedPost &&
      (detailLocked403 ||
        selectedPost.locked ||
        (!selectedPost.isFreeSample && subscriptionTier === 'free'))
  );

  // ================= SINGLE ARTICLE READER VIEW =================
  if (selectedPost) {
    const mediumLabel = getMediumNativeName(selectedPost.language);
    return (
      <section className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setSelectedPost(null);
              setDetailLocked403(false);
            }}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>All Study Articles</span>
          </button>

          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span>Blog</span>
            <span>/</span>
            <span className="font-semibold text-[#1E3A8A] dark:text-blue-400">
              {TRACK_META[selectedPost.track]?.shortLabel || selectedPost.track}
            </span>
            <span>/</span>
            <span>{selectedPost.classLabel}</span>
            <span>/</span>
            <span className="font-medium text-slate-700 dark:text-slate-200">{selectedPost.subject}</span>
          </nav>
        </div>

        <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          {/* Article Header */}
          <header className="border-b border-slate-200 bg-gradient-to-br from-[#FBFBFD] via-white to-slate-50 p-6 sm:p-8 dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-slate-950">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span className="rounded-md bg-[#1E3A8A]/10 px-2.5 py-1 text-[#1E3A8A] dark:bg-blue-950/60 dark:text-blue-300">
                {TRACK_META[selectedPost.track]?.shortLabel || selectedPost.track}
              </span>
              {selectedPost.isVocational && (
                <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2.5 py-1 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
                  <Briefcase className="h-3 w-3" />
                  <span>Vocational (NSQF)</span>
                </span>
              )}
              <span className="rounded-md bg-teal-50 px-2.5 py-1 text-[#0D9488] dark:bg-teal-950/60 dark:text-teal-300">
                {mediumLabel}
              </span>
              <span className="rounded-md bg-slate-100 px-2.5 py-1 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {selectedPost.category}
              </span>
              <span
                className={`rounded-md px-2.5 py-1 ${
                  selectedPost.isFreeSample
                    ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                    : 'bg-amber-50 text-amber-900 dark:bg-amber-950/50 dark:text-amber-300'
                }`}
              >
                {selectedPost.isFreeSample ? 'Free Sample' : 'Pro Guide'}
              </span>
            </div>

            <h1 className="mt-4 text-2xl font-extrabold leading-tight tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              {selectedPost.title}
            </h1>

            <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-300">
              {selectedPost.excerpt}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {selectedPost.authorLabel || 'আমাৰ সপোন Academic Desk'}
              </span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock className="h-3.5 w-3.5" />
                {selectedPost.readingTimeMinutes} min read
              </span>
              <span className="tabular-nums">
                Updated: {new Date(selectedPost.updatedAt).toLocaleDateString()}
              </span>
            </div>

            {/* Study Action Bar: Pop-Up Video Frame + Watermarked PDF + Pro Unlock */}
            <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-slate-200/80 pt-5 dark:border-slate-800">
              <button
                type="button"
                onClick={() => onOpenVideoFrame(selectedPost)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#1D4ED8] dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                <span>Open Pop-Up Video Frame</span>
              </button>

              <button
                type="button"
                onClick={() => (isLockedPost ? onUpgradeClick() : setPdfOpen(true))}
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-[#0D9488]/40 bg-[#0D9488]/10 px-4 py-2 text-xs font-semibold text-[#0D9488] transition-colors hover:bg-[#0D9488]/15 dark:border-teal-700 dark:bg-teal-950/50 dark:text-teal-300"
              >
                {isLockedPost ? <Lock className="h-3.5 w-3.5" /> : <FileText className="h-3.5 w-3.5" />}
                <span>{isLockedPost ? 'Unlock Watermarked PDF' : 'Download PDF Notes'}</span>
              </button>

              {subscriptionTier === 'free' && (
                <button
                  type="button"
                  onClick={onUpgradeClick}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Go Ad-Free &amp; Unlock Pro</span>
                </button>
              )}
            </div>
          </header>

          {/* Article Body */}
          <div className="space-y-8 p-6 sm:p-8">
            {loadingDetail && (
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Loading full study notes...
              </p>
            )}

            {/* Structured Study Sections */}
            <div className="space-y-6">
              {selectedPost.headings.map((sec, idx) => (
                <section key={`${sec.heading}-${idx}`} className="space-y-2">
                  <h2 className="text-lg font-bold text-slate-900 sm:text-xl dark:text-white">
                    {sec.heading}
                  </h2>
                  <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700 sm:text-[15px] dark:text-slate-300">
                    {sec.body}
                  </p>
                </section>
              ))}
            </div>

            {/* Key Takeaways Box */}
            {selectedPost.keyTakeaways && selectedPost.keyTakeaways.length > 0 && (
              <section className="rounded-xl border border-teal-200 bg-teal-50/60 p-5 dark:border-teal-900 dark:bg-teal-950/30">
                <h2 className="flex items-center gap-2 text-sm font-bold text-teal-950 dark:text-teal-200">
                  <CheckCircle2 className="h-4 w-4 text-[#0D9488] dark:text-teal-400" />
                  <span>Key Takeaways for Exam Revision</span>
                </h2>
                <ul className="mt-3 space-y-2 text-sm text-slate-800 dark:text-slate-200">
                  {selectedPost.keyTakeaways.map((point, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0D9488]" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* "নিজে উত্তৰ বুজি লওক / How to Understand the Answer" Section */}
            {!isLockedPost &&
              selectedPost.howToUnderstand &&
              selectedPost.howToUnderstand.length > 0 && (
                <section className="space-y-4 rounded-xl border border-indigo-200 bg-indigo-50/50 p-5 dark:border-indigo-900 dark:bg-indigo-950/30">
                  <h2 className="flex items-center gap-2 text-base font-bold text-[#1E3A8A] dark:text-blue-300">
                    <HelpCircle className="h-4 w-4" />
                    <span>নিজে উত্তৰ বুজি লওক / How to Understand the Answer</span>
                  </h2>
                  <div className="space-y-4">
                    {selectedPost.howToUnderstand.map((item, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-indigo-100 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                      >
                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                          {item.prompt}
                        </p>
                        <ol className="mt-3 space-y-1.5 text-xs leading-relaxed text-slate-700 sm:text-sm dark:text-slate-300">
                          {item.logicSteps.map((step, sIdx) => (
                            <li key={sIdx} className="flex items-start gap-2">
                              <span className="tabular-nums font-bold text-[#1E3A8A] dark:text-blue-400">
                                {sIdx + 1}.
                              </span>
                              <span>{step}</span>
                            </li>
                          ))}
                        </ol>
                        {item.finalTakeaway && (
                          <div className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
                            {item.finalTakeaway}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}

            {/* Server 403 / Pro Gate Banner when Article is Locked */}
            {isLockedPost && (
              <section className="rounded-xl border border-amber-200 bg-amber-50/80 p-6 text-center dark:border-amber-900 dark:bg-amber-950/30">
                <Lock className="mx-auto h-8 w-8 text-amber-700 dark:text-amber-300" />
                <h2 className="mt-2 text-base font-bold text-slate-900 dark:text-white">
                  Full Study Guide &amp; Watermarked PDF Reserved for Pro Members
                </h2>
                <p className="mx-auto mt-1.5 max-w-xl text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  Unlock complete step-by-step solved practice notes, &ldquo;নিজে উত্তৰ বুজি লওক&rdquo; breakdowns, watermarked PDF downloads, and ad-free studying across all 7 exam tracks.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={onUpgradeClick}
                    className="whitespace-nowrap shrink-0 rounded-lg bg-[#1E3A8A] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] dark:bg-blue-600"
                  >
                    Unlock Pro Subscription
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenVideoFrame(selectedPost)}
                    className="whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    Open Chapter Video Class
                  </button>
                </div>
              </section>
            )}

            {/* Tags Footer */}
            {selectedPost.tags && selectedPost.tags.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-5 dark:border-slate-800">
                <Tag className="h-3.5 w-3.5 text-slate-400" />
                {selectedPost.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        </article>

        <WatermarkedPdfModal
          open={pdfOpen}
          onClose={() => setPdfOpen(false)}
          spec={buildBlogArticlePdfSpec(selectedPost, mediumLabel)}
          isLocked={isLockedPost}
          onUpgradeClick={onUpgradeClick}
        />
      </section>
    );
  }

  // ================= BLOG HUB DIRECTORY VIEW =================
  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-end dark:border-slate-800">
        <div>
          <p className="text-xs font-semibold text-[#0D9488] dark:text-teal-400">
            আমাৰ সপোন Study Blog · SEBA • CBSE • JEE • NEET • UPSC • APSC • Govt Jobs &amp; NSQF Vocational
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            Exam Guides, Chapter Notes &amp; Solved Articles
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-600 dark:text-slate-300">
            Clean, distraction-free study guides with &ldquo;নিজে উত্তৰ বুজি লওক&rdquo; explanations, direct Pop-Up Video Class links, and watermarked PDF notes in Assamese, Hindi, Bangla, and English.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTrackFilter(selectedTrack)}
            className="whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            Focus: {TRACK_META[selectedTrack].shortLabel}
          </button>
          <button
            type="button"
            onClick={() => setVocationalOnly((v) => !v)}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
              vocationalOnly
                ? 'border-amber-400 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
            }`}
          >
            <Briefcase className="h-3.5 w-3.5" />
            <span>Vocational (NSQF)</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="mb-6 space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            {BLOG_TRACKS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTrackFilter(t.id)}
                className={`whitespace-nowrap shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  trackFilter === t.id
                    ? 'bg-[#1E3A8A] text-white dark:bg-blue-600'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-950">
              <Globe className="h-3.5 w-3.5 text-[#0D9488]" />
              <select
                aria-label="Filter articles by medium"
                value={langFilter}
                onChange={(e) => {
                  const val = e.target.value as LanguageCode | 'ALL';
                  setLangFilter(val);
                  if (val !== 'ALL') {
                    onLanguageChange(val);
                  }
                }}
                className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none dark:text-slate-100"
              >
                <option value="ALL">All Mediums (Default: অসমীয়া)</option>
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.nativeName}
                  </option>
                ))}
              </select>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search chapter, exam, topic..."
                className="w-56 rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 focus:border-[#1E3A8A] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="tabular-nums">
            Showing {filteredPosts.length} of {posts.length} study articles (Active Medium: {getMediumNativeName(language)})
          </span>
          {(trackFilter !== 'ALL' || langFilter !== 'ALL' || vocationalOnly || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setTrackFilter('ALL');
                setLangFilter('ALL');
                setVocationalOnly(false);
                setSearchQuery('');
              }}
              className="font-semibold text-[#1E3A8A] hover:underline dark:text-blue-400"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* Articles Grid */}
      {loadingList && posts.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          Loading study articles...
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
          <BookOpen className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-2 text-sm font-semibold text-slate-800 dark:text-slate-200">
            No articles match your current filter.
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Try switching Track or Medium above to explore all study guides.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredPosts.map((post) => {
            const locked = !post.isFreeSample && subscriptionTier === 'free';
            return (
              <article
                key={post.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md bg-[#1E3A8A]/10 px-2 py-0.5 text-[#1E3A8A] dark:bg-blue-950/60 dark:text-blue-300">
                        {TRACK_META[post.track]?.shortLabel || post.track}
                      </span>
                      <span className="rounded-md bg-teal-50 px-2 py-0.5 text-[#0D9488] dark:bg-teal-950/60 dark:text-teal-300">
                        {getMediumNativeName(post.language)}
                      </span>
                      {post.isVocational && (
                        <span className="rounded-md bg-amber-100 px-2 py-0.5 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
                          Vocational
                        </span>
                      )}
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 ${
                        post.isFreeSample
                          ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                          : 'bg-amber-50 text-amber-900 dark:bg-amber-950/50 dark:text-amber-300'
                      }`}
                    >
                      {locked && <Lock className="h-2.5 w-2.5" />}
                      <span>{post.isFreeSample ? 'Free' : 'Pro'}</span>
                    </span>
                  </div>

                  <p className="mt-2.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {post.classLabel} · {post.subject}
                  </p>

                  <h2 className="mt-1.5 line-clamp-2 text-base font-bold leading-snug text-slate-900 dark:text-white">
                    {post.title}
                  </h2>

                  <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {post.excerpt}
                  </p>
                </div>

                <div className="mt-4 border-t border-slate-100 pt-3.5 dark:border-slate-800">
                  <div className="mb-3 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>{post.category}</span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Clock className="h-3 w-3" />
                      {post.readingTimeMinutes} min
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void openArticle(post)}
                      className="flex-1 whitespace-nowrap rounded-lg bg-[#1E3A8A] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1D4ED8] dark:bg-blue-600 dark:hover:bg-blue-500"
                    >
                      Read Full Guide
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenVideoFrame(post)}
                      title="Open Pop-Up Video Frame for this chapter"
                      className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <Maximize2 className="h-3.5 w-3.5 text-[#0D9488]" />
                      <span>Video</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
