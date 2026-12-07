import React, { useState } from 'react';
import { CheckCircle2, Mail, MapPin, Send, ShieldCheck } from 'lucide-react';
import { AppSection } from '../types/edu';

interface StaticPagesProps {
  section: Extract<AppSection, 'about' | 'contact' | 'privacy' | 'terms' | 'disclaimer'>;
  onNavigate: (section: AppSection) => void;
}

export const StaticPages: React.FC<StaticPagesProps> = ({ section, onNavigate }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setStatus(null);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, subject, message }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus({ type: 'error', text: data.error || 'Could not send message.' });
      } else {
        setStatus({ type: 'success', text: data.message });
        setName('');
        setEmail('');
        setSubject('');
        setMessage('');
      }
    } catch {
      setStatus({ type: 'error', text: 'Network error while submitting form.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex flex-wrap items-center gap-4 border-b border-slate-200 pb-4 text-sm dark:border-slate-800">
        {(
          [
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
            onClick={() => onNavigate(key)}
            className={`whitespace-nowrap shrink-0 pb-1 font-medium transition-colors ${
              section === key
                ? 'border-b-2 border-indigo-800 text-indigo-900 dark:border-indigo-400 dark:text-indigo-300'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {section === 'about' && (
        <article className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          <h1 className="balance-text text-2xl font-bold text-slate-900 sm:text-3xl dark:text-white">
            About আমাৰ সপোন (Amar Sapon)
          </h1>
          <p className="leading-relaxed text-slate-600 dark:text-slate-300">
            আমাৰ সপোন (Amar Sapon) is an inclusive, AI-powered bilingual and multilingual academic preparation hub helping students achieve their academic and career dreams across SEBA (Classes I–XII / HSLC), CBSE (Classes I–XII), JEE, NEET, UPSC, APSC, and State &amp; Central Government Recruitment examinations (ADRE, SSC, Banking, Railways).
          </p>
          <div className="grid gap-6 border-t border-slate-100 pt-6 sm:grid-cols-2 dark:border-slate-800">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">Regional Language Equity</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Every student deserves clear, exam-accurate explanations in their mother tongue. Our Auto-Translate AI translates concept notes, 2/3/4 mark answers, and doubt solutions into Assamese, Hindi, and Bangla while retaining essential English technical terminology.
              </p>
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">Editorial &amp; Pedagogical Standards</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Syllabus units follow official SEBA, NCERT, NTA, and recruitment board blueprints. Each chapter pairs structured topic checklists with marking-scheme Q&amp;A banks, printable PDF study sheets, and multimodal doubt verification.
              </p>
            </div>
          </div>
        </article>
      )}

      {section === 'contact' && (
        <div className="grid gap-8 rounded-xl border border-slate-200 bg-white p-6 sm:grid-cols-5 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="space-y-4 sm:col-span-2">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Contact Us</h1>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Questions regarding syllabus content, regional language corrections, institutional partnerships, or subscription billing? Reach our editorial and student support team.
            </p>
            <div className="space-y-3 border-t border-slate-100 pt-4 text-sm text-slate-600 dark:border-slate-800 dark:text-slate-400">
              <div className="flex items-start gap-2.5">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-indigo-800 dark:text-indigo-400" />
                <span>support@amarsapon.in</span>
              </div>
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-indigo-800 dark:text-indigo-400" />
                <span>GS Road, Guwahati, Assam 781005, India</span>
              </div>
            </div>
          </div>

          <form onSubmit={handleContactSubmit} className="space-y-4 sm:col-span-3">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@example.com"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Subject
              </label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Syllabus feedback, billing, or school partnership"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Message
              </label>
              <textarea
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write your query..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            {status && (
              <div
                className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                  status.type === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300'
                    : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300'
                }`}
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{status.text}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-900 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-indigo-800 disabled:opacity-50 dark:bg-indigo-600 dark:hover:bg-indigo-500"
            >
              <Send className="h-4 w-4" />
              <span>{submitting ? 'Sending...' : 'Send Message'}</span>
            </button>
          </form>
        </div>
      )}

      {section === 'privacy' && (
        <article className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-slate-600 sm:p-8 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          <div className="flex items-center gap-2 text-indigo-900 dark:text-indigo-300">
            <ShieldCheck className="h-5 w-5" />
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Privacy Policy</h1>
          </div>
          <p className="text-xs text-slate-500">Effective Date: November 2026</p>
          <p>
            আমাৰ সপোন (Amar Sapon) respects student and educator privacy. We collect only the information required to deliver personalized exam tracks, save syllabus progress, store doubt history, and manage subscription access (name, email, selected exam track, and preferred language).
          </p>
          <h2 className="pt-2 text-base font-semibold text-slate-900 dark:text-white">1. Uploaded Photos &amp; Voice Queries</h2>
          <p>
            Textbook images and microphone audio submitted to the Snap &amp; Speak Doubt Solver are processed strictly to transcribe and explain your academic question. They are not sold to third parties.
          </p>
          <h2 className="pt-2 text-base font-semibold text-slate-900 dark:text-white">2. Google AdSense &amp; Cookies</h2>
          <p>
            Free-tier learners may see non-intrusive advertisements served through Google AdSense. Third-party vendors, including Google, use cookies to serve ads based on prior visits. Users can opt out of personalized advertising via Google Ads Settings or upgrade to an ad-free subscription tier.
          </p>
          <h2 className="pt-2 text-base font-semibold text-slate-900 dark:text-white">3. Data Security &amp; Retention</h2>
          <p>
            Passwords are salted and cryptographically hashed before storage. Students may request account or data deletion at any time via support@amarsapon.in.
          </p>
        </article>
      )}

      {section === 'terms' && (
        <article className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-slate-600 sm:p-8 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Terms &amp; Conditions</h1>
          <p>
            By accessing আমাৰ সপোন (Amar Sapon), you agree to use all syllabus guides, 2/3/4 mark Q&amp;A sheets, video lessons, and AI doubt explanations for personal educational study.
          </p>
          <h2 className="pt-2 text-base font-semibold text-slate-900 dark:text-white">1. Permitted Use</h2>
          <p>
            Printable PDF study sheets are licensed for individual student revision and classroom reference. Bulk commercial redistribution or automated scraping of Q&amp;A banks is prohibited.
          </p>
          <h2 className="pt-2 text-base font-semibold text-slate-900 dark:text-white">2. Subscription Tiers</h2>
          <p>
            Free accounts include sample chapters and up to 5 daily Snap &amp; Speak AI queries. Paid plans unlock full syllabus chapters, unlimited doubt solving, premium replays, and an ad-free workspace.
          </p>
        </article>
      )}

      {section === 'disclaimer' && (
        <article className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-slate-600 sm:p-8 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Academic Disclaimer</h1>
          <p>
            আমাৰ সপোন (Amar Sapon) is an independent educational study platform and is not officially affiliated with SEBA (Board of Secondary Education, Assam), CBSE, NTA, UPSC, SSC, or any government recruitment commission.
          </p>
          <p>
            While AI-generated translations, lesson summaries, and step-by-step solutions are structured for high academic accuracy, students should always cross-verify official exam notifications, prescribed textbooks, and marking scheme updates published by their respective boards.
          </p>
        </article>
      )}
    </section>
  );
};
