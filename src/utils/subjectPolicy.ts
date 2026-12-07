/**
 * Determines whether a subject/chapter should include Synonyms (সমার্থক শব্দ)
 * and Antonyms (বিপৰীত শব্দ) in its Word Meanings (শব্দাৰ্থ).
 *
 * Strictly restricted to English and Assamese (MIL) subjects only.
 * All other subjects (Mathematics, Science, Social Science, Elective/Vocational,
 * UPSC/APSC/Govt Job domain subjects, etc.) show only Word Meanings / Key Terms.
 */
export function isEnglishOrAssameseMilSubject(
  subjectName?: string | null,
  chapterId?: string | null,
  subjectId?: string | null
): boolean {
  const sid = (subjectId || '').trim().toLowerCase();
  if (sid === 'english' || sid === 'assamese' || sid === 'govt_english') {
    return true;
  }
  if (sid) {
    return false;
  }

  const cid = (chapterId || '').trim().toLowerCase();
  if (
    cid &&
    !cid.includes('assam-') &&
    (/^(seba|cbse)-[^-]+-(eng|as)(-|$)/.test(cid) ||
      /^govt_english(-|$)/.test(cid) ||
      /(?:^|-)assamese(?:-|$)/.test(cid) ||
      cid.includes('-eng-') ||
      cid.includes('-as-'))
  ) {
    return true;
  }

  const s = (subjectName || '').trim().toLowerCase();
  if (!s) return false;

  const isAssameseSubject =
    s === 'assamese' ||
    s === 'assamese (mil)' ||
    s.includes('assamese') ||
    s.includes('অসমীয়া') ||
    s.includes('অসমীয়া') ||
    s.includes('असमिया');

  const isEnglishSubject =
    s === 'english' ||
    s.startsWith('english ') ||
    s.includes('(english)') ||
    s.includes('general english') ||
    s.includes('ইংৰাজী') ||
    s.includes('ইংরেজি') ||
    s.includes('अंग्रेजी');

  return isAssameseSubject || isEnglishSubject;
}

/**
 * Determines specifically whether the active subject/chapter is an English subject
 * (School English or Govt General English), used to activate the Bilingual Learning System.
 */
export function isEnglishSubjectOnly(
  subjectName?: string | null,
  chapterId?: string | null,
  subjectId?: string | null
): boolean {
  const sid = (subjectId || '').trim().toLowerCase();
  if (sid === 'english' || sid === 'govt_english') {
    return true;
  }
  if (sid) {
    return false;
  }

  const cid = (chapterId || '').trim().toLowerCase();
  if (
    cid &&
    (/^(seba|cbse)-[^-]+-eng(-|$)/.test(cid) ||
      /^govt_english(-|$)/.test(cid) ||
      cid.includes('-eng-'))
  ) {
    return true;
  }

  const s = (subjectName || '').trim().toLowerCase();
  if (!s) return false;

  return (
    s === 'english' ||
    s.startsWith('english ') ||
    s.includes('(english)') ||
    s.includes('general english') ||
    s.includes('ইংৰাজী') ||
    s.includes('ইংরেজি') ||
    s.includes('अंग्रेजी')
  );
}

/**
 * Determines whether a subject or chapter requires structured Mathematical
 * methodology (Given, Formula/Rule, Step-by-Step Solution, Units, Final Answer).
 */
export function isMathSubject(
  subjectName?: string | null,
  chapterId?: string | null,
  subjectId?: string | null
): boolean {
  const sid = (subjectId || '').trim().toLowerCase();
  if (
    sid === 'math' ||
    sid === 'maths' ||
    sid === 'mathematics' ||
    sid === 'adv_math' ||
    sid === 'advanced_math' ||
    sid === 'govt_quant' ||
    sid === 'jee_math'
  ) {
    return true;
  }

  const cid = (chapterId || '').trim().toLowerCase();
  if (
    cid &&
    (/^(seba|cbse|jee)-[^-]+-(math|advmath|adv-math)(-|$)/.test(cid) ||
      /^govt_quant(-|$)/.test(cid) ||
      cid.includes('-math-') ||
      cid.includes('adv-math') ||
      cid.includes('jee-math'))
  ) {
    return true;
  }

  const s = (subjectName || '').trim().toLowerCase();
  if (!s) return false;

  return (
    s.includes('math') ||
    s.includes('গণিত') ||
    s.includes('गणित') ||
    s.includes('অংক') ||
    s.includes('অঙ্ক') ||
    s.includes('quantitative') ||
    s.includes('arithmetic') ||
    s.includes('algebra') ||
    s.includes('geometry') ||
    s.includes('trigonometry') ||
    s.includes('calculus') ||
    s.includes('mensuration') ||
    s.includes('number system') ||
    s.includes('statistics')
  );
}
