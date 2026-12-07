import type {
  PaidSubscriptionTier,
  PaymentConfigState,
  SubscriptionPlanConfig,
  SubscriptionTier,
} from '../types/edu.ts';

export const PAID_TIER_ORDER: PaidSubscriptionTier[] = [
  'pro_monthly',
  'pro_quarterly',
  'pro_half_yearly',
  'ranker_annual',
];

export const DEFAULT_PAYMENT_CONFIG: PaymentConfigState = {
  upiId: '8638715012@ptsbi',
  payeeName: 'Amar Sapon',
  updatedAt: '2026-12-07T00:00:00.000Z',
  plans: {
    pro_monthly: {
      id: 'pro_monthly',
      name: 'Monthly Pro',
      shortLabel: 'Monthly',
      durationLabel: '1 Month (30 Days)',
      durationDays: 30,
      priceInr: 199,
      savingsTag: 'Starter Pro',
      audience: 'Flexible 1-Month Access',
    },
    pro_quarterly: {
      id: 'pro_quarterly',
      name: 'Quarterly Pro',
      shortLabel: 'Quarterly',
      durationLabel: '3 Months (90 Days)',
      durationDays: 90,
      priceInr: 499,
      savingsTag: 'Save 16%',
      audience: 'Term & Unit Exam Prep',
    },
    pro_half_yearly: {
      id: 'pro_half_yearly',
      name: 'Half-Yearly Pro',
      shortLabel: 'Half-Yearly',
      durationLabel: '6 Months (180 Days)',
      durationDays: 180,
      priceInr: 899,
      savingsTag: 'Save 25% · Popular',
      audience: 'Pre-Board & Entrance Focus',
    },
    ranker_annual: {
      id: 'ranker_annual',
      name: 'Yearly Ranker',
      shortLabel: 'Yearly',
      durationLabel: '12 Months (365 Days)',
      durationDays: 365,
      priceInr: 1499,
      savingsTag: 'Best Value · Save 37%',
      audience: 'Full-Year Ranker Access',
    },
  },
};

export function normalizePaymentConfig(raw?: Partial<PaymentConfigState> | null): PaymentConfigState {
  const base = structuredClone(DEFAULT_PAYMENT_CONFIG);
  if (!raw || typeof raw !== 'object') return base;

  const rawUpi = typeof raw.upiId === 'string' ? raw.upiId.trim() : '';
  const upiId =
    rawUpi.length >= 5 && rawUpi.toLowerCase() !== 'amarsapon@upi'
      ? rawUpi
      : base.upiId;
  const payeeName =
    typeof raw.payeeName === 'string' && raw.payeeName.trim().length >= 2
      ? raw.payeeName.trim()
      : base.payeeName;

  const nextPlans = { ...base.plans };
  for (const tier of PAID_TIER_ORDER) {
    const incoming = raw.plans?.[tier];
    const def = base.plans[tier];
    if (incoming && typeof incoming === 'object') {
      const priceNum = Number(incoming.priceInr);
      const durNum = Number(incoming.durationDays);
      nextPlans[tier] = {
        ...def,
        name:
          typeof incoming.name === 'string' && incoming.name.trim()
            ? incoming.name.trim().slice(0, 60)
            : def.name,
        shortLabel:
          typeof incoming.shortLabel === 'string' && incoming.shortLabel.trim()
            ? incoming.shortLabel.trim().slice(0, 30)
            : def.shortLabel,
        durationLabel:
          typeof incoming.durationLabel === 'string' && incoming.durationLabel.trim()
            ? incoming.durationLabel.trim().slice(0, 40)
            : def.durationLabel,
        durationDays:
          Number.isFinite(durNum) && durNum >= 1 && durNum <= 730
            ? Math.round(durNum)
            : def.durationDays,
        priceInr:
          Number.isFinite(priceNum) && priceNum >= 1 && priceNum <= 99999
            ? Math.round(priceNum)
            : def.priceInr,
        savingsTag:
          typeof incoming.savingsTag === 'string'
            ? incoming.savingsTag.trim().slice(0, 40)
            : def.savingsTag,
        audience:
          typeof incoming.audience === 'string' && incoming.audience.trim()
            ? incoming.audience.trim().slice(0, 80)
            : def.audience,
      };
    }
  }

  return {
    upiId,
    payeeName,
    plans: nextPlans,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : base.updatedAt,
  };
}

export function getPlanConfig(
  config: PaymentConfigState,
  tier: PaidSubscriptionTier
): SubscriptionPlanConfig {
  return config.plans[tier] || DEFAULT_PAYMENT_CONFIG.plans[tier];
}

export function formatPlanDisplayName(
  tier: SubscriptionTier | string,
  config?: PaymentConfigState
): string {
  if (tier === 'free') return 'Free Learner';
  if (tier in DEFAULT_PAYMENT_CONFIG.plans) {
    const key = tier as PaidSubscriptionTier;
    return (config?.plans[key] || DEFAULT_PAYMENT_CONFIG.plans[key]).name;
  }
  return 'Pro Subscriber';
}

export function computeSavingsPercent(
  monthlyPrice: number,
  planPrice: number,
  months: number
): number {
  if (months <= 1 || monthlyPrice <= 0) return 0;
  const full = monthlyPrice * months;
  if (planPrice >= full) return 0;
  return Math.round(((full - planPrice) / full) * 100);
}
