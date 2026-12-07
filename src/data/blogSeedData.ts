import type { BlogArticlePost } from '../types/edu.ts';

export const SEED_BLOG_POSTS: BlogArticlePost[] = [
  {
    id: 'blog-seba-x-science-light-as',
    slug: 'seba-class-10-science-light-reflection-refraction-guide-assamese',
    title: 'SEBA দশম শ্ৰেণী বিজ্ঞান: পোহৰৰ প্ৰতিফলন আৰু প্ৰতিসৰণ (সূত্ৰ আৰু গাণিতিক সমাধান)',
    metaDescription:
      'SEBA HSLC Class 10 Science Chapter 10 পোহৰ — দাপোণৰ সূত্ৰ, লেন্সৰ ক্ষমতা (Dioptre) আৰু নিজে উত্তৰ বুজি লোৱাৰ সম্পূৰ্ণ অসমীয়া অধ্যয়ন টোকা।',
    excerpt:
      'দশম শ্ৰেণীৰ HSLC পৰীক্ষাত পোহৰ অধ্যায়ৰ পৰা সঘনাই অহা ৰশ্মি চিত্ৰ, চিহ্নৰ নিয়ম (Sign Convention), আৰু গাণিতিক অংক সহজে কৰাৰ সম্পূৰ্ণ গাইড।',
    track: 'SEBA',
    isVocational: false,
    classLabel: 'Class X (HSLC)',
    subject: 'Science',
    language: 'as',
    category: 'Chapter Guide',
    readingTimeMinutes: 6,
    isFreeSample: true,
    published: true,
    headings: [
      {
        heading: '১. গোলাকাৰ দাপোণ আৰু চিহ্নৰ নিয়ম (New Cartesian Sign Convention)',
        body: 'গোলাকাৰ দাপোণৰ গাণিতিক অংকত আটাইতকৈ গুৰুত্বপূৰ্ণ কথা হ’ল চিহ্নৰ সঠিক ব্যৱহাৰ। লক্ষ্যবস্তু সদায় দাপোণৰ বাওঁফালে ৰখা হয়, সেয়ে লক্ষ্যবস্তুৰ দূৰত্ব u সদায় ঋণাত্মক (Negative) হয়। অৱতল দাপোণৰ ফ’কাছ দৈৰ্ঘ্য f ঋণাত্মক আৰু উত্তল দাপোণৰ ফ’কাছ দৈৰ্ঘ্য f ধনাত্মক (Positive) হয়।',
      },
      {
        heading: '২. দাপোণৰ সূত্ৰ, লেন্সৰ সূত্ৰ আৰু লেন্সৰ ক্ষমতা',
        body: 'দাপোণৰ সূত্ৰ হৈছে 1/v + 1/u = 1/f আৰু বিবৰ্ধন m = -v/u। আনহাতে লেন্সৰ সূত্ৰ হৈছে 1/v - 1/u = 1/f আৰু বিবৰ্ধন m = v/u। লেন্সৰ ক্ষমতা P = 1/f (য’ত f মিটাৰ এককত থাকিব লাগিব) আৰু ইয়াৰ SI একক ডায়প্টাৰ (Dioptre, D)।',
      },
      {
        heading: '৩. স্নেলৰ প্ৰতিসৰণ সূত্ৰ আৰু প্ৰতিসৰণাংক',
        body: 'আপতন কোণৰ ছাইন (sin i) আৰু প্ৰতিসৰণ কোণৰ ছাইন (sin r)-ৰ অনুপাত এটা ধ্ৰুৱক যাক দ্বিতীয় মাধ্যমৰ প্ৰতিসৰণাংক বোলে। বায়ু বা শূন্য মাধ্যমত পোহৰৰ বেগ c = 3 × 10^8 m/s ৰ সৈতে তুলনা কৰি পৰম প্ৰতিসৰণাংক n = c/v নিৰ্ণয় কৰা হয়।',
      },
    ],
    keyTakeaways: [
      'দাপোণৰ সূত্ৰত (+) চিহ্ন (1/v + 1/u = 1/f) আৰু লেন্সৰ সূত্ৰত (-) চিহ্ন (1/v - 1/u = 1/f) ব্যৱহাৰ হয়।',
      'লেন্সৰ ক্ষমতা P নিৰ্ণয় কৰোঁতে ফ’কাছ দৈৰ্ঘ্য f সদায় চেণ্টিমিটাৰৰ পৰা মিটাৰলৈ (f / 100) সলনি কৰি ল’ব লাগে।',
      'বিবৰ্ধন m ঋণাত্মক হ’লে প্ৰতিবিম্ব সৎ আৰু ওলোটা (Real & Inverted) হয়; ধনাত্মক হ’লে অসৎ আৰু থিয় (Virtual & Erect) হয়।',
    ],
    howToUnderstand: [
      {
        prompt:
          'যদি এখন উত্তল লেন্সৰ ফ’কাছ দৈৰ্ঘ্য 50 cm হয়, তেন্তে লেন্সখনৰ ক্ষমতা (Power) কিমান হ’ব?',
        logicSteps: [
          'Given (দিয়া আছে): উত্তল লেন্সৰ ফ’কাছ দৈৰ্ঘ্য f = +50 cm (উত্তল লেন্সৰ বাবে ধনাত্মক)।',
          'Convert Units (একক পৰিৱৰ্তন): f = 50 / 100 m = +0.5 m।',
          'Formula (সূত্ৰ): P = 1 / f (in metres) = 1 / 0.5 = +2.0 D।',
        ],
        finalTakeaway: 'লেন্সখনৰ ক্ষমতা = +2.0 Dioptre (D)। চিহ্ন (+) নিলিখিলে নম্বৰ কটা যাব পাৰে।',
      },
    ],
    linkedChapterId: 'seba-sci-ch10',
    linkedChapterTitle: 'Light — Reflection & Refraction',
    tags: ['SEBA HSLC', 'Class 10 Science', 'Light Formula', 'Assamese Notes'],
    authorLabel: 'আমাৰ সপোন Academic Desk',
    createdAt: '2026-10-12T09:00:00.000Z',
    updatedAt: '2026-10-12T09:00:00.000Z',
  },
  {
    id: 'blog-seba-x-english-letter-to-god-as',
    slug: 'seba-class-10-english-a-letter-to-god-study-guide',
    title: 'SEBA Class X English: "A Letter to God" — Summary, Vocabulary & Exam Answer Key',
    metaDescription:
      'Complete SEBA Class 10 English First Flight study guide for A Letter to God by G.L. Fuentes with English Synonyms, Antonyms, and exam Q&A logic.',
    excerpt:
      'Understand Lencho’s unshakeable faith, the Postmaster’s generosity, key English vocabulary with synonyms & antonyms, and how to write full-mark board answers.',
    track: 'SEBA',
    isVocational: false,
    classLabel: 'Class X (HSLC)',
    subject: 'English',
    language: 'en',
    category: 'Chapter Guide',
    readingTimeMinutes: 5,
    isFreeSample: true,
    published: true,
    headings: [
      {
        heading: '1. Core Plot & Irony of the Ending',
        body: 'Lencho, a dedicated farmer, waits eagerly for rain to nourish his ripe cornfield. When rain turns into a devastating hailstorm, his entire crop is destroyed. With complete faith in God, he writes a letter asking for 100 pesos to sow his field again. Moved by this faith, the Postmaster and his colleagues collect 70 pesos and send it signed simply "God". The story ends in gentle irony: Lencho suspects the very post office employees who helped him of stealing the remaining 30 pesos.',
      },
      {
        heading: '2. Essential English Synonyms & Antonyms',
        body: '• Crest — Synonym: Peak / Summit | Antonym: Base / Bottom. • Solitary — Synonym: Lonely / Single | Antonym: Crowded / Accompanied. • Amiable — Synonym: Friendly / Warm | Antonym: Unfriendly / Hostile. • Contentment — Synonym: Satisfaction | Antonym: Discontent / Dissatisfaction.',
      },
    ],
    keyTakeaways: [
      'Lencho compared the raindrops to "new coins" (big drops = 10 cent pieces, little drops = 5 cent pieces).',
      'The Postmaster is portrayed as a "fat, amiable fellow" who chooses not to shake Lencho’s faith.',
      'In exam 2/3-mark questions, always mention the contrast between Lencho’s pure faith and human irony.',
    ],
    howToUnderstand: [
      {
        prompt: 'Why did Lencho call the post office employees "a bunch of crooks"?',
        logicSteps: [
          'What the question asks: Identify Lencho’s misunderstanding when he counted the money.',
          'Core evidence from text: Lencho asked God for 100 pesos, believed God could neither make a mistake nor deny his request, yet found only 70 pesos inside.',
          'How to frame the answer: State clearly that Lencho assumed the post office staff had stolen the missing 30 pesos—highlighting the dramatic irony since they had actually donated the money.',
        ],
        finalTakeaway:
          'Always include the key phrase "dramatic irony" and the exact amounts (100 pesos vs 70 pesos) for 100% board marks.',
      },
    ],
    linkedChapterTitle: 'A Letter to God',
    tags: ['SEBA Class X', 'English First Flight', 'A Letter to God', 'Synonyms & Antonyms'],
    authorLabel: 'আমাৰ সপোন Academic Desk',
    createdAt: '2026-10-15T10:30:00.000Z',
    updatedAt: '2026-10-15T10:30:00.000Z',
  },
  {
    id: 'blog-cbse-xii-physics-kirchhoff-hi',
    slug: 'cbse-class-12-physics-current-electricity-kirchhoff-rules-hindi',
    title: 'CBSE कक्षा 12 भौतिकी: विद्युत धारा — किरचॉफ के नियम व व्हीटस्टोन ब्रिज (हल सहित)',
    metaDescription:
      'CBSE Class 12 Physics Current Electricity (Kirchhoff Junction & Loop Rules, Wheatstone Bridge) complete revision guide in Hindi with solved derivation logic.',
    excerpt:
      'बोर्ड परीक्षा में बार-बार पूछे जाने वाले किरचॉफ के जंक्शन और लूप नियम, आवेश व ऊर्जा संरक्षण सिद्धांत तथा संतुलित व्हीटस्टोन ब्रिज के आसान चरण।',
    track: 'CBSE',
    isVocational: false,
    classLabel: 'Class XII',
    subject: 'Physics',
    language: 'hi',
    category: 'Solved Practice Notes',
    readingTimeMinutes: 7,
    isFreeSample: false,
    published: true,
    headings: [
      {
        heading: '1. किरचॉफ का प्रथम नियम (Junction Rule)',
        body: 'किसी भी विद्युत परिपथ के किसी संधि (Junction) पर मिलने वाली समस्त धाराओं का बीजगणितीय योग शून्य होता है (ΣI = 0)। यह नियम आवेश संरक्षण (Conservation of Charge) पर आधारित है।',
      },
      {
        heading: '2. किरचॉफ का द्वितीय नियम (Loop Rule) और चिह्न परिपाटी',
        body: 'किसी बंद विद्युत पाश (Closed Loop) के चारों ओर विभव परिवर्तनों का बीजगणितीय योग शून्य होता है (ΣΔV = 0)। यह नियम ऊर्जा संरक्षण (Conservation of Energy) का पालन करता है। धारा की दिशा में प्रतिरोध R पार करने पर -IR तथा सेल के ऋणात्मक से धनात्मक सिरे की ओर जाने पर +E लिया जाता है।',
      },
      {
        heading: '3. संतुलित व्हीटस्टोन ब्रिज की शर्त',
        body: 'जब गैल्वेनोमीटर में विक्षेप शून्य (Ig = 0) हो, तो संगत भुजाओं के प्रतिरोधों का अनुपात बराबर होता है: R1 / R2 = R3 / R4।',
      },
    ],
    keyTakeaways: [
      'Junction Rule = आवेश संरक्षण (Conservation of Charge); Loop Rule = ऊर्जा संरक्षण (Conservation of Energy)।',
      'न्यूमेरिकल हल करते समय पहले प्रत्येक लूप की दिशा (Clockwise या Counter-Clockwise) स्पष्ट रूप से चित्र में दिखाएं।',
      'यदि हल में किसी धारा का मान ऋणात्मक आता है, तो इसका अर्थ है कि वास्तविक धारा मानी गई दिशा के विपरीत बह रही है।',
    ],
    howToUnderstand: [
      {
        prompt: 'यदि व्हीटस्टोन ब्रिज में R1 = 4 Ω, R2 = 8 Ω और R3 = 6 Ω हो, तो संतुलन के लिए R4 का मान क्या होगा?',
        logicSteps: [
          'Given: R1 = 4 Ω, R2 = 8 Ω, R3 = 6 Ω (संतुलित अवस्था में Ig = 0)।',
          'Formula: R1 / R2 = R3 / R4',
          'Calculation: 4 / 8 = 6 / R4 => 1 / 2 = 6 / R4 => R4 = 12 Ω।',
        ],
        finalTakeaway: 'संतुलन की स्थिति में अज्ञात प्रतिरोध R4 = 12 Ω होगा।',
      },
    ],
    linkedChapterId: 'cbse-phy-ch12',
    linkedChapterTitle: 'Current Electricity & Kirchhoff’s Rules',
    tags: ['CBSE Class 12', 'Physics', 'Kirchhoff Rules', 'Hindi Medium'],
    authorLabel: 'আমাৰ সপোন Academic Desk',
    createdAt: '2026-10-18T08:00:00.000Z',
    updatedAt: '2026-10-18T08:00:00.000Z',
  },
  {
    id: 'blog-seba-x-math-quadratic-as',
    slug: 'seba-class-10-mathematics-quadratic-equations-sridharacharya-assamese',
    title: 'SEBA দশম শ্ৰেণী গণিত: দ্বিঘাত সমীকৰণ (শ্ৰীধৰাচাৰ্যৰ সূত্ৰ আৰু ভেদক D)',
    metaDescription:
      'SEBA Class 10 Mathematics Chapter 4 Quadratic Equations in Assamese: Given, Formula, Step-by-Step Solution & Discriminant nature of roots.',
    excerpt:
      'দ্বিঘাত সমীকৰণ ax² + bx + c = 0 ৰ মূল নিৰ্ণয়ৰ শ্ৰীধৰাচাৰ্য সূত্ৰ, ভেদক D = b² - 4ac ৰ চৰ্ত আৰু HSLC পৰীক্ষাৰ সম্পূৰ্ণ গণিত পদ্ধতি।',
    track: 'SEBA',
    isVocational: false,
    classLabel: 'Class X (HSLC)',
    subject: 'Mathematics',
    language: 'as',
    category: 'Solved Practice Notes',
    readingTimeMinutes: 6,
    isFreeSample: false,
    published: true,
    headings: [
      {
        heading: '১. আদৰ্শ ৰূপ আৰু ভেদক (Discriminant)',
        body: 'যিকোনো দ্বিঘাত সমীকৰণৰ আদৰ্শ ৰূপ হ’ল ax² + bx + c = 0 (য’ত a ≠ 0)। ইয়াৰ ভেদক D = b² - 4ac। যদি D > 0 হয় তেন্তে দুটা বেলেগ বাস্তৱ মূল থাকে; D = 0 হ’লে দুটা সমান বাস্তৱ মূল থাকে; আৰু D < 0 হ’লে কোনো বাস্তৱ মূল নাথাকে।',
      },
      {
        heading: '২. শ্ৰীধৰাচাৰ্যৰ দ্বিঘাত সূত্ৰ (Quadratic Formula)',
        body: 'যখন উৎপাদক বিশ্লেষণ জটিল হয়, তেতিয়া পোনপটীয়াকৈ x = (-b ± √(b² - 4ac)) / (2a) সূত্ৰ ব্যৱহাৰ কৰি সম্পূৰ্ণ নম্বৰ লাভ কৰিব পাৰি।',
      },
    ],
    keyTakeaways: [
      'গণিতৰ প্ৰতিটো প্ৰশ্নত Given (দিয়া আছে), Formula (সূত্ৰ), Step-by-Step Solution আৰু Final Answer পৃথককৈ লিখিব লাগে।',
      'সমান মূল (Equal Roots) পোৱাৰ চৰ্ত: b² - 4ac = 0। এই চৰ্তৰ পৰা k ৰ মান নিৰ্ণয় কৰা প্ৰশ্ন প্ৰতি বছৰে HSLC-ত আহে।',
    ],
    howToUnderstand: [
      {
        prompt: '2x² + kx + 3 = 0 সমীকৰণটোৰ দুটা সমান বাস্তৱ মূল থাকিলে k ৰ মান কিমান হ’ব?',
        logicSteps: [
          'Given: সমীকৰণ 2x² + kx + 3 = 0, য’ত a = 2, b = k, c = 3।',
          'Formula / Rule: দুটা সমান বাস্তৱ মূলৰ বাবে ভেদক D = b² - 4ac = 0 হ’ব লাগিব।',
          'Step-by-step: k² - 4(2)(3) = 0 => k² - 24 = 0 => k² = 24 => k = ±√24 = ±2√6।',
        ],
        finalTakeaway: 'উত্তৰ: k = ±2√6। (± চিহ্ন নিদিলে এটা মূল বাদ পৰি যায়)।',
      },
    ],
    linkedChapterId: 'seba-math-ch4',
    linkedChapterTitle: 'Quadratic Equations',
    tags: ['SEBA HSLC', 'Mathematics', 'Quadratic Equations', 'Assamese'],
    authorLabel: 'আমাৰ সপোন Academic Desk',
    createdAt: '2026-10-20T11:15:00.000Z',
    updatedAt: '2026-10-20T11:15:00.000Z',
  },
  {
    id: 'blog-neet-biology-cell-cycle-bn',
    slug: 'neet-ug-biology-cell-cycle-mitosis-meiosis-bangla',
    title: 'NEET UG জীববিজ্ঞান: কোষ চক্র ও কোষ বিভাজন (Mitosis ও Meiosis-এর গুরুত্বপূর্ণ তথ্য)',
    metaDescription:
      'NEET UG NCERT Class 11 Biology Cell Cycle and Cell Division high-yield study guide in Bangla with DNA content (2C vs 4C) calculation steps.',
    excerpt:
      'NEET পরীক্ষার জন্য NCERT-ভিত্তিক কোষ চক্রের G1, S, G2 দশা, Prophase I-এর পাঁচটি উপদশা এবং ক্রোমোজোম ও DNA সংখ্যার হিসাব সহজ বাংলায়।',
    track: 'NEET',
    isVocational: false,
    classLabel: 'Class XI',
    subject: 'Botany & Zoology',
    language: 'bn',
    category: 'Exam Strategy',
    readingTimeMinutes: 6,
    isFreeSample: true,
    published: true,
    headings: [
      {
        heading: '১. ইন্টারফেজ (Interphase) এবং S-দশায় DNA দ্বিগুণ হওয়া',
        body: 'কোষ চক্রের ৯৫% সময় ইন্টারফেজ দশায় কাটে। S-দশায় (Synthesis Phase) কোষের DNA পরিমাণ 2C থেকে বেড়ে 4C হয়, কিন্তু ক্রোমোজোমের সংখ্যা (2n) অপরিবর্তিত থাকে—এটি NEET-এ সবচেয়ে বেশি আসা প্রশ্ন।',
      },
      {
        heading: '২. Meiosis I-এর Prophase I-এর পাঁচটি উপদশা',
        body: 'ক্রমটি মনে রাখুন: Leptotene → Zygotene (Synapsis ও Bivalent) → Pachytene (Crossing over by Recombinase) → Diplotene (Chiasmata দৃশ্যমান) → Diakinesis (Terminalisation)।',
      },
    ],
    keyTakeaways: [
      'S-দশায় DNA 2C → 4C হলেও ক্রোমোজোম সংখ্যা 2n → 2n থাকে।',
      'Crossing over ঘটে Pachytene দশায় এবং এটি Recombinase উৎসেচক দ্বারা নিয়ন্ত্রিত হয়।',
      'Mitosis-কে Equational Division এবং Meiosis I-কে Reductional Division বলা হয়।',
    ],
    howToUnderstand: [
      {
        prompt: 'একটি ডিপ্লয়েড কোষে G1 দশায় 14টি ক্রোমোজোম ও 2C DNA থাকলে, S-দশার পর কতগুলি ক্রোমোজোম ও DNA থাকবে?',
        logicSteps: [
          'দেওয়া আছে: G1 দশায় ক্রোমোজোম = 14 (2n), DNA = 2C।',
          'নিয়ম: S-দশায় শুধুমাত্র DNA প্রতিলিপি হয়; সেন্ট্রোমিয়ার বিভাজিত হয় না।',
          'হিসাব: ক্রোমোজোম সংখ্যা 14-ই থাকবে, কিন্তু DNA পরিমাণ দ্বিগুণ হয়ে 4C হবে।',
        ],
        finalTakeaway: 'উত্তর: 14টি ক্রোমোজোম ও 4C পরিমাণ DNA।',
      },
    ],
    linkedChapterTitle: 'Cell Cycle and Cell Division',
    tags: ['NEET UG', 'Biology', 'Cell Division', 'Bangla Medium'],
    authorLabel: 'আমাৰ সপোন Academic Desk',
    createdAt: '2026-10-22T07:30:00.000Z',
    updatedAt: '2026-10-22T07:30:00.000Z',
  },
  {
    id: 'blog-jee-maths-calculus-limits-en',
    slug: 'jee-main-mathematics-limits-continuity-lhospital-strategy',
    title: 'JEE Main Mathematics: Fast Evaluation of 0/0 & 1^∞ Indeterminate Limits',
    metaDescription:
      'JEE Main & Advanced Mathematics Limits & Continuity guide covering standard expansions, L-Hospital Rule traps, and 1^infinity exponential shortcut.',
    excerpt:
      'Avoid common calculus traps in JEE Main. Learn when Taylor series expansions beat L’Hôpital’s Rule and how to solve 1^∞ limits in under 20 seconds.',
    track: 'JEE',
    isVocational: false,
    classLabel: 'Class XI',
    subject: 'Mathematics',
    language: 'en',
    category: 'Exam Strategy',
    readingTimeMinutes: 5,
    isFreeSample: true,
    published: true,
    headings: [
      {
        heading: '1. Why Standard Series Expansions Beat Repeated Differentiation',
        body: 'In JEE problems containing sin x, tan x, e^x, or ln(1+x) inside fractions of degree 3 or higher, repeated L’Hôpital differentiation causes algebraic errors. Memorizing up to x³ terms for sin x = x - x³/6 and tan x = x + x³/3 solves these cleanly in two lines.',
      },
      {
        heading: '2. The 1^∞ Exponential Form Shortcut',
        body: 'Whenever lim(x→a) [f(x)]^g(x) takes the 1^∞ form (where f(x)→1 and g(x)→∞), the limit equals exp( lim(x→a) (f(x) - 1) · g(x) ). Always verify it is truly an indeterminate 1^∞ form before applying.',
      },
    ],
    keyTakeaways: [
      'Check if the base is approaching 1 exactly or approaching 1 from left/right before applying 1^∞.',
      'Series expansion tan x - sin x ≈ x³/2 is a classic JEE time-saver.',
    ],
    howToUnderstand: [
      {
        prompt: 'Evaluate lim(x→0) [(1 + 3x) / (1 + x)]^(1/x).',
        logicSteps: [
          'Given: As x → 0, base (1 + 3x)/(1 + x) → 1 and exponent 1/x → ∞, confirming 1^∞ form.',
          'Formula: Limit = exp( lim(x→0) [ ((1+3x)/(1+x)) - 1 ] × (1/x) ).',
          'Step-by-step: ((1+3x) - (1+x))/(1+x) · (1/x) = (2x / (x(1+x))) = 2 / (1+x) → 2 as x → 0.',
        ],
        finalTakeaway: 'Final Answer: e².',
      },
    ],
    linkedChapterTitle: 'Limits and Derivatives',
    tags: ['JEE Main', 'Calculus', 'Limits', 'English'],
    authorLabel: 'আমাৰ সপোন Academic Desk',
    createdAt: '2026-10-24T12:00:00.000Z',
    updatedAt: '2026-10-24T12:00:00.000Z',
  },
  {
    id: 'blog-apsc-upsc-assam-history-ahom-as',
    slug: 'apsc-upsc-assam-history-ahom-administration-paik-system-assamese',
    title: 'APSC & UPSC বিশেষ: আহোম ৰাজত্বকালৰ পাইক প্ৰথা আৰু প্ৰশাসনিক ব্যৱস্থা',
    metaDescription:
      'APSC CCE and UPSC Prelims & Mains study notes in Assamese on Ahom Administration, Paik System (মূল, দেৱাল, তেৱাল), Khel, and Momai Tamuli Borbarua.',
    excerpt:
      'APSC CCE Prelims আৰু Mains GS-V (Assam Paper) ৰ বাবে আহোম শাসন ব্যৱস্থাৰ পাইক, খেল, বৰবৰুৱা-বৰফুকন পদবী আৰু মোমাই তামুলী বৰবৰুৱাৰ সংস্কাৰৰ বিশদ আলোচনা।',
    track: 'APSC',
    isVocational: false,
    classLabel: 'APSC Prelims & GS',
    subject: 'Assam History & Culture',
    language: 'as',
    category: 'Chapter Guide',
    readingTimeMinutes: 7,
    isFreeSample: true,
    published: true,
    headings: [
      {
        heading: '১. পাইক প্ৰথাৰ গঠন (গোট, মূল, দেৱাল, তেৱাল)',
        body: 'প্ৰতাপ সিংহৰ দিনত মোমাই তামুলী বৰবৰুৱাই পাইক প্ৰথা সুসংগঠিত কৰিছিল। ১৫ৰ পৰা ৫০ বছৰ বয়সৰ পুৰুষক পাইক বোলা হৈছিল। চাৰিজন (পাছত তিনিজন) পাইক মিলি একোটা "গোট" গঠন কৰিছিল। প্ৰথমজনে ৰজাঘৰীয়া কাম কৰিলে তাক "মূল", দ্বিতীয়জনক "দেৱাল" আৰু তৃতীয়জনক "তেৱাল" বোলা হৈছিল।',
      },
      {
        heading: '২. কাড়ী পাইক আৰু চমুৱা পাইকৰ পাৰ্থক্য',
        body: 'সাধাৰণ শ্ৰেণীৰ পাইক যিসকলে যুদ্ধ বা শ্ৰমদান কৰিছিল তেওঁলোকক কাড়ী পাইক, আৰু উচ্চ বংশ বা কাৰিকৰী দক্ষতা থকা পাইক যিসকলে কৰ দি শ্ৰমদানৰ পৰা ৰেহাই পাইছিল তেওঁলোকক চমুৱা পাইক বোলা হৈছিল।',
      },
    ],
    keyTakeaways: [
      'প্রথম বৰবৰুৱা: মোমাই তামুলী বৰবৰুৱা (স্বৰ্গদেউ প্ৰতাপ সিংহৰ শাসনকালত)।',
      'পাইকৰ মুৰব্বীসকল: ২০ জন = বৰা, ১০০ জন = শইকীয়া, ১০০০ জন = হাজৰিকা, ৩০০০ জন = ৰাজখোৱা, ৬০০০ জন = ফুকন।',
    ],
    howToUnderstand: [
      {
        prompt: 'APSC Prelims Statement Check: "প্ৰতিজন পাইকে বিনামূলীয়া ২ পুৰা ৰূপিত মাটি (গামতি) লাভ কৰিছিল।" — শুদ্ধ নে অশুদ্ধ?',
        logicSteps: [
          'Verify Statement: আহোম ব্যৱস্থাত ৰাজ্যৰ বাবে সেৱা আগবঢ়োৱাৰ বিনিময়ত প্ৰতিজন পাইকে ২ পুৰা উন্নত খেতিৰ মাটি (গামতি) কৰবিহীনভাৱে পাইছিল।',
          'Historical Evidence: গামতি মাটি বংশানুক্ৰমিক নাছিল, বৰঞ্চ ৰজাঘৰীয়া সেৱাৰ সৈতে জড়িত আছিল।',
        ],
        finalTakeaway: 'উক্ত বিবৃতিটো ১০০% শুদ্ধ। এনেধৰণৰ Statement-Based প্ৰশ্ন APSC CCE-ত প্ৰায়েই সোধা হয়।',
      },
    ],
    linkedChapterTitle: 'Ahom Kingdom & Administration',
    tags: ['APSC CCE', 'UPSC GS-V', 'Assam History', 'Paik System'],
    authorLabel: 'আমাৰ সপোন Academic Desk',
    createdAt: '2026-10-25T15:00:00.000Z',
    updatedAt: '2026-10-25T15:00:00.000Z',
  },
  {
    id: 'blog-govt-jobs-adre-nsqf-vocational-as',
    slug: 'adre-govt-jobs-and-nsqf-vocational-it-electronics-guide',
    title: 'ADRE Govt Jobs & NSQF বৃত্তিমূলক (Vocational IT-ITeS) — পৰীক্ষাৰ কৌশল আৰু আৰ্হি প্ৰশ্ন',
    metaDescription:
      'Combined preparation note for Assam Direct Recruitment (ADRE Grade III & IV) and SEBA NSQF Vocational IT-ITeS / Electronics practical skills in Assamese.',
    excerpt:
      'অসম চৰকাৰী নিযুক্তি পৰীক্ষা (ADRE) ৰ কম্পিউটাৰ জ্ঞান অংশ আৰু বিদ্যালয়ৰ NSQF বৃত্তিমূলক IT-ITeS পাঠ্যক্ৰমৰ মূল ধাৰণাসমূহ একেলগে পঢ়ক।',
    track: 'GOVT_JOBS',
    isVocational: true,
    classLabel: 'ADRE Grade III & IV',
    subject: 'IT-ITeS (Vocational) & Computer Knowledge',
    language: 'as',
    category: 'Vocational Skill Guide',
    readingTimeMinutes: 5,
    isFreeSample: true,
    published: true,
    headings: [
      {
        heading: '১. স্প্ৰেডশ্বীট (Spreadsheet / Excel) আৰু ডকুমেন্ট ফৰ্মেটিং',
        body: 'NSQF Vocational IT-ITeS আৰু ADRE কম্পিউটাৰ পৰীক্ষা উভয়তে MS Word / LibreOffice Writer আৰু Excel / Calc ৰ চৰ্টকাট কী (যেনে Ctrl+C, Ctrl+S, Ctrl+Z, F2) আৰু সূত্ৰ (=SUM, =AVERAGE, =IF) সম্পৰ্কীয় প্ৰশ্ন অতি প্ৰয়োজনীয়।',
      },
      {
        heading: '২. ডাটাবেছ আৰু ই-গভৰ্নেন্সৰ মৌলিক ধাৰণা',
        body: 'Primary Key-এ প্ৰতিটো ৰেকৰ্ডক এককভাৱে চিনাক্ত কৰে (Null হ’ব নোৱাৰে)। ই-গভৰ্নেন্সত ডিজিলকাৰ (DigiLocker), UMANG আদি নাগৰিক সেৱা প্লেটফৰ্মৰ বিষয়েও ADRE-ত প্ৰশ্ন আহে।',
      },
    ],
    keyTakeaways: [
      'Excel-ত যিকোনো সূত্ৰ সদায় "=" (সমান চিহ্ন) ৰে আৰম্ভ হয়।',
      'Primary Key কেতিয়াও খালী (NULL) বা পুনৰাবৃত্তি (Duplicate) হ’ব নোৱাৰে।',
    ],
    howToUnderstand: [
      {
        prompt: 'Excel চেল A1 ৰ পৰা A5 লৈ থকা সংখ্যাবোৰৰ গড় (Average) উলিয়াবলৈ কি সূত্ৰ লিখিব?',
        logicSteps: [
          'What Question Asks: চেল ৰেঞ্জ A1:A5 ৰ গড় মান উলিওৱা চিনটেক্স বাছনি কৰা।',
          'Rule Check: Excel/Calc ত "AVG" বুলি কোনো ফাংচন নাই; সম্পূৰ্ণ শব্দ "=AVERAGE(A1:A5)" লিখিব লাগে।',
        ],
        finalTakeaway: 'শুদ্ধ সূত্ৰ: =AVERAGE(A1:A5)।',
      },
    ],
    linkedChapterTitle: 'Assam History, Culture & Computer Basics',
    tags: ['ADRE Grade III', 'Govt Jobs', 'NSQF Vocational', 'IT-ITeS'],
    authorLabel: 'আমাৰ সপোন Academic Desk',
    createdAt: '2026-10-26T09:45:00.000Z',
    updatedAt: '2026-10-26T09:45:00.000Z',
  },
  {
    id: 'blog-upsc-polity-fundamental-rights-en',
    slug: 'upsc-cse-polity-fundamental-rights-article-14-32-guide',
    title: 'UPSC CSE Indian Polity: Fundamental Rights (Articles 12–35) & Writ Jurisdiction',
    metaDescription:
      'UPSC Prelims & Mains GS-II Polity notes on Fundamental Rights, Article 21 expansion, and Supreme Court vs High Court Writ Jurisdiction (Article 32 vs 226).',
    excerpt:
      'Master Prelims elimination traps on Fundamental Rights, rights available exclusively to citizens vs all persons, and Habeas Corpus to Quo Warranto writs.',
    track: 'UPSC',
    isVocational: false,
    classLabel: 'UPSC Prelims & GS',
    subject: 'Indian Polity & Constitution',
    language: 'en',
    category: 'Exam Strategy',
    readingTimeMinutes: 6,
    isFreeSample: true,
    published: true,
    headings: [
      {
        heading: '1. Rights Available Exclusively to Indian Citizens',
        body: 'In UPSC Prelims, a recurring elimination trap asks which Fundamental Rights apply only to citizens: remember Articles 15, 16, 19, 29, and 30. Articles 14, 20, 21, 21A, 22, 23, 24, 25, 26, 27, and 28 extend to both citizens and non-citizens (except enemy aliens).',
      },
      {
        heading: '2. Article 32 (Supreme Court) vs Article 226 (High Court)',
        body: 'The Supreme Court under Article 32 can issue writs only for the enforcement of Fundamental Rights, whereas High Courts under Article 226 can issue writs for both Fundamental Rights and ordinary legal rights—making High Court writ jurisdiction wider in scope.',
      },
    ],
    keyTakeaways: [
      'Articles 15, 16, 19, 29, 30 apply exclusively to Indian citizens.',
      'During a National Emergency (Article 352), Articles 20 and 21 can never be suspended (44th Amendment Act, 1978).',
    ],
    howToUnderstand: [
      {
        prompt: 'Statement Check: "The writ jurisdiction of the Supreme Court under Article 32 is wider than that of a High Court under Article 226." True or False?',
        logicSteps: [
          'Examine Article 32: Limited strictly to Fundamental Rights (Part III), though it is itself a Fundamental Right.',
          'Examine Article 226: Covers Fundamental Rights AND "any other purpose" (ordinary statutory/legal rights).',
        ],
        finalTakeaway: 'False. The High Court enjoys wider territorial subject-matter writ jurisdiction under Article 226.',
      },
    ],
    linkedChapterTitle: 'Fundamental Rights, DPSP & Constitutional Framework',
    tags: ['UPSC CSE', 'Indian Polity', 'Fundamental Rights', 'Articles 32 & 226'],
    authorLabel: 'আমাৰ সপোন Academic Desk',
    createdAt: '2026-10-27T08:00:00.000Z',
    updatedAt: '2026-10-27T08:00:00.000Z',
  },
];
