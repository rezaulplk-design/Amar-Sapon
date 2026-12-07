import type {
  AITeachingLesson,
  AITeachingQA,
  AnswerLogicBreakdown,
  BilingualLessonPayload,
  CachedPresentationScene,
  MathSolutionSteps,
} from '../types/edu.ts';
import { isEnglishOrAssameseMilSubject, isEnglishSubjectOnly } from './subjectPolicy.ts';

const STRAY_TEACHER_PATTERNS: Array<[RegExp, string]> = [
  [
    /নমস্কাৰ\s+মৰমৰ\s+(?:ছাত্ৰ-ছাত্ৰীসকল|শিক্ষাৰ্থীসকল)[!,।]?\s*মই\s+(?:তোমালোকৰ\s+)?(?:পৰামৰ্শদাতা\s+)?(?:অনামিকা\s*)?(?:বাইদেউ|ছাৰ|মিছ)[।!]?/gu,
    'নমস্কাৰ মৰমৰ শিক্ষাৰ্থীসকল! আমাৰ সপোন ডিজিটেল শ্ৰেণীকোঠালৈ স্বাগতম।',
  ],
  [
    /নমস্কাৰ[!,]?\s*মই\s+(?:তোমালোকৰ\s+)?(?:পৰামৰ্শদাতা\s+)?[\u0980-\u09FF]{2,24}\s+(?:বাইদেউ|ছাৰ|মিছ)[।!]?/gu,
    'নমস্কাৰ!',
  ],
  [
    /মই\s+(?:তোমালোকৰ\s+)?(?:পৰামৰ্শদাতা\s+)?[\u0980-\u09FF]{2,24}\s+(?:বাইদেউ|ছাৰ|মিছ)[।!]?/gu,
    '',
  ],
  [
    /Hello\s+dear\s+(?:students|aspirants)[!,.\s]*I\s+am\s+Anamika\s+Baideo(?:,\s*your\s+Amar\s+Sapon\s+classroom\s+mentor)?[.!]?/gi,
    'Hello dear students! Welcome to the Amar Sapon digital classroom.',
  ],
  [
    /\bI\s+am\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}\s+(?:Baideo|Baidou|Sir|Ma'am|Mam)(?:,\s*your\s+Amar\s+Sapon\s+classroom\s+mentor)?[.!]?/gi,
    'Welcome to the Amar Sapon digital classroom.',
  ],
  [/অনামিকা\s*বাইদেউ/gu, ''],
  [/অনামিকা/gu, ''],
  [/\bAnamika\s+Baideo\b/gi, 'Amar Sapon Classroom'],
  [/\bAnamika\b/gi, ''],
  [/\b(?:Mrs\.|Ms\.|Mr\.|Dr\.|Prof\.)?\s*Deepali\s+Nath\b/gi, 'Amar Sapon'],
  [/\b(?:Mrs\.|Ms\.|Mr\.|Dr\.|Prof\.)?\s*Ananya\s+Baruah\b/gi, 'Amar Sapon'],
  [/\b(?:Mrs\.|Ms\.|Mr\.|Dr\.|Prof\.)?\s*Rohan\s+Das\b/gi, 'Amar Sapon'],
  [/\b(?:Mrs\.|Ms\.|Mr\.|Dr\.|Prof\.)?\s*Bikash\s+Sarma\b/gi, 'Amar Sapon'],
];

export function stripStrayTeacherNames(input: string): string {
  if (!input || typeof input !== 'string') return input || '';
  let text = input;
  for (const [pattern, replacement] of STRAY_TEACHER_PATTERNS) {
    text = text.replace(pattern, replacement);
  }
  return text
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,।.!?])/g, '$1')
    .replace(/([।.!?])\s*\1+/g, '$1')
    .replace(/^[,;\s]+/, '')
    .trim();
}

function sanitizeAnswerLogic(al?: AnswerLogicBreakdown): AnswerLogicBreakdown | undefined {
  if (!al) return al;
  return {
    whatQuestionAsks: stripStrayTeacherNames(al.whatQuestionAsks),
    requiredKeyPoints: Array.isArray(al.requiredKeyPoints)
      ? al.requiredKeyPoints.map((kp) => stripStrayTeacherNames(kp))
      : [],
    howAnswerIsFramed: stripStrayTeacherNames(al.howAnswerIsFramed),
  };
}

function sanitizeMathSteps(ms?: MathSolutionSteps): MathSolutionSteps | undefined {
  if (!ms) return ms;
  return {
    ...ms,
    given: stripStrayTeacherNames(ms.given),
    formulaOrRule: stripStrayTeacherNames(ms.formulaOrRule),
    stepByStepSolution: Array.isArray(ms.stepByStepSolution)
      ? ms.stepByStepSolution.map((s) => stripStrayTeacherNames(s))
      : [],
    units: ms.units ? stripStrayTeacherNames(ms.units) : ms.units,
    finalAnswer: stripStrayTeacherNames(ms.finalAnswer),
    practiceProblem: ms.practiceProblem ? stripStrayTeacherNames(ms.practiceProblem) : ms.practiceProblem,
  };
}

function sanitizeQA(q: AITeachingQA): AITeachingQA {
  return {
    ...q,
    question: stripStrayTeacherNames(q.question),
    answer: stripStrayTeacherNames(q.answer),
    conclusion: q.conclusion ? stripStrayTeacherNames(q.conclusion) : q.conclusion,
    keyPoints: Array.isArray(q.keyPoints) ? q.keyPoints.map((p) => stripStrayTeacherNames(p)) : [],
    examTip: q.examTip ? stripStrayTeacherNames(q.examTip) : q.examTip,
    answerLogic: sanitizeAnswerLogic(q.answerLogic),
    mathSteps: sanitizeMathSteps(q.mathSteps),
  };
}

export function sanitizePresentationScenes(
  scenes?: CachedPresentationScene[]
): CachedPresentationScene[] | undefined {
  if (!Array.isArray(scenes)) return scenes;
  return scenes.map((scene) => ({
    ...scene,
    categoryLabel: stripStrayTeacherNames(scene.categoryLabel),
    slideTitle: stripStrayTeacherNames(scene.slideTitle),
    slidePoints: Array.isArray(scene.slidePoints)
      ? scene.slidePoints.map((p) => stripStrayTeacherNames(p))
      : [],
    whiteboardHeading: stripStrayTeacherNames(scene.whiteboardHeading),
    whiteboardNotes: Array.isArray(scene.whiteboardNotes)
      ? scene.whiteboardNotes.map((n) => ({
          ...n,
          badge: n.badge ? stripStrayTeacherNames(n.badge) : n.badge,
          text: stripStrayTeacherNames(n.text),
        }))
      : [],
    spokenNarration: stripStrayTeacherNames(scene.spokenNarration),
    practiceDemo: scene.practiceDemo
      ? {
          ...scene.practiceDemo,
          problemBadge: stripStrayTeacherNames(scene.practiceDemo.problemBadge),
          problemStatement: stripStrayTeacherNames(scene.practiceDemo.problemStatement),
          tryPrompt: stripStrayTeacherNames(scene.practiceDemo.tryPrompt),
          introNarration: stripStrayTeacherNames(scene.practiceDemo.introNarration),
          options: Array.isArray(scene.practiceDemo.options)
            ? scene.practiceDemo.options.map((o) => stripStrayTeacherNames(o))
            : scene.practiceDemo.options,
          steps: Array.isArray(scene.practiceDemo.steps)
            ? scene.practiceDemo.steps.map((st) => ({
                ...st,
                label: stripStrayTeacherNames(st.label),
                text: stripStrayTeacherNames(st.text),
                narrationSegment: stripStrayTeacherNames(st.narrationSegment),
              }))
            : [],
          answerLogic: sanitizeAnswerLogic(scene.practiceDemo.answerLogic),
        }
      : scene.practiceDemo,
  }));
}

export function cleanEnglishSynonymOrAntonym(raw?: string): string {
  const cleaned = stripStrayTeacherNames(raw || '');
  if (!cleaned) return '';
  if (!/[a-zA-Z]/.test(cleaned)) return '';
  // Remove non-Latin script fragments so English synonyms/antonyms stay strictly in English
  return cleaned
    .replace(/\([^)]*[\u0900-\u0DFF][^)]*\)/g, '')
    .replace(/[\u0900-\u0DFF]+/g, ' ')
    .replace(/[/,·]\s*[/,·]+/g, ',')
    .replace(/^[\s,/·-]+|[\s,/·-]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function sanitizeTeachingLesson(lesson: AITeachingLesson): AITeachingLesson {
  const allowSynAnt = isEnglishOrAssameseMilSubject(lesson.subject, lesson.chapterId);
  const englishOnly = isEnglishSubjectOnly(lesson.subject, lesson.chapterId);

  return {
    ...lesson,
    teacherIntro: stripStrayTeacherNames(lesson.teacherIntro),
    wordMeanings: Array.isArray(lesson.wordMeanings)
      ? lesson.wordMeanings.map((wm) => {
          const cleanSyn = allowSynAnt
            ? englishOnly
              ? cleanEnglishSynonymOrAntonym(wm.synonym)
              : wm.synonym
                ? stripStrayTeacherNames(wm.synonym)
                : ''
            : '';
          const cleanAnt = allowSynAnt
            ? englishOnly
              ? cleanEnglishSynonymOrAntonym(wm.antonym)
              : wm.antonym
                ? stripStrayTeacherNames(wm.antonym)
                : ''
            : '';
          return {
            id: wm.id,
            term: stripStrayTeacherNames(wm.term),
            ...(wm.englishWord ? { englishWord: stripStrayTeacherNames(wm.englishWord) } : {}),
            meaning: stripStrayTeacherNames(wm.meaning),
            usageContext: stripStrayTeacherNames(wm.usageContext),
            examImportant: wm.examImportant,
            ...(cleanSyn ? { synonym: cleanSyn } : {}),
            ...(cleanAnt ? { antonym: cleanAnt } : {}),
          };
        })
      : lesson.wordMeanings,
    datesRulesAndFacts: Array.isArray(lesson.datesRulesAndFacts)
      ? lesson.datesRulesAndFacts.map((d) => stripStrayTeacherNames(d))
      : lesson.datesRulesAndFacts,
    lineByLineHighlights: Array.isArray(lesson.lineByLineHighlights)
      ? lesson.lineByLineHighlights.map((l) => stripStrayTeacherNames(l))
      : lesson.lineByLineHighlights,
    boardExamTips: Array.isArray(lesson.boardExamTips)
      ? lesson.boardExamTips.map((t) => stripStrayTeacherNames(t))
      : lesson.boardExamTips,
    stepByStepExplanation: Array.isArray(lesson.stepByStepExplanation)
      ? lesson.stepByStepExplanation.map((s) => ({
          ...s,
          heading: stripStrayTeacherNames(s.heading),
          simpleIntuition: s.simpleIntuition
            ? stripStrayTeacherNames(s.simpleIntuition)
            : s.simpleIntuition,
          explanation: stripStrayTeacherNames(s.explanation),
          mathSteps: sanitizeMathSteps(s.mathSteps),
        }))
      : [],
    realLifeExamples: Array.isArray(lesson.realLifeExamples)
      ? lesson.realLifeExamples.map((e) => stripStrayTeacherNames(e))
      : [],
    keyDefinitionsAndFormulas: Array.isArray(lesson.keyDefinitionsAndFormulas)
      ? lesson.keyDefinitionsAndFormulas.map((k) => stripStrayTeacherNames(k))
      : [],
    qa2Marks: Array.isArray(lesson.qa2Marks) ? lesson.qa2Marks.map(sanitizeQA) : [],
    qa3Marks: Array.isArray(lesson.qa3Marks) ? lesson.qa3Marks.map(sanitizeQA) : [],
    qa4Marks: Array.isArray(lesson.qa4Marks) ? lesson.qa4Marks.map(sanitizeQA) : [],
    mcqs: Array.isArray(lesson.mcqs)
      ? lesson.mcqs.map((m) => ({
          ...m,
          question: stripStrayTeacherNames(m.question),
          options: Array.isArray(m.options) ? m.options.map((o) => stripStrayTeacherNames(o)) : [],
          explanation: stripStrayTeacherNames(m.explanation),
          distractorNote: m.distractorNote
            ? stripStrayTeacherNames(m.distractorNote)
            : m.distractorNote,
          answerLogic: sanitizeAnswerLogic(m.answerLogic),
          mathSteps: sanitizeMathSteps(m.mathSteps),
        }))
      : [],
    conceptQuestions: Array.isArray(lesson.conceptQuestions)
      ? lesson.conceptQuestions.map((c) => ({
          ...c,
          question: stripStrayTeacherNames(c.question),
          corePrinciple: stripStrayTeacherNames(c.corePrinciple),
          answer: stripStrayTeacherNames(c.answer),
          examApplication: stripStrayTeacherNames(c.examApplication),
          answerLogic: sanitizeAnswerLogic(c.answerLogic),
          mathSteps: sanitizeMathSteps(c.mathSteps),
        }))
      : [],
    statementQuestions: Array.isArray(lesson.statementQuestions)
      ? lesson.statementQuestions.map((sq) => ({
          ...sq,
          leadQuestion: stripStrayTeacherNames(sq.leadQuestion),
          statements: Array.isArray(sq.statements)
            ? sq.statements.map((st) => ({
                ...st,
                text: stripStrayTeacherNames(st.text),
                verification: stripStrayTeacherNames(st.verification),
              }))
            : [],
          options: Array.isArray(sq.options) ? sq.options.map((o) => stripStrayTeacherNames(o)) : [],
          stepByStepExplanation: stripStrayTeacherNames(sq.stepByStepExplanation),
          answerLogic: sanitizeAnswerLogic(sq.answerLogic),
        }))
      : [],
    presentationScenes: lesson.presentationScenes
      ? sanitizePresentationScenes(lesson.presentationScenes)
      : lesson.presentationScenes,
  };
}

export function sanitizeBilingualLesson(lesson: BilingualLessonPayload): BilingualLessonPayload {
  return {
    ...lesson,
    introNoteInTarget: stripStrayTeacherNames(lesson.introNoteInTarget),
    practiceSummaryInTarget: stripStrayTeacherNames(lesson.practiceSummaryInTarget),
    paragraphs: Array.isArray(lesson.paragraphs)
      ? lesson.paragraphs.map((p) => ({
          ...p,
          heading: p.heading ? stripStrayTeacherNames(p.heading) : p.heading,
          targetTranslation: stripStrayTeacherNames(p.targetTranslation),
          sentences: Array.isArray(p.sentences)
            ? p.sentences.map((s) => ({
                ...s,
                targetTranslation: stripStrayTeacherNames(s.targetTranslation),
                explanationInTarget: stripStrayTeacherNames(s.explanationInTarget),
                grammarPoint: s.grammarPoint
                  ? stripStrayTeacherNames(s.grammarPoint)
                  : s.grammarPoint,
              }))
            : [],
          difficultWords: Array.isArray(p.difficultWords)
            ? p.difficultWords.map((w) => ({
                ...w,
                meaningInTarget: stripStrayTeacherNames(w.meaningInTarget),
                simpleUsageExampleTarget: stripStrayTeacherNames(w.simpleUsageExampleTarget),
              }))
            : [],
        }))
      : [],
    grammarNotes: Array.isArray(lesson.grammarNotes)
      ? lesson.grammarNotes.map((g) => ({
          ...g,
          topicTitle: stripStrayTeacherNames(g.topicTitle),
          ruleExplanationInTarget: stripStrayTeacherNames(g.ruleExplanationInTarget),
          examples: Array.isArray(g.examples)
            ? g.examples.map((ex) => ({
                ...ex,
                targetExplanation: stripStrayTeacherNames(ex.targetExplanation),
              }))
            : [],
        }))
      : [],
  };
}
