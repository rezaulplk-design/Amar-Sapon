export interface TeacherPersona {
  id: string;
  name: string;
  title: string;
  subjectGroup: string;
  subjectKeywords?: string[];
  gender: 'male' | 'female';
  avatar: string;
  voiceStyle: string;
  attireNote: string;
  accentHex: string;
  isCustom?: boolean;
}

export const TEACHER_PERSONAS: Record<string, TeacherPersona> = {
  stem: {
    id: 'amar-sapon-stem',
    name: 'আমাৰ সপোন · STEM',
    title: 'Physics & Mathematics Slide Deck',
    subjectGroup: 'Physics & Mathematics',
    subjectKeywords: ['physics', 'math', 'quant', 'reasoning', 'statistic', 'algebra', 'calculus'],
    gender: 'female',
    avatar: '',
    voiceStyle: 'Calm, analytical & structured step-by-step derivations',
    attireNote: 'Clean PPT Slides & Step-by-Step Board',
    accentHex: '#1E3A8A',
  },
  science: {
    id: 'amar-sapon-science',
    name: 'আমাৰ সপোন · Science',
    title: 'Chemistry, Biology & Science Slide Deck',
    subjectGroup: 'Chemistry, Biology & General Science',
    subjectKeywords: ['chem', 'bio', 'science', 'botany', 'zoology', 'environment'],
    gender: 'female',
    avatar: '',
    voiceStyle: 'Clear, encouraging concept & lab explanation',
    attireNote: 'Clean PPT Slides & Schematic Diagrams',
    accentHex: '#0F766E',
  },
  languages: {
    id: 'amar-sapon-languages',
    name: 'আমাৰ সপোন · Languages',
    title: 'English & Languages Slide Deck',
    subjectGroup: 'English & Languages',
    subjectKeywords: [
      'english',
      'assamese',
      'mil',
      'hindi',
      'bangla',
      'bengali',
      'language',
      'grammar',
      'literature',
    ],
    gender: 'female',
    avatar: '',
    voiceStyle: 'Articulate literature, grammar & comprehension narration',
    attireNote: 'Clean PPT Slides & Vocabulary Board',
    accentHex: '#4338CA',
  },
  social: {
    id: 'amar-sapon-social',
    name: 'আমাৰ সপোন · Social Studies',
    title: 'Geography, Social Studies & General Studies Slide Deck',
    subjectGroup: 'Geography, Social Studies & General Studies',
    subjectKeywords: ['social', 'history', 'geography', 'polity', 'civics', 'economics', 'gk', 'general studies'],
    gender: 'female',
    avatar: '',
    voiceStyle: 'Clear map-work, timeline, civics & concept-mapping style',
    attireNote: 'Clean PPT Slides & Whiteboard Notes',
    accentHex: '#B45309',
  },
};

const LS_CUSTOM_PERSONAS_KEY = 'as_custom_teacher_personas_v1';
const LS_SUBJECT_TEACHER_OVERRIDES_KEY = 'as_subject_teacher_overrides_v1';

function normalizeSubjectKey(subjectName?: string): string {
  return String(subjectName || 'general')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function loadCustomTeacherPersonas(): TeacherPersona[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LS_CUSTOM_PERSONAS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as TeacherPersona[]) : [];
  } catch {
    return [];
  }
}

export function getAllTeacherPersonas(): TeacherPersona[] {
  const builtIn = Object.values(TEACHER_PERSONAS);
  const custom = loadCustomTeacherPersonas();
  const seen = new Set(builtIn.map((p) => p.id));
  const uniqueCustom = custom.filter((p) => p && p.id && !seen.has(p.id));
  return [...builtIn, ...uniqueCustom];
}

export function saveCustomTeacherPersona(input: {
  name: string;
  title: string;
  subjectGroup: string;
  subjectKeywords?: string[];
  gender: 'male' | 'female';
  voiceStyle: string;
  avatar?: string;
}): TeacherPersona {
  const fallbackAvatar =
    input.gender === 'male' ? TEACHER_PERSONAS.stem.avatar : TEACHER_PERSONAS.science.avatar;
  const slug = input.name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const persona: TeacherPersona = {
    id: `custom-${slug || 'educator'}-${Date.now().toString(36)}`,
    name: input.name.trim() || 'Guest Educator',
    title: input.title.trim() || `${input.subjectGroup.trim() || 'Subject'} Educator`,
    subjectGroup: input.subjectGroup.trim() || 'General Subject',
    subjectKeywords:
      input.subjectKeywords && input.subjectKeywords.length > 0
        ? input.subjectKeywords.map((k) => k.trim().toLowerCase()).filter(Boolean)
        : [input.subjectGroup.trim().toLowerCase()].filter(Boolean),
    gender: input.gender,
    avatar: input.avatar?.trim() || fallbackAvatar,
    voiceStyle: input.voiceStyle.trim() || 'Clear classroom explanation',
    attireNote: input.gender === 'male' ? 'Formal academic attire' : 'Academic studio attire',
    accentHex: input.gender === 'male' ? '#1E3A8A' : '#0F766E',
    isCustom: true,
  };

  if (typeof window !== 'undefined') {
    const existing = loadCustomTeacherPersonas();
    const updated = [persona, ...existing].slice(0, 20);
    try {
      window.localStorage.setItem(LS_CUSTOM_PERSONAS_KEY, JSON.stringify(updated));
    } catch {
      // ignore storage pressure
    }
  }

  return persona;
}

export function loadSubjectTeacherOverrides(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LS_SUBJECT_TEACHER_OVERRIDES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function getSubjectTeacherOverride(subjectName?: string): string | null {
  const overrides = loadSubjectTeacherOverrides();
  const key = normalizeSubjectKey(subjectName);
  return overrides[key] || null;
}

export function assignSubjectTeacherOverride(subjectName: string, teacherId: string): void {
  if (typeof window === 'undefined') return;
  const overrides = loadSubjectTeacherOverrides();
  const key = normalizeSubjectKey(subjectName);
  overrides[key] = teacherId;
  try {
    window.localStorage.setItem(LS_SUBJECT_TEACHER_OVERRIDES_KEY, JSON.stringify(overrides));
  } catch {
    // ignore storage pressure
  }
}

export function resolveTeacherPersona(
  subjectName?: string,
  overrideTeacherId?: string
): TeacherPersona {
  const allPersonas = getAllTeacherPersonas();

  if (overrideTeacherId) {
    const explicit = allPersonas.find((p) => p.id === overrideTeacherId);
    if (explicit) return explicit;
  }

  const savedOverrideId = getSubjectTeacherOverride(subjectName);
  if (savedOverrideId) {
    const saved = allPersonas.find((p) => p.id === savedOverrideId);
    if (saved) return saved;
  }

  const s = normalizeSubjectKey(subjectName);

  // Check custom persona keywords first so newly added subject educators bind cleanly
  const customMatch = loadCustomTeacherPersonas().find((p) =>
    (p.subjectKeywords || [p.subjectGroup.toLowerCase()]).some(
      (kw) => kw && s.includes(kw.toLowerCase())
    )
  );
  if (customMatch) return customMatch;

  if (
    s.includes('physics') ||
    s.includes('math') ||
    s.includes('quant') ||
    s.includes('reasoning') ||
    s.includes('statistic') ||
    s.includes('algebra') ||
    s.includes('calculus')
  ) {
    return TEACHER_PERSONAS.stem;
  }
  if (
    s.includes('chem') ||
    s.includes('bio') ||
    s.includes('science') ||
    s.includes('botany') ||
    s.includes('zoology')
  ) {
    return TEACHER_PERSONAS.science;
  }
  if (
    s.includes('english') ||
    s.includes('assamese') ||
    s.includes('mil') ||
    s.includes('hindi') ||
    s.includes('bangla') ||
    s.includes('bengali') ||
    s.includes('language') ||
    s.includes('grammar') ||
    s.includes('literature')
  ) {
    return TEACHER_PERSONAS.languages;
  }
  return TEACHER_PERSONAS.social;
}
