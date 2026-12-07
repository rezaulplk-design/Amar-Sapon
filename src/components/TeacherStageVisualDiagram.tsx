import React, { useMemo, useState } from 'react';
import { Compass, Layers, PenTool } from 'lucide-react';
import {
  AITeachingLesson,
  SpeechLanguageCode,
  StageDiagramMetricBar,
  StageDiagramStep,
  StageVisualDiagramSpec,
  VisualDiagramKind,
  VisualDiagramSubjectGroup,
} from '../types/edu';

type Lang5 = SpeechLanguageCode;

interface DiagramLocalePack {
  title: string;
  subtitle: string;
  steps: StageDiagramStep[];
  labels: Record<string, string>;
  comparisonBars?: StageDiagramMetricBar[];
}

const COMPASS_BY_LANG: Record<Lang5, string> = {
  en: 'N ↑ · E → · S ↓ · W ←',
  as: 'উ ↑ · পূ → · দ ↓ · প ←',
  hi: 'उ ↑ · पू → · द ↓ · प ←',
  bn: 'উ ↑ · পূ → · দ ↓ · প ←',
};

const UI_STAGE_DIAGRAM_COPY: Record<
  Lang5,
  {
    canvasHeader: string;
    stepPrefix: string;
    allStepsBtn: string;
    syncVoiceBtn: string;
    drawingNow: string;
    teacherStageBadge: string;
    geoGroupLabel: string;
    mathGroupLabel: string;
    physicsGroupLabel: string;
    chemGroupLabel: string;
    bioGroupLabel: string;
  }
> = {
  en: {
    canvasHeader: 'Interactive Whiteboard Diagram & Map Canvas',
    stepPrefix: 'Draw',
    allStepsBtn: 'Full Diagram',
    syncVoiceBtn: 'Sync with Voice',
    drawingNow: 'Drawing step-by-step',
    teacherStageBadge: 'Interactive Diagram & Map',
    geoGroupLabel: 'Geography',
    mathGroupLabel: 'Mathematics',
    physicsGroupLabel: 'Physics',
    chemGroupLabel: 'Chemistry',
    bioGroupLabel: 'Biology',
  },
  as: {
    canvasHeader: 'হোৱাইটবৰ্ড চিত্ৰ আৰু মানচিত্ৰ কেনভাছ',
    stepPrefix: 'ধাপ',
    allStepsBtn: 'সম্পূৰ্ণ চিত্ৰ',
    syncVoiceBtn: 'কণ্ঠৰ সৈতে মিলাওক',
    drawingNow: 'ধাপে ধাপে অংকন চলি আছে',
    teacherStageBadge: 'পাঠ্য চিত্ৰ আৰু মানচিত্ৰ',
    geoGroupLabel: 'ভূগোল',
    mathGroupLabel: 'গণিত',
    physicsGroupLabel: 'পদাৰ্থ বিজ্ঞান',
    chemGroupLabel: 'ৰসায়ন বিজ্ঞান',
    bioGroupLabel: 'জীৱবিজ্ঞান',
  },
  hi: {
    canvasHeader: 'इंटरैक्टिव व्हाइटबोर्ड चित्र एवं मानचित्र कैनवास',
    stepPrefix: 'चरण',
    allStepsBtn: 'पूर्ण चित्र',
    syncVoiceBtn: 'आवाज़ के साथ सिंक',
    drawingNow: 'चरण-दर-चरण चित्रण',
    teacherStageBadge: 'पाठ्य चित्र एवं मानचित्र',
    geoGroupLabel: 'भूगोल',
    mathGroupLabel: 'गणित',
    physicsGroupLabel: 'भौतिक विज्ञान',
    chemGroupLabel: 'रसायन विज्ञान',
    bioGroupLabel: 'जीव विज्ञान',
  },
  bn: {
    canvasHeader: 'ইন্টারেক্টিভ হোয়াইটবোর্ড চিত্র ও মানচিত্র ক্যানভাস',
    stepPrefix: 'ধাপ',
    allStepsBtn: 'সম্পূর্ণ চিত্র',
    syncVoiceBtn: 'কণ্ঠের সাথে সিঙ্ক',
    drawingNow: 'ধাপে ধাপে অঙ্কন চলছে',
    teacherStageBadge: 'পাঠ্য চিত্র ও মানচিত্র',
    geoGroupLabel: 'ভূগোল',
    mathGroupLabel: 'গণিত',
    physicsGroupLabel: 'পদার্থবিজ্ঞান',
    chemGroupLabel: 'রসায়ন',
    bioGroupLabel: 'জীববিজ্ঞান',
  },
};

const DIAGRAM_CONTENT: Record<VisualDiagramKind, Record<Lang5, DiagramLocalePack>> = {
  geo_river_delta: {
    en: {
      title: 'River Courses, Meanders & Distributary Delta',
      subtitle: 'Upper V-Valley → Middle Meander & Oxbow → Lower Alluvial Delta',
      steps: [
        { id: 's1', title: 'Mountain Source & Upper Course', caption: 'Steep gradient carves V-shaped valleys and waterfalls.' },
        { id: 's2', title: 'Middle Course Meanders & Oxbow', caption: 'Lateral erosion creates broad bends and cut-off oxbow lakes.' },
        { id: 's3', title: 'Lower Floodplain & Distributaries', caption: 'Heavy silt deposition splits the river into delta channels.' },
        { id: 's4', title: 'Labeled Drainage Profile', caption: 'Brahmaputra-Ganga alluvial fertile delta entering sea.' },
      ],
      labels: {
        upper: 'Upper Course (V-Valley)',
        middle: 'Middle Course (Meander)',
        oxbow: 'Oxbow Lake',
        floodplain: 'Alluvial Floodplain',
        delta: 'Distributary Delta Fan',
        sea: 'Bay / Sea',
        flow: 'River Flow Direction →',
      },
    },
    as: {
      title: 'নদীৰ গতিপথ, ভাঁজ (Meander) আৰু ব-দ্বীপ (Delta)',
      subtitle: 'উচ্চ গতি (V-উপত্যকা) → মধ্য গতি (অশ্বখুৰা হ্ৰদ) → নিম্ন গতি (ব-দ্বীপ)',
      steps: [
        { id: 's1', title: 'পাৰ্বত্য উৎস আৰু উচ্চ গতি', caption: 'থিয় ঢালেৰে বৈ যোৱা নদীয়ে V-আকৃতিৰ উপত্যকা সৃষ্টি কৰে।' },
        { id: 's2', title: 'মধ্য গতিৰ ভাঁজ ও অশ্বখুৰা হ্ৰদ', caption: 'সমভূমিত নদীৰ ভাঁজ (Meander) আৰু অশ্বখুৰা হ্ৰদ গঢ় লৈ উঠে।' },
        { id: 's3', title: 'নিম্ন গতিৰ পলসুৱা সমভূমি ও ব-দ্বীপ', caption: 'পলস জমা হৈ শাখা নদী আৰু ত্ৰিভুজাকৃতিৰ ব-দ্বীপ গঠিত হয়।' },
        { id: 's4', title: 'সম্পূৰ্ণ জলপ্ৰণালী সূচী', caption: 'ব্ৰহ্মপুত্ৰ-গংগা প্ৰণালীৰ নদীৰ খনন, বহন আৰু অৱক্ষেপণ।' },
      ],
      labels: {
        upper: 'উচ্চ গতি (V-উপত্যকা)',
        middle: 'মধ্য গতি (ভাঁজ)',
        oxbow: 'অশ্বখুৰা হ্ৰদ',
        floodplain: 'পলসুৱা সমভূমি',
        delta: 'শাখা নদী ও ব-দ্বীপ',
        sea: 'সাগৰ / উপসাগৰ',
        flow: 'নদীৰ সোঁত →',
      },
    },
    hi: {
      title: 'नदी की अवस्थाएँ, विसर्प एवं डेल्टा निर्माण',
      subtitle: 'ऊपरी V-घाटी → मध्य विसर्प व गोखुर झील → निचला जलोढ़ डेल्टा',
      steps: [
        { id: 's1', title: 'पर्वतीय उद्गम व युवावस्था', caption: 'तीव्र ढाल पर नदी V-आकार की घाटी और जलप्रपात बनाती है।' },
        { id: 's2', title: 'मध्य अवस्था: विसर्प व गोखुर झील', caption: 'समतल मैदान में नदी बड़े मोड़ (Meander) व गोखुर झील बनाती है।' },
        { id: 's3', title: 'निचला जलोढ़ मैदान व डेल्टा', caption: 'अवसाद जमा होने से वितरिकाएँ और डेल्टा पंख बनता है।' },
        { id: 's4', title: 'पूर्ण अपवाह तंत्र लेबल', caption: 'ब्रह्मपुत्र-गंगा जैसी नदियों का अपरदन व निक्षेपण चक्र।' },
      ],
      labels: {
        upper: 'ऊपरी भाग (V-घाटी)',
        middle: 'मध्य भाग (विसर्प)',
        oxbow: 'गोखुर झील',
        floodplain: 'जलोढ़ मैदान',
        delta: 'डेल्टा व वितरिकाएँ',
        sea: 'सागर / खाड़ी',
        flow: 'प्रवाह दिशा →',
      },
    },
    bn: {
      title: 'নদীর গতিপথ, বাঁক ও ব-দ্বীপ গঠন',
      subtitle: 'উচ্চগতি (V-উপত্যকা) → মধ্যগতি (অশ্বক্ষুরাকৃতি হ্রদ) → নিম্নগতি (ব-দ্বীপ)',
      steps: [
        { id: 's1', title: 'পার্বত্য উৎস ও উচ্চগতি', caption: 'খাড়া ঢালে নদী V-আকৃতির উপত্যকা ও জলপ্রপাত তৈরি করে।' },
        { id: 's2', title: 'মধ্যগতির বাঁক ও অশ্বক্ষুরাকৃতি হ্রদ', caption: 'সমভূমিতে নদীর বাঁক ও বিচ্ছিন্ন অশ্বক্ষুরাকৃতি হ্রদ সৃষ্টি হয়।' },
        { id: 's3', title: 'নিম্নগতির প্লাবনভূমি ও ব-দ্বীপ', caption: 'পলি জমে শাখানদী ও ত্রিভুজাকৃতির ব-দ্বীপ গড়ে ওঠে।' },
        { id: 's4', title: 'সম্পূর্ণ নদী প্রবাহ চিত্র', caption: 'ক্ষয়, বহন ও সঞ্চয় কার্যের সম্পূর্ণ ধাপ।' },
      ],
      labels: {
        upper: 'উচ্চগতি (V-উপত্যকা)',
        middle: 'মধ্যগতি (নদীর বাঁক)',
        oxbow: 'অশ্বক্ষুরাকৃতি হ্রদ',
        floodplain: 'প্লাবন সমভূমি',
        delta: 'শাখানদী ও ব-দ্বীপ',
        sea: 'সাগর / উপসাগর',
        flow: 'স্রোতের দিক →',
      },
    },
  },
  geo_landforms_mountains: {
    en: {
      title: 'Fold Mountains, Horst-Graben Faults & Glacial U-Valley',
      subtitle: 'Compressional Folding, Block Faulting & Glacial/Coastal Erosion',
      steps: [
        { id: 's1', title: 'Compressional Fold Mountains', caption: 'Horizontal compression bends rock strata into Anticlines and Synclines.' },
        { id: 's2', title: 'Horst (Block) & Graben (Rift Valley)', caption: 'Tension faults lift blocks upward and drop the central rift valley.' },
        { id: 's3', title: 'Glacial U-Shaped Valley & Coastal Stack', caption: 'Moving glaciers widen valleys into U-profiles while waves carve stacks.' },
        { id: 's4', title: 'Complete Landform Annotations', caption: 'Compare endogenic mountain building and exogenic valley carving.' },
      ],
      labels: {
        anticline: 'Anticline (Crest)',
        syncline: 'Syncline (Trough)',
        horst: 'Horst (Block Mountain)',
        graben: 'Graben (Rift Valley)',
        uvalley: 'Glacial U-Valley',
        stack: 'Coastal Sea Stack',
        compress: '→ Compression ←',
      },
    },
    as: {
      title: 'ভংগিল পৰ্বত, স্তূপ পৰ্বত (Horst) আৰু গ্ৰস্ত উপত্যকা',
      subtitle: 'সংকোচন বলৰ ভাঁজ, চ্যুতি ভংগ আৰু হিমবাহ-উপকূলীয় ভূ-অৱয়ৱ',
      steps: [
        { id: 's1', title: 'ভংগিল পৰ্বত (ঊৰ্ধ্বভংগ ও অধোভংগ)', caption: 'আণুভূমিক হেঁচাত স্তৰীভূত শিল ভাঁজ খাই হিমালয়ৰ দৰে পৰ্বত হয়।' },
        { id: 's2', title: 'স্তূপ পৰ্বত (Horst) ও গ্ৰস্ত উপত্যকা (Graben)', caption: 'চ্যুতি ৰেখাইদি মধ্য অংশ বহি গৈ গ্ৰস্ত উপত্যকা সৃষ্টি কৰে।' },
        { id: 's3', title: 'হিমবাহৰ U-উপত্যকা ও উপকূলীয় স্তম্ভ', caption: 'হিমবাহে বহল U-আকৃতিৰ উপত্যকা আৰু সাগৰীয় ঢৌৱে স্তম্ভ গঢ়ে।' },
        { id: 's4', title: 'ভূ-আকৃতিৰ সম্পূৰ্ণ চিহ্নিত চিত্ৰ', caption: 'অন্তৰ্জাত ও বহিৰ্জাত শক্তিৰে গঠিত ভূ-অৱয়ৱৰ তুলনা।' },
      ],
      labels: {
        anticline: 'ঊৰ্ধ্বভংগ (Anticline)',
        syncline: 'অধোভংগ (Syncline)',
        horst: 'স্তূপ পৰ্বত (Horst)',
        graben: 'গ্ৰস্ত উপত্যকা (Graben)',
        uvalley: 'হিমবাহ U-উপত্যকা',
        stack: 'সাগৰীয় স্তম্ভ (Stack)',
        compress: '→ সংকোচন বল ←',
      },
    },
    hi: {
      title: 'वलित पर्वत, भ्रंश-घाटी एवं हिमानी/तटीय स्थलाकृतियाँ',
      subtitle: 'अपसारी/अभिसारी संपीडन वलन, ब्लॉक पर्वत (Horst) व रिफ्ट घाटी',
      steps: [
        { id: 's1', title: 'संपीडन वलित पर्वत (अपनीति-अभिनति)', caption: 'दोनों ओर से दबाव से चट्टानों में वलन (Anticline/Syncline) बनता है।' },
        { id: 's2', title: 'ब्लॉक पर्वत (Horst) व भ्रंश घाटी (Graben)', caption: 'तनाव भ्रंश से उठा भाग ब्लॉक पर्वत और धँसा भाग रिफ्ट घाटी कहलाता है।' },
        { id: 's3', title: 'हिमानी U-घाटी व तटीय स्तंभ', caption: 'हिमनद U-आकार की घाटी और समुद्री लहरें स्टैक व मेहराब बनाती हैं।' },
        { id: 's4', title: 'पूर्ण स्थलाकृति लेबल', caption: 'आंतरिक व बाह्य भू-आकृतिक प्रक्रियाओं का तुलनात्मक चित्र।' },
      ],
      labels: {
        anticline: 'अपनीति (Anticline)',
        syncline: 'अभिनति (Syncline)',
        horst: 'ब्लॉक पर्वत (Horst)',
        graben: 'भ्रंश घाटी (Graben)',
        uvalley: 'हिमानी U-घाटी',
        stack: 'तटीय स्तंभ (Stack)',
        compress: '→ संपीडन बल ←',
      },
    },
    bn: {
      title: 'ভঙ্গিল পর্বত, স্তূপ পর্বত (Horst) ও গ্রস্ত উপত্যকা',
      subtitle: 'সংকোচন বলের ভাঁজ, চ্যুতি ও হিমবাহ-উপকূলীয় ভূমিরূপ',
      steps: [
        { id: 's1', title: 'ভঙ্গিল পর্বত (ঊর্ধ্বভঙ্গ ও অধোভঙ্গ)', caption: 'পার্শ্বচাপের ফলে শিলাস্তর ভাঁজ খেয়ে ভঙ্গিল পর্বত গঠন করে।' },
        { id: 's2', title: 'স্তূপ পর্বত (Horst) ও গ্রস্ত উপত্যকা', caption: 'চ্যুতির ফলে উঁচু অংশ স্তূপ পর্বত ও নিচু অংশ গ্রস্ত উপত্যকা হয়।' },
        { id: 's3', title: 'হিমবাহের U-উপত্যকা ও সমুদ্র স্তম্ভ', caption: 'হিমবাহ U-আকৃতির উপত্যকা ও সমুদ্র তরঙ্গ তীরবর্তী স্ট্যাক গড়ে।' },
        { id: 's4', title: 'সম্পূর্ণ ভূমিরূপ চিহ্নিতকরণ', caption: 'অন্তর্জাত ও বহির্জাত শক্তির প্রভাবে গঠিত ভূমিরূপ।' },
      ],
      labels: {
        anticline: 'ঊর্ধ্বভঙ্গ (Anticline)',
        syncline: 'অধোভঙ্গ (Syncline)',
        horst: 'স্তূপ পর্বত (Horst)',
        graben: 'গ্রস্ত উপত্যকা (Graben)',
        uvalley: 'হিমবাহ U-উপত্যকা',
        stack: 'উপকূলীয় স্ট্যাক',
        compress: '→ পার্শ্বচাপ ←',
      },
    },
  },
  geo_earth_layers: {
    en: {
      title: 'Internal Structure of the Earth (Concentric Wedge)',
      subtitle: 'Crust (SiAl/SiMa) · Mantle (Asthenosphere) · Outer & Inner Core (NiFe)',
      steps: [
        { id: 's1', title: 'Wedge Cross-Section Outline', caption: 'Earth radius spans 6,371 km from surface crust to inner centre.' },
        { id: 's2', title: 'Discontinuity Boundaries', caption: 'Moho separates Crust–Mantle; Gutenberg marks Mantle–Outer Core.' },
        { id: 's3', title: 'State & Composition Zones', caption: 'Outer Core is liquid Fe-Ni; Inner Core is solid under extreme pressure.' },
        { id: 's4', title: 'Depth & Density Annotations', caption: 'Density rises from ~2.7 g/cm³ in crust to ~13 g/cm³ in inner core.' },
      ],
      labels: {
        crust: 'Crust (0–35 km · SiAl/SiMa)',
        mantle: 'Mantle (2,900 km · Silicate)',
        outerCore: 'Outer Core (Liquid NiFe)',
        innerCore: 'Inner Core (6,371 km · Solid)',
        moho: 'Moho Discontinuity',
        gutenberg: 'Gutenberg Discontinuity',
      },
    },
    as: {
      title: 'পৃথিৱীৰ অভ্যন্তৰীণ গঠন (স্তৰীয় প্ৰস্থচ্ছেদ)',
      subtitle: 'ভূত্বক (SiAl/SiMa) · প্ৰাৱৰ (Mantle) · বহিঃ ও অন্তঃ মজ্জামণ্ডল (NiFe)',
      steps: [
        { id: 's1', title: 'পৃথিৱীৰ স্তৰীয় প্ৰস্থচ্ছেদ', caption: 'পৃষ্ঠৰ পৰা কেন্দ্ৰলৈ পৃথিৱীৰ ব্যাসাৰ্ধ প্ৰায় ৬,৩৭১ কি.মি.।' },
        { id: 's2', title: 'বিচ্ছেদ তল (Moho ও Gutenberg)', caption: 'মহ’ বিচ্ছেদে ভূত্বক-প্ৰাৱৰ আৰু গুটেনবাৰ্গে প্ৰাৱৰ-মজ্জা পৃথক কৰে।' },
        { id: 's3', title: 'পদাৰ্থৰ অৱস্থা ও ৰাসায়নিক গঠন', caption: 'বহিঃ মজ্জা তৰল লো-নিকেল আৰু অন্তঃ মজ্জা অতি চাপত কঠিন।' },
        { id: 's4', title: 'গভীৰতা ও ঘনত্বৰ সূচী', caption: 'কেন্দ্ৰৰ ফালে উষ্ণতা আৰু ঘনত্ব (~১৩ g/cm³) ক্ৰমান্বয়ে বাঢ়ে।' },
      ],
      labels: {
        crust: 'ভূত্বক (০–৩৫ কি.মি. · SiAl)',
        mantle: 'প্ৰাৱৰ / মেণ্টেল (২,৯০০ কি.মি.)',
        outerCore: 'বহিঃ মজ্জা (তৰল NiFe)',
        innerCore: 'অন্তঃ মজ্জা (৬,৩৭১ কি.মি. · কঠিন)',
        moho: 'মহ’ বিচ্ছেদ',
        gutenberg: 'গুটেনবাৰ্গ বিচ্ছেদ',
      },
    },
    hi: {
      title: 'पृथ्वी की आंतरिक संरचना (परत अनुप्रस्थ काट)',
      subtitle: 'भूपर्पटी (SiAl/SiMa) · मेंटल (Asthenosphere) · बाह्य व आंतरिक क्रोड (NiFe)',
      steps: [
        { id: 's1', title: 'पृथ्वी की त्रिज्या व बाह्य रूपरेखा', caption: 'सतह से केंद्र तक पृथ्वी की औसत त्रिज्या 6,371 किमी है।' },
        { id: 's2', title: 'असंबद्धता सीमाएँ (Moho व Gutenberg)', caption: 'मोहो भूपर्पटी-मेंटल को और गुटेनबर्ग मेंटल-क्रोड को अलग करती है।' },
        { id: 's3', title: 'अवस्था व रासायनिक परतें', caption: 'बाह्य क्रोड तरल तथा आंतरिक क्रोड अत्यधिक दाब के कारण ठोस NiFe है।' },
        { id: 's4', title: 'गहराई व घनत्व लेबल', caption: 'गहराई के साथ तापमान, दाब और घनत्व (~13 g/cm³) बढ़ता है।' },
      ],
      labels: {
        crust: 'भूपर्पटी (0–35 किमी · SiAl)',
        mantle: 'मेंटल (2,900 किमी)',
        outerCore: 'बाह्य क्रोड (तरल NiFe)',
        innerCore: 'आंतरिक क्रोड (6,371 किमी · ठोस)',
        moho: 'मोहो असंबद्धता',
        gutenberg: 'गुटेनबर्ग असंबद्धता',
      },
    },
    bn: {
      title: 'পৃথিবীর অভ্যন্তরীণ গঠন (স্তর বিন্যাস)',
      subtitle: 'ভূত্বক (SiAl/SiMa) · গুরুমণ্ডল (Mantle) · বহিঃ ও অন্তঃ কেন্দ্রমণ্ডল',
      steps: [
        { id: 's1', title: 'পৃথিবীর অভ্যন্তর প্রস্থচ্ছেদ', caption: 'ভূ-পৃষ্ঠ থেকে কেন্দ্র পর্যন্ত গড় ব্যাসার্ধ প্রায় ৬,৩৭১ কিমি।' },
        { id: 's2', title: 'বিযুক্তি রেখা (Moho ও Gutenberg)', caption: 'মোহো বিযুক্তি ভূত্বক ও গুরুমণ্ডলকে পৃথক করে।' },
        { id: 's3', title: 'উপাদান ও ভৌত অবস্থা', caption: 'বহিঃ কেন্দ্রমণ্ডল তরল এবং অন্তঃ কেন্দ্রমণ্ডল চাপে কঠিন NiFe।' },
        { id: 's4', title: 'গভীরতা ও ঘনত্ব নির্দেশক', caption: 'কেন্দ্রের দিকে ঘনত্ব ও উষ্ণতা ক্রমশ বৃদ্ধি পায়।' },
      ],
      labels: {
        crust: 'ভূত্বক (০–৩৫ কিমি · SiAl)',
        mantle: 'গুরুমণ্ডল (২,৯০০ কিমি)',
        outerCore: 'বহিঃ কেন্দ্রমণ্ডল (তরল)',
        innerCore: 'অন্তঃ কেন্দ্রমণ্ডল (৬,৩৭১ কিমি · কঠিন)',
        moho: 'মোহো বিযুক্তি',
        gutenberg: 'গুটেনবার্গ বিযুক্তি',
      },
    },
  },
  geo_tectonic_plates: {
    en: {
      title: 'Tectonic Plate Boundaries, Subduction & Mid-Ocean Ridge',
      subtitle: 'Divergent Magma Upwelling · Convergent Subduction Trench & Volcanic Arc',
      steps: [
        { id: 's1', title: 'Lithospheric Plates & Asthenosphere', caption: 'Rigid crustal plates float slowly above the hot, plastic mantle.' },
        { id: 's2', title: 'Divergent Boundary (Seafloor Spreading)', caption: 'Plates pull apart at a mid-ocean ridge as magma rises to form new crust.' },
        { id: 's3', title: 'Convergent Subduction & Volcanic Arc', caption: 'Dense oceanic plate subducts under continental plate, triggering volcanoes.' },
        { id: 's4', title: 'Labeled Plate Motion Vectors', caption: 'Earthquake focus zones cluster along deep subduction faults.' },
      ],
      labels: {
        divergent: 'Divergent Ridge (← →)',
        convergent: 'Convergent Trench (→ ←)',
        subduction: 'Subduction Zone',
        volcano: 'Volcanic Mountain Arc',
        magma: 'Mantle Magma Convection',
        focus: 'Earthquake Focus',
      },
    },
    as: {
      title: 'ভূ-ফলক (Tectonic Plates), অৱনমন খাত ও আগ্নেয়গিৰি',
      subtitle: 'অপসাৰী মধ্য-মহাসাগৰীয় শিৰা · অভিসাৰী অৱনমন অঞ্চল ও ভূমিকম্প কেন্দ্ৰ',
      steps: [
        { id: 's1', title: 'অশ্বমণ্ডলীয় ফলক ও এস্থেন’স্ফিয়েৰ', caption: 'কঠিন ভূ-ফলকবোৰ তলৰ অৰ্ধ-তৰল প্ৰাৱৰৰ ওপৰত অতি ধীৰে লৰচৰ কৰে।' },
        { id: 's2', title: 'অপসাৰী সীমা (মধ্য-সাগৰীয় শিৰা)', caption: 'দুটা ফলক আঁতৰি গ’লে মেগমা ওলাই নতুন মহাসাগৰীয় ভূত্বক গঢ়ে।' },
        { id: 's3', title: 'অভিসাৰী অৱনমন ও আগ্নেয়গিৰি শৃংখল', caption: 'গধুৰ সাগৰীয় ফলক তললৈ সোমাই গৈ আগ্নেয়গিৰি ও পৰ্বত সৃষ্টি কৰে।' },
        { id: 's4', title: 'ফলক গতিৰ দিক্ ও ভূমিকম্প কেন্দ্ৰ', caption: 'অৱনমন অঞ্চলত ভূমিকম্পৰ উৎপত্তিস্থল (Focus) অধিক দেখা যায়।' },
      ],
      labels: {
        divergent: 'অপসাৰী সীমা (← →)',
        convergent: 'অভিসাৰী খাত (→ ←)',
        subduction: 'অৱনমন অঞ্চল',
        volcano: 'আগ্নেয় পৰ্বতমালা',
        magma: 'মেগমা পৰিচলন সোঁত',
        focus: 'ভূমিকম্প কেন্দ্ৰ',
      },
    },
    hi: {
      title: 'विवर्तनिक प्लेट सीमाएँ, अभिसरण व मध्य-महासागरीय कटक',
      subtitle: 'अपसारी प्लेट गति · अभिसारी क्षेपण (Subduction) व ज्वालामुखी चाप',
      steps: [
        { id: 's1', title: 'स्थलमंडलीय प्लेटें व दुर्बलतामंडल', caption: 'कठोर भूपटल प्लेटें तप्त एस्थेनोस्फीयर पर धीरे-धीरे खिसकती हैं।' },
        { id: 's2', title: 'अपसारी सीमा (सागरीय नितल प्रसरण)', caption: 'प्लेटों के दूर जाने पर मैग्मा ऊपर आकर मध्य-महासागरीय कटक बनाता है।' },
        { id: 's3', title: 'अभिसारी क्षेपण व ज्वालामुखी चाप', caption: 'भारी महासागरीय प्लेट के नीचे धँसने से गर्त व ज्वालामुखी बनते हैं।' },
        { id: 's4', title: 'प्लेट गति तीर व भूकंप केंद्र', caption: 'अभिसरण पट्टी में गहरे भूकंप उद्गम केंद्र (Focus) उत्पन्न होते हैं।' },
      ],
      labels: {
        divergent: 'अपसारी कटक (← →)',
        convergent: 'अभिसारी गर्त (→ ←)',
        subduction: 'क्षेपण क्षेत्र',
        volcano: 'ज्वालामुखी पर्वत चाप',
        magma: 'मैग्मा संवहन धारा',
        focus: 'भूकंप उद्गम केंद्र',
      },
    },
    bn: {
      title: 'পাত সংস্থান (Plate Tectonics), অবনমন ও মধ্য-সাগরীয় শৈলশিরা',
      subtitle: 'অপসারী সীমানা · অভিসারী পাত অবনমন ও আগ্নেয়গিরি সৃষ্টি',
      steps: [
        { id: 's1', title: 'ভূ-ত্বকীয় পাত ও অ্যাস্থেনোস্ফিয়ার', caption: 'কঠিন পাতগুলো উত্তপ্ত গুরুমণ্ডলের উপর ধীরে ধীরে সঞ্চরণ করে।' },
        { id: 's2', title: 'অপসারী পাত সীমানা', caption: 'দুটি পাত দূরে সরে গেলে ম্যাগমা উঠে এসে নতুন ভূত্বক গড়ে।' },
        { id: 's3', title: 'অভিসারী অবনমন ও আগ্নেয়গিরি', caption: 'ভারী সামুদ্রিক পাত নিচে প্রবেশ করে খাত ও আগ্নেয়গিরি সৃষ্টি করে।' },
        { id: 's4', title: 'গতি নির্দেশক ও ভূমিকম্প কেন্দ্র', caption: 'অবনমন অঞ্চলে গভীর ভূমিকম্প কেন্দ্র অবস্থান করে।' },
      ],
      labels: {
        divergent: 'অপসারী শৈলশিরা (← →)',
        convergent: 'অভিসারী খাত (→ ←)',
        subduction: 'অবনমন অঞ্চল',
        volcano: 'আগ্নেয় শৃঙ্খল',
        magma: 'ম্যাগমা পরিচলন',
        focus: 'ভূমিকম্প কেন্দ্র',
      },
    },
  },
  geo_rock_cycle: {
    en: {
      title: 'The Rock Cycle (Igneous, Sedimentary & Metamorphic)',
      subtitle: 'Cooling → Weathering & Lithification → Heat & Pressure → Melting',
      steps: [
        { id: 's1', title: 'Primary Magma & 3 Rock Families', caption: 'Igneous rocks crystallize directly from molten magma.' },
        { id: 's2', title: 'Weathering, Erosion & Lithification', caption: 'Broken sediments compact and cement into layered Sedimentary rocks.' },
        { id: 's3', title: 'Heat & Pressure Metamorphism', caption: 'Deep burial transforms rocks into dense Metamorphic rocks without melting.' },
        { id: 's4', title: 'Complete Rock Cycle Examples', caption: 'Granite/Basalt → Sandstone/Limestone → Marble/Slate.' },
      ],
      labels: {
        magma: 'Molten Magma',
        igneous: 'Igneous (Granite / Basalt)',
        sedimentary: 'Sedimentary (Sandstone)',
        metamorphic: 'Metamorphic (Marble / Slate)',
        cool: 'Cooling',
        weather: 'Weathering & Compaction',
        heat: 'Heat & Pressure',
        melt: 'Melting',
      },
    },
    as: {
      title: 'শিল চক্ৰ (আগ্নেয়, গেদীয় আৰু ৰূপান্তৰিত শিল)',
      subtitle: 'শীতলীকৰণ → ক্ষয় ও পলস → তাপ ও চাপ → পুনৰ গলন',
      steps: [
        { id: 's1', title: 'মেগমা ও তিনি প্ৰকাৰৰ শিল', caption: 'তপত মেগমা ঠাণ্ডা হৈ প্ৰাথমিক আগ্নেয় শিল (গ্ৰেনাইট/বেছাল্ট) হয়।' },
        { id: 's2', title: 'ক্ষয়ীভৱন ও গেদীয় শিল গঠন', caption: 'চূৰ্ণ-বিচূৰ্ণ কণিকা স্তৰে স্তৰে জমা হৈ গেদীয় শিল (বালি-শিল) গঠিত হয়।' },
        { id: 's3', title: 'তাপ ও চাপত ৰূপান্তৰিত শিল', caption: 'অধিক তাপ আৰু চাপে শিলক মাৰ্বল বা শ্লেটলৈ ৰূপান্তৰ কৰে।' },
        { id: 's4', title: 'সম্পূৰ্ণ শিল চক্ৰৰ উদাহৰণ', caption: 'গভীৰ ভূ-অভ্যন্তৰত শিল পুনৰ গলি মেগমা হৈ চক্ৰ সম্পূৰ্ণ কৰে।' },
      ],
      labels: {
        magma: 'তপত মেগমা',
        igneous: 'আগ্নেয় (গ্ৰেনাইট)',
        sedimentary: 'গেদীয় (বালি-শিল)',
        metamorphic: 'ৰূপান্তৰিত (মাৰ্বল)',
        cool: 'শীতলীকৰণ',
        weather: 'ক্ষয় ও অৱক্ষেপণ',
        heat: 'তাপ ও চাপ',
        melt: 'গলন',
      },
    },
    hi: {
      title: 'शैल चक्र (आग्नेय, अवसादी व कायांतरित चट्टानें)',
      subtitle: 'शीतलन → अपक्षय व निक्षेपण → ताप व दाब → पुनः गलन',
      steps: [
        { id: 's1', title: 'मैग्मा व तीनों शैल वर्ग', caption: 'पिघले मैग्मा के ठंडा होने से प्राथमिक आग्नेय चट्टानें बनती हैं।' },
        { id: 's2', title: 'अपक्षय व अवसादी शैल निर्माण', caption: 'अवसादों के परतों में जमने व संपीडन से अवसादी शैल बनती हैं।' },
        { id: 's3', title: 'ताप व दाब से कायांतरण', caption: 'उच्च ताप-दाब से आग्नेय व अवसादी चट्टानें कायांतरित में बदलती हैं।' },
        { id: 's4', title: 'पूर्ण शैल चक्र उदाहरण', caption: 'ग्रेनाइट → बलुआ पत्थर / चूना पत्थर → संगमरमर / स्लेट।' },
      ],
      labels: {
        magma: 'तप्त मैग्मा',
        igneous: 'आग्नेय (ग्रेनाइट)',
        sedimentary: 'अवसादी (बलुआ पत्थर)',
        metamorphic: 'कायांतरित (संगमरमर)',
        cool: 'शीतलन',
        weather: 'अपक्षय व संपीडन',
        heat: 'ताप व दाब',
        melt: 'गलन',
      },
    },
    bn: {
      title: 'শিলা চক্র (আগ্নেয়, পাললিক ও রূপান্তরিত শিলা)',
      subtitle: 'শীতলীকরণ → ক্ষয় ও সঞ্চয় → তাপ ও চাপ → পুনঃ গলন',
      steps: [
        { id: 's1', title: 'ম্যাগমা ও তিন প্রকার শিলা', caption: 'উত্তপ্ত ম্যাগমা শীতল হয়ে প্রাথমিক আগ্নেয় শিলা তৈরি করে।' },
        { id: 's2', title: 'ক্ষয় ও পাললিক শিলা', caption: 'পলি স্তরে স্তরে জমে বেলেপাথর ও চুনাপাথর তৈরি হয়।' },
        { id: 's3', title: 'তাপ ও চাপে রূপান্তর', caption: 'উচ্চ তাপ ও চাপে মার্বেল বা স্লেট রূপান্তরিত শিলায় বদলায়।' },
        { id: 's4', title: 'সম্পূর্ণ শিলা চক্র', caption: 'ভূ-গর্ভে পুনরায় গলে ম্যাগমা হয়ে চক্র পূর্ণ হয়।' },
      ],
      labels: {
        magma: 'উত্তপ্ত ম্যাগমা',
        igneous: 'আগ্নেয় (গ্রানাইট)',
        sedimentary: 'পাললিক (বেলেপাথর)',
        metamorphic: 'রূপান্তরিত (মার্বেল)',
        cool: 'শীতলীকরণ',
        weather: 'ক্ষয় ও সঞ্চয়',
        heat: 'তাপ ও চাপ',
        melt: 'গলন',
      },
    },
  },
  geo_soil_profile: {
    en: {
      title: 'Soil Profile Horizons (O, A, B, C & R Bedrock)',
      subtitle: 'Humus Topsoil → Mineral Subsoil → Weathered Rock → Unweathered Bedrock',
      steps: [
        { id: 's1', title: 'Stratified Soil Horizons', caption: 'Vertical soil column shows 5 distinct layers from surface to bedrock.' },
        { id: 's2', title: 'Humus & Root Percolation Arrows', caption: 'Organic litter (O) enriches dark Topsoil (A) while water leaches minerals.' },
        { id: 's3', title: 'Subsoil Clay & Parent Rock', caption: 'Iron/clay accumulate in Horizon B above partially weathered rock (C).' },
        { id: 's4', title: 'Labeled Horizons & Assam/India Soils', caption: 'Alluvial (Brahmaputra), Black Regur, Red & Laterite soil classification.' },
      ],
      labels: {
        o: 'O · Humus & Organic Matter',
        a: 'A · Topsoil (Roots & Nutrients)',
        b: 'B · Subsoil (Clay & Minerals)',
        c: 'C · Weathered Parent Rock',
        r: 'R · Solid Bedrock',
        leach: 'Leaching ↓',
      },
    },
    as: {
      title: 'মাটিৰ প্ৰস্থচ্ছেদ বা স্তৰ (Soil Profile: O, A, B, C, R)',
      subtitle: 'হিউমাছ → উপৰিভাগৰ মাটি → উপ-মৃত্তিকা → ক্ষয়প্ৰাপ্ত শিলা → মূল আধাৰশিলা',
      steps: [
        { id: 's1', title: 'মাটিৰ পাঁচটা স্তৰৰ খণ্ডচিত্ৰ', caption: 'পৃষ্ঠৰ পৰা তললৈ মাটিৰ স্তৰবোৰ O, A, B, C আৰু R-ত ভাগ কৰা হয়।' },
        { id: 's2', title: 'হিউমাছ (O) ও উদ্ভিদৰ শিপা অঞ্চল (A)', caption: 'জৈৱিক পদাৰ্থ ও বৰষুণৰ পানীয়ে খনিজ দ্ৰব্য তললৈ নিস্ৰাৱণ (Leaching) কৰে।' },
        { id: 's3', title: 'উপ-মৃত্তিকা (B) ও মূল শিলা (C/R)', caption: 'B-স্তৰত লো ও বোকা জমা হয় আৰু তলত ভাঙি অহা মূল শিল থাকে।' },
        { id: 's4', title: 'অসম ও ভাৰতৰ মাটিৰ চিহ্নিত সূচী', caption: 'ব্ৰহ্মপুত্ৰৰ পলসুৱা, ক’লা ৰেগুৰ, ৰঙা আৰু লেটেৰাইট মাটি।' },
      ],
      labels: {
        o: 'O · হিউমাছ ও জৈৱ স্তৰ',
        a: 'A · শীৰ্ষমৃত্তিকা (উৰ্বৰ স্তৰ)',
        b: 'B · উপ-মৃত্তিকা (খনিজ ও বোকা)',
        c: 'C · ক্ষয়প্ৰাপ্ত আদিম শিল',
        r: 'R · অখণ্ড আধাৰশিলা',
        leach: 'নিস্ৰাৱণ ↓',
      },
    },
    hi: {
      title: 'मृदा परिच्छेदिका (Soil Profile: O, A, B, C व R संस्तर)',
      subtitle: 'ह्यूमस → ऊपरी मृदा → उप-मृदा → अपक्षयित चट्टान → आधार शैल',
      steps: [
        { id: 's1', title: 'मृदा के पाँच संस्तर स्तंभ', caption: 'ऊपरी सतह से आधार चट्टान तक मृदा पांच मुख्य स्तरों में बँटी है।' },
        { id: 's2', title: 'ह्यूमस व जड़ निक्षालन तीर', caption: 'जैविक पदार्थ (O) ऊपरी मिट्टी (A) को उपजाऊ बनाते हैं।' },
        { id: 's3', title: 'खनिज संचयन (B) व अपक्षयित शैल (C)', caption: 'नीचे रिसते खनिज व चिकनी मिट्टी B-संस्तर में एकत्र होते हैं।' },
        { id: 's4', title: 'भारत के प्रमुख मृदा प्रकार लेबल', caption: 'जलोढ़, काली रेगुर, लाल और लैटेराइट मृदा का महत्व।' },
      ],
      labels: {
        o: 'O · ह्यूमस (जैविक परत)',
        a: 'A · ऊपरी मृदा (जड़ क्षेत्र)',
        b: 'B · उप-मृदा (चिकनी व खनिज)',
        c: 'C · अपक्षयित पैतृक शैल',
        r: 'R · ठोस आधार चट्टान',
        leach: 'निक्षालन ↓',
      },
    },
    bn: {
      title: 'মৃত্তিকা পরিলেখ (Soil Profile: O, A, B, C ও R স্তর)',
      subtitle: 'হিউমাস → শীর্ষ মৃত্তিকা → উপ-মৃত্তিকা → বিচূর্ণ শিলা → আদি শিলা',
      steps: [
        { id: 's1', title: 'মৃত্তিকার উল্লম্ব স্তরবিন্যাস', caption: 'ভূপৃষ্ঠ থেকে নিচে মাটির ৫টি প্রধান স্তর দেখা যায়।' },
        { id: 's2', title: 'হিউমাস ও মূল অঞ্চল', caption: 'জৈব পদার্থ ও বৃষ্টির জলে খনিজ পদার্থ নিচে চুঁইয়ে নামে।' },
        { id: 's3', title: 'উপ-মৃত্তিকা ও পিতৃশিলা', caption: 'B স্তরে কাদা ও খনিজ জমে এবং নিচে আদি শিলা থাকে।' },
        { id: 's4', title: 'স্তর পরিচিতি ও মৃত্তিকার শ্রেণি', caption: 'পলি, কৃষ্ণ রেগুর, লোহিত ও ল্যাটেরাইট মৃত্তিকা।' },
      ],
      labels: {
        o: 'O · হিউমাস ও জৈব স্তর',
        a: 'A · শীর্ষ মৃত্তিকা (উর্বর)',
        b: 'B · উপ-মৃত্তিকা (কাদা ও খনিজ)',
        c: 'C · বিচূর্ণ পিতৃশিলা',
        r: 'R · অক্ষত আদি শিলা',
        leach: 'ধৌত প্রক্রিয়া ↓',
      },
    },
  },
  geo_climate_monsoon: {
    en: {
      title: 'Monsoon Orographic Rainfall & Wind Circulation',
      subtitle: 'Moist Ocean Air Lift → Condensation Clouds → Windward Rain & Leeward Rain-Shadow',
      steps: [
        { id: 's1', title: 'Ocean Basin & Mountain Barrier', caption: 'Warm moist SW Monsoon winds blow from Bay of Bengal / Arabian Sea.' },
        { id: 's2', title: 'Orographic Uplift & Condensation', caption: 'Air forced upward cools adiabatically and forms dense rain clouds.' },
        { id: 's3', title: 'Windward Heavy Rain & Rain-Shadow', caption: 'Windward slopes (Meghalaya/Western Ghats) get heavy rain; leeward side stays dry.' },
        { id: 's4', title: 'Circulation & Rainfall Labels', caption: 'Descending dry air warms up on the leeward rain-shadow plateau.' },
      ],
      labels: {
        ocean: 'Warm Sea / Bay Moisture',
        monsoon: 'Moist Monsoon Wind →',
        lift: 'Orographic Lift ↑',
        clouds: 'Cooling & Condensation',
        windward: 'Windward: Heavy Rain',
        leeward: 'Leeward: Rain-Shadow (Dry)',
      },
    },
    as: {
      title: 'মৌচুমী শৈলোৎক্ষেপ বৰষুণ আৰু বায়ু প্ৰবাহ চক্ৰ',
      subtitle: 'সাগৰীয় জলীয় বাষ্প → পৰ্বতত উৰ্ধ্বগমন → অনুবাত ঢালত প্ৰৱল বৰষুণ ও বৃষ্টিক্ষায়া',
      steps: [
        { id: 's1', title: 'সাগৰীয় উষ্ণ জলীয় বায়ু ও পৰ্বত', caption: 'বংগোপসাগৰৰ পৰা দক্ষিণ-পশ্চিম মৌচুমী বতাহ স্থলভাগলৈ আহে।' },
        { id: 's2', title: 'শৈলোৎক্ষেপ উৰ্ধ্বগমন ও ঘনীভৱন', caption: 'মেঘালয়-হিমালয়ৰ গাত খুন্দা খাই বায়ু ওপৰলৈ উঠি ডাৱৰ হয়।' },
        { id: 's3', title: 'প্ৰৱল বৰষুণ ও বৃষ্টিক্ষায়া অঞ্চল', caption: 'প্ৰতিবাত ঢালত (মৌচিনৰাম/চেৰাপুঞ্জী) প্ৰৱল বৰষুণ আৰু আনফালে শুকান।' },
        { id: 's4', title: 'সম্পূৰ্ণ জলবায়ু ও বতাহৰ দিক্', caption: 'অনুবাত ঢালত বায়ু তললৈ নামি উষ্ণ ও শুষ্ক বৃষ্টিক্ষায়া সৃষ্টি কৰে।' },
      ],
      labels: {
        ocean: 'উষ্ণ সাগৰ / বংগোপসাগৰ',
        monsoon: 'আৰ্দ্ৰ মৌচুমী বতাহ →',
        lift: 'উৰ্ধ্বগমন ↑',
        clouds: 'শীতলীকৰণ ও ডাৱৰ',
        windward: 'প্ৰতিবাত ঢাল: প্ৰৱল বৰষুণ',
        leeward: 'অনুবাত: বৃষ্টিক্ষায়া (শুকান)',
      },
    },
    hi: {
      title: 'मानसून पर्वतीय वर्षा एवं वायु परिसंचरण',
      subtitle: 'समुद्री आर्द्र पवन → पर्वतीय आरोहण व संघनन → पवनमुखी वर्षा व वृष्टि-छाया क्षेत्र',
      steps: [
        { id: 's1', title: 'समुद्री आर्द्र पवन व पर्वत अवरोध', caption: 'बंगाल की खाड़ी व अरब सागर से नम दक्षिण-पश्चिम मानसून पवनें आती हैं।' },
        { id: 's2', title: 'पर्वतीय आरोहण व बादल निर्माण', caption: 'पर्वत ढाल से ऊपर उठती वायु ठंडी होकर सघन वर्षा मेघ बनाती है।' },
        { id: 's3', title: 'पवनमुखी भारी वर्षा व वृष्टि-छाया', caption: 'मेघालय व पश्चिमी घाट के पवनमुखी ढाल पर भारी वर्षा होती है।' },
        { id: 's4', title: 'पूर्ण पवन व वर्षा चक्र लेबल', caption: 'पवनविमुखी ढाल पर नीचे उतरती शुष्क हवा वृष्टि-छाया बनाती है।' },
      ],
      labels: {
        ocean: 'उष्ण सागर आर्द्रता',
        monsoon: 'नम मानसून पवन →',
        lift: 'पर्वतीय आरोहण ↑',
        clouds: 'संघनन मेघ',
        windward: 'पवनमुखी: भारी वर्षा',
        leeward: 'पवनविमुखी: वृष्टि-छाया (शुष्क)',
      },
    },
    bn: {
      title: 'মৌসুমি শৈলোৎক্ষেপ বৃষ্টিপাত ও বায়ু প্রবাহ',
      subtitle: 'সাগরীয় জলীয় বাষ্প → পর্বতে আরোহণ ও ঘনীভবন → প্রতিবাত বৃষ্টি ও বৃষ্টিচ্ছায় অঞ্চল',
      steps: [
        { id: 's1', title: 'আর্দ্র মৌসুমি বায়ু ও পর্বত প্রাচীর', caption: 'বঙ্গোপসাগর থেকে উষ্ণ আর্দ্র বায়ু স্থলভাগের দিকে প্রবাহিত হয়।' },
        { id: 's2', title: 'শৈলোৎক্ষেপ আরোহণ ও মেঘ সৃষ্টি', caption: 'পর্বতের গায়ে বাধা পেয়ে বায়ু উপরে উঠে ঘনীভূত হয়ে মেঘ গড়ে।' },
        { id: 's3', title: 'প্রতিবাত ঢালে প্রবল বৃষ্টি ও বৃষ্টিচ্ছায়', caption: 'প্রতিবাত ঢালে প্রবল বৃষ্টি হয় এবং অনুবাত ঢাল শুষ্ক থাকে।' },
        { id: 's4', title: 'সম্পূর্ণ বায়ু সঞ্চালন নির্দেশক', caption: 'নিচে নামা শুষ্ক বায়ু বৃষ্টিচ্ছায় অঞ্চল তৈরি করে।' },
      ],
      labels: {
        ocean: 'বঙ্গোপসাগর জলীয় বাষ্প',
        monsoon: 'আর্দ্র মৌসুমি বায়ু →',
        lift: 'উর্ধ্বমুখী বায়ু ↑',
        clouds: 'শীতলীকরণ ও মেঘ',
        windward: 'প্রতিবাত ঢাল: প্রবল বৃষ্টি',
        leeward: 'অনুবাত: বৃষ্টিচ্ছায় (শুষ্ক)',
      },
    },
  },
  geo_assam_india_map: {
    en: {
      title: 'Schematic Map: Assam Physiography, Brahmaputra & Resources',
      subtitle: 'Himalayan Foothills · Brahmaputra Valley · Majuli · Kaziranga · Digboi Oil & Coal Belts',
      steps: [
        { id: 's1', title: 'Map Grid, Compass & Himalayan Arc', caption: 'North-East valley bounded by Eastern Himalayas, Patkai Hills & Meghalaya Plateau.' },
        { id: 's2', title: 'Brahmaputra & Barak Drainage Network', caption: 'Brahmaputra flows East-to-West joined by Subansiri, Manas & Kopili tributaries.' },
        { id: 's3', title: 'Key Island, Wetland & Mineral Nodes', caption: 'Locate Majuli river island, Kaziranga plains, and Upper Assam Digboi oil/coal belt.' },
        { id: 's4', title: 'Regional Zones & Exam Map Legend', caption: 'Upper Assam Basin, Lower Assam Plains, Karbi/NC Hills & Barak Valley.' },
      ],
      labels: {
        himalaya: 'Eastern Himalayas (N)',
        brahmaputra: 'Brahmaputra River →',
        majuli: 'Majuli Island',
        kaziranga: 'Kaziranga Floodplain',
        digboi: 'Digboi Oil & Margherita Coal',
        guwahati: 'Guwahati / Lower Assam',
        plateau: 'Karbi & Shillong Plateau',
        barak: 'Barak Valley (S)',
      },
    },
    as: {
      title: 'অসমৰ মানচিত্ৰ আৰ্হি: ভূ-প্ৰকৃতি, ব্ৰহ্মপুত্ৰ ও খনিজ সম্পদ',
      subtitle: 'হিমালয় পাদদেশ · ব্ৰহ্মপুত্ৰ উপত্যকা · মাজুলী · কাজিৰঙা · ডিগবৈ তৈল ও কয়লা অঞ্চল',
      steps: [
        { id: 's1', title: 'মানচিত্ৰ গ্ৰিড, দিক্ ও হিমালয় সীমা', caption: 'উত্তৰে পূব হিমালয়, পূবে পাটকাই আৰু দক্ষিণে মেঘালয় মালভূমি।' },
        { id: 's2', title: 'ব্ৰহ্মপুত্ৰ ও বৰাক নদী প্ৰণালী', caption: 'ব্ৰহ্মপুত্ৰ পূবৰ পৰা পশ্চিমলৈ সোৱণশিৰি, মানস ও কপিলী লগত লৈ বয়।' },
        { id: 's3', title: 'মাজুলী, কাজিৰঙা ও তৈল-কয়লা ক্ষেত্ৰ', caption: 'উজনি অসমৰ ডিগবৈ তৈল, মাৰ্ঘেৰিটা কয়লা, মাজুলী আৰু কাজিৰঙা চিহ্নিত।' },
        { id: 's4', title: 'ভৌগোলিক অঞ্চল ও মানচিত্ৰ সূচী', caption: 'উজনি অসম, নামনি অসম, কাৰ্বি পাহাৰ ও বৰাক উপত্যকা।' },
      ],
      labels: {
        himalaya: 'পূব হিমালয় (উ)',
        brahmaputra: 'ব্ৰহ্মপুত্ৰ নদ →',
        majuli: 'মাজুলী নদীদ্বীপ',
        kaziranga: 'কাজিৰঙা',
        digboi: 'ডিগবৈ তৈল ও মাৰ্ঘেৰিটা কয়লা',
        guwahati: 'গুৱাহাটী / নামনি অসম',
        plateau: 'কাৰ্বি ও মেঘালয় মালভূমি',
        barak: 'বৰাক উপত্যকা (দ)',
      },
    },
    hi: {
      title: 'असम व उत्तर-पूर्व योजनाबद्ध मानचित्र: नदियाँ व संसाधन',
      subtitle: 'पूर्वी हिमालय · ब्रह्मपुत्र घाटी · माजुली · काजीरंगा · डिगबोई तेल एवं कोयला क्षेत्र',
      steps: [
        { id: 's1', title: 'मानचित्र ग्रिड, दिशा सूचक व हिमालय', caption: 'उत्तर में पूर्वी हिमालय, पूर्व में पटकाई और दक्षिण में मेघालय पठार।' },
        { id: 's2', title: 'ब्रह्मपुत्र व बराक अपवाह तंत्र', caption: 'सुबनसिरी, मानस व कोपिली सहायक नदियाँ ब्रह्मपुत्र में मिलती हैं।' },
        { id: 's3', title: 'माजुली द्वीप, काजीरंगा व खनिज पट्टी', caption: 'ऊपरी असम में डिगबोई तेल, माकुम कोयला व काजीरंगा आर्द्रभूमि।' },
        { id: 's4', title: 'प्रमुख क्षेत्रीय संभाग व मानचित्र कुंजी', caption: 'ऊपरी असम, निचला असम, कार्बी पहाड़ियाँ और बराक घाटी।' },
      ],
      labels: {
        himalaya: 'पूर्वी हिमालय (उ)',
        brahmaputra: 'ब्रह्मपुत्र नदी →',
        majuli: 'माजुली नदी द्वीप',
        kaziranga: 'काजीरंगा राष्ट्रीय उद्यान',
        digboi: 'डिगबोई तेल व कोयला पट्टी',
        guwahati: 'गुवाहाटी / निचला असम',
        plateau: 'कार्बी व शिलॉन्ग पठार',
        barak: 'बराक घाटी (द)',
      },
    },
    bn: {
      title: 'অসম ও উত্তর-পূর্ব মানচিত্র বিন্যাস: নদী ও খনিজ সম্পদ',
      subtitle: 'পূর্ব হিমালয় · ব্রহ্মপুত্র উপত্যকা · মাজুলী · কাজিরাঙা · ডিগবয় তৈল ও কয়লা',
      steps: [
        { id: 's1', title: 'মানচিত্র গ্রিড, দিক নির্দেশ ও হিমালয়', caption: 'উত্তরে পূর্ব হিমালয় এবং দক্ষিণে মেঘালয় ও কার্বি মালভূমি।' },
        { id: 's2', title: 'ব্রহ্মপুত্র ও বরাক নদী প্রণালী', caption: 'সুবনসিঁড়ি, মানস ও কপিলী উপনদী ব্রহ্মপুত্রে মিলিত হয়েছে।' },
        { id: 's3', title: 'মাজুলী দ্বীপ, কাজিরাঙা ও তৈল-কয়লা অঞ্চল', caption: 'উজনি অসমের ডিগবয় তৈলক্ষেত্র ও মাকুম কয়লাখনি চিহ্নিত।' },
        { id: 's4', title: 'ভৌগোলিক অঞ্চল ও মানচিত্র সূচী', caption: 'উজনি অসম, নামনি অসম, কার্বি পাহাড় ও বরাক উপত্যকা।' },
      ],
      labels: {
        himalaya: 'পূর্ব হিমালয় (উ)',
        brahmaputra: 'ব্রহ্মপুত্র নদ →',
        majuli: 'মাজুলী দ্বীপ',
        kaziranga: 'কাজিরাঙা',
        digboi: 'ডিগবয় তৈল ও কয়লা',
        guwahati: 'গুয়াহাটি / নামনি অসম',
        plateau: 'কার্বি ও শিলং মালভূমি',
        barak: 'বরাক উপত্যকা (দ)',
      },
    },
  },
  geo_resource_chart: {
    en: {
      title: 'Resource Distribution & Conservation Comparison',
      subtitle: 'Chapter Breakdown of Land, Water, Energy, Soil & Crop Zones',
      steps: [
        { id: 's1', title: 'Comparison Coordinate Axes', caption: 'Standardized 0–100% scale comparing key geographical resource categories.' },
        { id: 's2', title: 'Primary Distribution Bars', caption: 'Visualizes relative share across arable plains, forest cover, water & minerals.' },
        { id: 's3', title: 'Sustainability Threshold Benchmark', caption: 'Highlights ecological balance target (e.g., 33% forest cover norm).' },
        { id: 's4', title: 'Key Exam Values & Legend', caption: 'Renewable vs Non-Renewable conservation priorities.' },
      ],
      labels: {
        axisTitle: 'Relative Share / Importance (%)',
        targetLine: 'Ecological Target (33%)',
      },
      comparisonBars: [
        { label: 'Agricultural & Alluvial Land', value: 82, unitLabel: 'High Yield', tone: 'emerald' },
        { label: 'River & Monsoon Water Potential', value: 76, unitLabel: 'Renewable', tone: 'teal' },
        { label: 'Forest & Biodiversity Cover', value: 58, unitLabel: 'Conservation', tone: 'blue' },
        { label: 'Mineral & Coal/Oil Reserves', value: 44, unitLabel: 'Non-Renewable', tone: 'amber' },
      ],
    },
    as: {
      title: 'সংসাধন বিতৰণ, পৰিৱেশ ও সংৰক্ষণ তুলনা চিত্ৰ',
      subtitle: 'ভূমি, জল, বন, কৃষি ও খনিজ সম্পদৰ তুলনামূলক স্তম্ভ লেখ',
      steps: [
        { id: 's1', title: 'তুলনামূলক অক্ষৰেখা', caption: '০–১০০% স্কেলত মুখ্য ভৌগোলিক সংসাধনৰ স্তৰ।' },
        { id: 's2', title: 'সংসাধন বিতৰণ স্তম্ভ', caption: 'কৃষি ভূমি, নদ-নদী জল, অৰণ্য আৰু খনিজ ভঁৰালৰ অনুপাত।' },
        { id: 's3', title: 'পৰিৱেশ ভাৰসাম্য সীমা', caption: 'ভাৰতৰ বন নীতি অনুসৰি ৩৩% বনাঞ্চল সংৰক্ষণ লক্ষ্য।' },
        { id: 's4', title: 'মুখ্য পৰীক্ষা তথ্য ও সূচী', caption: 'নৱীকৰণযোগ্য বনাম অনৱীকৰণযোগ্য সম্পদৰ সংৰক্ষণ।' },
      ],
      labels: {
        axisTitle: 'আপেক্ষিক গুৰুত্ব / অংশ (%)',
        targetLine: 'পৰিৱেশ লক্ষ্য (৩৩%)',
      },
      comparisonBars: [
        { label: 'কৃষি ও পলসুৱা সমভূমি', value: 82, unitLabel: 'উচ্চ উৎপাদন', tone: 'emerald' },
        { label: 'নদী ও মৌচুমী জলসম্পদ', value: 76, unitLabel: 'নৱীকৰণযোগ্য', tone: 'teal' },
        { label: 'অৰণ্য ও জৈৱবৈচিত্ৰ্য', value: 58, unitLabel: 'সংৰক্ষণ', tone: 'blue' },
        { label: 'খনিজ, কয়লা ও তৈল ভঁৰাল', value: 44, unitLabel: 'অনৱীকৰণযোগ্য', tone: 'amber' },
      ],
    },
    hi: {
      title: 'संसाधन वितरण एवं पर्यावरण संरक्षण तुलना चार्ट',
      subtitle: 'भूमि, जल, वन, कृषि व खनिज संसाधनों का तुलनात्मक ग्राफ',
      steps: [
        { id: 's1', title: 'तुलनात्मक अक्ष व पैमाना', caption: '0–100% पैमाने पर प्रमुख भौगोलिक संसाधन वर्ग।' },
        { id: 's2', title: 'संसाधन वितरण दंड-आरेख', caption: 'कृषि भूमि, जल, वन आवरण और खनिज भंडार का सापेक्ष अनुपात।' },
        { id: 's3', title: 'पारिस्थितिक संतुलन सीमा', caption: 'राष्ट्रीय वन नीति का 33% हरित आवरण मानक।' },
        { id: 's4', title: 'परीक्षा सारांश व संकेत', caption: 'नवीकरणीय बनाम अनवीकरणीय संसाधन संरक्षण।' },
      ],
      labels: {
        axisTitle: 'सापेक्ष महत्व / प्रतिशत (%)',
        targetLine: 'पर्यावरण मानक (33%)',
      },
      comparisonBars: [
        { label: 'कृषि व जलोढ़ मैदान', value: 82, unitLabel: 'उच्च उत्पादकता', tone: 'emerald' },
        { label: 'नदी व मानसून जल संसाधन', value: 76, unitLabel: 'नवीकरणीय', tone: 'teal' },
        { label: 'वन व जैव विविधता', value: 58, unitLabel: 'संरक्षण', tone: 'blue' },
        { label: 'खनिज, कोयला व तेल भंडार', value: 44, unitLabel: 'अनवीकरणीय', tone: 'amber' },
      ],
    },
    bn: {
      title: 'সম্পদ বণ্টন ও পরিবেশ সংরক্ষণ তুলনামূলক লেখচিত্র',
      subtitle: 'ভূমি, জল, অরণ্য, কৃষি ও খনিজ সম্পদের তুলনা',
      steps: [
        { id: 's1', title: 'তুলনামূলক অক্ষ ও স্কেল', caption: '০–১০০% স্কেলে প্রধান ভৌগোলিক সম্পদের শ্রেণিবিন্যাস।' },
        { id: 's2', title: 'সম্পদ বণ্টন স্তম্ভ', caption: 'কৃষি জমি, নদী জলসম্পদ, বনভূমি ও খনিজ সঞ্চয়ের অনুপাত।' },
        { id: 's3', title: 'পরিবেশগত ভারসাম্য সীমা', caption: 'আদর্শ ৩৩% বনভূমি সংরক্ষণের মানদণ্ড।' },
        { id: 's4', title: 'পরীক্ষা উপযোগী তথ্য ও সূচী', caption: 'নবীকরণযোগ্য বনাম অনবীকরণযোগ্য সম্পদ সংরক্ষণ।' },
      ],
      labels: {
        axisTitle: 'আপেক্ষিক গুরুত্ব (%)',
        targetLine: 'পরিবেশ লক্ষ্য (৩৩%)',
      },
      comparisonBars: [
        { label: 'কৃষি ও পলি সমভূমি', value: 82, unitLabel: 'উচ্চ ফলন', tone: 'emerald' },
        { label: 'নদী ও মৌসুমি জলসম্পদ', value: 76, unitLabel: 'নবীকরণযোগ্য', tone: 'teal' },
        { label: 'অরণ্য ও জীববৈচিত্র্য', value: 58, unitLabel: 'সংরক্ষণ', tone: 'blue' },
        { label: 'খনিজ, কয়লা ও খনিজ তেল', value: 44, unitLabel: 'অনবীকরণযোগ্য', tone: 'amber' },
      ],
    },
  },
  math_coordinate_geometry: {
    en: {
      title: 'Coordinate Geometry, Function Curve & Slope Triangle',
      subtitle: 'Cartesian Plane (X, Y) · Curve f(x) · Vertex & Gradient Rise/Run',
      steps: [
        { id: 's1', title: 'Cartesian X–Y Axes & Origin (0,0)', caption: 'Plot perpendicular axes and grid intervals cleanly.' },
        { id: 's2', title: 'Function Curve f(x)', caption: 'Trace smooth parabolic/algebraic curve passing through vertex.' },
        { id: 's3', title: 'Slope Triangle (Δy / Δx)', caption: 'Mark right-angled gradient triangle along tangent segment.' },
        { id: 's4', title: 'Roots, Intercepts & Labels', caption: 'Verify intercepts, vertex coordinates and theorem check.' },
      ],
      labels: { xAxis: 'X-Axis', yAxis: 'Y-Axis', curve: 'y = f(x)', slope: 'Slope = Δy/Δx', origin: 'O (0,0)' },
    },
    as: {
      title: 'স্থানাংক জ্যামিতি, লেখচিত্ৰ আৰু নতি (Slope) ত্ৰিভুজ',
      subtitle: 'কাৰ্টেছিয়ান সমতল (X, Y) · বক্ৰৰেখা f(x) · শীৰ্ষবিন্দু ও ঢাল (Δy/Δx)',
      steps: [
        { id: 's1', title: 'X–Y অক্ষ ও মূলবিন্দু O(0,0)', caption: 'সমান দূৰত্বত লম্ব অক্ষ দুটা অংকন কৰা।' },
        { id: 's2', title: 'ফলন বক্ৰৰেখা y = f(x)', caption: 'বিন্দুবোৰ সংযোগ কৰি মসৃণ বক্ৰৰেখা অংকন।' },
        { id: 's3', title: 'নতি ত্ৰিভুজ (Δy / Δx)', caption: 'স্পৰ্শকৰ ঢাল দেখুৱাবলৈ সমকোণী ত্ৰিভুজ আঁকা।' },
        { id: 's4', title: 'মূল, ছেদবিন্দু ও সূচী', caption: 'শীৰ্ষবিন্দু ও স্থানাংকবোৰ স্পষ্টকৈ চিহ্নিত কৰা।' },
      ],
      labels: { xAxis: 'X-অক্ষ', yAxis: 'Y-অক্ষ', curve: 'y = f(x)', slope: 'ঢাল = Δy/Δx', origin: 'O (0,0)' },
    },
    hi: {
      title: 'निर्देशांक ज्यामिति, वक्र f(x) व प्रवणता त्रिभुज',
      subtitle: 'कार्तीय तल (X, Y) · परवलय/वक्र · ढाल (Δy/Δx)',
      steps: [
        { id: 's1', title: 'X–Y अक्ष व मूलबिंदु O(0,0)', caption: 'लंबवत अक्ष और ग्रिड अंकन।' },
        { id: 's2', title: 'फलन वक्र y = f(x)', caption: 'बिंदुओं से गुजरता वक्र खींचें।' },
        { id: 's3', title: 'प्रवणता (Slope = Δy/Δx)', caption: 'स्पर्शरेखा के साथ समकोण त्रिभुज।' },
        { id: 's4', title: 'शीर्ष व अंतःखंड लेबल', caption: 'मूल व निर्देशांक की पुष्टि।' },
      ],
      labels: { xAxis: 'X-अक्ष', yAxis: 'Y-अक्ष', curve: 'y = f(x)', slope: 'ढाल = Δy/Δx', origin: 'O (0,0)' },
    },
    bn: {
      title: 'স্থানাঙ্ক জ্যামিতি, বক্ররেখা f(x) ও নতি ত্রিভুজ',
      subtitle: 'কার্তেসীয় তল (X, Y) · লেখচিত্র · নতি (Δy/Δx)',
      steps: [
        { id: 's1', title: 'X–Y অক্ষ ও মূলবিন্দু O(0,0)', caption: 'লম্ব অক্ষ ও গ্রিড অঙ্কন।' },
        { id: 's2', title: 'অপেক্ষক লেখচিত্র y = f(x)', caption: 'শীর্ষবিন্দু ও বিন্দু সংযোগকারী বক্ররেখা।' },
        { id: 's3', title: 'নতি ত্রিভুজ (Δy / Δx)', caption: 'স্পর্শকের ঢাল প্রদর্শন।' },
        { id: 's4', title: 'ছেদবিন্দু ও স্থানাঙ্ক', caption: 'পরীক্ষার জন্য স্পষ্ট লেবেল।' },
      ],
      labels: { xAxis: 'X-অক্ষ', yAxis: 'Y-অক্ষ', curve: 'y = f(x)', slope: 'নতি = Δy/Δx', origin: 'O (0,0)' },
    },
  },
  physics_optics_mechanics: {
    en: {
      title: 'Optics Ray Diagram & Mechanics Vector Resolution',
      subtitle: 'Principal Axis · Focus (F) & Centre (2F/C) · Incident & Refracted Rays',
      steps: [
        { id: 's1', title: 'Principal Axis & Optical Lens', caption: 'Draw straight optical axis with Focus F and 2F equidistant marks.' },
        { id: 's2', title: 'Parallel & Optical-Centre Rays', caption: 'Parallel ray bends through Focus F; centre ray passes undeviated.' },
        { id: 's3', title: 'Real Inverted Image Formation', caption: 'Intersection beyond 2F forms real, inverted image.' },
        { id: 's4', title: 'Formula & Sign Convention Labels', caption: 'Apply 1/f = 1/v − 1/u with directional arrow signs.' },
      ],
      labels: { axis: 'Principal Axis', lens: 'Convex Lens', obj: 'Object (AB)', img: 'Image (A′B′)', f: 'F', f2: '2F' },
    },
    as: {
      title: 'আলোকবিজ্ঞান ৰশ্মি চিত্ৰ ও বল ভেক্টৰ (Optics & Vectors)',
      subtitle: 'প্ৰধান অক্ষ · ফ’কাছ (F) ও বক্ৰতা কেন্দ্ৰ (2F) · প্ৰতিসাৰিত ৰশ্মি',
      steps: [
        { id: 's1', title: 'প্ৰধান অক্ষ ও উত্তল লেন্‌ছ', caption: 'সমান দূৰত্বত F ও 2F বিন্দু চিহ্নিত কৰা।' },
        { id: 's2', title: 'আপতিত ও প্ৰতিসাৰিত ৰশ্মি', caption: 'সমান্তৰাল ৰশ্মি F-ৰ মাজেৰে যায়।' },
        { id: 's3', title: 'সৎ ও ওলোটা প্ৰতিবিম্ব গঠন', caption: '2F-ৰ বাহিৰত ৰশ্মি মিলিত হৈ প্ৰতিবিম্ব গঢ়ে।' },
        { id: 's4', title: 'লেন্‌ছ সূত্ৰ ও চিহ্ন সূচী', caption: '1/f = 1/v − 1/u সূত্ৰ আৰু ৰশ্মিৰ কাঁড়।' },
      ],
      labels: { axis: 'প্ৰধান অক্ষ', lens: 'উত্তল লেন্‌ছ', obj: 'বস্তু (AB)', img: 'প্ৰতিবিম্ব (A′B′)', f: 'F', f2: '2F' },
    },
    hi: {
      title: 'प्रकाशिकी किरण आरेख व बल सदिश चित्र',
      subtitle: 'मुख्य अक्ष · फोकस (F) व 2F · आपतित व अपवर्तित किरणें',
      steps: [
        { id: 's1', title: 'मुख्य अक्ष व उत्तल लेंस', caption: 'बराबर दूरी पर F और 2F चिह्नित करें।' },
        { id: 's2', title: 'आपतित व अपवर्तित किरणें', caption: 'समानांतर किरण फोकस F से गुजरती है।' },
        { id: 's3', title: 'वास्तविक उल्टा प्रतिबिंब', caption: 'किरणों के कटान बिंदु पर प्रतिबिंब बनता है।' },
        { id: 's4', title: 'लेंस सूत्र व चिह्न परिपाटी', caption: '1/f = 1/v − 1/u सूत्र सहित लेबल।' },
      ],
      labels: { axis: 'मुख्य अक्ष', lens: 'उत्तल लेंस', obj: 'बिंब (AB)', img: 'प्रतिबिंब (A′B′)', f: 'F', f2: '2F' },
    },
    bn: {
      title: 'আলোকবিজ্ঞান রশ্মি চিত্র ও বল ভেক্টর',
      subtitle: 'প্রধান অক্ষ · ফোকাস (F) ও 2F · প্রতিসৃত রশ্মি ও প্রতিবিম্ব',
      steps: [
        { id: 's1', title: 'প্রধান অক্ষ ও উত্তল লেন্স', caption: 'সমান দূরত্বে F ও 2F স্থাপন।' },
        { id: 's2', title: 'আপতিত ও প্রতিসৃত রশ্মি', caption: 'সমান্তরাল রশ্মি F বিন্দু দিয়ে যায়।' },
        { id: 's3', title: 'সদ ও অবশীর্ষ প্রতিবিম্ব', caption: 'রশ্মির মিলনে প্রকৃত প্রতিবিম্ব গঠন।' },
        { id: 's4', title: 'লেন্সের সূত্র ও দিক নির্দেশ', caption: '1/f = 1/v − 1/u সমীকরণ।' },
      ],
      labels: { axis: 'প্রধান অক্ষ', lens: 'উত্তল লেন্স', obj: 'বস্তু (AB)', img: 'প্রতিবিম্ব (A′B′)', f: 'F', f2: '2F' },
    },
  },
  chemistry_atomic_reaction: {
    en: {
      title: 'Atomic Orbital Shells & Activation Energy Profile',
      subtitle: 'Nucleus (p⁺, n⁰) · K/L/M Electron Shells · Reactants → Transition State → Products',
      steps: [
        { id: 's1', title: 'Central Nucleus & Shell Orbits', caption: 'Draw positively charged nucleus surrounded by concentric K, L, M shells.' },
        { id: 's2', title: 'Valence Electrons & Reaction Path', caption: 'Outer valence electrons govern bonding and reaction coordinate.' },
        { id: 's3', title: 'Activation Energy Barrier (Ea)', caption: 'Plot reactants overcoming activation hill to form stable products.' },
        { id: 's4', title: 'Complete Enthalpy & Shell Labels', caption: 'Check ΔH enthalpy change and octet configuration.' },
      ],
      labels: { nucleus: 'Nucleus (p⁺, n⁰)', shells: 'K / L Shells', ea: 'Activation Energy (Ea)', react: 'Reactants', prod: 'Products (ΔH)' },
    },
    as: {
      title: 'পৰমাণু কক্ষপথ (K/L) আৰু বিক্ৰিয়া সক্ৰিয়ণ শক্তি চিত্ৰ',
      subtitle: 'নিউক্লিয়াছ (p⁺, n⁰) · ইলেক্ট্ৰন কক্ষপথ · বিক্ৰিয়ক → উৎপাদ',
      steps: [
        { id: 's1', title: 'পৰমাণু নিউক্লিয়াছ ও কক্ষপথ', caption: 'কেন্দ্ৰত ধনাত্মক নিউক্লিয়াছ আৰু চাৰিওফালে K, L কক্ষপথ।' },
        { id: 's2', title: 'যোজ্যতা ইলেক্ট্ৰন ও বন্ধন', caption: 'বহিৰতম কক্ষৰ ইলেক্ট্ৰনে ৰাসায়নিক বিক্ৰিয়াত ভাগ লয়।' },
        { id: 's3', title: 'সক্ৰিয়ণ শক্তি (Ea) শীৰ্ষবিন্দু', caption: 'বিক্ৰিয়কবোৰে Ea শক্তি অতিক্ৰম কৰি স্থিৰ উৎপাদ গঠন কৰে।' },
        { id: 's4', title: 'শক্তি পৰিৱৰ্তন (ΔH) সূচী', caption: 'তাপবৰ্জী বা তাপগ্ৰাহী বিক্ৰিয়াৰ সম্পূৰ্ণ লেখ।' },
      ],
      labels: { nucleus: 'নিউক্লিয়াছ (p⁺, n⁰)', shells: 'K / L কক্ষপথ', ea: 'সক্ৰিয়ণ শক্তি (Ea)', react: 'বিক্ৰিয়ক', prod: 'উৎপাদ (ΔH)' },
    },
    hi: {
      title: 'परमाणु कक्ष (K/L) व सक्रियण ऊर्जा आरेख',
      subtitle: 'नाभिक (p⁺, n⁰) · इलेक्ट्रॉन कोश · अभिकारक → उत्पाद (ΔH)',
      steps: [
        { id: 's1', title: 'केंद्रीय नाभिक व K, L कोश', caption: 'धनावेशित नाभिक के चारों ओर इलेक्ट्रॉन कक्षाएँ बनाएँ।' },
        { id: 's2', title: 'संयोजकता इलेक्ट्रॉन व बंध', caption: 'बाहरी कक्ष के इलेक्ट्रॉन रासायनिक आबंध बनाते हैं।' },
        { id: 's3', title: 'सक्रियण ऊर्जा अवरोध (Ea)', caption: 'अभिकारक Ea ऊर्जा पार करके उत्पाद बनाते हैं।' },
        { id: 's4', title: 'एन्थैल्पी (ΔH) लेबल', caption: 'अभिक्रिया ऊष्मा और अष्टक नियम की व्याख्या।' },
      ],
      labels: { nucleus: 'नाभिक (p⁺, n⁰)', shells: 'K / L कोश', ea: 'सक्रियण ऊर्जा (Ea)', react: 'अभिकारक', prod: 'उत्पाद (ΔH)' },
    },
    bn: {
      title: 'পরমাণু কক্ষপথ (K/L) ও সক্রিয়ণ শক্তি লেখচিত্র',
      subtitle: 'নিউক্লিয়াস (p⁺, n⁰) · ইলেকট্রন কক্ষ · বিক্রিয়ক → উৎপাদ',
      steps: [
        { id: 's1', title: 'নিউক্লিয়াস ও কক্ষপথ', caption: 'কেন্দ্রে নিউক্লিয়াস ও চারপাশে K, L কক্ষপথ।' },
        { id: 's2', title: 'যোজ্যতা ইলেকট্রন ও বন্ধন', caption: 'বহিঃস্থ ইলেকট্রন রাসায়নিক বন্ধনে অংশ নেয়।' },
        { id: 's3', title: 'সক্রিয়ণ শক্তি (Ea)', caption: 'বিক্রিয়ক Ea অতিক্রম করে উৎপাদে পরিণত হয়।' },
        { id: 's4', title: 'তাপ পরিবর্তন (ΔH) লেবেল', caption: 'তাপমোচী ও তাপগ্রাহী বিক্রিয়া সূচী।' },
      ],
      labels: { nucleus: 'নিউক্লিয়াস (p⁺, n⁰)', shells: 'K / L কক্ষপথ', ea: 'সক্ৰিয়ণ শক্তি (Ea)', react: 'বিক্রিয়ক', prod: 'উৎপাদ (ΔH)' },
    },
  },
  biology_cell_physiology: {
    en: {
      title: 'Eukaryotic Cell & Physiological Transport Pathway',
      subtitle: 'Membrane · Nucleus & DNA · Mitochondria (ATP) · Chloroplast / Vascular Flow',
      steps: [
        { id: 's1', title: 'Cell Wall & Plasma Membrane', caption: 'Selectively permeable outer boundary encloses cytoplasm.' },
        { id: 's2', title: 'Nucleus & Organelle Arrangement', caption: 'Central Nucleus directs cellular control alongside ER and Golgi.' },
        { id: 's3', title: 'Mitochondria & Transport Arrows', caption: 'ATP energy release and upward water/nutrient flow pathways.' },
        { id: 's4', title: 'Exam Diagram Labeling', caption: 'Clearly label Membrane, Nucleus, Mitochondria, Vacuole/Chloroplast.' },
      ],
      labels: { membrane: 'Plasma Membrane', nucleus: 'Nucleus', mito: 'Mitochondria (ATP)', chloro: 'Chloroplast / Xylem', flow: 'Transport ↑' },
    },
    as: {
      title: 'কোষ গঠন আৰু জৈৱিক পৰিবহণ চিত্ৰ (Cell & Transport)',
      subtitle: 'কোষাৱৰণ · কোষকেন্দ্ৰ · মাইট’কণ্ড্ৰিয়া (ATP) · ক্ল’ৰ’প্লাষ্ট / জাইলেম',
      steps: [
        { id: 's1', title: 'কোষবেৰ ও কোষাৱৰণ', caption: 'অৰ্ধভেদ্য কোষাৱৰণে কোষপ্ৰৰসক আবৰি ৰাখে।' },
        { id: 's2', title: 'কোষকেন্দ্ৰ ও কোষীয় অংগাণু', caption: 'কোষকেন্দ্ৰই জৈৱিক ক্ৰিয়া নিয়ন্ত্ৰণ কৰে।' },
        { id: 's3', title: 'মাইট’কণ্ড্ৰিয়া ও পৰিবহণ কাঁড়', caption: 'শক্তি উৎপাদন (ATP) ও জল-খনিজ পৰিবহণ পথ।' },
        { id: 's4', title: 'পৰীক্ষাৰ বাবে নামাংকিত চিত্ৰ', caption: 'কোষকেন্দ্ৰ, মাইট’কণ্ড্ৰিয়া ও হৰিতকণা চিহ্নিত কৰক।' },
      ],
      labels: { membrane: 'কোষাৱৰণ', nucleus: 'কোষকেন্দ্ৰ', mito: 'মাইট’কণ্ড্ৰিয়া (ATP)', chloro: 'হৰিতকণা / জাইলেম', flow: 'পৰিবহণ ↑' },
    },
    hi: {
      title: 'कोशिका संरचना एवं जैविक परिवहन आरेख',
      subtitle: 'कोशिका झिल्ली · केंद्रक · माइटोकॉन्ड्रिया (ATP) · हरितलवक / जाइलम',
      steps: [
        { id: 's1', title: 'कोशिका भित्ति व झिल्ली', caption: 'चयनात्मक पारगम्य झिल्ली कोशिकाद्रव्य की रक्षा करती है।' },
        { id: 's2', title: 'केंद्रक व मुख्य कोशिकांग', caption: 'केंद्रक सभी जैविक क्रियाओं का नियंत्रण करता है।' },
        { id: 's3', title: 'माइटोकॉन्ड्रिया व परिवहन तीर', caption: 'ATP ऊर्जा निर्माण व जल-खनिज परिवहन दिशा।' },
        { id: 's4', title: 'नामांकित परीक्षा आरेख', caption: 'केंद्रक, माइटोकॉन्ड्रिया व हरितलवक के स्पष्ट लेबल।' },
      ],
      labels: { membrane: 'कोशिका झिल्ली', nucleus: 'केंद्रक (Nucleus)', mito: 'माइटोकॉन्ड्रिया (ATP)', chloro: 'हरितलवक / जाइलम', flow: 'परिवहन ↑' },
    },
    bn: {
      title: 'কোষের গঠন ও জৈবিক পরিবহন চিত্র',
      subtitle: 'কোষপর্দা · নিউক্লিয়াস · মাইটোকন্ড্রিয়া (ATP) · ক্লোরোপ্লাস্ট',
      steps: [
        { id: 's1', title: 'কোষপ্রাচীর ও কোষপর্দা', caption: 'অর্ধভেদ্য পর্দা সাইটোপ্লাজমকে ঘিরে রাখে।' },
        { id: 's2', title: 'নিউক্লিয়াস ও অঙ্গাণু', caption: 'নিউক্লিয়াস কোষের যাবতীয় জৈবিক কাজ নিয়ন্ত্রণ করে।' },
        { id: 's3', title: 'মাইটোকন্ড্রিয়া ও পরিবহন পথ', caption: 'ATP শক্তি উৎপাদন ও জল-খনিজ পরিবহন নির্দেশক।' },
        { id: 's4', title: 'পরীক্ষার চিহ্নিত চিত্র', caption: 'নিউক্লিয়াস, মাইটোকন্ড্রিয়া ও ক্লোরোপ্লাস্ট লেবেল।' },
      ],
      labels: { membrane: 'কোষপর্দা', nucleus: 'নিউক্লিয়াস', mito: 'মাইটোকন্ড্রিয়া (ATP)', chloro: 'ক্লোরোপ্লাস্ট / জাইলেম', flow: 'পরিবহন ↑' },
    },
  },
};

export function classifySubjectDiagramGroup(
  subjectName: string,
  chapterTitle: string,
  slideText: string
): VisualDiagramSubjectGroup {
  const subj = String(subjectName || '').toLowerCase();
  const ch = String(chapterTitle || '').toLowerCase();
  const subjAndChapter = `${subj} ${ch}`;
  const combined = `${subjAndChapter} ${slideText}`.toLowerCase();

  const isExplicitGeographySubject =
    subj.includes('geography') ||
    subj.includes('ভূগোল') ||
    subj.includes('भूगोल') ||
    subj.includes('भुगोल') ||
    subj.includes('evs') ||
    subj.includes('environmental stud');

  const isLanguageOrHumanitiesSubject =
    !isExplicitGeographySubject &&
    (subj.includes('english') ||
      subj.includes('assamese') ||
      subj.includes('mil') ||
      subj.includes('hindi') ||
      subj.includes('bangla') ||
      subj.includes('bengali') ||
      subj.includes('sanskrit') ||
      subj.includes('language') ||
      subj.includes('grammar') ||
      subj.includes('literature') ||
      subj.includes('history') ||
      subj.includes('civics') ||
      subj.includes('polity') ||
      subj.includes('political') ||
      subj.includes('economics') ||
      subj.includes('accountancy') ||
      subj.includes('commerce') ||
      subj.includes('reasoning') ||
      subj.includes('intelligence') ||
      subj.includes('computer') ||
      subj.includes('vocational') ||
      subj.includes('retail') ||
      subj.includes('tourism') ||
      subj.includes('beauty') ||
      subj.includes('it / ites') ||
      subj.includes('ইংৰাজী') ||
      subj.includes('অসমীয়া') ||
      subj.includes('हिन्दी') ||
      subj.includes('বাংলা') ||
      subj.includes('ইতিহাস') ||
      subj.includes('বুৰঞ্জী') ||
      subj.includes('অৰ্থনীতি') ||
      subj.includes('ৰাজনীতি'));

  if (isLanguageOrHumanitiesSubject) {
    return 'general';
  }

  if (
    subj.includes('math') ||
    subj.includes('quant') ||
    subj.includes('algebra') ||
    subj.includes('calculus') ||
    subj.includes('geometry') ||
    subj.includes('trigonometr') ||
    subj.includes('statistic') ||
    subj.includes('গণিত')
  ) {
    return 'maths';
  }

  if (subj.includes('physics') || subj.includes('পদাৰ্থ') || subj.includes('भौतिक')) {
    return 'physics';
  }

  if (subj.includes('chem') || subj.includes('ৰসায়ন') || subj.includes('रसायन')) {
    return 'chemistry';
  }

  if (
    subj.includes('bio') ||
    subj.includes('botany') ||
    subj.includes('zoology') ||
    subj.includes('জীৱ') ||
    subj.includes('উদ্ভিদ') ||
    subj.includes('প্ৰাণী') ||
    subj.includes('जीव')
  ) {
    return 'biology';
  }

  if (isExplicitGeographySubject) {
    return 'geography';
  }

  const isSocialOrGeneralStudies =
    subj.includes('social') ||
    subj.includes('সমাজ') ||
    subj.includes('सामाजिक') ||
    subj.includes('general studies') ||
    subj.includes('general knowledge') ||
    subj.includes('gk') ||
    subj.includes('adre');

  if (isSocialOrGeneralStudies) {
    const isHistoryOrCivicsChapter =
      ch.includes('gandhi') ||
      ch.includes('freedom') ||
      ch.includes('independence') ||
      ch.includes('ahom') ||
      ch.includes('constitution') ||
      ch.includes('parliament') ||
      ch.includes('democracy') ||
      ch.includes('money') ||
      ch.includes('banking') ||
      ch.includes('history') ||
      ch.includes('civics') ||
      ch.includes('economics') ||
      ch.includes('গান্ধী') ||
      ch.includes('স্বাধীনতা') ||
      ch.includes('আহোম') ||
      ch.includes('সংবিধান') ||
      ch.includes('ইতিহাস');

    if (isHistoryOrCivicsChapter) {
      return 'general';
    }

    if (
      subjAndChapter.includes('geography') ||
      subjAndChapter.includes('ভূগোল') ||
      subjAndChapter.includes('भूगोल') ||
      subjAndChapter.includes('river') ||
      subjAndChapter.includes('brahmaputra') ||
      subjAndChapter.includes('delta') ||
      subjAndChapter.includes('tectonic') ||
      subjAndChapter.includes('earthquake') ||
      subjAndChapter.includes("earth's surface") ||
      subjAndChapter.includes('earth interior') ||
      subjAndChapter.includes('soil') ||
      subjAndChapter.includes('monsoon') ||
      subjAndChapter.includes('climate') ||
      subjAndChapter.includes('rock cycle') ||
      subjAndChapter.includes('physiography') ||
      subjAndChapter.includes('drainage') ||
      subjAndChapter.includes('mineral') ||
      subjAndChapter.includes('agriculture') ||
      subjAndChapter.includes('desertification') ||
      subjAndChapter.includes('global warming') ||
      subjAndChapter.includes('national park') ||
      subjAndChapter.includes('resource') ||
      subjAndChapter.includes('environment') ||
      subjAndChapter.includes('নদী') ||
      subjAndChapter.includes('মাটি') ||
      subjAndChapter.includes('জলবায়ু') ||
      subjAndChapter.includes('মৌচুমী') ||
      subjAndChapter.includes('পৃথিৱী') ||
      subjAndChapter.includes('শিল') ||
      subjAndChapter.includes('সংসাধন') ||
      subjAndChapter.includes('পৰিৱেশ') ||
      subjAndChapter.includes('মানচিত্ৰ')
    ) {
      return 'geography';
    }
    return 'general';
  }

  const isGeneralScienceSubject =
    subj.includes('science') || subj.includes('বিজ্ঞান') || subj.includes('विज्ञान');

  if (isGeneralScienceSubject) {
    if (
      combined.includes('optics') ||
      combined.includes('ray diagram') ||
      combined.includes('lens') ||
      combined.includes('mirror') ||
      combined.includes('electric') ||
      combined.includes('magnet') ||
      combined.includes('motion') ||
      combined.includes('kinematic') ||
      combined.includes('refraction') ||
      combined.includes('reflection') ||
      combined.includes('পদাৰ্থ') ||
      combined.includes('পোহৰ') ||
      combined.includes('বিদ্যুৎ') ||
      combined.includes('भौतिक')
    ) {
      return 'physics';
    }

    if (
      combined.includes('chem') ||
      combined.includes('acid') ||
      combined.includes('molecule') ||
      combined.includes('atom') ||
      combined.includes('periodic') ||
      combined.includes('reaction') ||
      combined.includes('chemical equation') ||
      combined.includes('ৰসায়ন') ||
      combined.includes('ৰাসায়নিক') ||
      combined.includes('বিক্ৰিয়া') ||
      combined.includes('रसायन')
    ) {
      return 'chemistry';
    }

    if (
      combined.includes('bio') ||
      combined.includes('cell') ||
      combined.includes('respirat') ||
      combined.includes('xylem') ||
      combined.includes('phloem') ||
      combined.includes('photosynth') ||
      combined.includes('life process') ||
      combined.includes('জীৱ') ||
      combined.includes('কোষ') ||
      combined.includes('জীব')
    ) {
      return 'biology';
    }

    if (
      ch.includes('environment') ||
      ch.includes('resource') ||
      ch.includes('weather') ||
      ch.includes('climate') ||
      ch.includes('soil') ||
      ch.includes('পৰিৱেশ')
    ) {
      return 'geography';
    }
  }

  return 'general';
}

export function isVisualDiagramValidForSubject(
  subjectName: string,
  chapterTitle: string,
  diagramKind?: VisualDiagramKind
): boolean {
  if (!diagramKind) return false;
  const group = classifySubjectDiagramGroup(subjectName, chapterTitle, '');
  if (group === 'general') return false;
  if (diagramKind.startsWith('geo_')) return group === 'geography';
  if (diagramKind.startsWith('math_')) return group === 'maths';
  if (diagramKind.startsWith('physics_')) return group === 'physics';
  if (diagramKind.startsWith('chemistry_')) return group === 'chemistry';
  if (diagramKind.startsWith('biology_')) return group === 'biology';
  return false;
}

export function pickVisualDiagramKind(
  group: VisualDiagramSubjectGroup,
  chapterTitle: string,
  slideTitle: string,
  slideBody: string
): VisualDiagramKind | null {
  if (group === 'maths') return 'math_coordinate_geometry';
  if (group === 'physics') return 'physics_optics_mechanics';
  if (group === 'chemistry') return 'chemistry_atomic_reaction';
  if (group === 'biology') return 'biology_cell_physiology';
  if (group !== 'geography') return null;

  const txt = `${chapterTitle} ${slideTitle} ${slideBody}`.toLowerCase();

  if (
    txt.includes('soil') ||
    txt.includes('alluvial') ||
    txt.includes('humus') ||
    txt.includes('laterite') ||
    txt.includes('regur') ||
    txt.includes('মাটি') ||
    txt.includes('মৃত্তিকা') ||
    txt.includes('मिट्टी') ||
    txt.includes('मृदा')
  ) {
    return 'geo_soil_profile';
  }

  if (
    txt.includes('monsoon') ||
    txt.includes('rain') ||
    txt.includes('climate') ||
    txt.includes('atmosphere') ||
    txt.includes('wind') ||
    txt.includes('weather') ||
    txt.includes('el nino') ||
    txt.includes('জলবায়ু') ||
    txt.includes('বৰষুণ') ||
    txt.includes('বায়ু') ||
    txt.includes('মৌচুমী') ||
    txt.includes('जलवायु') ||
    txt.includes('मानसून') ||
    txt.includes('वर्षा')
  ) {
    return 'geo_climate_monsoon';
  }

  if (
    txt.includes('tectonic') ||
    txt.includes('plate') ||
    txt.includes('earthquake') ||
    txt.includes('volcano') ||
    txt.includes('subduct') ||
    txt.includes('ভূমিকম্প') ||
    txt.includes('প্লেট') ||
    txt.includes('আগ্নেয়') ||
    txt.includes('प्लेट') ||
    txt.includes('भूकंप')
  ) {
    return 'geo_tectonic_plates';
  }

  if (
    txt.includes('crust') ||
    txt.includes('mantle') ||
    txt.includes('core') ||
    txt.includes('interior') ||
    txt.includes('ভূত্বক') ||
    txt.includes('প্ৰাৱৰ') ||
    txt.includes('পৃথিৱীৰ') ||
    txt.includes('पृथ्वी की आंतरिक')
  ) {
    return 'geo_earth_layers';
  }

  if (
    txt.includes('rock cycle') ||
    txt.includes('igneous') ||
    txt.includes('sedimentary') ||
    txt.includes('metamorphic') ||
    txt.includes('শিল') ||
    txt.includes('शैल') ||
    txt.includes('चट्टान')
  ) {
    return 'geo_rock_cycle';
  }

  if (
    txt.includes('river') ||
    txt.includes('drainage') ||
    txt.includes('delta') ||
    txt.includes('meander') ||
    txt.includes('floodplain') ||
    txt.includes('oxbow') ||
    txt.includes('নদী') ||
    txt.includes('ব-দ্বীপ') ||
    txt.includes('नदी') ||
    txt.includes('डेल्टा') ||
    txt.includes('अपवाह')
  ) {
    return 'geo_river_delta';
  }

  if (
    txt.includes('mountain') ||
    txt.includes('valley') ||
    txt.includes('landform') ||
    txt.includes('fold') ||
    txt.includes('rift') ||
    txt.includes('glaci') ||
    txt.includes('coastal') ||
    txt.includes('erosion') ||
    txt.includes('earth’s surface') ||
    txt.includes("earth's surface") ||
    txt.includes('পৰ্বত') ||
    txt.includes('উপত্যকা') ||
    txt.includes('ভূ-প্ৰকৃতি') ||
    txt.includes('पर्वत') ||
    txt.includes('घाटी')
  ) {
    return 'geo_landforms_mountains';
  }

  if (
    txt.includes('assam') ||
    txt.includes('north-east') ||
    txt.includes('brahmaputra') ||
    txt.includes('kaziranga') ||
    txt.includes('majuli') ||
    txt.includes('digboi') ||
    txt.includes('map') ||
    txt.includes('india') ||
    txt.includes('world') ||
    txt.includes('অসম') ||
    txt.includes('ব্ৰহ্মপুত্ৰ') ||
    txt.includes('মানচিত্ৰ') ||
    txt.includes('অसम') ||
    txt.includes('मानचित्र')
  ) {
    return 'geo_assam_india_map';
  }

  if (
    txt.includes('resource') ||
    txt.includes('economic') ||
    txt.includes('environment') ||
    txt.includes('pollution') ||
    txt.includes('warming') ||
    txt.includes('agriculture') ||
    txt.includes('crop') ||
    txt.includes('mineral') ||
    txt.includes('industry') ||
    txt.includes('forest') ||
    txt.includes('wildlife') ||
    txt.includes('সংসাধন') ||
    txt.includes('পৰিৱেশ') ||
    txt.includes('কৃষি') ||
    txt.includes('संसाधन') ||
    txt.includes('पर्यावरण')
  ) {
    return 'geo_resource_chart';
  }

  return 'geo_assam_india_map';
}

export function resolveSceneVisualDiagram(params: {
  lesson: AITeachingLesson;
  slideTitle: string;
  slideBody: string;
  language: SpeechLanguageCode;
}): StageVisualDiagramSpec | undefined {
  const group = classifySubjectDiagramGroup(
    params.lesson.subject,
    params.lesson.chapterTitle,
    `${params.slideTitle} ${params.slideBody}`
  );
  const kind = pickVisualDiagramKind(
    group,
    params.lesson.chapterTitle,
    params.slideTitle,
    params.slideBody
  );
  if (!kind) return undefined;

  const langKey: Lang5 = DIAGRAM_CONTENT[kind][params.language] ? params.language : 'en';
  const pack = DIAGRAM_CONTENT[kind][langKey];
  return {
    diagramKind: kind,
    subjectGroup: group,
    title: pack.title,
    subtitle: pack.subtitle,
    compassLabel: kind.startsWith('geo_') ? COMPASS_BY_LANG[langKey] : undefined,
    steps: pack.steps,
    labels: pack.labels,
    comparisonBars: pack.comparisonBars,
  };
}

export interface TeacherStageVisualDiagramProps {
  spec: StageVisualDiagramSpec;
  language: SpeechLanguageCode;
  isPlaying: boolean;
  activeChunkIndex: number;
  totalChunks: number;
}

export const TeacherStageVisualDiagram: React.FC<TeacherStageVisualDiagramProps> = ({
  spec,
  language,
  isPlaying,
  activeChunkIndex,
  totalChunks,
}) => {
  const [manualStep, setManualStep] = useState<number | null>(null);
  const langKey: Lang5 = UI_STAGE_DIAGRAM_COPY[language] ? language : 'en';
  const ui = UI_STAGE_DIAGRAM_COPY[langKey];

  const localizedPack = DIAGRAM_CONTENT[spec.diagramKind]?.[langKey];
  const activeTitle = localizedPack?.title || spec.title;
  const activeSubtitle = localizedPack?.subtitle || spec.subtitle;
  const activeSteps = localizedPack?.steps || spec.steps;
  const L = localizedPack?.labels || spec.labels;
  const bars = localizedPack?.comparisonBars || spec.comparisonBars || [];
  const compass = spec.diagramKind.startsWith('geo_')
    ? COMPASS_BY_LANG[langKey]
    : spec.compassLabel;

  const maxStep = Math.max(1, activeSteps.length);

  const syncedStep = useMemo(() => {
    if (!isPlaying) return maxStep;
    if (activeChunkIndex < 0 || totalChunks <= 1) return 1;
    const ratio = (activeChunkIndex + 1) / Math.max(1, totalChunks);
    return Math.max(1, Math.min(maxStep, Math.ceil(ratio * maxStep)));
  }, [isPlaying, activeChunkIndex, totalChunks, maxStep]);

  const activeStep = manualStep ?? syncedStep;
  const show = (stepNum: number) => activeStep >= stepNum;
  const strokeAnim = (stepNum: number) =>
    isPlaying && activeStep === stepNum ? 'board-sketch-draw' : '';

  const groupTag =
    spec.subjectGroup === 'geography'
      ? ui.geoGroupLabel
      : spec.subjectGroup === 'maths'
        ? ui.mathGroupLabel
        : spec.subjectGroup === 'physics'
          ? ui.physicsGroupLabel
          : spec.subjectGroup === 'chemistry'
            ? ui.chemGroupLabel
            : ui.bioGroupLabel;

  const activeStepInfo = activeSteps[Math.min(activeStep - 1, activeSteps.length - 1)];

  return (
    <div className="mb-4 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 sm:p-4 dark:border-slate-800 dark:bg-slate-950/80">
      {/* Header Row — Zero-pill metadata with middle-dot separators */}
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2.5 border-b border-slate-200/80 pb-2.5 dark:border-slate-800">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-[#1E3A8A] dark:text-blue-400">
            <Layers className="h-3.5 w-3.5 shrink-0" />
            <span>{ui.teacherStageBadge}</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#0D9488] dark:text-teal-300">{groupTag}</span>
            {compass && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-mono text-[10px] text-slate-600 dark:text-slate-300">
                  <Compass className="h-3 w-3 text-[#D97706]" />
                  <span>{compass}</span>
                </span>
              </>
            )}
            {isPlaying && manualStep === null && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-[#0D9488] dark:text-teal-300">
                  <PenTool className="teacher-stylus-write h-3 w-3" />
                  <span>{ui.drawingNow}</span>
                </span>
              </>
            )}
          </div>
          <h5 className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
            {activeTitle}
          </h5>
          <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
            {activeSubtitle}
          </p>
        </div>

        {/* Interactive Step Scrubber inside Stage */}
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
          {activeSteps.map((st, idx) => {
            const num = idx + 1;
            const isCurrent = activeStep === num && manualStep !== null;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => setManualStep(num)}
                className={`whitespace-nowrap shrink-0 rounded-md px-2 py-1 text-[11px] font-semibold transition-colors ${
                  isCurrent
                    ? 'bg-[#1E3A8A] text-white dark:bg-blue-600'
                    : show(num)
                      ? 'bg-teal-50 text-[#0D9488] hover:bg-teal-100 dark:bg-teal-950/50 dark:text-teal-300'
                      : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
                }`}
              >
                {ui.stepPrefix} {num}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setManualStep(manualStep === null ? maxStep : null)}
            className={`whitespace-nowrap shrink-0 rounded-md px-2 py-1 text-[11px] font-semibold transition-colors ${
              manualStep === null
                ? 'bg-[#0D9488] text-white'
                : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }`}
          >
            {manualStep === null ? ui.syncVoiceBtn : ui.allStepsBtn}
          </button>
        </div>
      </div>

      {/* Main Visual Diagram / Chart Viewport (Strictly inside AI Teacher Stage) */}
      {spec.diagramKind === 'geo_resource_chart' ? (
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
            <span className="font-semibold">{L.axisTitle}</span>
            {show(3) && (
              <span className="tabular-nums font-semibold text-[#059669] dark:text-emerald-400">
                {L.targetLine}
              </span>
            )}
          </div>
          <div className="relative space-y-3">
            {show(3) && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 bottom-0 left-[33%] border-r border-dashed border-emerald-500/70"
              />
            )}
            {bars.map((bar, bIdx) => {
              const revealed = show(Math.min(4, bIdx + 1));
              const fillClass =
                bar.tone === 'emerald'
                  ? 'bg-emerald-600 dark:bg-emerald-500'
                  : bar.tone === 'teal'
                    ? 'bg-teal-600 dark:bg-teal-500'
                    : bar.tone === 'amber'
                      ? 'bg-amber-600 dark:bg-amber-500'
                      : 'bg-blue-700 dark:bg-blue-500';
              return (
                <div key={bar.label} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {bar.label}
                    </span>
                    <span className="tabular-nums text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {revealed ? `${bar.value}% · ${bar.unitLabel}` : '…'}
                    </span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-md bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-md transition-all duration-500 ${fillClass}`}
                      style={{ width: revealed ? `${bar.value}%` : '4%' }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white p-2 sm:p-3 dark:border-slate-800 dark:bg-slate-900">
          <svg
            viewBox="0 0 640 280"
            className="h-auto w-full text-slate-800 dark:text-slate-200"
            role="img"
            aria-label={activeTitle}
          >
            {/* Shared subtle technical grid backdrop */}
            <defs>
              <pattern id="stageGrid" width="32" height="32" patternUnits="userSpaceOnUse">
                <path
                  d="M 32 0 L 0 0 0 32"
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity="0.06"
                  strokeWidth="1"
                />
              </pattern>
              <marker
                id="arrowTeal"
                viewBox="0 0 10 10"
                refX="7"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 8 5 L 0 9 z" fill="#0D9488" />
              </marker>
              <marker
                id="arrowAmber"
                viewBox="0 0 10 10"
                refX="7"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 8 5 L 0 9 z" fill="#D97706" />
              </marker>
              <marker
                id="arrowBlue"
                viewBox="0 0 10 10"
                refX="7"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 8 5 L 0 9 z" fill="#1E3A8A" />
              </marker>
            </defs>
            <rect width="640" height="280" fill="url(#stageGrid)" />

            {/* 1. GEOGRAPHY: RIVER COURSES & DISTRIBUTARY DELTA */}
            {spec.diagramKind === 'geo_river_delta' && (
              <g>
                {show(1) && (
                  <g className={strokeAnim(1)}>
                    <path
                      d="M 24 210 L 82 54 L 128 118 L 164 68 L 218 190"
                      fill="#1E3A8A"
                      fillOpacity="0.1"
                      stroke="#1E3A8A"
                      strokeWidth="2.4"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M 96 64 C 118 122, 134 148, 178 168"
                      fill="none"
                      stroke="#0284C7"
                      strokeWidth="4.5"
                      strokeLinecap="round"
                    />
                  </g>
                )}
                {show(2) && (
                  <g className={strokeAnim(2)}>
                    <path
                      d="M 178 168 C 230 185, 225 110, 280 128 C 332 146, 315 224, 376 196 C 415 178, 430 155, 470 164"
                      fill="none"
                      stroke="#0284C7"
                      strokeWidth="5.5"
                      strokeLinecap="round"
                      markerEnd="url(#arrowTeal)"
                    />
                    <path
                      d="M 285 92 C 306 72, 342 84, 328 112"
                      fill="none"
                      stroke="#0D9488"
                      strokeWidth="4"
                      strokeDasharray="5 3"
                      strokeLinecap="round"
                    />
                    <rect
                      x="220"
                      y="196"
                      width="195"
                      height="30"
                      rx="6"
                      fill="#059669"
                      fillOpacity="0.12"
                      stroke="#059669"
                      strokeOpacity="0.4"
                    />
                  </g>
                )}
                {show(3) && (
                  <g className={strokeAnim(3)}>
                    <path
                      d="M 555 82 Q 528 158 558 248 L 634 248 L 634 82 Z"
                      fill="#0284C7"
                      fillOpacity="0.18"
                      stroke="#0284C7"
                      strokeOpacity="0.45"
                    />
                    <path
                      d="M 465 164 L 542 126 M 465 164 L 544 164 M 465 164 L 542 204"
                      fill="none"
                      stroke="#0D9488"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      markerEnd="url(#arrowTeal)"
                    />
                    <polygon
                      points="460,164 542,118 542,212"
                      fill="#059669"
                      fillOpacity="0.16"
                      stroke="#059669"
                      strokeDasharray="4 3"
                    />
                  </g>
                )}
                {show(4) && (
                  <g fontSize="11.5" fontWeight="700">
                    <text x="24" y="42" fill="#1E3A8A" className="dark:fill-blue-300">
                      {L.upper}
                    </text>
                    <text x="200" y="70" fill="#0D9488" className="dark:fill-teal-300">
                      {L.oxbow}
                    </text>
                    <text x="242" y="215" fill="#059669" className="dark:fill-emerald-300">
                      {L.floodplain}
                    </text>
                    <text x="195" y="152" fill="#0284C7" className="dark:fill-sky-300">
                      {L.middle}
                    </text>
                    <text x="424" y="104" fill="#059669" className="dark:fill-emerald-300">
                      {L.delta}
                    </text>
                    <text x="560" y="236" fill="#0284C7" className="dark:fill-sky-300">
                      {L.sea}
                    </text>
                    <text x="24" y="262" fill="#D97706" fontSize="11">
                      {L.flow}
                    </text>
                  </g>
                )}
              </g>
            )}

            {/* 2. GEOGRAPHY: LANDFORMS, FOLD MOUNTAINS, HORST-GRABEN & GLACIAL U-VALLEY */}
            {spec.diagramKind === 'geo_landforms_mountains' && (
              <g>
                {show(1) && (
                  <g className={strokeAnim(1)}>
                    <path
                      d="M 24 148 Q 74 44 124 134 Q 170 202 216 96"
                      fill="none"
                      stroke="#1E3A8A"
                      strokeWidth="3"
                    />
                    <path
                      d="M 24 176 Q 74 74 124 162 Q 170 226 216 124"
                      fill="none"
                      stroke="#D97706"
                      strokeWidth="2.2"
                      strokeDasharray="5 3"
                    />
                    <path
                      d="M 22 198 H 60 M 216 198 H 178"
                      stroke="#DC2626"
                      strokeWidth="2.4"
                      markerEnd="url(#arrowAmber)"
                    />
                  </g>
                )}
                {show(2) && (
                  <g className={strokeAnim(2)}>
                    <path
                      d="M 244 144 L 284 144 L 292 84 L 340 84 L 350 184 L 396 184 L 406 88 L 444 88 L 444 218 L 244 218 Z"
                      fill="#D97706"
                      fillOpacity="0.12"
                      stroke="#1E3A8A"
                      strokeWidth="2.2"
                      strokeLinejoin="round"
                    />
                    <line x1="290" y1="74" x2="278" y2="220" stroke="#DC2626" strokeDasharray="4 3" />
                    <line x1="342" y1="74" x2="354" y2="220" stroke="#DC2626" strokeDasharray="4 3" />
                  </g>
                )}
                {show(3) && (
                  <g className={strokeAnim(3)}>
                    <path
                      d="M 468 78 L 486 196 Q 524 222 560 196 L 578 78"
                      fill="#0284C7"
                      fillOpacity="0.12"
                      stroke="#0D9488"
                      strokeWidth="2.8"
                    />
                    <rect x="592" y="128" width="24" height="82" rx="3" fill="#1E3A8A" fillOpacity="0.22" stroke="#1E3A8A" />
                    <path d="M 578 210 H 630" stroke="#0284C7" strokeWidth="2.5" />
                  </g>
                )}
                {show(4) && (
                  <g fontSize="11" fontWeight="700">
                    <text x="36" y="42" fill="#1E3A8A" className="dark:fill-blue-300">
                      {L.anticline}
                    </text>
                    <text x="112" y="218" fill="#D97706">
                      {L.syncline}
                    </text>
                    <text x="278" y="66" fill="#1E3A8A" className="dark:fill-blue-300">
                      {L.horst}
                    </text>
                    <text x="342" y="236" fill="#0D9488" className="dark:fill-teal-300">
                      {L.graben}
                    </text>
                    <text x="476" y="64" fill="#0D9488" className="dark:fill-teal-300">
                      {L.uvalley}
                    </text>
                    <text x="556" y="116" fill="#0284C7" className="dark:fill-sky-300">
                      {L.stack}
                    </text>
                    <text x="54" y="256" fill="#DC2626">
                      {L.compress}
                    </text>
                  </g>
                )}
              </g>
            )}

            {/* 3. GEOGRAPHY: EARTH INTERIOR LAYERS */}
            {spec.diagramKind === 'geo_earth_layers' && (
              <g>
                {show(1) && (
                  <g className={strokeAnim(1)}>
                    <path d="M 160 250 L 320 26 A 275 275 0 0 1 480 250 Z" fill="#FDE68A" fillOpacity="0.25" stroke="#1E3A8A" strokeWidth="2" />
                    <path d="M 192 250 L 320 68 A 224 224 0 0 1 448 250 Z" fill="#F97316" fillOpacity="0.22" stroke="#D97706" strokeWidth="2" />
                    <path d="M 232 250 L 320 124 A 154 154 0 0 1 408 250 Z" fill="#EF4444" fillOpacity="0.26" stroke="#DC2626" strokeWidth="2" />
                    <circle cx="320" cy="236" r="34" fill="#DC2626" fillOpacity="0.45" stroke="#991B1B" strokeWidth="2" />
                  </g>
                )}
                {show(2) && (
                  <g className={strokeAnim(2)}>
                    <path d="M 176 226 Q 320 18 464 226" fill="none" stroke="#0D9488" strokeWidth="2" strokeDasharray="6 3" />
                    <path d="M 226 232 Q 320 100 414 232" fill="none" stroke="#1E3A8A" strokeWidth="2" strokeDasharray="4 3" />
                  </g>
                )}
                {show(3) && (
                  <g stroke="#0D9488" strokeWidth="1.6" markerEnd="url(#arrowTeal)">
                    <line x1="150" y1="62" x2="255" y2="62" />
                    <line x1="150" y1="115" x2="245" y2="115" />
                    <line x1="485" y1="170" x2="386" y2="170" />
                    <line x1="485" y1="234" x2="358" y2="234" />
                  </g>
                )}
                {show(4) && (
                  <g fontSize="11.5" fontWeight="700">
                    <text x="16" y="66" fill="#1E3A8A" className="dark:fill-blue-300">
                      {L.crust}
                    </text>
                    <text x="16" y="119" fill="#D97706">
                      {L.mantle}
                    </text>
                    <text x="492" y="174" fill="#DC2626" className="dark:fill-rose-400">
                      {L.outerCore}
                    </text>
                    <text x="492" y="238" fill="#991B1B" className="dark:fill-rose-300">
                      {L.innerCore}
                    </text>
                    <text x="448" y="62" fill="#0D9488" fontSize="10.5">
                      {L.moho}
                    </text>
                    <text x="456" y="122" fill="#1E3A8A" fontSize="10.5" className="dark:fill-blue-300">
                      {L.gutenberg}
                    </text>
                  </g>
                )}
              </g>
            )}

            {/* 4. GEOGRAPHY: TECTONIC PLATES & SUBDUCTION */}
            {spec.diagramKind === 'geo_tectonic_plates' && (
              <g>
                {show(1) && (
                  <g className={strokeAnim(1)}>
                    <rect x="20" y="164" width="600" height="96" fill="#DC2626" fillOpacity="0.1" stroke="#DC2626" strokeOpacity="0.3" />
                    <path d="M 24 128 H 240 V 158 H 24 Z" fill="#1E3A8A" fillOpacity="0.18" stroke="#1E3A8A" strokeWidth="2" />
                    <path d="M 256 128 H 430 L 520 228 L 490 242 L 410 162 H 256 Z" fill="#0284C7" fillOpacity="0.22" stroke="#0284C7" strokeWidth="2" />
                    <path d="M 432 114 H 616 V 168 H 460 Z" fill="#059669" fillOpacity="0.2" stroke="#059669" strokeWidth="2" />
                  </g>
                )}
                {show(2) && (
                  <g className={strokeAnim(2)}>
                    <path d="M 248 232 V 126" stroke="#DC2626" strokeWidth="3" markerEnd="url(#arrowAmber)" />
                    <path d="M 230 142 H 194" stroke="#1E3A8A" strokeWidth="2.2" markerEnd="url(#arrowBlue)" />
                    <path d="M 268 142 H 314" stroke="#1E3A8A" strokeWidth="2.2" markerEnd="url(#arrowBlue)" />
                  </g>
                )}
                {show(3) && (
                  <g className={strokeAnim(3)}>
                    <polygon points="502,114 532,52 562,114" fill="#D97706" fillOpacity="0.35" stroke="#D97706" strokeWidth="2.2" />
                    <path d="M 532 52 C 524 30, 548 28, 558 18" fill="none" stroke="#DC2626" strokeWidth="2.5" strokeDasharray="3 2" />
                    <circle cx="468" cy="186" r="7" fill="#DC2626" fillOpacity="0.35" stroke="#DC2626" strokeWidth="2" />
                  </g>
                )}
                {show(4) && (
                  <g fontSize="11" fontWeight="700">
                    <text x="150" y="108" fill="#1E3A8A" className="dark:fill-blue-300">
                      {L.divergent}
                    </text>
                    <text x="348" y="102" fill="#0284C7" className="dark:fill-sky-300">
                      {L.convergent}
                    </text>
                    <text x="488" y="42" fill="#D97706">
                      {L.volcano}
                    </text>
                    <text x="378" y="216" fill="#0284C7" className="dark:fill-sky-300">
                      {L.subduction}
                    </text>
                    <text x="488" y="196" fill="#DC2626">
                      {L.focus}
                    </text>
                    <text x="64" y="246" fill="#DC2626">
                      {L.magma}
                    </text>
                  </g>
                )}
              </g>
            )}

            {/* 5. GEOGRAPHY: ROCK CYCLE */}
            {spec.diagramKind === 'geo_rock_cycle' && (
              <g>
                {show(1) && (
                  <g className={strokeAnim(1)}>
                    <rect x="245" y="26" width="150" height="44" rx="8" fill="#DC2626" fillOpacity="0.16" stroke="#DC2626" strokeWidth="2" />
                    <rect x="66" y="114" width="170" height="46" rx="8" fill="#D97706" fillOpacity="0.16" stroke="#D97706" strokeWidth="2" />
                    <rect x="404" y="114" width="170" height="46" rx="8" fill="#0D9488" fillOpacity="0.16" stroke="#0D9488" strokeWidth="2" />
                    <rect x="225" y="206" width="190" height="46" rx="8" fill="#1E3A8A" fillOpacity="0.16" stroke="#1E3A8A" strokeWidth="2" />
                  </g>
                )}
                {show(2) && (
                  <g className={strokeAnim(2)} fill="none" stroke="#0D9488" strokeWidth="2.4" markerEnd="url(#arrowTeal)">
                    <path d="M 245 50 Q 154 62 145 108" />
                    <path d="M 238 138 H 396" />
                  </g>
                )}
                {show(3) && (
                  <g className={strokeAnim(3)} fill="none" stroke="#D97706" strokeWidth="2.4" markerEnd="url(#arrowAmber)">
                    <path d="M 488 164 Q 478 218 422 228" />
                    <path d="M 320 202 V 76" />
                  </g>
                )}
                {show(4) && (
                  <g fontSize="11.5" fontWeight="700" textAnchor="middle">
                    <text x="320" y="53" fill="#DC2626">
                      {L.magma}
                    </text>
                    <text x="151" y="141" fill="#D97706">
                      {L.igneous}
                    </text>
                    <text x="489" y="141" fill="#0D9488" className="dark:fill-teal-300">
                      {L.sedimentary}
                    </text>
                    <text x="320" y="233" fill="#1E3A8A" className="dark:fill-blue-300">
                      {L.metamorphic}
                    </text>
                    <text x="155" y="72" fontSize="10.5" fill="#0D9488">
                      {L.cool}
                    </text>
                    <text x="320" y="128" fontSize="10.5" fill="#0D9488">
                      {L.weather}
                    </text>
                    <text x="515" y="206" fontSize="10.5" fill="#D97706">
                      {L.heat}
                    </text>
                    <text x="352" y="168" fontSize="10.5" fill="#DC2626">
                      {L.melt}
                    </text>
                  </g>
                )}
              </g>
            )}

            {/* 6. GEOGRAPHY: SOIL PROFILE HORIZONS */}
            {spec.diagramKind === 'geo_soil_profile' && (
              <g>
                {show(1) && (
                  <g className={strokeAnim(1)}>
                    <rect x="64" y="24" width="230" height="32" fill="#059669" fillOpacity="0.22" stroke="#059669" strokeWidth="1.8" />
                    <rect x="64" y="56" width="230" height="46" fill="#78350F" fillOpacity="0.28" stroke="#78350F" strokeWidth="1.8" />
                    <rect x="64" y="102" width="230" height="54" fill="#D97706" fillOpacity="0.24" stroke="#D97706" strokeWidth="1.8" />
                    <rect x="64" y="156" width="230" height="52" fill="#64748B" fillOpacity="0.24" stroke="#64748B" strokeWidth="1.8" />
                    <rect x="64" y="208" width="230" height="48" fill="#1E3A8A" fillOpacity="0.22" stroke="#1E3A8A" strokeWidth="1.8" />
                  </g>
                )}
                {show(2) && (
                  <g className={strokeAnim(2)}>
                    <path d="M 140 24 V 6 M 130 16 L 140 8 L 150 16" fill="none" stroke="#059669" strokeWidth="2.2" />
                    <path d="M 140 24 Q 126 58 118 88 M 140 24 Q 158 54 166 84" fill="none" stroke="#059669" strokeWidth="1.8" />
                    <line x1="250" y1="42" x2="250" y2="146" stroke="#0284C7" strokeWidth="2.4" markerEnd="url(#arrowTeal)" />
                  </g>
                )}
                {show(3) && (
                  <g className={strokeAnim(3)} fill="#64748B" fillOpacity="0.45">
                    <polygon points="88,170 112,164 118,184 94,190" />
                    <polygon points="154,176 184,168 192,190 160,196" />
                    <polygon points="222,168 258,174 250,196 218,192" />
                  </g>
                )}
                {show(4) && (
                  <g fontSize="11.5" fontWeight="700">
                    <text x="312" y="44" fill="#059669" className="dark:fill-emerald-300">
                      {L.o}
                    </text>
                    <text x="312" y="83" fill="#92400E" className="dark:fill-amber-300">
                      {L.a}
                    </text>
                    <text x="312" y="133" fill="#D97706">
                      {L.b}
                    </text>
                    <text x="312" y="186" fill="#475569" className="dark:fill-slate-300">
                      {L.c}
                    </text>
                    <text x="312" y="236" fill="#1E3A8A" className="dark:fill-blue-300">
                      {L.r}
                    </text>
                    <text x="206" y="142" fontSize="10.5" fill="#0284C7">
                      {L.leach}
                    </text>
                  </g>
                )}
              </g>
            )}

            {/* 7. GEOGRAPHY: MONSOON OROGRAPHIC RAINFALL & WIND CIRCULATION */}
            {spec.diagramKind === 'geo_climate_monsoon' && (
              <g>
                {show(1) && (
                  <g className={strokeAnim(1)}>
                    <rect x="20" y="216" width="180" height="40" fill="#0284C7" fillOpacity="0.22" stroke="#0284C7" strokeWidth="1.8" />
                    <polygon points="200,256 348,88 530,256" fill="#64748B" fillOpacity="0.16" stroke="#1E3A8A" strokeWidth="2.4" />
                  </g>
                )}
                {show(2) && (
                  <g className={strokeAnim(2)}>
                    <path d="M 48 192 H 168 Q 225 185 288 102" fill="none" stroke="#0D9488" strokeWidth="3" markerEnd="url(#arrowTeal)" />
                    <ellipse cx="290" cy="64" rx="52" ry="20" fill="#0284C7" fillOpacity="0.2" stroke="#0284C7" strokeWidth="2" />
                    <ellipse cx="332" cy="58" rx="44" ry="18" fill="#1E3A8A" fillOpacity="0.18" stroke="#1E3A8A" strokeWidth="1.8" />
                  </g>
                )}
                {show(3) && (
                  <g className={strokeAnim(3)}>
                    <path
                      d="M 252 92 L 242 132 M 272 90 L 262 138 M 292 88 L 282 128"
                      stroke="#0284C7"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                    />
                    <path d="M 382 88 L 520 202" fill="none" stroke="#D97706" strokeWidth="2.8" strokeDasharray="6 3" markerEnd="url(#arrowAmber)" />
                  </g>
                )}
                {show(4) && (
                  <g fontSize="11" fontWeight="700">
                    <text x="32" y="240" fill="#0284C7" className="dark:fill-sky-300">
                      {L.ocean}
                    </text>
                    <text x="36" y="176" fill="#0D9488" className="dark:fill-teal-300">
                      {L.monsoon}
                    </text>
                    <text x="164" y="132" fill="#0D9488">
                      {L.lift}
                    </text>
                    <text x="242" y="32" fill="#1E3A8A" className="dark:fill-blue-300">
                      {L.clouds}
                    </text>
                    <text x="126" y="158" fill="#0284C7">
                      {L.windward}
                    </text>
                    <text x="412" y="142" fill="#D97706">
                      {L.leeward}
                    </text>
                  </g>
                )}
              </g>
            )}

            {/* 8. GEOGRAPHY: ASSAM & NORTH-EAST SCHEMATIC MAP */}
            {spec.diagramKind === 'geo_assam_india_map' && (
              <g>
                {show(1) && (
                  <g className={strokeAnim(1)}>
                    <path d="M 46 66 Q 310 24 584 58" fill="none" stroke="#1E3A8A" strokeWidth="3" strokeDasharray="7 4" />
                    <path
                      d="M 62 124 L 180 112 L 320 98 L 490 74 L 580 96 L 548 164 L 410 152 L 348 192 L 245 186 L 144 166 L 74 174 Z"
                      fill="#059669"
                      fillOpacity="0.1"
                      stroke="#059669"
                      strokeWidth="1.8"
                    />
                    <path d="M 155 182 Q 250 162 342 198 L 320 226 L 165 216 Z" fill="#D97706" fillOpacity="0.14" stroke="#D97706" strokeWidth="1.6" />
                  </g>
                )}
                {show(2) && (
                  <g className={strokeAnim(2)}>
                    <path
                      d="M 556 92 C 470 112, 370 118, 286 128 C 204 136, 130 144, 62 152"
                      fill="none"
                      stroke="#0284C7"
                      strokeWidth="4.2"
                      markerEnd="url(#arrowTeal)"
                    />
                    <path d="M 412 68 L 382 115 M 234 70 L 224 132 M 332 184 L 308 130" fill="none" stroke="#0284C7" strokeWidth="2" />
                    <path d="M 380 232 Q 332 238 274 248" fill="none" stroke="#0D9488" strokeWidth="2.8" markerEnd="url(#arrowTeal)" />
                  </g>
                )}
                {show(3) && (
                  <g className={strokeAnim(3)}>
                    <ellipse cx="424" cy="112" rx="22" ry="7" fill="#059669" fillOpacity="0.45" stroke="#059669" strokeWidth="1.8" />
                    <circle cx="348" cy="128" r="7" fill="#059669" />
                    <rect x="514" y="108" width="12" height="12" rx="2" fill="#D97706" />
                    <circle cx="174" cy="138" r="6" fill="#1E3A8A" />
                  </g>
                )}
                {show(4) && (
                  <g fontSize="10.8" fontWeight="700">
                    <text x="210" y="34" fill="#1E3A8A" className="dark:fill-blue-300">
                      {L.himalaya}
                    </text>
                    <text x="256" y="108" fill="#0284C7" className="dark:fill-sky-300">
                      {L.brahmaputra}
                    </text>
                    <text x="394" y="96" fill="#059669" className="dark:fill-emerald-300">
                      {L.majuli}
                    </text>
                    <text x="308" y="152" fill="#059669">
                      {L.kaziranga}
                    </text>
                    <text x="456" y="140" fill="#D97706">
                      {L.digboi}
                    </text>
                    <text x="108" y="124" fill="#1E3A8A" className="dark:fill-blue-300">
                      {L.guwahati}
                    </text>
                    <text x="180" y="204" fill="#B45309" className="dark:fill-amber-300">
                      {L.plateau}
                    </text>
                    <text x="284" y="264" fill="#0D9488" className="dark:fill-teal-300">
                      {L.barak}
                    </text>
                  </g>
                )}
              </g>
            )}

            {/* 9. MATHEMATICS: COORDINATE GEOMETRY & SLOPE */}
            {spec.diagramKind === 'math_coordinate_geometry' && (
              <g>
                {show(1) && (
                  <g className={strokeAnim(1)} stroke="#1E3A8A" strokeWidth="2">
                    <line x1="60" y1="210" x2="580" y2="210" markerEnd="url(#arrowBlue)" />
                    <line x1="200" y1="255" x2="200" y2="25" markerEnd="url(#arrowBlue)" />
                  </g>
                )}
                {show(2) && (
                  <path
                    d="M 110 72 Q 240 245 450 56"
                    fill="none"
                    stroke="#0D9488"
                    strokeWidth="3.2"
                    className={strokeAnim(2)}
                  />
                )}
                {show(3) && (
                  <g className={strokeAnim(3)}>
                    <polygon points="290,152 390,152 390,94" fill="#D97706" fillOpacity="0.16" stroke="#D97706" strokeWidth="2" />
                    <circle cx="250" cy="160" r="5" fill="#1E3A8A" />
                  </g>
                )}
                {show(4) && (
                  <g fontSize="11.5" fontWeight="700">
                    <text x="540" y="228" fill="#1E3A8A" className="dark:fill-blue-300">
                      {L.xAxis}
                    </text>
                    <text x="210" y="34" fill="#1E3A8A" className="dark:fill-blue-300">
                      {L.yAxis}
                    </text>
                    <text x="456" y="54" fill="#0D9488">
                      {L.curve}
                    </text>
                    <text x="402" y="132" fill="#D97706">
                      {L.slope}
                    </text>
                    <text x="155" y="228" fill="#475569" className="dark:fill-slate-300">
                      {L.origin}
                    </text>
                  </g>
                )}
              </g>
            )}

            {/* 10. PHYSICS: OPTICS RAY DIAGRAM */}
            {spec.diagramKind === 'physics_optics_mechanics' && (
              <g>
                {show(1) && (
                  <g className={strokeAnim(1)}>
                    <line x1="36" y1="145" x2="604" y2="145" stroke="#64748B" strokeWidth="1.8" strokeDasharray="5 3" />
                    <path d="M 320 45 Q 345 145 320 245 Q 295 145 320 45 Z" fill="#0284C7" fillOpacity="0.18" stroke="#0284C7" strokeWidth="2.2" />
                    <line x1="150" y1="145" x2="150" y2="85" stroke="#1E3A8A" strokeWidth="3.2" markerEnd="url(#arrowBlue)" />
                  </g>
                )}
                {show(2) && (
                  <g className={strokeAnim(2)} fill="none" stroke="#D97706" strokeWidth="2.2" markerEnd="url(#arrowAmber)">
                    <path d="M 150 85 L 320 85 L 490 198" />
                    <path d="M 150 85 L 320 145 L 490 198" />
                  </g>
                )}
                {show(3) && (
                  <line x1="490" y1="145" x2="490" y2="198" stroke="#059669" strokeWidth="3.2" markerEnd="url(#arrowTeal)" className={strokeAnim(3)} />
                )}
                {show(4) && (
                  <g fontSize="11.5" fontWeight="700">
                    <text x="38" y="162" fill="#475569" className="dark:fill-slate-300">
                      {L.axis}
                    </text>
                    <text x="290" y="34" fill="#0284C7">
                      {L.lens}
                    </text>
                    <text x="128" y="74" fill="#1E3A8A" className="dark:fill-blue-300">
                      {L.obj}
                    </text>
                    <text x="468" y="220" fill="#059669">
                      {L.img}
                    </text>
                    <text x="230" y="162" fill="#D97706">
                      {L.f}
                    </text>
                    <text x="404" y="162" fill="#D97706">
                      {L.f}
                    </text>
                    <text x="136" y="162" fill="#1E3A8A">
                      {L.f2}
                    </text>
                    <text x="484" y="138" fill="#1E3A8A">
                      {L.f2}
                    </text>
                  </g>
                )}
              </g>
            )}

            {/* 11. CHEMISTRY: ATOMIC ORBITALS & ACTIVATION ENERGY */}
            {spec.diagramKind === 'chemistry_atomic_reaction' && (
              <g>
                {show(1) && (
                  <g className={strokeAnim(1)}>
                    <circle cx="156" cy="140" r="22" fill="#DC2626" fillOpacity="0.25" stroke="#DC2626" strokeWidth="2.2" />
                    <circle cx="156" cy="140" r="56" fill="none" stroke="#1E3A8A" strokeWidth="2" />
                    <circle cx="156" cy="140" r="92" fill="none" stroke="#0D9488" strokeWidth="2" strokeDasharray="5 3" />
                  </g>
                )}
                {show(2) && (
                  <g className={strokeAnim(2)} fill="#0D9488">
                    <circle cx="212" cy="140" r="5" />
                    <circle cx="100" cy="140" r="5" />
                    <circle cx="156" cy="48" r="5" />
                    <circle cx="248" cy="140" r="5" />
                  </g>
                )}
                {show(3) && (
                  <g className={strokeAnim(3)}>
                    <path d="M 330 225 V 45 M 330 225 H 600" stroke="#64748B" strokeWidth="1.8" />
                    <path d="M 352 148 Q 430 42 505 190 L 580 190" fill="none" stroke="#D97706" strokeWidth="3" />
                  </g>
                )}
                {show(4) && (
                  <g fontSize="11.2" fontWeight="700">
                    <text x="108" y="144" fill="#DC2626">
                      {L.nucleus}
                    </text>
                    <text x="96" y="34" fill="#0D9488">
                      {L.shells}
                    </text>
                    <text x="404" y="64" fill="#D97706">
                      {L.ea}
                    </text>
                    <text x="342" y="138" fill="#1E3A8A" className="dark:fill-blue-300">
                      {L.react}
                    </text>
                    <text x="498" y="212" fill="#059669">
                      {L.prod}
                    </text>
                  </g>
                )}
              </g>
            )}

            {/* 12. BIOLOGY: CELL STRUCTURE & TRANSPORT */}
            {spec.diagramKind === 'biology_cell_physiology' && (
              <g>
                {show(1) && (
                  <ellipse cx="300" cy="140" rx="180" ry="102" fill="#059669" fillOpacity="0.1" stroke="#059669" strokeWidth="3" className={strokeAnim(1)} />
                )}
                {show(2) && (
                  <g className={strokeAnim(2)}>
                    <circle cx="275" cy="136" r="40" fill="#1E3A8A" fillOpacity="0.2" stroke="#1E3A8A" strokeWidth="2.2" />
                    <circle cx="275" cy="136" r="14" fill="#1E3A8A" fillOpacity="0.45" />
                  </g>
                )}
                {show(3) && (
                  <g className={strokeAnim(3)}>
                    <ellipse cx="395" cy="108" rx="32" ry="15" transform="rotate(-18 395 108)" fill="#D97706" fillOpacity="0.24" stroke="#D97706" strokeWidth="2" />
                    <ellipse cx="205" cy="182" rx="28" ry="14" transform="rotate(14 205 182)" fill="#0D9488" fillOpacity="0.25" stroke="#0D9488" strokeWidth="2" />
                    <line x1="540" y1="220" x2="540" y2="62" stroke="#0284C7" strokeWidth="3" markerEnd="url(#arrowTeal)" />
                  </g>
                )}
                {show(4) && (
                  <g fontSize="11.2" fontWeight="700">
                    <text x="150" y="30" fill="#059669">
                      {L.membrane}
                    </text>
                    <text x="242" y="140" fill="#1E3A8A" className="dark:fill-blue-300">
                      {L.nucleus}
                    </text>
                    <text x="380" y="84" fill="#D97706">
                      {L.mito}
                    </text>
                    <text x="158" y="216" fill="#0D9488">
                      {L.chloro}
                    </text>
                    <text x="552" y="138" fill="#0284C7">
                      {L.flow}
                    </text>
                  </g>
                )}
              </g>
            )}
          </svg>
        </div>
      )}

      {/* Active Drawing Step Narration Caption Strip */}
      {activeStepInfo && (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <p className="font-medium text-slate-700 dark:text-slate-300">
            <strong className="text-[#1E3A8A] dark:text-blue-300">
              {ui.stepPrefix} {Math.min(activeStep, activeSteps.length)}/{activeSteps.length}:{' '}
              {activeStepInfo.title}
            </strong>
            <span className="mx-1.5 text-slate-400">·</span>
            <span>{activeStepInfo.caption}</span>
          </p>
        </div>
      )}
    </div>
  );
};
