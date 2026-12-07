import { BlogArticlePost } from '../types/edu';

const DEFAULT_TITLE =
  'আমাৰ সপোন (Amar Sapon) — SEBA • CBSE • JEE • NEET • UPSC • APSC • Govt Jobs';
const DEFAULT_DESCRIPTION =
  'আমাৰ সপোন (Amar Sapon) is a multilingual AI learning hub for SEBA, CBSE, JEE, NEET, UPSC, APSC, and Govt Jobs Exams in Assamese, Hindi, Bangla, and English.';

const DYNAMIC_LD_SCRIPT_ID = 'amar-sapon-dynamic-ld-json';

function upsertMeta(attrName: 'name' | 'property', attrValue: string, content: string): void {
  if (typeof document === 'undefined') return;
  let el = document.querySelector(`meta[${attrName}="${attrValue}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(url: string): void {
  if (typeof document === 'undefined') return;
  let link = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', url);
}

function setStructuredData(data: Record<string, unknown> | null): void {
  if (typeof document === 'undefined') return;
  const existing = document.getElementById(DYNAMIC_LD_SCRIPT_ID);
  if (!data) {
    if (existing) existing.remove();
    return;
  }
  const scriptEl =
    (existing as HTMLScriptElement | null) ||
    (() => {
      const s = document.createElement('script');
      s.id = DYNAMIC_LD_SCRIPT_ID;
      s.type = 'application/ld+json';
      document.head.appendChild(s);
      return s;
    })();
  scriptEl.textContent = JSON.stringify(data);
}

export function syncBlogSeoMetadata(activeArticle: BlogArticlePost | null, isBlogSection: boolean): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  if (!isBlogSection) {
    document.title = DEFAULT_TITLE;
    upsertMeta('name', 'description', DEFAULT_DESCRIPTION);
    upsertMeta('property', 'og:title', 'আমাৰ সপোন (Amar Sapon) — AI Learning Hub');
    upsertMeta('property', 'og:description', DEFAULT_DESCRIPTION);
    upsertMeta('property', 'og:type', 'website');
    upsertMeta('name', 'twitter:title', DEFAULT_TITLE);
    upsertMeta('name', 'twitter:description', DEFAULT_DESCRIPTION);
    upsertCanonical(window.location.origin + window.location.pathname);
    setStructuredData(null);
    return;
  }

  if (activeArticle) {
    const title = `${activeArticle.title} | আমাৰ সপোন (Amar Sapon)`;
    const description = activeArticle.metaDescription || activeArticle.excerpt;
    const shareUrl = `${window.location.origin}${window.location.pathname}?article=${encodeURIComponent(
      activeArticle.slug
    )}`;

    document.title = title;
    upsertMeta('name', 'description', description);
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:type', 'article');
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', description);
    upsertCanonical(shareUrl);

    setStructuredData({
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: activeArticle.title,
      description,
      inLanguage: activeArticle.language,
      datePublished: activeArticle.createdAt,
      dateModified: activeArticle.updatedAt,
      author: {
        '@type': 'Organization',
        name: activeArticle.authorLabel || 'আমাৰ সপোন Academic Desk',
      },
      publisher: {
        '@type': 'Organization',
        name: 'আমাৰ সপোন (Amar Sapon)',
      },
      about: `${activeArticle.track} · ${activeArticle.classLabel} · ${activeArticle.subject}`,
      keywords: activeArticle.tags.join(', '),
      url: shareUrl,
    });
    return;
  }

  const blogHubTitle = 'Study Blog & Exam Notes | আমাৰ সপোন (Amar Sapon)';
  const blogHubDesc =
    'Browse SEO study guides, solved practice notes, chapter breakdowns, and exam tips for SEBA, CBSE, JEE, NEET, UPSC, APSC, Govt Jobs & NSQF Vocational in Assamese, Hindi, Bangla & English.';
  const hubUrl = `${window.location.origin}${window.location.pathname}?section=blog`;

  document.title = blogHubTitle;
  upsertMeta('name', 'description', blogHubDesc);
  upsertMeta('property', 'og:title', blogHubTitle);
  upsertMeta('property', 'og:description', blogHubDesc);
  upsertMeta('property', 'og:type', 'website');
  upsertMeta('name', 'twitter:title', blogHubTitle);
  upsertMeta('name', 'twitter:description', blogHubDesc);
  upsertCanonical(hubUrl);

  setStructuredData({
    '@context': 'https://schema.org',
    '@type': 'Blog',
    name: 'আমাৰ সপোন (Amar Sapon) Study Blog',
    description: blogHubDesc,
    url: hubUrl,
    publisher: {
      '@type': 'Organization',
      name: 'আমাৰ সপোন (Amar Sapon)',
    },
  });
}
