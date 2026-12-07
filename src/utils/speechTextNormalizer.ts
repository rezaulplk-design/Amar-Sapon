import type { SpeechLanguageCode } from '../types/edu.ts';
import { stripStrayTeacherNames } from './lessonSanitizer.ts';

interface SpeechLexicon {
  qa: string;
  mcq: string;
  pyq: string;
  gs: string;
  eg: string;
  ie: string;
  vs: string;
  etc: string;
  percent: string;
  equals: string;
  plus: string;
  minus: string;
  multiply: string;
  divide: string;
  squared: string;
  cubed: string;
  marks: string;
  statementPrefix: string;
  classPrefix: string;
  chapterPrefix: string;
}

const SPEECH_LEXICON: Record<SpeechLanguageCode, SpeechLexicon> = {
  as: {
    qa: 'প্ৰশ্ন আৰু উত্তৰ',
    mcq: 'বহুবিকল্পীয় প্ৰশ্ন',
    pyq: 'পূৰ্বৰ বৰ্ষৰ প্ৰশ্ন',
    gs: 'সাধাৰণ অধ্যয়ন',
    eg: 'যেনে,',
    ie: 'অৰ্থাৎ,',
    vs: 'বনাম',
    etc: 'ইত্যাদি',
    percent: 'শতাংশ',
    equals: 'সমান',
    plus: 'যোগ',
    minus: 'বিয়োগ',
    multiply: 'পূৰণ',
    divide: 'হৰণ',
    squared: 'বৰ্গ',
    cubed: 'ঘন',
    marks: 'নম্বৰ',
    statementPrefix: 'বিবৃতি',
    classPrefix: 'শ্ৰেণী',
    chapterPrefix: 'অধ্যায়',
  },
  hi: {
    qa: 'प्रश्न और उत्तर',
    mcq: 'बहुविकल्पीय प्रश्न',
    pyq: 'पिछले वर्ष के प्रश्न',
    gs: 'सामान्य अध्ययन',
    eg: 'जैसे,',
    ie: 'अर्थात्,',
    vs: 'बनाम',
    etc: 'आदि',
    percent: 'प्रतिशत',
    equals: 'बराबर',
    plus: 'जोड़',
    minus: 'घटाव',
    multiply: 'गुणा',
    divide: 'भाग',
    squared: 'वर्ग',
    cubed: 'घन',
    marks: 'अंक',
    statementPrefix: 'कथन',
    classPrefix: 'कक्षा',
    chapterPrefix: 'अध्याय',
  },
  bn: {
    qa: 'প্রশ্ন ও উত্তর',
    mcq: 'বহুনির্বাচনী প্রশ্ন',
    pyq: 'বিগত বছরের প্রশ্ন',
    gs: 'সাধারণ জ্ঞান',
    eg: 'যেমন,',
    ie: 'অর্থাৎ,',
    vs: 'বনাম',
    etc: 'ইত্যাদি',
    percent: 'শতাংশ',
    equals: 'সমান',
    plus: 'যোগ',
    minus: 'বিয়োগ',
    multiply: 'গুণ',
    divide: 'ভাগ',
    squared: 'বর্গ',
    cubed: 'ঘন',
    marks: 'নম্বর',
    statementPrefix: 'বিবৃতি',
    classPrefix: 'শ্রেণি',
    chapterPrefix: 'অধ্যায়',
  },
  en: {
    qa: 'Questions and Answers',
    mcq: 'Multiple Choice Questions',
    pyq: 'Previous Year Questions',
    gs: 'General Studies',
    eg: 'for example,',
    ie: 'that is,',
    vs: 'versus',
    etc: 'etcetera',
    percent: 'percent',
    equals: 'equals',
    plus: 'plus',
    minus: 'minus',
    multiply: 'multiplied by',
    divide: 'divided by',
    squared: 'squared',
    cubed: 'cubed',
    marks: 'marks',
    statementPrefix: 'Statement',
    classPrefix: 'Class',
    chapterPrefix: 'Chapter',
  },
};

const ROMAN_MAP: Record<string, string> = {
  I: '1',
  II: '2',
  III: '3',
  IV: '4',
  V: '5',
  VI: '6',
  VII: '7',
  VIII: '8',
  IX: '9',
  X: '10',
  XI: '11',
  XII: '12',
};

const ENGLISH_ORDINAL_WORDS: Record<string, string> = {
  '1': 'first',
  '2': 'second',
  '3': 'third',
  '4': 'fourth',
  '5': 'fifth',
  '6': 'sixth',
  '7': 'seventh',
  '8': 'eighth',
  '9': 'ninth',
  '10': 'tenth',
  '11': 'eleventh',
  '12': 'twelfth',
};

const BENGALI_DIGIT_CHARS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

function toBengaliDigits(input: string): string {
  return input.replace(/[0-9]/g, (d) => BENGALI_DIGIT_CHARS[Number(d)] || d);
}

/**
 * Returns optimal maximum chunk length per language so browser speechSynthesis
 * and Gemini TTS never cut off or stall on long Assamese/Bangla explanations and Q&As.
 */
export function getSpeechChunkLimit(language?: SpeechLanguageCode): number {
  return language === 'bn' || language === 'as' ? 145 : 195;
}

/**
 * Checks whether the string contains Assamese/Bengali or Devanagari script characters.
 */
export function hasIndicScript(text: string): boolean {
  return /[\u0980-\u09FF\u0900-\u097F]/.test(text);
}

/**
 * Normalizes classroom / exam text before passing it to TTS or browser SpeechSynthesis:
 * - Removes markdown syntax, decorative bullet glyphs, and emojis.
 * - Converts separators (`|`, `•`, `·`, `→`) into natural spoken pauses.
 * - Expands common exam abbreviations and mathematical symbols into the active Medium.
 * - Normalizes Bangla numerals, degrees, ratios/slashes, and board abbreviations for fluent Bangla speech.
 * - Keeps Assamese, Hindi, Bangla, and English scripts completely intact.
 */
export function normalizeTextForSpeech(rawText: string, language: SpeechLanguageCode): string {
  if (!rawText) return '';
  const lex = SPEECH_LEXICON[language] || SPEECH_LEXICON.en;
  const sentenceEnd = language === 'en' ? '.' : '।';

  let text = stripStrayTeacherNames(rawText)
    // Normalize line endings
    .replace(/\r\n?/g, '\n')
    // Basic HTML break/entity & tag cleanup if present in lesson content
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, ' & ')
    .replace(/<[^>]+>/g, ' ')
    // Strip variation selectors & zero-width joiners left over from emoji/unicode clusters
    .replace(/[\uFE0E\uFE0F\u200B-\u200D]/g, '')
    // Markdown links: [label](url) -> label
    .replace(/\[([^\]]+)\]\((?:https?:\/\/|mailto:|#)[^)]+\)/g, '$1')
    // Bare URLs -> omit so URLs are never spelled out
    .replace(/https?:\/\/[^\s)]+/g, '')
    // Strip markdown heading prefixes (#, ##, ###) and horizontal rules
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*[-*_]{3,}\s*$/gm, ' ')
    // Strip markdown blockquotes
    .replace(/^\s*>\s?/gm, '')
    // Strip markdown bold / italic / strikethrough / inline code / LaTeX delimiters
    .replace(/`{1,3}([^`]+)`{1,3}/g, '$1')
    .replace(/\$\$([^$]+)\$\$/g, '$1')
    .replace(/\$([^$]+)\$/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/~~([^~]+)~~/g, '$1')
    .replace(/(^|\s)[*_]([^*_]+)[*_](?=\s|[.,!?।;:]|$)/g, '$1$2')
    // Common LaTeX commands if any appear
    .replace(/\\(?:frac|sqrt|times|div|cdot|pm|neq|leq|geq|approx|pi|theta|alpha|beta|Delta)\b/g, (m) => {
      if (m === '\\times' || m === '\\cdot') return ` ${lex.multiply} `;
      if (m === '\\div') return ` ${lex.divide} `;
      if (m === '\\neq') return ' ≠ ';
      if (m === '\\leq') return ' ≤ ';
      if (m === '\\geq') return ' ≥ ';
      if (m === '\\approx') return ' ≈ ';
      if (m === '\\pm') return ' ± ';
      return ' ';
    })
    // Strip stray asterisks, hashtags, backticks, tildes, braces, carets, backslashes
    .replace(/[*#`~{}\\]/g, ' ')
    .replace(/([A-Za-z0-9])\^2\b/g, `$1 ${lex.squared}`)
    .replace(/([A-Za-z0-9])\^3\b/g, `$1 ${lex.cubed}`)
    .replace(/\^/g, ' ')
    // Strip emojis & dingbats safely
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
    // Bullet prefixes at line starts -> clean pause
    .replace(/^\s*[-–—•▪▫▸▹►▻◆◇■□●○▶★☆✓✔✕✖✗✘※]\s+/gm, '')
    // Mid-text decorative symbols & separators -> natural comma pause
    .replace(/[•▪▫▸▹►▻◆◇■□●○▶★☆✓✔✕✖✗✘※]/g, ', ')
    .replace(/\s*[|·]\s*/g, ', ')
    .replace(/\s*(?:→|⇒|=>|➔|➜|⟶|⟵|↔)\s*/g, ', ')
    .replace(/\s+[—–]{1,2}\s+/g, ', ')
    // Line breaks into sentence/clause boundaries
    .replace(/\n{2,}/g, `${sentenceEnd} `)
    .replace(/\n/g, ', ');

  // Expand exam abbreviations & shorthand cleanly
  text = text
    .replace(/\bQ\s*&\s*A\b/gi, lex.qa)
    .replace(/\bMCQs?\b/gi, lex.mcq)
    .replace(/\bPYQs?\b/gi, lex.pyq)
    .replace(/\bGS\b/g, lex.gs)
    .replace(/\be\.g\.,?/gi, lex.eg)
    .replace(/\bi\.e\.,?/gi, lex.ie)
    .replace(/\betc\./gi, lex.etc)
    .replace(/\bvs\.?\b/gi, lex.vs)
    // "2m", "3m", "4m" or "2 Marks"
    .replace(/\b([1-9][0-9]?)\s*m\b(?=\s|[.,)।]|$)/gi, `$1 ${lex.marks}`)
    .replace(/\b([1-9][0-9]?)\s+Marks?\b/gi, `$1 ${lex.marks}`)
    // Structural Roman numerals (never touching standalone English pronoun "I")
    .replace(
      /\b(Class|Grade|Statement|Unit|Part|Paper|Section|Chapter|Phase|Tier|Level|শ্ৰেণী|শ্রেণি|অধ্যায়|বিবৃতি|कक्षा|श्रेणी|अध्याय)\s+(XII|XI|IX|VIII|VII|VI|IV|III|II|X|V|I)\b/gi,
      (_match, prefix: string, roman: string) => {
        const mapped = ROMAN_MAP[roman.toUpperCase()] || roman;
        const lower = prefix.toLowerCase();
        if (lower === 'statement') return `${lex.statementPrefix} ${mapped}`;
        if (lower === 'class') return `${lex.classPrefix} ${mapped}`;
        if (lower === 'chapter') return `${lex.chapterPrefix} ${mapped}`;
        return `${prefix} ${mapped}`;
      }
    )
    // Ordinals like 1st, 2nd, 3rd, 4th
    .replace(/\b([1-9][0-9]?)(?:st|nd|rd|th)\b/gi, (full, num: string) => {
      if (language === 'en' && ENGLISH_ORDINAL_WORDS[num]) {
        return ENGLISH_ORDINAL_WORDS[num];
      }
      return language === 'en' ? full : num;
    })
    // Percentages & exponents
    .replace(/([0-9০-৯]+(?:[.,][0-9০-৯]+)?)\s*%/g, `$1 ${lex.percent}`)
    .replace(/²/g, ` ${lex.squared}`)
    .replace(/³/g, ` ${lex.cubed}`)
    // Spaced or tight arithmetic operators (preserving hyphenated words)
    .replace(/\s*=\s*/g, ` ${lex.equals} `)
    .replace(/\s+\+\s+/g, ` ${lex.plus} `)
    .replace(/([0-9০-৯०-९])\s*-\s*([0-9০-৯०-९])/g, `$1 ${lex.minus} $2`)
    .replace(/([0-9০-৯०-९A-Za-z])\s*×\s*([0-9০-৯०-९A-Za-z])/g, `$1 ${lex.multiply} $2`)
    .replace(/([0-9০-৯०-९A-Za-z])\s*÷\s*([0-9০-৯०-९A-Za-z])/g, `$1 ${lex.divide} $2`)
    .replace(/\s+[−×]\s+/g, (op) => (op.includes('×') ? ` ${lex.multiply} ` : ` ${lex.minus} `))
    .replace(/\s+÷\s+/g, ` ${lex.divide} `)
    .replace(/\s+&\s+/g, language === 'en' ? ' and ' : ', ');

  // Assamese-specific pronunciation & reading clarity
  if (language === 'as') {
    text = text
      .replace(/\bSEBA\b/gi, 'ছেবা')
      .replace(/\bCBSE\b/gi, 'চিবিএছই')
      .replace(/\bNCERT\b/gi, 'এনচিইআৰটি')
      .replace(/\bAPSC\b/gi, 'এপিএছচি')
      .replace(/\bUPSC\b/gi, 'ইউপিএছচি')
      .replace(/\bAns\s*[:.]/gi, 'উত্তৰ:')
      .replace(/\bNote\s*[:.]/gi, 'বিশেষ দ্ৰষ্টব্য:')
      .replace(/\bFig\.\s*/gi, 'চিত্ৰ ')
      .replace(/\bCh\.\s*/gi, 'অধ্যায় ')
      .replace(/\bDr\.\s*/gi, 'ডক্টৰ ')
      .replace(/\bProf\.\s*/gi, 'প্ৰফেচাৰ ')
      .replace(/\bNo\.\s*/gi, 'নম্বৰ ')
      .replace(/নং\b/g, 'নম্বৰ')
      .replace(/\bapprox\.\s*/gi, 'প্ৰায় ')
      .replace(/°\s*C\b/gi, ' ডিগ্ৰী চেলচিয়াছ')
      .replace(/°\s*F\b/gi, ' ডিগ্ৰী ফাৰেনহাইট')
      .replace(/°/g, ' ডিগ্ৰী')
      .replace(/\s*≠\s*/g, ' সমান নহয় ')
      .replace(/\s*≈\s*/g, ' প্ৰায় সমান ')
      .replace(/\s*≤\s*/g, ' বা তাতকৈ কম ')
      .replace(/\s*≥\s*/g, ' বা তাতকৈ বেছি ')
      .replace(/\s*±\s*/g, ' যোগ বা বিয়োগ ')
      .replace(/\bkm\s*\/\s*h(?:r)?\b/gi, 'কিলোমিটাৰ প্ৰতি ঘণ্টা')
      .replace(/\bm\s*\/\s*s\b/gi, 'মিটাৰ প্ৰতি ছেকেণ্ড')
      .replace(/\bkm\b/gi, 'কিলোমিটাৰ')
      .replace(/\bcm\b/gi, 'চেণ্টিমিটাৰ')
      .replace(/\bmm\b/gi, 'মিলিমিটাৰ')
      .replace(/\bkg\b/gi, 'কিলোগ্ৰাম')
      .replace(/([^\s/]+)\s*\/\s*([^\s/]+)/g, '$1 বা $2')
      .replace(/(?<![A-Za-z])[0-9]+(?![A-Za-z])/g, (num) => toBengaliDigits(num));
  }

  // Bangla-specific pronunciation & reading clarity
  if (language === 'bn') {
    text = text
      .replace(/\bSEBA\b/gi, 'সেবা')
      .replace(/\bCBSE\b/gi, 'সিবিএসই')
      .replace(/\bNCERT\b/gi, 'এনসিইআরটি')
      .replace(/\bAPSC\b/gi, 'এপিএসসি')
      .replace(/\bUPSC\b/gi, 'ইউপিএসসি')
      .replace(/\bAns\s*[:.]/gi, 'উত্তর:')
      .replace(/\bNote\s*[:.]/gi, 'বিশেষ দ্রষ্টব্য:')
      .replace(/\bFig\.\s*/gi, 'চিত্র ')
      .replace(/\bCh\.\s*/gi, 'অধ্যায় ')
      .replace(/\bDr\.\s*/gi, 'ডক্টর ')
      .replace(/\bProf\.\s*/gi, 'প্রফেসর ')
      .replace(/\bNo\.\s*/gi, 'নম্বর ')
      .replace(/নং\b/g, 'নম্বর')
      .replace(/\bapprox\.\s*/gi, 'প্রায় ')
      .replace(/°\s*C\b/gi, ' ডিগ্রি সেলসিয়াস')
      .replace(/°\s*F\b/gi, ' ডিগ্রি ফারেনহাইট')
      .replace(/°/g, ' ডিগ্রি')
      .replace(/\s*≠\s*/g, ' সমান নয় ')
      .replace(/\s*≈\s*/g, ' প্রায় সমান ')
      .replace(/\s*≤\s*/g, ' বা তার কম ')
      .replace(/\s*≥\s*/g, ' বা তার বেশি ')
      .replace(/\s*±\s*/g, ' যোগ বা বিয়োগ ')
      .replace(/\bkm\s*\/\s*h(?:r)?\b/gi, 'কিলোমিটার প্রতি ঘণ্টা')
      .replace(/\bm\s*\/\s*s\b/gi, 'মিটার প্রতি সেকেন্ড')
      .replace(/\bkm\b/gi, 'কিলোমিটার')
      .replace(/\bcm\b/gi, 'সেন্টিমিটার')
      .replace(/\bmm\b/gi, 'মিলিমিটার')
      .replace(/\bkg\b/gi, 'কিলোগ্রাম')
      .replace(/([^\s/]+)\s*\/\s*([^\s/]+)/g, '$1 অথবা $2')
      .replace(/(?<![A-Za-z])[0-9]+(?![A-Za-z])/g, (num) => toBengaliDigits(num));
  }

  // Hindi-specific pronunciation & reading clarity
  if (language === 'hi') {
    text = text
      .replace(/\bAns\s*[:.]/gi, 'उत्तर:')
      .replace(/\bNote\s*[:.]/gi, 'विशेष टिप्पणी:')
      .replace(/\bFig\.\s*/gi, 'चित्र ')
      .replace(/\bCh\.\s*/gi, 'अध्याय ')
      .replace(/\bNo\.\s*/gi, 'संख्या ')
      .replace(/\bapprox\.\s*/gi, 'लगभग ')
      .replace(/°\s*C\b/gi, ' डिग्री सेल्सियस')
      .replace(/°\s*F\b/gi, ' डिग्री फ़ारेनहाइट')
      .replace(/°/g, ' डिग्री')
      .replace(/\s*≠\s*/g, ' बराबर नहीं ')
      .replace(/\s*≈\s*/g, ' लगभग बराबर ')
      .replace(/\s*≤\s*/g, ' या कम ')
      .replace(/\s*≥\s*/g, ' या अधिक ')
      .replace(/\s*±\s*/g, ' प्लस या माइनस ')
      .replace(/\bkm\s*\/\s*h(?:r)?\b/gi, 'किलोमीटर प्रति घंटा')
      .replace(/\bm\s*\/\s*s\b/gi, 'मीटर प्रति सेकंड')
      .replace(/([^\s/]+)\s*\/\s*([^\s/]+)/g, '$1 या $2');
  }

  // English-specific symbol expansion
  if (language === 'en') {
    text = text
      .replace(/\bAns\s*[:.]/gi, 'Answer:')
      .replace(/\bFig\.\s*/gi, 'Figure ')
      .replace(/\bCh\.\s*/gi, 'Chapter ')
      .replace(/\bapprox\.\s*/gi, 'approximately ')
      .replace(/°\s*C\b/gi, ' degrees Celsius')
      .replace(/°\s*F\b/gi, ' degrees Fahrenheit')
      .replace(/°/g, ' degrees')
      .replace(/\s*≠\s*/g, ' is not equal to ')
      .replace(/\s*≈\s*/g, ' is approximately equal to ')
      .replace(/\s*≤\s*/g, ' is less than or equal to ')
      .replace(/\s*≥\s*/g, ' is greater than or equal to ')
      .replace(/\s*±\s*/g, ' plus or minus ')
      .replace(/\bkm\s*\/\s*h(?:r)?\b/gi, 'kilometres per hour')
      .replace(/\bm\s*\/\s*s\b/gi, 'metres per second');
  }

  // Clean up duplicate punctuation, brackets, & spacing
  text = text
    .replace(/[[\]]/g, ' ')
    .replace(/([।.!?])\s*,+/g, '$1')
    .replace(/,\s*,+/g, ',')
    .replace(/([।.!?])\s*([।.!?])+/g, '$1')
    .replace(/,\s*([।.!?])/g, '$1')
    .replace(/\(\s*\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return text;
}

/**
 * Splits normalized speech text into short, natural sentence chunks
 * so TTS and browser speechSynthesis never stall or cut off mid-paragraph.
 */
export function splitSpeechChunks(text: string, maxLen = 165): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];

  // Split after Assamese/Bengali/Hindi danda (। / ॥), ?, !, ;, :, or sentence-ending period (avoiding decimal numbers like 3.14 / ৩.১৪)
  const rawParts = clean.split(/(?<=[।॥!?;]|(?<![0-9০-৯])\.(?![0-9০-৯]))\s+/);
  const chunks: string[] = [];

  for (const part of rawParts) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    if (trimmed.length <= maxLen) {
      chunks.push(trimmed);
      continue;
    }

    // Sub-split long sentences gently on commas, colons, dashes, or Indic clause conjunctions
    const subClauses = trimmed.split(
      /(?<=[,:—])\s+|\s+(?=(?:আৰু|বা|অথবা|তেন্তে|সেয়েহে|এবং|ও|কিন্তু|তবে|কারণ|কাৰণ|তাই|যেহেতু|অর্থাৎ|অৰ্থাৎ|যেমন|যেনে|और|तथा|लेकिन|কিংবা)\s+)/
    );
    let current = '';

    for (const clause of subClauses) {
      const cleanClause = clause.trim();
      if (!cleanClause) continue;
      if (cleanClause.length > maxLen) {
        if (current) {
          chunks.push(current.trim());
          current = '';
        }
        const words = cleanClause.split(' ');
        for (const w of words) {
          if (!w) continue;
          if ((current + ' ' + w).trim().length > maxLen) {
            if (current) chunks.push(current.trim());
            current = w;
          } else {
            current = `${current} ${w}`.trim();
          }
        }
      } else if ((current + ' ' + cleanClause).trim().length > maxLen) {
        if (current) chunks.push(current.trim());
        current = cleanClause;
      } else {
        current = `${current} ${cleanClause}`.trim();
      }
    }

    if (current) chunks.push(current.trim());
  }

  return chunks.filter(Boolean);
}
