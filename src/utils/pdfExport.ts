import { BRAND_LOGO_HTML_EMBLEM } from '../components/BrandLogo';
import {
  AITeachingLesson,
  AITeachingQA,
  BlogArticlePost,
  DoubtRecord,
  GovtMockTestPaper,
  SavedQAEntry,
  SyllabusIndexItem,
} from '../types/edu';
import { isEnglishOrAssameseMilSubject } from './subjectPolicy';
import type { StudentQAHistoryItem } from './cacheStorage';

export const MANDATORY_WATERMARK_TEXT = 'আমাৰ সপোন';
export const MANDATORY_WATERMARK_SUBTEXT =
  'Amar Sapon · SEBA • CBSE • JEE • NEET • UPSC • APSC • Govt Jobs';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

export interface PdfSectionItem {
  kicker?: string;
  title: string;
  body?: string;
  bullets?: string[];
  meta?: string;
}

export interface PdfSectionBlock {
  heading: string;
  items: PdfSectionItem[];
}

export interface PdfDocumentSpec {
  title: string;
  subtitle: string;
  documentTypeLabel: string;
  filenameSlug: string;
  sections: PdfSectionBlock[];
}

export function escapePdfHtml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeFilenameSlug(raw: string): string {
  const cleaned = String(raw || 'amar-sapon-study-sheet')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned || 'amar-sapon-study-sheet';
}

export const WATERMARK_TILES: Array<{ x: number; y: number }> = [
  { x: 130, y: 150 },
  { x: 430, y: 150 },
  { x: 700, y: 150 },
  { x: 20, y: 360 },
  { x: 290, y: 360 },
  { x: 570, y: 360 },
  { x: 130, y: 580 },
  { x: 430, y: 580 },
  { x: 700, y: 580 },
  { x: 20, y: 800 },
  { x: 290, y: 800 },
  { x: 570, y: 800 },
  { x: 130, y: 1010 },
  { x: 430, y: 1010 },
  { x: 700, y: 1010 },
];

export function buildWatermarkedSvgMarkup(): string {
  const nodes = WATERMARK_TILES.map(
    ({ x, y }) => `
    <g transform="translate(${x}, ${y}) rotate(-32)">
      <text
        x="0"
        y="0"
        text-anchor="middle"
        font-family="'Noto Sans Bengali','Plus Jakarta Sans',sans-serif"
        font-size="34"
        font-weight="800"
        fill="#1e1b4b"
        fill-opacity="0.065"
      >${MANDATORY_WATERMARK_TEXT}</text>
      <text
        x="0"
        y="20"
        text-anchor="middle"
        font-family="'Plus Jakarta Sans',sans-serif"
        font-size="11"
        font-weight="700"
        letter-spacing="1.6"
        fill="#047857"
        fill-opacity="0.065"
      >AMAR SAPON</text>
    </g>`
  ).join('');

  return `<svg viewBox="0 0 800 1120" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${nodes}</svg>`;
}

export function triggerWatermarkedPrint(documentTitle?: string): void {
  const previousTitle = document.title;
  const cleanTitle = String(documentTitle || '').trim();
  if (cleanTitle) {
    document.title = `${cleanTitle} — ${MANDATORY_WATERMARK_TEXT} (Amar Sapon)`;
  } else {
    document.title = `${MANDATORY_WATERMARK_TEXT} (Amar Sapon) · Official Study Sheet`;
  }

  let restored = false;
  const restoreTitle = () => {
    if (restored) return;
    restored = true;
    document.title = previousTitle;
    window.removeEventListener('afterprint', restoreTitle);
  };

  window.addEventListener('afterprint', restoreTitle);
  window.print();
  window.setTimeout(restoreTitle, 1500);
}

export function buildWatermarkedHtmlDocument(spec: PdfDocumentSpec): string {
  const sectionsHtml = spec.sections
    .filter((sec) => sec.items.length > 0)
    .map((sec) => {
      const itemsHtml = sec.items
        .map((item) => {
          const bulletsHtml =
            item.bullets && item.bullets.length > 0
              ? `<ul style="margin:6px 0 6px 18px;padding:0;font-size:13px;color:#1e293b;">${item.bullets
                  .map((b) => `<li style="margin-bottom:3px;">${escapePdfHtml(b)}</li>`)
                  .join('')}</ul>`
              : '';

          return `<div class="pdf-item-card" style="margin-bottom:14px;padding-bottom:12px;border-bottom:1px solid #e2e8f0;break-inside:avoid;page-break-inside:avoid;">
            ${
              item.kicker
                ? `<p style="margin:0 0 4px 0;font-size:11.5px;font-weight:700;color:#4338ca;">${escapePdfHtml(
                    item.kicker
                  )}</p>`
                : ''
            }
            <p style="margin:0 0 5px 0;font-size:14px;font-weight:700;color:#0f172a;">${escapePdfHtml(
              item.title
            )}</p>
            ${
              item.body
                ? `<p style="margin:0;white-space:pre-line;font-size:13.5px;color:#1e293b;">${escapePdfHtml(
                    item.body
                  )}</p>`
                : ''
            }
            ${bulletsHtml}
            ${
              item.meta
                ? `<p style="margin:6px 0 0 0;font-size:12px;color:#475569;">${escapePdfHtml(
                    item.meta
                  )}</p>`
                : ''
            }
          </div>`;
        })
        .join('');

      return `<section style="margin-top:22px;">
        <h2 style="margin:0 0 10px 0;font-size:16px;font-weight:800;color:#1e1b4b;border-bottom:1.5px solid #c7d2fe;padding-bottom:4px;break-after:avoid;page-break-after:avoid;">
          ${escapePdfHtml(sec.heading)}
        </h2>
        ${itemsHtml}
      </section>`;
    })
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapePdfHtml(spec.title)} — ${MANDATORY_WATERMARK_TEXT} (Amar Sapon)</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@700;800&family=Noto+Sans+Bengali:wght@500;700;800&family=Plus+Jakarta+Sans:wght@400;600;700&display=swap" rel="stylesheet" />
  <style>
    @page {
      size: A4;
      margin: 12mm 12mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    body {
      font-family: 'Plus Jakarta Sans', 'Noto Sans Bengali', system-ui, sans-serif;
      color: #0f172a;
      background: #ffffff;
      margin: 0;
      padding: 20px;
      line-height: 1.55;
    }
    .pdf-watermark-fixed {
      position: fixed;
      inset: 0;
      width: 100%;
      height: 100%;
      z-index: 0;
      pointer-events: none;
    }
    .pdf-sheet-wrapper {
      position: relative;
      z-index: 1;
      max-width: 820px;
      margin: 0 auto;
    }
    .pdf-sheet-table {
      width: 100%;
      border-collapse: collapse;
    }
    .pdf-sheet-table thead {
      display: table-header-group;
    }
    .pdf-sheet-table tfoot {
      display: table-footer-group;
    }
    @media print {
      body {
        padding: 0;
      }
      .no-print {
        display: none !important;
      }
      .pdf-sheet-wrapper {
        max-width: none;
      }
    }
  </style>
</head>
<body>
  <div class="pdf-watermark-fixed" aria-hidden="true">
    ${buildWatermarkedSvgMarkup()}
  </div>

  <div class="pdf-sheet-wrapper">
    <div class="no-print" style="margin-bottom:16px;padding:10px 14px;border:1px solid #cbd5e1;border-radius:8px;background:#f8fafc;display:flex;justify-content:space-between;align-items:center;gap:12px;">
      <span style="font-size:12px;color:#334155;"><strong>${MANDATORY_WATERMARK_TEXT}</strong> · Watermarked Study Sheet (Use Print / Save as PDF for multi-page PDF)</span>
      <button type="button" onclick="window.print()" style="background:#1e1b4b;color:#ffffff;border:none;border-radius:6px;padding:7px 14px;font-size:12px;font-weight:700;cursor:pointer;">Print / Save as PDF</button>
    </div>

    <table class="pdf-sheet-table">
      <thead>
        <tr>
          <td style="padding-bottom:12px;border-bottom:2px solid #1e1b4b;">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
              <div style="display:flex;align-items:center;gap:10px;">
                ${BRAND_LOGO_HTML_EMBLEM}
                <div>
                  <div style="font-family:'Bricolage Grotesque','Noto Sans Bengali',sans-serif;font-size:24px;font-weight:800;color:#1e1b4b;line-height:1.15;">
                    ${MANDATORY_WATERMARK_TEXT} <span style="font-size:14px;font-weight:700;color:#047857;">· Amar Sapon</span>
                  </div>
                  <p style="font-size:11px;font-weight:600;color:#475569;margin:2px 0 0 0;">${MANDATORY_WATERMARK_SUBTEXT}</p>
                </div>
              </div>
              <div style="text-align:right;font-size:11px;font-weight:700;color:#4338ca;">
                ${escapePdfHtml(spec.documentTypeLabel)}
              </div>
            </div>
          </td>
        </tr>
      </thead>

      <tfoot>
        <tr>
          <td style="padding-top:12px;border-top:1px solid #cbd5e1;">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;font-size:11px;color:#475569;">
              <span><strong style="color:#1e1b4b;">${MANDATORY_WATERMARK_TEXT} (Amar Sapon)</strong> · Official Watermarked Study Sheet</span>
              <span>SEBA • CBSE • JEE • NEET • UPSC • APSC • Govt Jobs · AI Learning Hub</span>
            </div>
          </td>
        </tr>
      </tfoot>

      <tbody>
        <tr>
          <td style="padding:16px 0;">
            <h1 style="margin:0 0 4px 0;font-size:22px;font-weight:800;color:#0f172a;">${escapePdfHtml(
              spec.title
            )}</h1>
            <p style="margin:0 0 12px 0;font-size:12.5px;color:#475569;">${escapePdfHtml(
              spec.subtitle
            )}</p>
            ${sectionsHtml}
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</body>
</html>`;
}

export function downloadWatermarkedStudySheet(spec: PdfDocumentSpec): void {
  const htmlDoc = buildWatermarkedHtmlDocument(spec);
  const blob = new Blob([htmlDoc], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${sanitizeFilenameSlug(spec.filenameSlug)}-amar-sapon.html`;
  link.click();
  URL.revokeObjectURL(url);
}

export function buildLessonPdfSpec(
  lesson: AITeachingLesson,
  trackLabel: string,
  classLabel: string,
  subjectName: string,
  qaHistory?: StudentQAHistoryItem[]
): PdfDocumentSpec {
  const allQAs: AITeachingQA[] = [...lesson.qa2Marks, ...lesson.qa3Marks, ...lesson.qa4Marks];

  const sections: PdfSectionBlock[] = [
    {
      heading: 'AI Classroom Notes & Step-by-Step Explanations',
      items: [
        {
          kicker: 'Lesson Introduction',
          title: lesson.chapterTitle,
          body: lesson.teacherIntro,
        },
        ...lesson.stepByStepExplanation.map((s, idx) => {
          const mathBullets = s.mathSteps
            ? [
                s.mathSteps.given ? `Given: ${s.mathSteps.given}` : '',
                s.mathSteps.formulaOrRule ? `Formula / Rule: ${s.mathSteps.formulaOrRule}` : '',
                ...(s.mathSteps.stepByStepSolution || []).map((st, i) => `Step ${i + 1}: ${st}`),
                s.mathSteps.units ? `Units: ${s.mathSteps.units}` : '',
                s.mathSteps.finalAnswer ? `Final Answer: ${s.mathSteps.finalAnswer}` : '',
                s.mathSteps.practiceProblem ? `Practice Problem: ${s.mathSteps.practiceProblem}` : '',
              ].filter(Boolean)
            : undefined;
          return {
            kicker: `Step ${idx + 1}`,
            title: s.heading,
            body: s.simpleIntuition
              ? `Simple Intuition: ${s.simpleIntuition}\n\n${s.explanation}`
              : s.explanation,
            bullets: mathBullets && mathBullets.length > 0 ? mathBullets : undefined,
          };
        }),
      ],
    },
  ];

  if (lesson.lineByLineHighlights && lesson.lineByLineHighlights.length > 0) {
    sections.push({
      heading: 'Line-by-Line / Section-Wise Textbook Explanations',
      items: lesson.lineByLineHighlights.map((line, idx) => ({
        kicker: `Section ${idx + 1}`,
        title: line,
      })),
    });
  }

  if (lesson.wordMeanings && lesson.wordMeanings.length > 0) {
    const allowSynAnt = isEnglishOrAssameseMilSubject(
      lesson.subject || subjectName,
      lesson.chapterId
    );
    sections.push({
      heading: allowSynAnt
        ? `Medium-Wise Word Meanings, Antonyms & Synonyms · শব্দাৰ্থ (${lesson.languageName})`
        : `Medium-Wise Word Meanings & Key Terms · শব্দাৰ্থ (${lesson.languageName})`,
      items: lesson.wordMeanings.map((wm, idx) => {
        const metaParts = [
          allowSynAnt && wm.antonym ? `বিপৰীত শব্দ (Antonym): ${wm.antonym}` : '',
          allowSynAnt && wm.synonym ? `সমার্থক শব্দ (Synonym): ${wm.synonym}` : '',
          wm.usageContext ? `Usage / Context: ${wm.usageContext}` : '',
        ].filter(Boolean);
        return {
          kicker: `Term ${String(idx + 1).padStart(2, '0')}${
            wm.examImportant ? ' · ★ Exam Important' : ''
          }`,
          title:
            wm.englishWord && wm.englishWord !== wm.term
              ? `${wm.term} (${wm.englishWord})`
              : wm.term,
          body: wm.meaning,
          meta: metaParts.length > 0 ? metaParts.join(' | ') : undefined,
        };
      }),
    });
  }

  if (lesson.datesRulesAndFacts && lesson.datesRulesAndFacts.length > 0) {
    sections.push({
      heading: 'Important Dates, Rules & Key Board Facts',
      items: [
        {
          title: 'High-Yield Exam Facts',
          bullets: lesson.datesRulesAndFacts,
        },
      ],
    });
  }

  if (lesson.keyDefinitionsAndFormulas.length > 0) {
    sections.push({
      heading: 'Key Definitions & Formulas',
      items: [
        {
          title: 'Core Exam Takeaways',
          bullets: lesson.keyDefinitionsAndFormulas,
        },
      ],
    });
  }

  if (lesson.boardExamTips && lesson.boardExamTips.length > 0) {
    sections.push({
      heading: '100% Board-Exam Answer Writing Strategy',
      items: [
        {
          title: 'Examiner Scoring Checklist',
          bullets: lesson.boardExamTips,
        },
      ],
    });
  }

  const formatMathSummary = (mathSteps?: AITeachingQA['mathSteps']): string[] => {
    if (!mathSteps) return [];
    return [
      mathSteps.given ? `Given: ${mathSteps.given}` : '',
      mathSteps.formulaOrRule ? `Formula / Rule: ${mathSteps.formulaOrRule}` : '',
      ...(mathSteps.stepByStepSolution || []).map((st, i) => `Math Step ${i + 1}: ${st}`),
      mathSteps.units ? `Units: ${mathSteps.units}` : '',
      mathSteps.finalAnswer ? `Final Answer: ${mathSteps.finalAnswer}` : '',
      mathSteps.practiceProblem ? `Practice Problem: ${mathSteps.practiceProblem}` : '',
    ].filter(Boolean);
  };

  const formatAnswerLogicSummary = (logic?: AITeachingQA['answerLogic']): string => {
    if (!logic) return '';
    return [
      logic.whatQuestionAsks ? `What Question Asks: ${logic.whatQuestionAsks}` : '',
      logic.requiredKeyPoints && logic.requiredKeyPoints.length > 0
        ? `Required Key Points: ${logic.requiredKeyPoints.join('; ')}`
        : '',
      logic.howAnswerIsFramed ? `How to Frame Answer: ${logic.howAnswerIsFramed}` : '',
    ]
      .filter(Boolean)
      .join(' | ');
  };

  if (allQAs.length > 0) {
    sections.push({
      heading: '2, 3 & 4 Marks Exercise Q&A (অনুশীলনী · 100% Marks Format)',
      items: allQAs.map((qa, idx) => {
        const logicText = formatAnswerLogicSummary(qa.answerLogic);
        const metaParts = [
          qa.conclusion ? `Conclusion: ${qa.conclusion}` : '',
          qa.keyPoints && qa.keyPoints.length > 0
            ? `Marking Key Points: ${qa.keyPoints.join(' · ')}`
            : '',
          qa.examTip ? `100% Marks Tip: ${qa.examTip}` : '',
          logicText ? `Answer Logic (নিজে উত্তৰ বুজি লওক): ${logicText}` : '',
        ].filter(Boolean);
        const mathBullets = formatMathSummary(qa.mathSteps);
        return {
          kicker: `Q${idx + 1} · ${qa.marks} Marks`,
          title: qa.question,
          body: qa.answer,
          bullets: mathBullets.length > 0 ? mathBullets : undefined,
          meta: metaParts.length > 0 ? metaParts.join(' | ') : undefined,
        };
      }),
    });
  }

  if (lesson.mcqs.length > 0) {
    sections.push({
      heading: 'MCQ Practice Bank & Answer Explanations',
      items: lesson.mcqs.map((m, idx) => {
        const logicText = formatAnswerLogicSummary(m.answerLogic);
        return {
          kicker: `MCQ ${idx + 1}`,
          title: m.question,
          bullets: [
            ...m.options.map((opt, oi) => `${OPTION_LETTERS[oi] || oi + 1}. ${opt}`),
            ...formatMathSummary(m.mathSteps),
          ],
          meta: `Answer (${OPTION_LETTERS[m.correctIndex] || ''}): ${m.explanation}${
            m.distractorNote ? ` (${m.distractorNote})` : ''
          }${logicText ? ` | Answer Logic: ${logicText}` : ''}`,
        };
      }),
    });
  }

  if (lesson.conceptQuestions && lesson.conceptQuestions.length > 0) {
    sections.push({
      heading: 'Concept-Based Questions & Reasoning',
      items: lesson.conceptQuestions.map((cq, idx) => {
        const logicText = formatAnswerLogicSummary(cq.answerLogic);
        const mathBullets = formatMathSummary(cq.mathSteps);
        return {
          kicker: `Concept Q${idx + 1} · ${cq.corePrinciple}`,
          title: cq.question,
          body: cq.answer,
          bullets: mathBullets.length > 0 ? mathBullets : undefined,
          meta: [
            cq.examApplication ? `Exam Application: ${cq.examApplication}` : '',
            logicText ? `Answer Logic: ${logicText}` : '',
          ]
            .filter(Boolean)
            .join(' | ') || undefined,
        };
      }),
    });
  }

  if (lesson.statementQuestions && lesson.statementQuestions.length > 0) {
    sections.push({
      heading: 'Statement-Based Questions & Truth Verification',
      items: lesson.statementQuestions.map((sq, idx) => {
        const logicText = formatAnswerLogicSummary(sq.answerLogic);
        return {
          kicker: `${sq.style} · Q${idx + 1}`,
          title: sq.leadQuestion,
          bullets: [
            ...sq.statements.map(
              (st) => `${st.label}: ${st.text} [${st.isTrue ? 'True' : 'False'} — ${st.verification}]`
            ),
            ...sq.options.map((opt, oi) => `Option ${OPTION_LETTERS[oi] || oi + 1}: ${opt}`),
            ...formatMathSummary(sq.mathSteps),
          ],
          meta: `Correct Option (${OPTION_LETTERS[sq.correctIndex] || ''}): ${sq.stepByStepExplanation}${
            logicText ? ` | Answer Logic: ${logicText}` : ''
          }`,
        };
      }),
    });
  }

  if (qaHistory && qaHistory.length > 0) {
    sections.push({
      heading: 'Teacher Q&A Doubt History & Bookmarked Answers',
      items: qaHistory.map((qa, idx) => ({
        kicker: `${qa.bookmarked ? '★ Bookmarked · ' : ''}${
          qa.mode === 'voice' ? 'Voice Doubt' : 'Text Doubt'
        } · #${idx + 1}`,
        title: qa.question,
        body: qa.answer,
        meta: [
          qa.teacherName ? `Teacher: ${qa.teacherName}` : '',
          qa.createdAt ? new Date(qa.createdAt).toLocaleString() : '',
        ]
          .filter(Boolean)
          .join(' | '),
      })),
    });
  }

  return {
    title: lesson.chapterTitle,
    subtitle: `${trackLabel} · ${classLabel} · ${subjectName} · ${lesson.languageName}`,
    documentTypeLabel: 'AI Classroom Revision Sheet',
    filenameSlug: `${lesson.chapterId}-${lesson.languageName}-notes`,
    sections,
  };
}

export function buildSyllabusIndexPdfSpec(
  items: SyllabusIndexItem[],
  trackLabel: string,
  classLabel: string,
  subjectName: string,
  languageName: string
): PdfDocumentSpec {
  const textbook = items.find((i) => i.textbookTitle)?.textbookTitle;
  return {
    title: `${subjectName} — সূচীপত্ৰ (Syllabus Index)`,
    subtitle: `${trackLabel} · ${classLabel}${textbook ? ` · ${textbook}` : ''} · ${languageName}`,
    documentTypeLabel: 'সূচীপত্ৰ · Syllabus Index Sheet',
    filenameSlug: `${trackLabel}-${classLabel}-${subjectName}-suchipatra`,
    sections: [
      {
        heading: `Complete Chapter Index (${items.length} Units)`,
        items: items.map((item) => {
          const companionLines =
            item.companionUnits?.map(
              (u) =>
                `${u.kind}: ${u.title}${u.author ? ` — ${u.author}` : ''}${
                  u.pageNumber !== undefined ? ` (p. ${u.pageNumber})` : ''
                }`
            ) || [];
          const subtopicLine =
            item.subtopics.length > 0 ? `Subtopics: ${item.subtopics.join(' · ')}` : '';
          return {
            kicker: `Chapter ${String(item.chapterNumber).padStart(2, '0')}${
              item.pageNumber !== undefined ? ` · Page ${item.pageNumber}` : ''
            }${item.author ? ` · ${item.author}` : ''}`,
            title: item.title,
            body: item.briefOverview || undefined,
            bullets: [...companionLines, ...(subtopicLine ? [subtopicLine] : [])],
          };
        }),
      },
    ],
  };
}

export function buildSavedQAsPdfSpec(
  savedQAs: SavedQAEntry[],
  trackLabel: string,
  languageName: string
): PdfDocumentSpec {
  return {
    title: `Saved Exam Q&As Revision Sheet`,
    subtitle: `${trackLabel} · ${savedQAs.length} Saved Questions · ${languageName}`,
    documentTypeLabel: 'Saved 2/3/4 Marks Q&A Sheet',
    filenameSlug: `${trackLabel}-saved-qa-revision`,
    sections: [
      {
        heading: 'Saved 2, 3 & 4 Marks Exam Questions',
        items: savedQAs.map((sq, idx) => ({
          kicker: `Q${idx + 1} · ${sq.marks} Marks · ${sq.chapterTitle}`,
          title: sq.question,
          body: sq.answer,
        })),
      },
    ],
  };
}

export function buildDoubtSolutionPdfSpec(
  doubt: DoubtRecord,
  trackLabel: string
): PdfDocumentSpec {
  return {
    title: doubt.solution.detectedQuestion || 'AI Solved Doubt Sheet',
    subtitle: `${trackLabel} · ${doubt.solution.subjectAndTrack} · ${doubt.format} · ${doubt.solution.languageName}`,
    documentTypeLabel: 'AI Doubt Solution Sheet',
    filenameSlug: `doubt-solution-${doubt.id}`,
    sections: [
      {
        heading: 'Core Formula / Concept',
        items: [
          {
            title: 'Verified Principle',
            body: doubt.solution.coreConcept,
          },
        ],
      },
      {
        heading: 'Step-by-Step Solution',
        items: doubt.solution.stepByStepSolution.map((step, idx) => ({
          kicker: `Step ${String(idx + 1).padStart(2, '0')}`,
          title: step,
        })),
      },
      {
        heading: 'Final Exam-Ready Answer',
        items: [
          {
            title: doubt.solution.finalAnswer,
            meta: doubt.solution.examFormattingTip
              ? `Exam Tip: ${doubt.solution.examFormattingTip}`
              : undefined,
          },
        ],
      },
    ],
  };
}

export function buildGovtMockTestPdfSpec(
  paper: GovtMockTestPaper,
  selectedAnswers?: Record<string, number>,
  scoreSummary?: {
    attempted: number;
    correct: number;
    total: number;
    accuracyPct: number;
  } | null
): PdfDocumentSpec {
  const sections: PdfSectionBlock[] = [];

  if (scoreSummary) {
    sections.push({
      heading: 'Mock Test Performance Summary',
      items: [
        {
          kicker: `${paper.examTitle} · ${paper.scopeLabel}`,
          title: `Score: ${scoreSummary.correct} / ${scoreSummary.total} (${scoreSummary.accuracyPct}% Accuracy)`,
          body: `Attempted: ${scoreSummary.attempted} of ${scoreSummary.total} questions · Language Medium: ${paper.languageName}`,
        },
      ],
    });
  }

  sections.push({
    heading: `Practice & Mock Test Questions (${paper.questions.length} Items)`,
    items: paper.questions.map((q, idx) => {
      const rightLetter = OPTION_LETTERS[q.correctIndex] || 'A';
      const userChoice = selectedAnswers?.[q.id];
      const userTag =
        userChoice !== undefined
          ? ` | Your Answer: ${OPTION_LETTERS[userChoice] || userChoice + 1} (${
              userChoice === q.correctIndex ? 'Correct' : 'Incorrect'
            })`
          : '';
      const statementLines =
        q.statements && q.statements.length > 0
          ? q.statements.map(
              (st) => `${st.label}: ${st.text} [${st.isTrue ? 'True' : 'False'} — ${st.verification}]`
            )
          : [];

      return {
        kicker: `Q${idx + 1} · ${q.questionType}${
          q.statementStyle ? ` (${q.statementStyle})` : ''
        } · ${q.subjectLabel}`,
        title: q.question,
        body: q.corePrinciple ? `Core Concept: ${q.corePrinciple}` : undefined,
        bullets: [
          ...statementLines,
          ...q.options.map((opt, oi) => `${OPTION_LETTERS[oi] || oi + 1}. ${opt}`),
        ],
        meta: `Answer (${rightLetter}): ${q.explanation}${
          q.whiteboardTrick ? ` | Board Trick: ${q.whiteboardTrick}` : ''
        }${q.distractorNote ? ` | Distractor Check: ${q.distractorNote}` : ''}${userTag}`,
      };
    }),
  });

  return {
    title: `${paper.examTitle} — Mock Test & Answer Key`,
    subtitle: `${paper.scopeLabel} · ${paper.questions.length} Questions · ${paper.languageName}`,
    documentTypeLabel: 'Govt Jobs Mock Test & AI Key',
    filenameSlug: `${paper.examId}-${paper.scope}-mock-test`,
    sections,
  };
}

export function buildBlogArticlePdfSpec(
  post: BlogArticlePost,
  mediumName: string
): PdfDocumentSpec {
  const sections: PdfSectionBlock[] = [];

  if (post.excerpt) {
    sections.push({
      heading: 'Article Overview',
      items: [
        {
          kicker: `${post.track}${post.isVocational ? ' · Vocational (NSQF)' : ''} · ${post.category}`,
          title: `${post.classLabel} · ${post.subject}`,
          body: post.excerpt,
          meta: `Medium: ${mediumName} | Reading Time: ${post.readingTimeMinutes} min | ${post.authorLabel}`,
        },
      ],
    });
  }

  if (post.headings && post.headings.length > 0) {
    sections.push({
      heading: 'Detailed Study Guide & Notes',
      items: post.headings.map((sec, idx) => ({
        kicker: `Section ${String(idx + 1).padStart(2, '0')}`,
        title: sec.heading,
        body: sec.body,
      })),
    });
  }

  if (post.keyTakeaways && post.keyTakeaways.length > 0) {
    sections.push({
      heading: 'Key Takeaways for Revision',
      items: [
        {
          title: 'High-Yield Points to Remember',
          bullets: post.keyTakeaways,
        },
      ],
    });
  }

  if (post.howToUnderstand && post.howToUnderstand.length > 0) {
    sections.push({
      heading: 'নিজে উত্তৰ বুজি লওক / How to Understand the Answer',
      items: post.howToUnderstand.map((item, idx) => ({
        kicker: `Guided Understanding ${idx + 1}`,
        title: item.prompt,
        bullets: item.logicSteps,
        meta: item.finalTakeaway ? `Final Answer / Takeaway: ${item.finalTakeaway}` : undefined,
      })),
    });
  }

  return {
    title: post.title,
    subtitle: `${post.track} · ${post.classLabel} · ${post.subject} · ${mediumName}`,
    documentTypeLabel: 'Study Blog & Solved Guide',
    filenameSlug: post.slug || post.id,
    sections,
  };
}


