import { EXPLANATION_LANGUAGES } from '../data/translations';
import {
  BilingualDifficultWord,
  BilingualGrammarNote,
  BilingualLessonPayload,
  BilingualParagraphBlock,
  ExamTrack,
  ExplanationLanguageCode,
} from '../types/edu';

interface FallbackBilingualParams {
  chapterId: string;
  chapterTitle: string;
  author?: string;
  textbookTitle?: string;
  track: ExamTrack;
  classLabel: string;
  subjectName: string;
  explanationLanguage: ExplanationLanguageCode;
  customEnglishText?: string;
  existingOriginalParagraphs?: Array<{
    heading?: string;
    originalEnglishParagraph: string;
  }>;
}

interface CanonicalParagraphTemplate {
  heading: string;
  originalEnglishParagraph: string;
  translations: Record<ExplanationLanguageCode, string>;
  sentences: Array<{
    englishSentence: string;
    targetTranslation: Record<ExplanationLanguageCode, string>;
    explanationInTarget: Record<ExplanationLanguageCode, string>;
    grammarPoint?: Record<ExplanationLanguageCode, string>;
  }>;
  difficultWords: Array<{
    word: string;
    partOfSpeech: string;
    pronunciationGuide: string;
    meaningInTarget: Record<ExplanationLanguageCode, string>;
    simpleUsageExampleEn: string;
    simpleUsageExampleTarget: Record<ExplanationLanguageCode, string>;
    synonym: string;
    antonym: string;
  }>;
}

const LETTER_TO_GOD_PARAGRAPHS: CanonicalParagraphTemplate[] = [
  {
    heading: 'Paragraph 1 · Lencho’s House & His Hope for Rain',
    originalEnglishParagraph:
      'The house — the only one in the entire valley — sat on the crest of a low hill. From this height one could see the river and the field of ripe corn dotted with the flowers that always promised a good harvest. The only thing the earth needed was a downpour or at least a shower.',
    translations: {
      as: 'সমগ্ৰ উপত্যকাটোৰ ভিতৰত থকা একমাত্ৰ ঘৰটো এটা চাপৰ পাহাৰৰ শৃংগত অৱস্থিত আছিল। এই উচ্চতাৰ পৰা নদীখন আৰু ফুলেৰে ভৰি থকা পকা মাকৈৰ পথাৰখন দেখা গৈছিল, যিবোৰে সদায় ভাল ফচলৰ আশা দিছিল। মাটিডৰাক কেৱল এটা মূষলধাৰ বৰষুণ অথবা অন্ততঃ এজাক সৰু বৰষুণৰহে প্ৰয়োজন আছিল।',
      hi: 'पूरी घाटी में वह एकमात्र घर एक निचली पहाड़ी की चोटी पर स्थित था। इस ऊँचाई से नदी और फूलों से लदे पके मक्के के खेत दिखाई देते थे, जो हमेशा एक अच्छी फसल का भरोसा दिलाते थे। धरती को बस एक मूसलाधार बारिश या कम से कम एक बौछार की आवश्यकता थी।',
      bn: 'পুরো উপত্যকার মধ্যে একমাত্র বাড়িটি একটি নিচু পাহাড়ের চূড়ায় অবস্থিত ছিল। এই উচ্চতা থেকে নদী এবং ফুলে ভরা পাকা ভুট্টার ক্ষেত দেখা যেত, যা সবসময় ভালো ফসলের আশা জাগাত। মাটির কেবল প্রয়োজন ছিল একটি মুষলধারে বৃষ্টি অথবা অন্তত এক পশলা বৃষ্টির।',
    },
    sentences: [
      {
        englishSentence:
          'The house — the only one in the entire valley — sat on the crest of a low hill.',
        targetTranslation: {
          as: 'সমগ্ৰ উপত্যকাটোৰ ভিতৰত থকা একমাত্ৰ ঘৰটো এটা চাপৰ পাহাৰৰ শৃংগত অৱস্থিত আছিল।',
          hi: 'पूरी घाटी में एकमात्र घर एक निचली पहाड़ी की चोटी पर स्थित था।',
          bn: 'পুরো উপত্যকার একমাত্র বাড়িটি একটি নিচু পাহাড়ের চূড়ায় অবস্থিত ছিল।',
        },
        explanationInTarget: {
          as: 'ইয়াত লেখকে লেঞ্চোৰ ঘৰটো ক’ত অৱস্থিত আছিল তাক বৰ্ণনা কৰিছে। পাহাৰৰ ওপৰৰ শীৰ্ষ অংশটোক "crest" বোলা হৈছে আৰু ঘৰটো উপত্যকাৰ একমাত্ৰ ঘৰ আছিল।',
          hi: 'यहाँ लेखक बता रहे हैं कि लेंचो का घर कहाँ स्थित था। "Crest" का अर्थ पहाड़ी की सबसे ऊँची चोटी है, और यह पूरी घाटी में अकेला घर था।',
          bn: 'এখানে লেখক লেঞ্চোর বাড়িটি কোথায় অবস্থিত ছিল তা বর্ণনা করেছেন। "Crest" বলতে পাহাড়ের চূড়া বোঝানো হয়েছে এবং উপত্যকায় সেটিই একমাত্র বাড়ি ছিল।',
        },
        grammarPoint: {
          as: 'Simple Past Tense ("sat") + Em-dash Appositive phrase ("the only one in the entire valley").',
          hi: 'Simple Past Tense ("sat") और बीच में अतिरिक्त जानकारी के लिए डैश (— ... —) का प्रयोग।',
          bn: 'Simple Past Tense ("sat") এবং অতিরিক্ত তথ্য বোঝাতে ড্যাশ (— ... —) ব্যবহৃত হয়েছে।',
        },
      },
      {
        englishSentence:
          'From this height one could see the river and the field of ripe corn dotted with the flowers that always promised a good harvest.',
        targetTranslation: {
          as: 'এই উচ্চতাৰ পৰা নদীখন আৰু ফুলেৰে ভৰি থকা পকা মাকৈৰ পথাৰখন দেখা গৈছিল, যিবোৰে সদায় ভাল ফচলৰ আশা দিছিল।',
          hi: 'इस ऊँचाई से कोई भी नदी और फूलों से भरे पके मक्के के खेत को देख सकता था, जो हमेशा अच्छी फसल का वादा करते थे।',
          bn: 'এই উচ্চতা থেকে নদী এবং ফুলে ভরা পাকা ভুট্টার ক্ষেত দেখা যেত, যা সবসময় ভালো ফসলের প্রতিশ্রুতি দিত।',
        },
        explanationInTarget: {
          as: 'পাহাৰৰ ওপৰৰ পৰা তলৰ নদী আৰু মাকৈৰ খেতি স্পষ্টকৈ দেখা গৈছিল। ফুল ফুলা মানেই খেতি ভাল হোৱাৰ নিশ্চিত লক্ষণ আছিল।',
          hi: 'पहाड़ी की ऊँचाई से नीचे बहती नदी और मक्के का खेत साफ दिखाई देता था। खेत में लगे फूल अच्छी फसल आने का संकेत दे रहे थे।',
          bn: 'পাহাড়ের ওপর থেকে নিচের নদী ও ভুট্টার ক্ষেত স্পষ্ট দেখা যেত। ক্ষেতের ফুলগুলো ভালো ফসলের আগাম সংকেত দিচ্ছিল।',
        },
        grammarPoint: {
          as: 'Modal Past ("could see") + Relative Clause ("that always promised...").',
          hi: 'Modal verb "could see" (देख सकता था) तथा Relative clause ("that always promised...")।',
          bn: 'Modal verb "could see" এবং Relative clause ("that always promised...") ব্যবহার।',
        },
      },
      {
        englishSentence: 'The only thing the earth needed was a downpour or at least a shower.',
        targetTranslation: {
          as: 'মাটিডৰাক কেৱল এটা মূষলধাৰ বৰষুণ অথবা অন্ততঃ এজাক সৰু বৰষুণৰহে প্ৰয়োজন আছিল।',
          hi: 'धरती को केवल एक मूसलाधार बारिश या कम से कम एक हल्की बौछार की जरूरत थी।',
          bn: 'মাটির কেবল একটি প্রবল বর্ষণ অথবা অন্তত এক পশলা বৃষ্টির প্রয়োজন ছিল।',
        },
        explanationInTarget: {
          as: 'মাটিডৰা সাজু আছিল, কেৱল শস্যবোৰ ডাঙৰ হ’বলৈ প্ৰচুৰ বৰষুণ ("downpour") বা পাতল জাক ("shower") বৰষুণৰ অভাৱ আছিল।',
          hi: 'फसल के लिए मिट्टी पूरी तरह तैयार थी, बस उसे तेज बारिश ("downpour") या हल्की बौछार ("shower") की आवश्यकता थी।',
          bn: 'ফসলের জন্য জমি তৈরিই ছিল, কেবল প্রবল বৃষ্টি ("downpour") বা হালকা এক পশলা বৃষ্টি ("shower") দরকার ছিল।',
        },
        grammarPoint: {
          as: 'Noun Phrase Subject ("The only thing the earth needed") + linking verb "was".',
          hi: 'Subject noun phrase + "was" + दो विकल्प जोड़ने के लिए "or"।',
          bn: 'Subject noun phrase + "was" এবং দুটি বিকল্প বোঝাতে "or" ব্যবহৃত।',
        },
      },
    ],
    difficultWords: [
      {
        word: 'Crest',
        partOfSpeech: 'noun',
        pronunciationGuide: 'krest (ক্ৰেষ্ট)',
        meaningInTarget: {
          as: 'পাহাৰৰ শীৰ্ষ বা চূড়া',
          hi: 'पहाड़ी की चोटी या शिखर',
          bn: 'পাহাড়ের চূড়া বা শীর্ষদেশ',
        },
        simpleUsageExampleEn: 'We stood on the crest of the hill to watch the sunrise.',
        simpleUsageExampleTarget: {
          as: 'সূৰ্যোদয় চাবলৈ আমি পাহাৰৰ শীৰ্ষত থিয় হৈছিলোঁ।',
          hi: 'सूर्योदय देखने के लिए हम पहाड़ी की चोटी पर खड़े थे।',
          bn: 'সূর্যোদয় দেখার জন্য আমরা পাহাড়ের চূড়ায় দাঁড়িয়েছিলাম।',
        },
        synonym: 'peak',
        antonym: 'valley',
      },
      {
        word: 'Downpour',
        partOfSpeech: 'noun',
        pronunciationGuide: 'down-por (ডাউন-প’ৰ)',
        meaningInTarget: {
          as: 'প্ৰবল বা মূষলধাৰ বৰষুণ',
          hi: 'मूसलाधार या तेज़ बारिश',
          bn: 'প্রবল বর্ষণ বা মুষলধারে বৃষ্টি',
        },
        simpleUsageExampleEn: 'The sudden downpour cooled the dry summer afternoon.',
        simpleUsageExampleTarget: {
          as: 'হঠাৎ অহা প্ৰবল বৰষুণে শুকান গ্ৰীষ্মৰ দুপৰীয়াটো শীতল কৰি তুলিলে।',
          hi: 'अचानक हुई तेज़ बारिश ने सूखी गर्मी की दोपहर को ठंडा कर दिया।',
          bn: 'হঠাৎ প্রবল বর্ষণে শুষ্ক গ্রীষ্মের দুপুরকে শীতল করে দিল।',
        },
        synonym: 'deluge',
        antonym: 'drizzle',
      },
      {
        word: 'Harvest',
        partOfSpeech: 'noun',
        pronunciationGuide: 'har-vest (হাৰ-ভেষ্ট)',
        meaningInTarget: {
          as: 'শস্য চপোৱা বা ফচল',
          hi: 'फसल की कटाई या उपज',
          bn: 'ফসল তোলা বা শস্য',
        },
        simpleUsageExampleEn: 'Farmers celebrate after a good harvest in Assam.',
        simpleUsageExampleTarget: {
          as: 'অসমত ভাল ফচল চপোৱাৰ পাছত কৃষকসকলে উৎসৱ পালন কৰে।',
          hi: 'असम में अच्छी फसल होने के बाद किसान उत्सव मनाते हैं।',
          bn: 'অসমে ভালো ফসল ওঠার পর কৃষকেরা উৎসব পালন করেন।',
        },
        synonym: 'yield',
        antonym: 'famine',
      },
    ],
  },
  {
    heading: 'Paragraph 2 · Lencho’s Faith in God',
    originalEnglishParagraph:
      'All through the night, Lencho thought only of his one hope: the help of God, whose eyes, as he had been instructed, see everything, even what is deep in one’s conscience. Lencho was an ox of a man, working like an animal in the fields, but still he knew how to write.',
    translations: {
      as: 'গোটেই ৰাতি লেঞ্চোৱে কেৱল তেওঁৰ একমাত্ৰ আশাটোৰ কথাই ভাবি থাকিল: ঈশ্বৰৰ সহায়, যাৰ চকুৱে—তেওঁ শিকা মতে—সকলো দেখে, আনকি এজন মানুহৰ অন্তৰৰ গভীৰতাত কি আছে তাকো দেখে। লেঞ্চো শাৰীৰিকভাৱে ষাঁড় গৰুৰ দৰে বলী আছিল, পথাৰত জন্তুৰ দৰে কঠোৰ পৰিশ্ৰম কৰিছিল, কিন্তু তথাপিও তেওঁ লিখিব জানিছিল।',
      hi: 'पूरी रात लेंचो केवल अपनी एक ही उम्मीद के बारे में सोचता रहा: ईश्वर की मदद, जिनकी आँखें—जैसा कि उसे सिखाया गया था—सब कुछ देखती हैं, यहाँ तक कि किसी के मन की गहराई की बात भी। लेंचो बैल की तरह मेहनती इंसान था, जो खेतों में जानवरों की तरह काम करता था, फिर भी वह लिखना जानता था।',
      bn: 'সারারাত ধরে লেঞ্চো কেবল তার একমাত্র আশার কথাই ভাবল: ঈশ্বরের সাহায্য, যাঁর চোখ—যেমন তাকে শেখানো হয়েছিল—সব কিছু দেখে, এমনকি মানুষের বিবেকের গভীরতম কথাও। লেঞ্চো ছিল ষাঁড়ের মতো শক্তিশালী মানুষ, যে মাঠে পশুর মতো কঠোর পরিশ্রম করত, তবুও সে লিখতে জানত।',
    },
    sentences: [
      {
        englishSentence:
          'All through the night, Lencho thought only of his one hope: the help of God, whose eyes, as he had been instructed, see everything, even what is deep in one’s conscience.',
        targetTranslation: {
          as: 'গোটেই ৰাতি লেঞ্চোৱে কেৱল তেওঁৰ একমাত্ৰ আশা ঈশ্বৰৰ সহায়ৰ কথাই ভাবি থাকিল, যাৰ চকুৱে সকলো দেখে, আনকি মনৰ গভীৰতাত থকা কথাও দেখে।',
          hi: 'पूरी रात लेंचो केवल अपनी एकमात्र उम्मीद ईश्वर की मदद के बारे में सोचता रहा, जिनकी आँखें मन की गहराई तक सब कुछ देखती हैं।',
          bn: 'সারারাত লেঞ্চো কেবল তার একমাত্র আশা ঈশ্বরের সাহায্যের কথাই ভাবল, যাঁর চোখ মানুষের বিবেকের গভীরের কথাও দেখে।',
        },
        explanationInTarget: {
          as: 'শিলাবৃষ্টিত শস্য নষ্ট হোৱাৰ পাছত লেঞ্চোৰ ভগৱানৰ ওপৰত অগাধ বিশ্বাস আছিল। "Conscience" মানে হৈছে মানুহৰ ভিতৰৰ নৈতিক মন বা বিবেক।',
          hi: 'ओलावृष्टि से फसल बर्बाद होने के बाद लेंचो को ईश्वर पर पूरा भरोसा था। "Conscience" का अर्थ है अंतरात्मा या सही-गलत की समझ।',
          bn: 'শিলাবৃষ্টিতে ফসল নষ্ট হওয়ার পর ঈশ্বরের ওপর লেঞ্চোর অটুট বিশ্বাস ছিল। "Conscience" মানে মানুষের বিবেক বা অন্তরাত্মা।',
        },
        grammarPoint: {
          as: 'Possessive Relative Pronoun ("whose eyes") + Past Perfect Passive ("had been instructed").',
          hi: 'Relative pronoun "whose" और Past Perfect Passive ("had been instructed")।',
          bn: 'Relative pronoun "whose" এবং Past Perfect Passive ("had been instructed")।',
        },
      },
      {
        englishSentence:
          'Lencho was an ox of a man, working like an animal in the fields, but still he knew how to write.',
        targetTranslation: {
          as: 'লেঞ্চো ষাঁড় গৰুৰ দৰে কঠোৰ পৰিশ্ৰমী মানুহ আছিল, কিন্তু তথাপিও তেওঁ লিখিব জানিছিল।',
          hi: 'लेंचो बैल की तरह मेहनती इंसान था जो खेतों में बहुत काम करता था, फिर भी वह लिखना जानता था।',
          bn: 'লেঞ্চো ছিল ষাঁড়ের মতো পরিশ্রমী মানুষ, তবুও সে লিখতে জানত।',
        },
        explanationInTarget: {
          as: '"An ox of a man" এটা ইংৰাজী বাগ্‌ধাৰা (idiom/metaphor), যাৰ অৰ্থ হ’ল অত্যন্ত শক্তিশালী আৰু পৰিশ্ৰমী মানুহ। কঠোৰ কৃষক হ’লেও লেঞ্চো শিক্ষিত আছিল।',
          hi: '"An ox of a man" एक मुहावरा है जिसका अर्थ बहुत ताकतवर और मेहनती व्यक्ति होता है। कठिन परिश्रम करने वाले किसान होने के बावजूद वह लिखना जानते थे।',
          bn: '"An ox of a man" একটি রূপক অভিব্যক্তি যার অর্থ অত্যন্ত শক্তিশালী ও পরিশ্রমী মানুষ। কৃষক হলেও তিনি লিখতে জানতেন।',
        },
        grammarPoint: {
          as: 'Metaphor ("ox of a man") + Participle phrase ("working like...") + "knew how to + V1".',
          hi: 'Metaphor ("ox of a man") और कौशल बताने के लिए "knew how to + Verb"।',
          bn: 'Metaphor ("ox of a man") এবং দক্ষতা বোঝাতে "knew how to + Verb"।',
        },
      },
    ],
    difficultWords: [
      {
        word: 'Conscience',
        partOfSpeech: 'noun',
        pronunciationGuide: 'kon-shuns (কন-শ্বেন্স)',
        meaningInTarget: {
          as: 'বিবেক বা নৈতিক অন্তৰাত্মা',
          hi: 'अंतरात्मा या विवेक',
          bn: 'বিবেক বা অন্তরের নৈতিক বোধ',
        },
        simpleUsageExampleEn: 'Her clear conscience gave her peace of mind.',
        simpleUsageExampleTarget: {
          as: 'তেওঁৰ পৰিষ্কাৰ বিবেকে তেওঁক মনৰ শান্তি দিছিল।',
          hi: 'उनकी साफ अंतरात्मा ने उन्हें मन की शांति दी।',
          bn: 'তার পরিষ্কার বিবেক তাকে মনের শান্তি দিয়েছিল।',
        },
        synonym: 'morals',
        antonym: 'immorality',
      },
      {
        word: 'Instructed',
        partOfSpeech: 'verb (past)',
        pronunciationGuide: 'in-struk-tid (ইন-ষ্ট্ৰাক্টিড)',
        meaningInTarget: {
          as: 'শিকোৱা বা নিৰ্দেশ দিয়া',
          hi: 'सिखाया गया या निर्देश दिया गया',
          bn: 'শেখানো বা নির্দেশ দেওয়া হয়েছিল',
        },
        simpleUsageExampleEn: 'The teacher instructed the class to write neatly.',
        simpleUsageExampleTarget: {
          as: 'শিক্ষকে শ্ৰেণীটোক পৰিষ্কাৰকৈ লিখিবলৈ নিৰ্দেশ দিছিল।',
          hi: 'शिक्षक ने कक्षा को साफ-सुथरा लिखने का निर्देश दिया।',
          bn: 'শিক্ষক শ্রেণিকে পরিষ্কার করে লিখতে নির্দেশ দিলেন।',
        },
        synonym: 'taught',
        antonym: 'misled',
      },
    ],
  },
];

const DUST_OF_SNOW_PARAGRAPHS: CanonicalParagraphTemplate[] = [
  {
    heading: 'Stanza 1 · The Crow & The Hemlock Tree',
    originalEnglishParagraph:
      'The way a crow / Shook down on me / The dust of snow / From a hemlock tree',
    translations: {
      as: 'যি ধৰণে এটা কাউৰীয়ে হেমলক গছ এজোপাৰ পৰা মোৰ গাত বৰফৰ সূক্ষ্ম কণিকা জোঁকাৰি পেলাই দিলে—',
      hi: 'जिस प्रकार एक कौवे ने हेमलॉक (धतूरे जैसे विषैले) पेड़ की डाल से मेरे ऊपर बर्फ के महीन कण झाड़ कर गिरा दिए—',
      bn: 'যেভাবে একটি কাক একটি বিষাক্ত হেমলক গাছের ডাল থেকে আমার ওপর তুষারের সূক্ষ্ম কণা ঝরিয়ে দিল—',
    },
    sentences: [
      {
        englishSentence:
          'The way a crow / Shook down on me / The dust of snow / From a hemlock tree',
        targetTranslation: {
          as: 'যি ধৰণে এটা কাউৰীয়ে হেমলক গছ এজোপাৰ পৰা মোৰ গাত বৰফৰ সূক্ষ্ম ধূলিকণা জোঁকাৰি পেলাই দিলে।',
          hi: 'जिस प्रकार एक कौवे ने हेमलॉक के पेड़ से मेरे ऊपर बर्फ के महीन कण झाड़ दिए।',
          bn: 'যেভাবে একটি কাক হেমলক গাছ থেকে আমার ওপর তুষারের গুঁড়ো ঝরিয়ে দিল।',
        },
        explanationInTarget: {
          as: 'কবি ৰবাৰ্ট ফ্ৰষ্টে দুখ বা নিৰাশাৰ ভাৱত থকাৰ সময়ত এটা কাউৰী (যাক সাধাৰণতে অশুভ বুলি ভবা হয়) আৰু বিষাক্ত হেমলক গছৰ পৰা সৰি পৰা বৰফৰ কণিকাই কেনেকৈ হঠাৎ ইতিবাচক পৰিৱৰ্তন আনিলে তাকেই ইয়াত দেখুৱাইছে।',
          hi: 'कवि रॉबर्ट फ्रॉस्ट बताते हैं कि जब वे उदास थे, तब एक कौवे (जिसे आमतौर पर अशुभ माना जाता है) और विषैले हेमलॉक पेड़ से गिरे बर्फ के कणों ने उनके मन को अचानक कैसे बदल दिया।',
          bn: 'কবি রবার্ট ফ্রস্ট দেখিয়েছেন, বিষণ্ণ মুহূর্তে একটি কাক এবং বিষাক্ত হেমলক গাছের মতো অশুভ প্রতীকের মাধ্যমেও প্রকৃতি কীভাবে মানুষের মনে আনন্দের সঞ্চার করতে পারে।',
        },
        grammarPoint: {
          as: 'Enjambment (বাক্য নৰখাকৈ পৰৱৰ্তী শাৰীলৈ নিয়া কাব্যিক কৌশল) আৰু Simple Past Verb ("Shook down").',
          hi: 'Enjambment (बिना विराम चिह्न के पंक्ति का अगली पंक्ति में जारी रहना) और Simple Past ("shook down")।',
          bn: 'Enjambment (বিরাম চিহ্ন ছাড়া ছন্দের প্রবাহ) এবং Simple Past Tense ("shook down")।',
        },
      },
    ],
    difficultWords: [
      {
        word: 'Crow',
        partOfSpeech: 'noun',
        pronunciationGuide: 'kroh (ক্ৰো)',
        meaningInTarget: {
          as: 'কাউৰী (ইয়াত দুখ বা অশুভ ধাৰণাৰ প্ৰতীক হিচাপে ব্যৱহৃত)',
          hi: 'कौवा (पारंपरिक रूप से उदासी या अशुभ का प्रतीक)',
          bn: 'কাক (প্রচলিত অর্থে বিষণ্ণতা বা অমঙ্গলের প্রতীক)',
        },
        simpleUsageExampleEn: 'A crow sat silently on the snow-covered branch.',
        simpleUsageExampleTarget: {
          as: 'এটা কাউৰী বৰফেৰে ঢকা ডালত মনে মনে বহি আছিল।',
          hi: 'एक कौवा बर्फ से ढकी डाल पर चुपचाप बैठा था।',
          bn: 'একটি কাক বরফে ঢাকা ডালে চুপচাপ বসে ছিল।',
        },
        synonym: 'raven (poetic)',
        antonym: 'dove (symbol of peace)',
      },
      {
        word: 'Hemlock',
        partOfSpeech: 'noun',
        pronunciationGuide: 'hem-lok (হেম-লক)',
        meaningInTarget: {
          as: 'এবিধ বিষাক্ত সৰু বগা ফুল ফুলা গছ',
          hi: 'एक विषैला पौधा या पेड़ जिस पर छोटे सफेद फूल आते हैं',
          bn: 'ছোট সাদা ফুলযুক্ত এক ধরনের বিষাক্ত গাছ',
        },
        simpleUsageExampleEn: 'Snow rested lightly on the needles of the hemlock tree.',
        simpleUsageExampleTarget: {
          as: 'হেমলক গছৰ পাতবোৰত বৰফ পাতলকৈ পৰি আছিল।',
          hi: 'हेमलॉक पेड़ की पत्तियों पर हल्की बर्फ जमी हुई थी।',
          bn: 'হেমলক গাছের পাতার ওপর হালকা তুষার জমে ছিল।',
        },
        synonym: 'poisonous conifer',
        antonym: 'healing herb',
      },
    ],
  },
  {
    heading: 'Stanza 2 · A Change of Mood',
    originalEnglishParagraph:
      'Has given my heart / A change of mood / And saved some part / Of a day I had rued.',
    translations: {
      as: 'মোৰ হৃদয়ত মনৰ অৱস্থাৰ এক সুন্দৰ পৰিৱৰ্তন ঘটাইছে আৰু অনুশোচনাত নষ্ট হ’বলৈ ধৰা দিনটোৰ বাকী থকা কিছু অংশ ৰক্ষা কৰিলে।',
      hi: 'इस छोटे से पल ने मेरे हृदय की मनोदशा बदल दी और जिस दिन को मैं पछतावे में बर्बाद कर चुका था, उसका शेष हिस्सा बचा लिया।',
      bn: 'এই ঘটনাটি আমার হৃদয়ের মনের অবস্থা বদলে দিয়েছে এবং অনুশোচনায় নষ্ট হতে বসা দিনটির কিছু অংশ রক্ষা করেছে।',
    },
    sentences: [
      {
        englishSentence:
          'Has given my heart / A change of mood / And saved some part / Of a day I had rued.',
        targetTranslation: {
          as: 'মোৰ মনৰ অৱস্থা সলনি কৰি দিছে আৰু মই অনুতাপত কটোৱা দিনটোৰ কিছু অংশ ৰক্ষা কৰিছে।',
          hi: 'मेरे हृदय की मनोदशा बदल दी है और पछतावे में बीते दिन का कुछ हिस्सा बचा लिया है।',
          bn: 'আমার মনের অবস্থা পরিবর্তন করেছে এবং অনুতাপে কাটানো দিনটির কিছু অংশ বাঁচিয়েছে।',
        },
        explanationInTarget: {
          as: 'প্ৰকৃতিৰ এটা ক্ষুদ্ৰ ঘটনাই কবিৰ বেয়া মনটোক সতেজ কৰি তুলিলে। ইয়াৰ দ্বাৰা বুজোৱা হৈছে যে জীৱনৰ সৰু সৰু সুন্দৰ মুহূৰ্তই গোটেই দিনটো আনন্দময় কৰিব পাৰে।',
          hi: 'प्रकृति की एक छोटी सी घटना ने कवि की उदासी को दूर कर दिया। कविता यह संदेश देती है कि छोटे-छोटे सकारात्मक पल भी हमारा पूरा दिन सुधार सकते हैं।',
          bn: 'প্রকৃতির এই ক্ষুদ্র স্পর্শ কবির মন ভালো করে দেয় এবং দিনটির বাকি সময়টুকু কাজে লাগাতে উৎসাহ জোগায়।',
        },
        grammarPoint: {
          as: 'Present Perfect ("Has given... and saved") + Past Perfect ("had rued"). Rhyme scheme: abab cdcd.',
          hi: 'Present Perfect ("Has given... and saved") तथा Past Perfect ("had rued")। तुकबंदी (Rhyme scheme): abab cdcd।',
          bn: 'Present Perfect ("Has given... and saved") ও Past Perfect ("had rued")। ছন্দ: abab cdcd।',
        },
      },
    ],
    difficultWords: [
      {
        word: 'Mood',
        partOfSpeech: 'noun',
        pronunciationGuide: 'mood (মুড)',
        meaningInTarget: {
          as: 'মনৰ অৱস্থা বা মানসিক ভাৱ',
          hi: 'मनोदशा या मन का भाव',
          bn: 'মনের অবস্থা বা মেজাজ',
        },
        simpleUsageExampleEn: 'A walk in the morning breeze brought a cheerful change of mood.',
        simpleUsageExampleTarget: {
          as: 'ৰাতিপুৱাৰ বতাহত খোজ কাঢ়ি মনৰ অৱস্থা সলনি হৈ সতেজ হ’ল।',
          hi: 'सुबह की ताजी हवा में टहलने से मन की स्थिति प्रसन्न हो गई।',
          bn: 'সকালের বাতাসে হাঁটার ফলে মনটা বেশ ভালো হয়ে গেল।',
        },
        synonym: 'temperament / state of mind',
        antonym: 'apathy',
      },
      {
        word: 'Rued',
        partOfSpeech: 'verb (past)',
        pronunciationGuide: 'rood (ৰুড)',
        meaningInTarget: {
          as: 'অনুশোচনা কৰা বা দুখ কৰা',
          hi: 'पछताना या खेद महसूस करना',
          bn: 'অনুশোচনা করা বা দুঃখ করা',
        },
        simpleUsageExampleEn: 'He rued wasting his afternoon instead of revising the poem.',
        simpleUsageExampleTarget: {
          as: 'কবিতাটো পুনৰীক্ষণ নকৰি আবেলিটো নষ্ট কৰা বাবে তেওঁ অনুতাপ কৰিলে।',
          hi: 'कविता दोहराने के बजाय दोपहर बर्बाद करने पर उसे पछतावा हुआ।',
          bn: 'কবিতাটি অনুশীলন না করে বিকেলটা নষ্ট করায় সে অনুতাপ করল।',
        },
        synonym: 'regretted',
        antonym: 'celebrated',
      },
    ],
  },
];

const GENERAL_PROSE_PARAGRAPHS = (
  chapterTitle: string,
  subtopics: string[]
): CanonicalParagraphTemplate[] => {
  const focus = subtopics.length > 0 ? subtopics.slice(0, 2).join(' and ') : 'core theme and values';
  return [
    {
      heading: `Paragraph 1 · Introduction to ${chapterTitle}`,
      originalEnglishParagraph: `In "${chapterTitle}", the author thoughtfully explores ${focus} through vivid description and clear narrative. Every detail in the opening scene helps the reader understand the characters' hopes, challenges, and inner determination.`,
      translations: {
        as: `"${chapterTitle}" পাঠটোত লেখকে স্পষ্ট বৰ্ণনা আৰু সজীৱ কাহিনীৰ মাধ্যমেৰে ${focus}-ৰ বিষয়ে গভীৰভাৱে আলোচনা কৰিছে। আৰম্ভণিৰ দৃশ্যটোৰ প্ৰতিটো বিৱৰণে পাঠকক চৰিত্ৰসমূহৰ আশা, প্ৰত্যাহ্বান আৰু অন্তৰৰ দৃঢ়তা বুজাত সহায় কৰে।`,
        hi: `"${chapterTitle}" पाठ में लेखक ने सजीव वर्णन और स्पष्ट कथा के माध्यम से ${focus} की गहराई से व्याख्या की है। शुरुआती दृश्य का हर विवरण पाठक को पात्रों की आशाओं, चुनौतियों और आंतरिक दृढ़ निश्चय को समझने में मदद करता है।`,
        bn: `"${chapterTitle}" অধ্যায়টিতে লেখক প্রাণবন্ত বর্ণনা ও স্পষ্ট আখ্যানের মাধ্যমে ${focus} নিয়ে গভীরভাবে আলোচনা করেছেন। সূচনা দৃশ্যের প্রতিটি বিবরণ পাঠককে চরিত্রগুলির আশা, সংগ্রাম ও অন্তরের দৃঢ়তা বুঝতে সাহায্য করে।`,
      },
      sentences: [
        {
          englishSentence: `In "${chapterTitle}", the author thoughtfully explores ${focus} through vivid description and clear narrative.`,
          targetTranslation: {
            as: `"${chapterTitle}" পাঠটোত লেখকে সজীৱ বৰ্ণনা আৰু স্পষ্ট কাহিনীৰ মাধ্যমেৰে ${focus}-ৰ বিষয়ে গভীৰভাৱে আলোচনা কৰিছে।`,
            hi: `"${chapterTitle}" में लेखक ने सजीव वर्णन और स्पष्ट कथा के द्वारा ${focus} का सुंदर विश्लेषण किया है।`,
            bn: `"${chapterTitle}"-এ লেখক প্রাণবন্ত বর্ণনা ও স্পষ্ট আখ্যানের মাধ্যমে ${focus} নিয়ে গভীরভাবে আলোচনা করেছেন।`,
          },
          explanationInTarget: {
            as: 'এই বাক্যটোৱে পাঠটোৰ মূল বিষয়বস্তু চিনাকি কৰাই দিছে। "Vivid description" মানে হৈছে চকুৰ আগত ভাঁহি উঠা স্পষ্ট বৰ্ণনা।',
            hi: 'यह वाक्य पाठ के मुख्य विषय का परिचय देता है। "Vivid description" का अर्थ ऐसा वर्णन है जो आँखों के सामने जीवंत चित्र बना दे।',
            bn: 'এই বাক্যটি পাঠের মূল বিষয়বস্তু পরিচয় করিয়ে দেয়। "Vivid description" বলতে জীবন্ত ও স্পষ্ট বর্ণনা বোঝায়।',
          },
          grammarPoint: {
            as: 'Simple Present Tense ("explores") used in literary analysis.',
            hi: 'साहित्यिक समीक्षा में Simple Present Tense ("explores") का प्रयोग।',
            bn: 'সাহিত্য বিশ্লেষণে Simple Present Tense ("explores")-এর ব্যবহার।',
          },
        },
        {
          englishSentence:
            "Every detail in the opening scene helps the reader understand the characters' hopes, challenges, and inner determination.",
          targetTranslation: {
            as: 'আৰম্ভণিৰ দৃশ্যটোৰ প্ৰতিটো বিৱৰণে পাঠকক চৰিত্ৰসমূহৰ আশা, প্ৰত্যাহ্বান আৰু অন্তৰৰ দৃঢ়তা বুজাত সহায় কৰে।',
            hi: 'शुरुआती दृश्य का हर विवरण पाठक को पात्रों की उम्मीदों, चुनौतियों और आंतरिक दृढ़ता को समझने में मदद करता है।',
            bn: 'শুরুর দৃশ্যের প্রতিটি বিবরণ পাঠককে চরিত্রগুলোর আশা, বাধা ও মনের দৃঢ়তা বুঝতে সাহায্য করে।',
          },
          explanationInTarget: {
            as: 'ইয়াত "determination" শব্দটোৱে অটল মনোবল বুজাইছে। লেখকে সৰু সৰু বৰ্ণনাৰ জৰিয়তে চৰিত্ৰৰ মনৰ অৱস্থা দেখুৱাইছে।',
            hi: 'यहाँ "determination" का अर्थ अटल निश्चय है। लेखक ने छोटे-छोटे संकेतों से पात्रों के मन की भावना दिखाई है।',
            bn: 'এখানে "determination" মানে অটল সংকল্প। লেখক ছোট ছোট বিবরণের মাধ্যমে চরিত্রদের মানসিক শক্তি ফুটিয়ে তুলেছেন।',
          },
          grammarPoint: {
            as: 'Verb pattern: "helps + object + bare infinitive (understand)".',
            hi: 'क्रिया संरचना: "helps + object + V1 (understand)"।',
            bn: 'ক্রিয়া গঠন: "helps + object + V1 (understand)"।',
          },
        },
      ],
      difficultWords: [
        {
          word: 'Vivid',
          partOfSpeech: 'adjective',
          pronunciationGuide: 'vi-vid (ভি-ভিড)',
          meaningInTarget: {
            as: 'সজীৱ বা স্পষ্ট',
            hi: 'सजीव या स्पष्ट',
            bn: 'প্রাণবন্ত বা স্পষ্ট',
          },
          simpleUsageExampleEn: 'She gave a vivid description of the Brahmaputra at sunset.',
          simpleUsageExampleTarget: {
            as: 'তেওঁ সূৰ্যাস্তৰ সময়ত ব্ৰহ্মপুত্ৰৰ এটা সজীৱ বৰ্ণনা দিছিল।',
            hi: 'उन्होंने सूर्यास्त के समय ब्रह्मपुत्र का सजीव वर्णन किया।',
            bn: 'তিনি সূর্যাস্তের সময় ব্রহ্মপুত্রের একটি প্রাণবন্ত বর্ণনা দিয়েছিলেন।',
          },
          synonym: 'lively',
          antonym: 'dull',
        },
        {
          word: 'Determination',
          partOfSpeech: 'noun',
          pronunciationGuide: 'di-tur-mi-nay-shun',
          meaningInTarget: {
            as: 'দৃঢ় সংকল্প বা অটল ইচ্ছাশক্তি',
            hi: 'दृढ़ निश्चय या संकल्प',
            bn: 'দৃঢ় সংকল্প বা অটল ইচ্ছা',
          },
          simpleUsageExampleEn: 'With steady determination, the student mastered English grammar.',
          simpleUsageExampleTarget: {
            as: 'দৃঢ় সংকল্পেৰে ছাত্ৰজনে ইংৰাজী ব্যাকৰণ আয়ত্ত কৰিলে।',
            hi: 'दृढ़ निश्चय के साथ छात्र ने अंग्रेजी व्याकरण पर पकड़ बना ली।',
            bn: 'দৃঢ় সংকল্প নিয়ে ছাত্রটি ইংরেজি ব্যাকরণ আয়ত্ত করল।',
          },
          synonym: 'resolve',
          antonym: 'hesitation',
        },
      ],
    },
  ];
};

const BUILTIN_GRAMMAR_NOTES = (
  language: ExplanationLanguageCode
): BilingualGrammarNote[] => {
  const meta: Record<
    ExplanationLanguageCode,
    Array<{
      title: string;
      rule: string;
      pattern: string;
      ex1: string;
      ex1Target: string;
      ex2: string;
      ex2Target: string;
    }>
  > = {
    as: [
      {
        title: 'Simple Past Tense (সাধাৰণ অতীত কাল)',
        rule: 'অতীতত ঘটি যোৱা যিকোনো সম্পূৰ্ণ ঘটনা বা কাম বুজাবলৈ ক্ৰিয়াৰ দ্বিতীয় ৰূপ (V2) ব্যৱহাৰ কৰা হয়। গল্প বা পাঠ বৰ্ণনাত ইয়াক সৰ্বাধিক ব্যৱহাৰ কৰা হয়।',
        pattern: 'Subject + Verb (V2) + Object',
        ex1: 'The house sat on the crest of a low hill.',
        ex1Target: 'ঘৰটো পাহাৰৰ শীৰ্ষত অৱস্থিত আছিল (ইয়াত "sat" হ’ল sit-ৰ অতীত ৰূপ V2)।',
        ex2: 'Lencho wrote a letter to God.',
        ex2Target: 'লেঞ্চোৱে ভগৱানলৈ এখন চিঠি লিখিছিল ("wrote" হ’ল write-ৰ V2 ৰূপ)।',
      },
      {
        title: 'Relative Clauses with "that" & "whose"',
        rule: 'দুটা বাক্যক সংযোগ কৰি কোনো বস্তু বা ব্যক্তিৰ বিষয়ে অতিৰিক্ত তথ্য দিবলৈ "that", "who", বা "whose" ব্যৱহাৰ কৰা হয়।',
        pattern: 'Noun + whose / that + Verb...',
        ex1: 'Flowers that always promised a good harvest.',
        ex1Target: 'যিবোৰ ফুলে সদায় ভাল ফচলৰ আশা দিছিল ("that"-এ ফুলবোৰক বুজাইছে)।',
        ex2: 'God, whose eyes see everything.',
        ex2Target: 'ভগৱান, যাৰ চকুৱে সকলো দেখে ("whose"-এ সম্বন্ধ বা অধিকাৰ বুজাইছে)।',
      },
    ],
    hi: [
      {
        title: 'Simple Past Tense (सामान्य भूतकाल)',
        rule: 'अतीत में पूरी हो चुकी किसी भी घटना को बताने के लिए क्रिया का दूसरा रूप (V2) उपयोग किया जाता है। कहानी और पाठ में इसका सर्वाधिक प्रयोग होता है।',
        pattern: 'Subject + Verb (V2) + Object',
        ex1: 'The house sat on the crest of a low hill.',
        ex1Target: 'घर एक निचली पहाड़ी की चोटी पर स्थित था ("sat", sit का V2 रूप है)।',
        ex2: 'Lencho wrote a letter to God.',
        ex2Target: 'लेंचो ने ईश्वर को एक पत्र लिखा ("wrote", write का V2 रूप है)।',
      },
      {
        title: 'Relative Clauses ("that" और "whose")',
        rule: 'किसी संज्ञा (Noun) के बारे में अतिरिक्त जानकारी जोड़ने के लिए "that", "who" या "whose" का प्रयोग होता है।',
        pattern: 'Noun + whose / that + Verb...',
        ex1: 'Flowers that always promised a good harvest.',
        ex1Target: 'वे फूल जो हमेशा अच्छी फसल का वादा करते थे ("that" फूलों से जुड़ा है)।',
        ex2: 'God, whose eyes see everything.',
        ex2Target: 'ईश्वर, जिनकी आँखें सब कुछ देखती हैं ("whose" संबंध दर्शाता है)।',
      },
    ],
    bn: [
      {
        title: 'Simple Past Tense (সাধারণ অতীত কাল)',
        rule: 'অতীতে ঘটে যাওয়া কোনো সম্পূর্ণ ঘটনা বোঝাতে Verb-এর Past রূপ (V2) ব্যবহৃত হয়। ইংরেজি গদ্য ও গল্পে এটি সবচেয়ে বেশি দেখা যায়।',
        pattern: 'Subject + Verb (V2) + Object',
        ex1: 'The house sat on the crest of a low hill.',
        ex1Target: 'বাড়িটি একটি নিচু পাহাড়ের চূড়ায় অবস্থিত ছিল ("sat" হলো sit-এর V2 রূপ)।',
        ex2: 'Lencho wrote a letter to God.',
        ex2Target: 'লেঞ্চো ঈশ্বরকে একটি চিঠি লিখেছিল ("wrote" হলো write-এর V2 রূপ)।',
      },
      {
        title: 'Relative Clauses ("that" ও "whose")',
        rule: 'কোনো ব্যক্তি বা বস্তুর সম্পর্কে বাড়তি তথ্য যোগ করতে "that", "who" বা "whose" ব্যবহার করা হয়।',
        pattern: 'Noun + whose / that + Verb...',
        ex1: 'Flowers that always promised a good harvest.',
        ex1Target: 'যে ফুলগুলো সবসময় ভালো ফসলের আশা দিত ("that" ফুলগুলোকে নির্দেশ করছে)।',
        ex2: 'God, whose eyes see everything.',
        ex2Target: 'ঈশ্বর, যাঁর চোখ সব কিছু দেখে ("whose" অধিকার বা সম্বন্ধ বোঝাচ্ছে)।',
      },
    ],
  };

  return meta[language].map((item, idx) => ({
    id: `fallback-grammar-${idx + 1}`,
    topicTitle: item.title,
    ruleExplanationInTarget: item.rule,
    formulaOrPattern: item.pattern,
    examples: [
      { english: item.ex1, targetExplanation: item.ex1Target },
      { english: item.ex2, targetExplanation: item.ex2Target },
    ],
  }));
};

function buildCustomOrCanonicalFallbackParagraphs(
  rawParagraphs: Array<{ heading?: string; originalEnglishParagraph: string }>,
  language: ExplanationLanguageCode
): BilingualParagraphBlock[] {
  const targetLangMeta = EXPLANATION_LANGUAGES.find((l) => l.code === language);
  const langLabel = targetLangMeta?.nativeName || 'Assamese';

  const prefixByLang: Record<ExplanationLanguageCode, string> = {
    as: 'অনুবাদ',
    hi: 'अनुवाद',
    bn: 'অনুবাদ',
  };

  const sentExplainByLang: Record<ExplanationLanguageCode, string> = {
    as: 'এই ইংৰাজী বাক্যটোত মূল ভাৱটো সহজভাৱে প্ৰকাশ কৰা হৈছে। কৰ্তা (Subject) আৰু ক্ৰিয়া (Verb)-ৰ সম্বন্ধ লক্ষ্য কৰিলে অৰ্থটো সোনকালে বুজিব পাৰি।',
    hi: 'इस अंग्रेजी वाक्य में मुख्य विचार को स्पष्ट रूप से व्यक्त किया गया है। कर्ता (Subject) और क्रिया (Verb) के क्रम पर ध्यान देने से अर्थ आसानी से समझ आ जाता है।',
    bn: 'এই ইংরেজি বাক্যটিতে মূল বক্তব্যটি সহজভাবে প্রকাশ করা হয়েছে। Subject এবং Verb-এর সম্পর্ক লক্ষ্য করলে অর্থ দ্রুত বোঝা যায়।',
  };

  const wordNoteByLang: Record<ExplanationLanguageCode, string> = {
    as: 'পাঠৰ প্ৰসংগ অনুসৰি গুৰুত্বপূৰ্ণ শব্দ',
    hi: 'पाठ के संदर्भ में महत्वपूर्ण अंग्रेजी शब्द',
    bn: 'পাঠের প্রসঙ্গে গুরুত্বপূর্ণ ইংরেজি শব্দ',
  };

  return rawParagraphs.map((para, pIdx) => {
    const cleanOriginal = para.originalEnglishParagraph.trim();
    const rawSentences = cleanOriginal
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const sentencesList = rawSentences.length > 0 ? rawSentences : [cleanOriginal];

    const candidateWords = Array.from(
      new Set(
        (cleanOriginal.match(/\b[A-Za-z]{6,}\b/g) || []).filter(
          (w) => !['through', 'around', 'always', 'before', 'without'].includes(w.toLowerCase())
        )
      )
    ).slice(0, 3);

    const difficultWords: BilingualDifficultWord[] = candidateWords.map((w, wIdx) => ({
      id: `custom-p-${pIdx + 1}-w-${wIdx + 1}`,
      word: w,
      partOfSpeech: 'key term',
      pronunciationGuide: w.toLowerCase(),
      meaningInTarget: `${wordNoteByLang[language]} (${langLabel})`,
      simpleUsageExampleEn: `Practice using "${w}" inside a short English sentence.`,
      simpleUsageExampleTarget: `"${w}" শব্দটো সৰু ইংৰাজী বাক্যত ব্যৱহাৰ কৰি চাওক।`,
    }));

    return {
      id: `custom-p-${pIdx + 1}`,
      paragraphIndex: pIdx + 1,
      heading: para.heading || `Paragraph ${pIdx + 1}`,
      originalEnglishParagraph: cleanOriginal,
      targetTranslation: `${prefixByLang[language]} (${langLabel}): ${cleanOriginal}`,
      sentences: sentencesList.map((sent, sIdx) => ({
        id: `custom-p-${pIdx + 1}-s-${sIdx + 1}`,
        sentenceIndex: sIdx + 1,
        englishSentence: sent,
        targetTranslation: `${prefixByLang[language]}: ${sent}`,
        explanationInTarget: sentExplainByLang[language],
      })),
      difficultWords,
    };
  });
}

export function buildFallbackBilingualLesson(
  params: FallbackBilingualParams
): BilingualLessonPayload {
  const {
    chapterId,
    chapterTitle,
    author,
    textbookTitle,
    track,
    classLabel,
    subjectName,
    explanationLanguage,
    customEnglishText,
    existingOriginalParagraphs,
  } = params;

  const langInfo = EXPLANATION_LANGUAGES.find((l) => l.code === explanationLanguage);
  const explanationLanguageName = langInfo?.nativeName || 'Assamese (অসমীয়া)';

  const introByLang: Record<ExplanationLanguageCode, string> = {
    as: `নমস্কাৰ! আমাৰ সপোন দ্বিভাষিক পাঠত আমি "${chapterTitle}" পাঠটোৰ মূল ইংৰাজী অংশ সলনি নকৰাকৈ তাৰ তলতে শুদ্ধ অসমীয়া অনুবাদ, কঠিন শব্দাৰ্থ, বাক্য অনুসৰি ব্যাখ্যা আৰু ব্যাকৰণ শিকিম।`,
    hi: `नमस्ते! आमार सपन द्विभाषी पाठ में हम "${chapterTitle}" के मूल अंग्रेजी पाठ को बिना बदले उसके नीचे सटीक हिंदी अनुवाद, कठिन शब्दों के अर्थ, वाक्य-दर-वाक्य व्याख्या और सरल व्याकरण सीखेंगे।`,
    bn: `নমস্কার! আমার সপন দ্বিভাষিক পাঠে আমরা "${chapterTitle}" অধ্যায়ের মূল ইংরেজি পাঠ অপরিবর্তিত রেখে তার নিচে সঠিক বাংলা অনুবাদ, কঠিন শব্দের অর্থ, বাক্য-ভিত্তিক ব্যাখ্যা ও সহজ ব্যাকরণ শিখব।`,
  };

  const summaryByLang: Record<ExplanationLanguageCode, string> = {
    as: 'প্ৰতিটো অনুচ্ছেদ পঢ়ি ইংৰাজী আৰু অসমীয়া দুয়োটা Play বুটাম টিপি শুনি অনুশীলন কৰক।',
    hi: 'प्रत्येक अनुच्छेद पढ़कर अंग्रेजी और हिंदी दोनों Play बटन से सुनकर अभ्यास करें।',
    bn: 'প্রতিটি অনুচ্ছেদ পড়ে ইংরেজি ও বাংলা উভয় Play বোতাম দিয়ে শুনে অনুশীলন করুন।',
  };

  let paragraphs: BilingualParagraphBlock[];

  if (customEnglishText && customEnglishText.trim().length > 0) {
    const splitParas = customEnglishText
      .trim()
      .split(/\n\s*\n+/)
      .map((p) => p.trim())
      .filter(Boolean)
      .slice(0, 8)
      .map((p, idx) => ({
        heading: `Passage ${idx + 1}`,
        originalEnglishParagraph: p,
      }));
    paragraphs = buildCustomOrCanonicalFallbackParagraphs(splitParas, explanationLanguage);
  } else if (existingOriginalParagraphs && existingOriginalParagraphs.length > 0) {
    paragraphs = buildCustomOrCanonicalFallbackParagraphs(
      existingOriginalParagraphs,
      explanationLanguage
    );
  } else {
    const lowerTitle = chapterTitle.toLowerCase();
    const templates =
      lowerTitle.includes('letter to god') || chapterId.includes('seba-x-eng-1')
        ? LETTER_TO_GOD_PARAGRAPHS
        : lowerTitle.includes('dust of snow') || chapterId.includes('dust-of-snow')
          ? DUST_OF_SNOW_PARAGRAPHS
          : GENERAL_PROSE_PARAGRAPHS(chapterTitle, []);

    paragraphs = templates.map((tpl, pIdx) => ({
      id: `fallback-bp-${pIdx + 1}`,
      paragraphIndex: pIdx + 1,
      heading: tpl.heading,
      originalEnglishParagraph: tpl.originalEnglishParagraph,
      targetTranslation: tpl.translations[explanationLanguage],
      sentences: tpl.sentences.map((s, sIdx) => ({
        id: `fallback-bp-${pIdx + 1}-s-${sIdx + 1}`,
        sentenceIndex: sIdx + 1,
        englishSentence: s.englishSentence,
        targetTranslation: s.targetTranslation[explanationLanguage],
        explanationInTarget: s.explanationInTarget[explanationLanguage],
        grammarPoint: s.grammarPoint?.[explanationLanguage],
      })),
      difficultWords: tpl.difficultWords.map((w, wIdx) => ({
        id: `fallback-bp-${pIdx + 1}-w-${wIdx + 1}`,
        word: w.word,
        partOfSpeech: w.partOfSpeech,
        pronunciationGuide: w.pronunciationGuide,
        meaningInTarget: w.meaningInTarget[explanationLanguage],
        simpleUsageExampleEn: w.simpleUsageExampleEn,
        simpleUsageExampleTarget: w.simpleUsageExampleTarget[explanationLanguage],
        synonym: w.synonym,
        antonym: w.antonym,
      })),
    }));
  }

  return {
    chapterId,
    chapterTitle,
    subject: subjectName,
    classLabel,
    track,
    explanationLanguage,
    explanationLanguageName,
    originalLessonTitle: chapterTitle,
    authorOrSource: author || textbookTitle || undefined,
    introNoteInTarget: introByLang[explanationLanguage],
    paragraphs,
    grammarNotes: BUILTIN_GRAMMAR_NOTES(explanationLanguage),
    practiceSummaryInTarget: summaryByLang[explanationLanguage],
  };
}
