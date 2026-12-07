import { GovtExamCategory, GovtExamDefinition, LanguageCode } from '../types/edu';

export const GOVT_EXAM_CATEGORIES: Array<{
  id: GovtExamCategory;
  title: string;
  nativeTitles: Record<LanguageCode, string>;
  subtitle: string;
}> = [
  {
    id: 'assam_state',
    title: 'Assam State Recruitment Exams',
    nativeTitles: {
      as: 'অসম ৰাজ্যিক নিযুক্তি পৰীক্ষাসমূহ (Assam State Exams)',
      hi: 'असम राज्य भर्ती परीक्षाएं (Assam State Exams)',
      bn: 'অসম রাজ্য নিয়োগ পরীক্ষা (Assam State Exams)',
      en: 'Assam State Recruitment Exams',
    },
    subtitle: 'ADRE Grade III & IV, Assam Police, P&RD, Assam TET, Finance, Treasury, PWD & State Technical',
  },
  {
    id: 'central_national',
    title: 'Central & National Competitive Exams',
    nativeTitles: {
      as: 'কেন্দ্ৰীয় আৰু সৰ্বভাৰতীয় পৰীক্ষাসমূহ (Central & National)',
      hi: 'केंद्रीय एवं राष्ट्रीय भर्ती परीक्षाएं (Central & National)',
      bn: 'কেন্দ্রীয় ও জাতীয় স্তরের পরীক্ষা (Central & National)',
      en: 'Central & National Competitive Exams',
    },
    subtitle: 'SSC, Banking & Insurance, Railways RRB, Defence & Paramilitary, and Central PSU Exams',
  },
];

export const GOVT_JOB_EXAMS: GovtExamDefinition[] = [
  {
    id: 'ADRE',
    category: 'assam_state',
    shortTitle: 'ADRE (Grade III & IV)',
    title: 'ADRE — Assam Direct Recruitment (Grade III & Grade IV)',
    nativeTitles: {
      as: 'ADRE (অসম পোনপটীয়া নিযুক্তি — গ্ৰেড ৩ আৰু ৪)',
      hi: 'ADRE (असम सीधी भर्ती — ग्रेड III व IV)',
      bn: 'ADRE (অসম ডাইরেক্ট রিক্রুটমেন্ট — গ্রেড ৩ ও ৪)',
      en: 'ADRE — Assam Direct Recruitment (Grade III & Grade IV)',
    },
    conductingBody: 'SLRC Assam (State Level Recruitment Commission)',
    postsCovered: 'Junior Assistant, Accountant, LDA, Stenographer, Peon, Chowkidar, Driver',
    eligibilityTag: 'Class VIII / HSLC / HS / Bachelor Degree',
    pattern: {
      stages: 'OMR Written Test + Skill / Viva Test',
      totalQuestions: '135–150 Qs (Paper III/IV/V)',
      totalMarks: '150–175 Marks',
      duration: '150–180 Minutes',
      negativeMarking: '0.25 Marks per wrong answer',
    },
    highlights: [
      'Assam History, Culture, Geography & 7 National Parks high weightage',
      'Social Studies, General Maths, Reasoning, General English & Current Affairs',
    ],
  },
  {
    id: 'ASSAM_POLICE',
    category: 'assam_state',
    shortTitle: 'Assam Police',
    title: 'Assam Police (AB/UB Constable, SI, Commando, Forest, Jail/Fire)',
    nativeTitles: {
      as: 'অসম আৰক্ষী (কনিষ্টবল AB/UB, SI, কমাণ্ডো, বন, কাৰাগাৰ ও অগ্নিশমন)',
      hi: 'असम पुलिस (कांस्टेबल AB/UB, SI, कमांडो, वन, जेल व फायर)',
      bn: 'অসম পুলিশ (কনস্টেবল AB/UB, SI, কমান্ডো, বন, জেল ও ফায়ার)',
      en: 'Assam Police (AB/UB Constable, SI, Commando, Forest, Jail/Fire)',
    },
    conductingBody: 'SLPRB Assam (State Level Police Recruitment Board)',
    postsCovered: 'Constable AB/UB, Sub-Inspector (UB/AB), Forest Guard/Forester-I, Fireman, Jail Warder',
    eligibilityTag: 'HSLC / HS / Graduate + PST & PET',
    pattern: {
      stages: 'PST/PET + OMR Written Exam',
      totalQuestions: '100 Questions (OMR)',
      totalMarks: '50 Marks (Constable) / 100 Marks (SI)',
      duration: '120 Minutes',
      negativeMarking: '0.50 Marks (SI) / Nil or notified (Constable)',
    },
    highlights: [
      'Elementary Arithmetic, Logical Reasoning & Assam History/Culture',
      'English Comprehension, General Awareness & Basic Science',
    ],
  },
  {
    id: 'ASSAM_PRD',
    category: 'assam_state',
    shortTitle: 'P&RD Assam',
    title: 'Panchayat & Rural Development (P&RD — IT Asst, Jr Asst, Extension Officer)',
    nativeTitles: {
      as: 'পঞ্চায়ত আৰু গ্ৰামোন্নয়ন (P&RD — IT সহায়ক, কনিষ্ঠ সহায়ক, সম্প্ৰসাৰণ বিষয়া)',
      hi: 'पंचायत एवं ग्रामीण विकास (P&RD — IT सहायक, कनिष्ठ सहायक, विस्तार अधिकारी)',
      bn: 'পঞ্চায়েত ও গ্রামোন্নয়ন (P&RD — IT সহকারী, জুনিয়র অ্যাসিস্ট্যান্ট, এক্সটেনশন অফিসার)',
      en: 'Panchayat & Rural Development (P&RD — IT Asst, Jr Asst, Extension Officer)',
    },
    conductingBody: 'Commissioner of Panchayat & Rural Development, Assam',
    postsCovered: 'Gaon Panchayat Secretary, Tax Collector, Junior Assistant, IT Assistant, Extension Officer',
    eligibilityTag: 'Graduate / Computer Diploma',
    pattern: {
      stages: 'Written OMR + Computer Proficiency Test',
      totalQuestions: '100 Questions',
      totalMarks: '100 Marks',
      duration: '120 Minutes',
      negativeMarking: '0.25 Marks (as per notification)',
    },
    highlights: [
      '73rd Constitutional Amendment, Assam Panchayat Act 1994 & Rural Schemes (MGNREGA, PMAY-G)',
      'Computer Basics, MS Office, Quantitative Aptitude, English & Assam GK',
    ],
  },
  {
    id: 'ASSAM_TET',
    category: 'assam_state',
    shortTitle: 'Assam TET / Teacher',
    title: 'Assam TET & Teacher Recruitment (LP, UP, High School, HSS)',
    nativeTitles: {
      as: 'অসম TET আৰু শিক্ষক নিযুক্তি (LP, UP, হাইস্কুল, উচ্চতৰ মাধ্যমিক)',
      hi: 'असम TET एवं शिक्षक भर्ती (LP, UP, हाई स्कूल, HSS)',
      bn: 'অসম TET ও শিক্ষক নিয়োগ (LP, UP, হাইস্কুল, HSS)',
      en: 'Assam TET & Teacher Recruitment (LP, UP, High School, HSS)',
    },
    conductingBody: 'SSA Assam / Directorate of Secondary & Elementary Education',
    postsCovered: 'Lower Primary (LP), Upper Primary (UP), Graduate Teacher (Arts/Science), PGT (HSS)',
    eligibilityTag: 'HS / Graduate + D.El.Ed. / B.Ed.',
    pattern: {
      stages: 'TET Eligibility Exam / Recruitment Written Test',
      totalQuestions: '150 Questions (MCQs)',
      totalMarks: '150 Marks (60% Qualifying)',
      duration: '150 Minutes',
      negativeMarking: 'No Negative Marking (TET)',
    },
    highlights: [
      'Child Development & Pedagogy (CDP), Language I (Assamese/Bangla/Hindi), Language II (English)',
      'Mathematics, Environmental Studies, Science & Social Studies (NEP 2020 focus)',
    ],
  },
  {
    id: 'ASSAM_DEPT',
    category: 'assam_state',
    shortTitle: 'Finance, PWD & Dept',
    title: 'Finance, Treasury, Accounts, Co-operative, Irrigation, PWD & State Technical/Clerical',
    nativeTitles: {
      as: 'বিত্ত, কোষাগাৰ, একাউণ্টছ, সমবায়, জলসিঞ্চন, PWD আৰু কাৰিকৰী/কেৰাণী পৰীক্ষা',
      hi: 'वित्त, कोषागार, लेखा, सहकारिता, सिंचाई, PWD एवं तकनीकी/लिपिकीय परीक्षाएं',
      bn: 'অর্থ, ট্রেজারি, অ্যাকাউন্টস, সমবায়, সেচ, PWD ও কারিগরি/করণিক পরীক্ষা',
      en: 'Finance, Treasury, Accounts, Co-operative, Irrigation, PWD & State Technical/Clerical',
    },
    conductingBody: 'Assam Finance / Secretariat / Directorate Boards / APSC JE',
    postsCovered: 'Junior Accounts Assistant, Treasury Accountant, Junior Engineer (Civil/Mech/Elec), Auditor',
    eligibilityTag: 'Graduate / Commerce / Engineering Diploma or B.Tech',
    pattern: {
      stages: 'Written Exam (General + Domain/Accounts/Technical) + Skill Test',
      totalQuestions: '100–120 Questions',
      totalMarks: '100–150 Marks',
      duration: '120–150 Minutes',
      negativeMarking: '0.25 Marks per wrong answer',
    },
    highlights: [
      'Assam Financial Rules, Bookkeeping, Treasury Procedures & Co-operative Societies Act',
      'Basic Civil/Electrical/Mechanical Domain Concepts, IT/Excel & Assam GK',
    ],
  },
  {
    id: 'SSC',
    category: 'central_national',
    shortTitle: 'SSC (CGL / CHSL / GD)',
    title: 'SSC (CGL, CHSL, MTS, GD, CPO, JE, Stenographer)',
    nativeTitles: {
      as: 'SSC (CGL, CHSL, MTS, GD, CPO, JE, ষ্টেনোগ্ৰাফাৰ)',
      hi: 'SSC (CGL, CHSL, MTS, GD, CPO, JE, स्टेनोग्राफर)',
      bn: 'SSC (CGL, CHSL, MTS, GD, CPO, JE, স্টেনোগ্রাফার)',
      en: 'SSC (CGL, CHSL, MTS, GD, CPO, JE, Stenographer)',
    },
    conductingBody: 'Staff Selection Commission (Govt. of India)',
    postsCovered: 'ASO, Income Tax Inspector, Auditor, LDC/DEO, Constable GD, Sub-Inspector CPO, JE',
    eligibilityTag: '10th / 12th / Bachelor Degree',
    pattern: {
      stages: 'Tier I (CBT) + Tier II (CBT + Computer/Skill Test)',
      totalQuestions: '100 Qs (Tier I) / 130–150 Qs (Tier II)',
      totalMarks: '200 Marks (Tier I)',
      duration: '60 Minutes (Tier I)',
      negativeMarking: '0.50 Marks (Tier I) / 1 Mark (Tier II)',
    },
    highlights: [
      'Quantitative Aptitude (Arithmetic + Advance Maths), General Intelligence & Reasoning',
      'English Comprehension, Static GK, Polity, Science & Computer Knowledge',
    ],
  },
  {
    id: 'BANKING',
    category: 'central_national',
    shortTitle: 'Banking & Insurance',
    title: 'Banking & Insurance (SBI PO/Clerk, IBPS PO/Clerk/RRB, RBI, LIC/NIACL)',
    nativeTitles: {
      as: 'বেংকিং আৰু বীমা (SBI PO/Clerk, IBPS, RRB, RBI, LIC/NIACL)',
      hi: 'बैंकिंग एवं बीमा (SBI PO/Clerk, IBPS, RRB, RBI, LIC/NIACL)',
      bn: 'ব্যাংকিং ও বীমা (SBI PO/Clerk, IBPS, RRB, RBI, LIC/NIACL)',
      en: 'Banking & Insurance (SBI PO/Clerk, IBPS PO/Clerk/RRB, RBI, LIC/NIACL)',
    },
    conductingBody: 'IBPS / SBI / RBI / LIC / NIACL',
    postsCovered: 'Probationary Officer, Junior Associate (Clerk), Office Assistant (RRB), RBI Grade B, LIC AAO',
    eligibilityTag: 'Any Graduate (20–30 yrs)',
    pattern: {
      stages: 'Prelims (Sectional Timer) + Mains + Interview (PO/Officer)',
      totalQuestions: '100 Qs (Prelims) / 155–200 Qs (Mains)',
      totalMarks: '100 Marks (Prelims) / 200+ Marks (Mains)',
      duration: '60 Min Prelims / 180 Min Mains',
      negativeMarking: '0.25 Marks per wrong answer',
    },
    highlights: [
      'High-speed Data Interpretation, Seating Arrangement, Puzzles & Syllogisms',
      'Banking & Financial Awareness, RBI Monetary Policy, Reading Comprehension & Cloze Test',
    ],
  },
  {
    id: 'RAILWAYS',
    category: 'central_national',
    shortTitle: 'Railways (RRB)',
    title: 'Railways (RRB NTPC, Group D, ALP, Technician, JE)',
    nativeTitles: {
      as: 'ৰে’লৱে (RRB NTPC, গ্ৰুপ ডি, ALP, টেকনিচিয়ান, JE)',
      hi: 'रेलवे (RRB NTPC, ग्रुप D, ALP, तकनीशियन, JE)',
      bn: 'রেলওয়ে (RRB NTPC, গ্রুপ D, ALP, টেকনিশিয়ান, JE)',
      en: 'Railways (RRB NTPC, Group D, ALP, Technician, JE)',
    },
    conductingBody: 'Railway Recruitment Boards (Ministry of Railways)',
    postsCovered: 'Station Master, Goods Guard, Clerk-cum-Typist, Assistant Loco Pilot, Technician, Track Maintainer',
    eligibilityTag: '10th / ITI / 12th / Diploma / Graduate',
    pattern: {
      stages: 'CBT-1 + CBT-2 + CBAT/PET/DV',
      totalQuestions: '100 Qs (CBT-1) / 120 Qs (CBT-2)',
      totalMarks: '100 Marks (CBT-1) / 120 Marks (CBT-2)',
      duration: '90 Minutes',
      negativeMarking: '1/3rd Mark per wrong answer',
    },
    highlights: [
      'NCERT Class IX–X General Science (Physics, Chemistry, Biology) high weightage',
      'Mathematics, General Intelligence & Reasoning, Static GK & Railway Current Affairs',
    ],
  },
  {
    id: 'DEFENCE',
    category: 'central_national',
    shortTitle: 'Defence & Paramilitary',
    title: 'Defence & Paramilitary (NDA, CDS, AFCAT, CAPF AC, Agniveer, CISF/CRPF/BSF/Assam Rifles)',
    nativeTitles: {
      as: 'প্ৰতিৰক্ষা আৰু অৰ্ধসামৰিক বাহিনী (NDA, CDS, AFCAT, CAPF, অগ্নিবীৰ, অসম ৰাইফলছ)',
      hi: 'रक्षा एवं अर्धसैनिक बल (NDA, CDS, AFCAT, CAPF, अग्निवीर, असम राइफल्स)',
      bn: 'প্রতিরক্ষা ও আধা-সামরিক (NDA, CDS, AFCAT, CAPF, অগ্নিবীর, অসম রাইফেলস)',
      en: 'Defence & Paramilitary (NDA, CDS, AFCAT, CAPF AC, Agniveer, CISF/CRPF/BSF/Assam Rifles)',
    },
    conductingBody: 'UPSC (NDA/CDS/CAPF) / IAF (AFCAT) / Army-Navy / SSC CAPF',
    postsCovered: 'Lieutenant, Flying Officer, Assistant Commandant, Agniveer GD/Tech/Clerk, Rifleman',
    eligibilityTag: '10th / 12th (PCM/Any) / Graduate + SSB / PET',
    pattern: {
      stages: 'Written OMR / CBT + SSB Interview / Physical Test',
      totalQuestions: '100–150 Questions per paper',
      totalMarks: '300–900 Marks (varies by entry)',
      duration: '120–150 Minutes',
      negativeMarking: '1/3rd or 0.25 Marks',
    },
    highlights: [
      'Elementary & NDA Maths, Physics/Science, Indian Polity, Defence Exercises & Current Affairs',
      'English Grammar, Comprehension, Military Aptitude & Reasoning',
    ],
  },
  {
    id: 'CENTRAL_PSU',
    category: 'central_national',
    shortTitle: 'Other Central / PSU',
    title: 'Other Central / PSU / Competitive Job Exams (ONGC, OIL, IOCL, NTPC, EPFO, FCI, UPSC EPFO)',
    nativeTitles: {
      as: 'অন্যান্য কেন্দ্ৰীয় / PSU আৰু প্ৰতিযোগিতামূলক চাকৰি (OIL, ONGC, IOCL, FCI, EPFO)',
      hi: 'अन्य केंद्रीय / PSU एवं प्रतियोगी परीक्षाएं (OIL, ONGC, IOCL, FCI, EPFO)',
      bn: 'অন্যান্য কেন্দ্রীয় / PSU ও প্রতিযোগিতামূলক পরীক্ষা (OIL, ONGC, IOCL, FCI, EPFO)',
      en: 'Other Central / PSU / Competitive Job Exams (OIL, ONGC, IOCL, FCI, EPFO)',
    },
    conductingBody: 'Oil India, ONGC, IOCL, FCI, UPSC EPFO, ESIC, Post Office & Navratna PSUs',
    postsCovered: 'Junior Assistant, Workperson, Management Trainee, Enforcement Officer, FCI Manager/AG-III',
    eligibilityTag: '10th / ITI / Diploma / Graduate',
    pattern: {
      stages: 'CBT Written Exam + Trade/Skill/Interview',
      totalQuestions: '100–120 Questions',
      totalMarks: '100–120 Marks',
      duration: '90–120 Minutes',
      negativeMarking: '0.25 Marks or Nil (PSU specific)',
    },
    highlights: [
      'Aptitude, Reasoning, English & General Knowledge + North-East Energy/PSU Sector GK',
      'General Science, Computer Literacy, Labour/Industrial Laws & Basic Domain Concepts',
    ],
  },
];

export function getGovtExamById(examId: string): GovtExamDefinition {
  return GOVT_JOB_EXAMS.find((e) => e.id === examId) || GOVT_JOB_EXAMS[0];
}
