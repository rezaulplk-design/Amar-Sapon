import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  CheckCircle2,
  Copy,
  ImagePlus,
  KeyRound,
  Lock,
  QrCode,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  DEFAULT_PAYMENT_CONFIG,
  PAID_TIER_ORDER,
  computeSavingsPercent,
  formatPlanDisplayName,
  normalizePaymentConfig,
} from '../data/subscriptionConfig';
import { TRACK_META, UI_TRANSLATIONS } from '../data/translations';
import { signInWithGooglePopup, syncFirebaseUserProfile } from '../lib/firebase';
import {
  ExamTrack,
  LanguageCode,
  PaidSubscriptionTier,
  PaymentConfigState,
  PaymentRequest,
  SubscriptionTier,
  UserProfile,
} from '../types/edu';

interface PlansSectionProps {
  language: LanguageCode;
  selectedTrack: ExamTrack;
  currentTier: SubscriptionTier;
  user: UserProfile | null;
  authToken: string | null;
  onSubscriptionUpdated: (updatedUser: UserProfile) => void;
  onOpenAuthModal: () => void;
}

export const PlansSection: React.FC<PlansSectionProps> = ({
  language,
  selectedTrack,
  currentTier,
  user,
  authToken,
  onSubscriptionUpdated,
  onOpenAuthModal,
}) => {
  const ui = UI_TRANSLATIONS[language];

  // Live Editable Plan Fees & UPI ID Configuration
  const [paymentConfig, setPaymentConfig] = useState<PaymentConfigState>(DEFAULT_PAYMENT_CONFIG);
  const [copiedUpi, setCopiedUpi] = useState<boolean>(false);

  // QR Payment Modal / Section State
  const [selectedPlanForPay, setSelectedPlanForPay] = useState<PaidSubscriptionTier>(
    'pro_half_yearly'
  );
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [utrNumber, setUtrNumber] = useState('');
  const [screenshotDataUrl, setScreenshotDataUrl] = useState('');
  const [payTrack, setPayTrack] = useState<ExamTrack>(selectedTrack);
  const [submittingPayment, setSubmittingPayment] = useState(false);
  const [paymentMessage, setPaymentMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [myPayments, setMyPayments] = useState<PaymentRequest[]>([]);

  // Unlock Code State
  const [unlockCodeInput, setUnlockCodeInput] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [unlockMessage, setUnlockMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  useEffect(() => {
    fetch('/api/plans/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.paymentConfig) {
          setPaymentConfig(normalizePaymentConfig(data.paymentConfig));
        }
      })
      .catch(() => {});
  }, []);

  const activePayPlan = paymentConfig.plans[selectedPlanForPay] || DEFAULT_PAYMENT_CONFIG.plans.pro_monthly;

  useEffect(() => {
    const amount = activePayPlan.priceInr;
    const upiUri = `upi://pay?pa=${encodeURIComponent(
      paymentConfig.upiId
    )}&pn=${encodeURIComponent(paymentConfig.payeeName)}&am=${amount}&cu=INR&tn=${encodeURIComponent(
      `AmarSapon-${selectedPlanForPay}`
    )}`;
    QRCode.toDataURL(upiUri, { width: 220, margin: 1 })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [selectedPlanForPay, activePayPlan.priceInr, paymentConfig.upiId, paymentConfig.payeeName]);

  const handleCopyUpiId = async () => {
    try {
      await navigator.clipboard?.writeText(paymentConfig.upiId);
      setCopiedUpi(true);
      window.setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      setCopiedUpi(false);
    }
  };

  useEffect(() => {
    if (!authToken) {
      setMyPayments([]);
      return;
    }
    fetch('/api/payments/my', {
      headers: { Authorization: `Bearer ${authToken}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.paymentRequests) {
          setMyPayments(data.paymentRequests);
        }
      })
      .catch(() => {});
  }, [authToken]);

  const handleScreenshotUpload = (file: File | undefined) => {
    if (!file) return;
    if (file.size > 3.5 * 1024 * 1024) {
      setPaymentMessage({ type: 'err', text: 'Screenshot file must be under 3.5 MB.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setScreenshotDataUrl(reader.result);
        setPaymentMessage(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) {
      onOpenAuthModal();
      return;
    }
    setSubmittingPayment(true);
    setPaymentMessage(null);
    try {
      const res = await fetch('/api/payments/request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          planTier: selectedPlanForPay,
          track: payTrack,
          utrNumber,
          screenshotDataUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPaymentMessage({ type: 'err', text: data.error || 'Could not submit payment request.' });
        return;
      }
      setMyPayments((prev) => [data.paymentRequest, ...prev]);
      setUtrNumber('');
      setScreenshotDataUrl('');
      setPaymentMessage({
        type: 'ok',
        text: 'Payment request submitted with status "pending". Once an admin verifies your UTR, your plan activates automatically.',
      });
    } catch {
      setPaymentMessage({ type: 'err', text: 'Network error submitting payment verification.' });
    } finally {
      setSubmittingPayment(false);
    }
  };

  const handleRedeemCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) {
      onOpenAuthModal();
      return;
    }
    setRedeeming(true);
    setUnlockMessage(null);
    try {
      const res = await fetch('/api/unlock-codes/redeem', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ code: unlockCodeInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setUnlockMessage({ type: 'err', text: data.error || 'Invalid unlock code.' });
        return;
      }
      if (data.user) {
        onSubscriptionUpdated(data.user);
      }
      setUnlockCodeInput('');
      setUnlockMessage({
        type: 'ok',
        text: `Subscription activated immediately (${data.durationDays} days). AdSense ads are now disabled for your account.`,
      });
    } catch {
      setUnlockMessage({ type: 'err', text: 'Network error redeeming unlock code.' });
    } finally {
      setRedeeming(false);
    }
  };

  const monthlyBasePrice = paymentConfig.plans.pro_monthly.priceInr;
  const paidPlanCards = PAID_TIER_ORDER.map((tierId) => {
    const cfg = paymentConfig.plans[tierId];
    const months = Math.max(1, Math.round(cfg.durationDays / 30));
    const autoSavings = computeSavingsPercent(monthlyBasePrice, cfg.priceInr, months);
    const badgeLabel =
      cfg.savingsTag && cfg.savingsTag.trim().length > 0
        ? cfg.savingsTag
        : autoSavings > 0
          ? `Save ${autoSavings}%`
          : 'Starter Pro';

    return {
      ...cfg,
      badgeLabel,
      features: [
        'Unlimited Animated Pop-Up Video & Live Classes (SEBA, CBSE, JEE, NEET, UPSC, APSC, Govt Jobs)',
        'Unlimited 10-Q Timed Mock Tests & Exam Revision Capsule',
        'Watermarked PDF Notes ("আমাৰ সপোন" on every page)',
        'Unlimited Snap & Speak Photo/Voice Doubt Solving',
        '100% Ad-Free workspace across all 4 mediums',
      ],
    };
  });

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6 border-b border-slate-200 pb-6 dark:border-slate-800">
        <p className="text-xs font-semibold text-[#1E3A8A] dark:text-blue-400">
          Flexible Student Subscriptions · Monthly, Quarterly, Half-Yearly &amp; Yearly
        </p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
          {ui.plansTitle}
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
          Pick Monthly, Quarterly, Half-Yearly, or Yearly access, pay via the active UPI ID or QR Code, or redeem an institutional Unlock Code to unlock full subscriber benefits immediately.
        </p>
      </div>

      {/* Free Starter Summary Banner */}
      <div className="mb-6 flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-bold text-slate-900 dark:text-white">Free Learner Starter (₹0)</span>
            {currentTier === 'free' && (
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                Current Plan
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Includes free sample chapters, 5-Q sample mock tests, 5 doubts/day, and ad-supported study across Assamese, Hindi, Bangla &amp; English.
          </p>
        </div>
        {currentTier !== 'free' && (
          <div className="shrink-0 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300">
            Active: {formatPlanDisplayName(currentTier, paymentConfig)}
            {user?.subscriptionExpiresAt
              ? ` · Valid till ${new Date(user.subscriptionExpiresAt).toLocaleDateString()}`
              : ''}
          </div>
        )}
      </div>

      {/* 4 Paid Subscription Plans Grid: Monthly, Quarterly, Half-Yearly, Yearly */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {paidPlanCards.map((plan) => {
          const isCurrent = currentTier === plan.id;
          const isFeatured = plan.id === 'pro_half_yearly' || plan.id === 'ranker_annual';
          const isSelectedForPay = selectedPlanForPay === plan.id;
          return (
            <div
              key={plan.id}
              className={`flex flex-col rounded-2xl border bg-white p-5 shadow-sm transition-shadow hover:shadow-md dark:bg-slate-900 ${
                isSelectedForPay
                  ? 'border-[#1E3A8A] ring-2 ring-[#1E3A8A]/20 dark:border-blue-500'
                  : isFeatured
                    ? 'border-[#0D9488]/60 dark:border-teal-600'
                    : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  {plan.shortLabel}
                </span>
                {plan.badgeLabel && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10.5px] font-bold ${
                      plan.id === 'ranker_annual'
                        ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200'
                        : 'bg-teal-50 text-[#0D9488] dark:bg-teal-950/60 dark:text-teal-300'
                    }`}
                  >
                    <Sparkles className="h-2.5 w-2.5" />
                    <span>{plan.badgeLabel}</span>
                  </span>
                )}
              </div>

              <h3 className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white">{plan.name}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">{plan.audience}</p>

              <div className="mt-3.5 flex items-baseline gap-1.5">
                <span className="tabular-nums text-3xl font-extrabold text-slate-900 dark:text-white">
                  ₹{plan.priceInr.toLocaleString('en-IN')}
                </span>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  / {plan.durationLabel}
                </span>
              </div>

              <ul className="mt-4 flex-1 space-y-2.5 border-t border-slate-100 pt-4 text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:text-slate-300">
                {plan.features.map((feat, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0D9488] dark:text-teal-400" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-5">
                {isCurrent ? (
                  <div className="w-full rounded-lg border border-emerald-200 bg-emerald-50 py-2 text-center text-xs font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300">
                    Current Active Plan
                    {user?.subscriptionExpiresAt
                      ? ` (${new Date(user.subscriptionExpiresAt).toLocaleDateString()})`
                      : ''}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPlanForPay(plan.id);
                      document.getElementById('qr-payment-panel')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className={`w-full whitespace-nowrap rounded-lg py-2.5 text-xs font-semibold transition-colors ${
                      isSelectedForPay
                        ? 'bg-[#0D9488] text-white hover:bg-teal-700 dark:bg-teal-600'
                        : 'bg-[#1E3A8A] text-white hover:bg-[#1D4ED8] dark:bg-blue-600 dark:hover:bg-blue-500'
                    }`}
                  >
                    Select {plan.shortLabel} (₹{plan.priceInr.toLocaleString('en-IN')})
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* QR Code Payment & Unlock Code Redemption Grid */}
      <div id="qr-payment-panel" className="mt-10 grid gap-8 lg:grid-cols-12">
        {/* QR Code Payment Request Form */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-4 dark:border-slate-800">
            <QrCode className="h-5 w-5 text-indigo-800 dark:text-indigo-400" />
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Pay via UPI ID / QR Code &amp; Submit UTR
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                1. Scan QR or copy UPI ID · 2. Pay the exact plan fee via GPay/PhonePe/Paytm/BHIM · 3. Submit UTR ID below.
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-6 sm:grid-cols-12">
            <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-4 text-center sm:col-span-5 dark:border-slate-800 dark:bg-slate-950">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="UPI QR Code for আমাৰ সপোন (Amar Sapon)"
                  className="h-44 w-44 rounded-lg bg-white p-2"
                />
              ) : (
                <div className="flex h-44 w-44 items-center justify-center rounded-lg border border-slate-200 bg-white text-xs text-slate-400">
                  Generating QR...
                </div>
              )}

              <div className="mt-3 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Official UPI ID ({paymentConfig.payeeName})
                </p>
                <p className="mt-1 select-all break-all font-mono text-xs font-bold text-slate-900 dark:text-white">
                  {paymentConfig.upiId}
                </p>
                <button
                  type="button"
                  onClick={() => void handleCopyUpiId()}
                  className="mt-2 inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <Copy className="h-3.5 w-3.5 shrink-0 text-[#0D9488]" />
                  <span>
                    {copiedUpi ? `Copied ${paymentConfig.upiId}!` : `Copy UPI ID (${paymentConfig.upiId})`}
                  </span>
                </button>
              </div>

              <p className="tabular-nums mt-2 text-xs font-semibold text-[#1E3A8A] dark:text-blue-300">
                Payable: ₹{activePayPlan.priceInr.toLocaleString('en-IN')} ({activePayPlan.durationLabel})
              </p>
            </div>

            <form onSubmit={handlePaymentSubmit} className="space-y-3.5 sm:col-span-7">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Select Plan (Monthly / Quarterly / Half-Yearly / Yearly)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {PAID_TIER_ORDER.map((tierId) => {
                    const pCfg = paymentConfig.plans[tierId];
                    const active = selectedPlanForPay === tierId;
                    return (
                      <button
                        key={tierId}
                        type="button"
                        onClick={() => setSelectedPlanForPay(tierId)}
                        className={`rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                          active
                            ? 'border-[#1E3A8A] bg-indigo-50 text-indigo-950 dark:border-blue-500 dark:bg-indigo-950 dark:text-blue-100'
                            : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                        }`}
                      >
                        <div className="font-bold">{pCfg.shortLabel}</div>
                        <div className="tabular-nums text-[11px] opacity-80">
                          ₹{pCfg.priceInr.toLocaleString('en-IN')} · {pCfg.durationDays}d
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Primary Exam Track
                </label>
                <select
                  value={payTrack}
                  onChange={(e) => setPayTrack(e.target.value as ExamTrack)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {(['SEBA', 'CBSE', 'JEE', 'NEET', 'UPSC', 'APSC', 'GOVT_JOBS'] as ExamTrack[]).map((tr) => (
                    <option key={tr} value={tr}>
                      {TRACK_META[tr].fullTitle}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  UTR / Transaction Reference ID *
                </label>
                <input
                  type="text"
                  required
                  minLength={6}
                  maxLength={48}
                  value={utrNumber}
                  onChange={(e) => setUtrNumber(e.target.value)}
                  placeholder="e.g. 432918273645"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-indigo-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Payment Screenshot (Optional)
                </label>
                <label className="flex cursor-pointer items-center justify-between rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <ImagePlus className="h-3.5 w-3.5" />
                    <span>{screenshotDataUrl ? 'Screenshot attached' : 'Attach UPI receipt image'}</span>
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleScreenshotUpload(e.target.files?.[0])}
                  />
                  {screenshotDataUrl && (
                    <button
                      type="button"
                      onClick={(ev) => {
                        ev.preventDefault();
                        setScreenshotDataUrl('');
                      }}
                      className="text-rose-600 hover:underline"
                    >
                      Remove
                    </button>
                  )}
                </label>
              </div>

              {paymentMessage && (
                <div
                  className={`rounded-lg border px-3 py-2 text-xs ${
                    paymentMessage.type === 'ok'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200'
                      : 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200'
                  }`}
                >
                  {paymentMessage.text}
                </div>
              )}

              <button
                type="submit"
                disabled={submittingPayment}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#1E3A8A] py-2.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>
                  {!user
                    ? 'Sign In to Submit Payment'
                    : submittingPayment
                      ? 'Submitting Request...'
                      : 'Submit Payment for Verification'}
                </span>
              </button>
            </form>
          </div>
        </div>

        {/* Instant Unlock Code Redemption + Student Payment Status */}
        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-4 dark:border-slate-800">
              <KeyRound className="h-5 w-5 text-indigo-800 dark:text-indigo-400" />
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Have an Unlock Code?
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Redeem a scholarship, school, or verified activation code to unlock Pro immediately.
                </p>
              </div>
            </div>

            <form onSubmit={handleRedeemCode} className="mt-4 space-y-3">
              <input
                type="text"
                required
                value={unlockCodeInput}
                onChange={(e) => setUnlockCodeInput(e.target.value.toUpperCase())}
                placeholder="Enter code (e.g. EDU-8A4C1F)"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 font-mono text-sm uppercase text-slate-900 focus:border-indigo-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              {unlockMessage && (
                <div
                  className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                    unlockMessage.type === 'ok'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200'
                      : 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200'
                  }`}
                >
                  {unlockMessage.type === 'ok' && <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
                  <span>{unlockMessage.text}</span>
                </div>
              )}
              <button
                type="submit"
                disabled={redeeming}
                className="w-full rounded-lg bg-slate-900 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900"
              >
                {!user
                  ? 'Sign In to Redeem Code'
                  : redeeming
                    ? 'Verifying Code...'
                    : 'Activate Unlock Code'}
              </button>
            </form>
          </div>

          {user && myPayments.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h4 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
                Your Submitted Payment Requests
              </h4>
              <div className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
                {myPayments.map((p) => (
                  <div key={p.id} className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0">
                    <div>
                      <p className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                        UTR: {p.utrNumber}
                      </p>
                      <p className="text-slate-500 dark:text-slate-400">
                        {formatPlanDisplayName(p.planTier, paymentConfig)} · ₹{p.amountInr}
                      </p>
                    </div>
                    <span
                      className={`font-semibold uppercase ${
                        p.status === 'approved'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : p.status === 'rejected'
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {p.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Concrete Comparison Table */}
      <div className="mt-10 overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
              <th className="px-5 py-3.5">Capability</th>
              <th className="px-5 py-3.5">Free Learner</th>
              <th className="px-5 py-3.5">Paid Subscriber (Monthly / Quarterly / Half-Yearly / Yearly)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs sm:text-sm dark:divide-slate-800">
            {[
              ['Syllabus & Pop-Up Video Classes', 'Free samples only', 'All chapters unlocked across all 7 tracks'],
              ['Timed Mock Tests & Scorecards', '5-Q sample sets', 'Unlimited 10-Q & Full Mocks with review'],
              ['Exam Revision Capsule & Tracker', 'Sample preview', 'Full 2/3/4M Bank, Answer Logic & Progress'],
              ['Watermarked PDF Downloads ("আমাৰ সপোন")', 'Sample chapters only', 'Unlimited multi-page watermarked PDFs'],
              ['Snap & Speak Photo/Voice Doubts', '5 queries / day', 'Unlimited Photo, Voice & Text doubts'],
              ['Study Blog & Solved Guides', 'Free sample guides', 'All Pro study guides & PDF downloads unlocked'],
              ['Study Mediums (AS / HI / BN / EN)', 'Assamese, Hindi, Bangla & English', 'Assamese, Hindi, Bangla & English'],
              ['Advertisement Display', 'AdSense enabled', '100% Ad-Free workspace'],
            ].map(([cap, freeVal, proVal]) => (
              <tr key={cap} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                <td className="px-5 py-3 font-medium text-slate-900 dark:text-white">{cap}</td>
                <td className="tabular-nums px-5 py-3 text-slate-600 dark:text-slate-400">{freeVal}</td>
                <td className="tabular-nums px-5 py-3 font-medium text-indigo-900 dark:text-indigo-300">
                  {proVal}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};

interface AuthModalProps {
  open: boolean;
  defaultTrack: ExamTrack;
  defaultLanguage: LanguageCode;
  onClose: () => void;
  onAuthenticated: (token: string, user: UserProfile) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  defaultTrack,
  defaultLanguage,
  onClose,
  onAuthenticated,
}) => {
  const [mode, setMode] = useState<'login' | 'register' | 'admin'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [adminPasscode, setAdminPasscode] = useState('');
  const [adminMeta, setAdminMeta] = useState<{
    hasAdmin: boolean;
    adminEmailHint: string;
    envPasscodeConfigured: boolean;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    fetch('/api/auth/admin-status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setAdminMeta(d);
      })
      .catch(() => {});
  }, [open]);

  if (!open) return null;

  const submitAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      if (mode === 'admin') {
        const res = await fetch('/api/auth/claim-admin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: name || 'Amar Sapon Admin',
            email,
            password,
            passcode: adminPasscode,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || 'Could not authenticate admin.');
        } else {
          onAuthenticated(data.token, data.user);
          onClose();
        }
        return;
      }

      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body =
        mode === 'login'
          ? { email, password }
          : {
              name,
              email,
              password,
              preferredTrack: defaultTrack,
              preferredLanguage: defaultLanguage,
            };
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Authentication failed.');
      } else {
        onAuthenticated(data.token, data.user);
        onClose();
      }
    } catch {
      setError('Network error during authentication.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      const fbUser = await signInWithGooglePopup();
      await syncFirebaseUserProfile(fbUser, {
        preferredTrack: defaultTrack,
        preferredLanguage: defaultLanguage,
        autoTranslateAI: true,
      });
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.toLowerCase().includes('popup-closed')) {
        setError('Could not complete Google Sign-In. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/demo', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not load demo profile.');
      } else {
        onAuthenticated(data.token, data.user);
        onClose();
      }
    } catch {
      setError('Network error signing into demo account.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            {mode === 'login'
              ? 'Sign In to আমাৰ সপোন (Amar Sapon)'
              : mode === 'register'
                ? 'Create Student Account'
                : 'Admin Setup & Access'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in"
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`flex-1 rounded-md py-1.5 text-xs font-medium ${
              mode === 'login'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`flex-1 rounded-md py-1.5 text-xs font-medium ${
              mode === 'register'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Register
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('admin');
              setError(null);
              if (!email && adminMeta?.adminEmailHint) {
                setEmail(adminMeta.adminEmailHint);
              }
            }}
            className={`flex-1 rounded-md py-1.5 text-xs font-medium ${
              mode === 'admin'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Admin Setup
          </button>
        </div>

        <form onSubmit={submitAuth} className="mt-4 space-y-3.5">
          {mode === 'admin' && (
            <div className="flex items-start gap-2 rounded-lg border border-indigo-200 bg-indigo-50/70 p-3 text-xs text-indigo-900 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-200">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                {adminMeta?.hasAdmin && !adminMeta?.envPasscodeConfigured
                  ? 'Admin is already claimed. Use the Sign In tab with your admin email & password.'
                  : 'Claim first-run Admin access by setting your admin email and password below.'}
              </span>
            </div>
          )}

          {(mode === 'register' || mode === 'admin') && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Full Name
              </label>
              <input
                type="text"
                required={mode === 'register'}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={mode === 'admin' ? 'Amar Sapon Administrator' : 'e.g. Rimjim Baruah'}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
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

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          {mode === 'admin' && adminMeta?.envPasscodeConfigured && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Server Admin Passcode
              </label>
              <input
                type="password"
                required
                value={adminPasscode}
                onChange={(e) => setAdminPasscode(e.target.value)}
                placeholder="Enter ADMIN_PASSCODE"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          )}

          {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-indigo-900 py-2.5 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-50 dark:bg-indigo-600"
          >
            {loading
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In'
                : mode === 'register'
                  ? 'Create Student Account'
                  : 'Claim Admin Access'}
          </button>
        </form>

        {mode !== 'admin' && (
          <div className="mt-4 space-y-2 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleGoogleSignIn()}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50/80 py-2.5 text-xs font-semibold text-indigo-950 hover:bg-indigo-100 disabled:opacity-50 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-100 dark:hover:bg-indigo-950"
            >
              <span>Continue with Google (Cloud Cache &amp; Q&amp;A Sync)</span>
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleDemoLogin()}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Instant Demo Student Sign-In (আমাৰ সপোন Demo)
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
