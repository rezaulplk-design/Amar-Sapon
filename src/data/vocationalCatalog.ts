import { SubjectOption } from '../types/edu';

export const VOCATIONAL_SUBJECT_CATALOG: Record<string, SubjectOption> = {
  voc_it_ites: {
    id: 'voc_it_ites',
    name: 'IT / ITeS (NSQF Vocational)',
    nativeNames: {
      en: 'IT / ITeS (Vocational Elective)',
      as: 'তথ্য প্ৰযুক্তি / IT-ITeS (বৃত্তিমূলক)',
      hi: 'आईटी / आईटीईएस (व्यावसायिक)',
      bn: 'আইটি / আইটিইএস (বৃত্তিমূলক)',
    },
    description:
      'Digital Documentation, Electronic Spreadsheets, RDBMS, Web Applications, IT Security & CRM.',
    isVocational: true,
    categoryTag: 'Vocational Elective (NSQF)',
  },
  voc_tourism_hospitality: {
    id: 'voc_tourism_hospitality',
    name: 'Tourism & Hospitality (NSQF Vocational)',
    nativeNames: {
      en: 'Tourism & Hospitality (Vocational)',
      as: 'পৰ্যটন আৰু আতিথ্য (বৃত্তিমূলক)',
      hi: 'पर्यटन एवं आतिथ्य (व्यावसायिक)',
      bn: 'পর্যটন ও আতিথেয়তা (বৃত্তিমূলক)',
    },
    description:
      'Front Office Operations, Housekeeping, Food & Beverage Service, Assam Eco-Tourism & Guest Etiquette.',
    isVocational: true,
    categoryTag: 'Vocational Elective (NSQF)',
  },
  voc_retail_marketing: {
    id: 'voc_retail_marketing',
    name: 'Retail, Sales & Marketing (NSQF)',
    nativeNames: {
      en: 'Retail, Sales & Marketing (Vocational)',
      as: 'খুচুৰা ব্যৱসায়, বিক্ৰী ও বিপণন (বৃত্তিমূলক)',
      hi: 'रिटेल, सेल्स एवं मार्केटिंग (व्यावसायिक)',
      bn: 'খুচরা ব্যবসা ও বিপণন (বৃত্তিমূলক)',
    },
    description:
      'Store Operations, Merchandising, POS Billing, Customer Relationship, Inventory & Digital Sales.',
    isVocational: true,
    categoryTag: 'Vocational Elective (NSQF)',
  },
  voc_healthcare: {
    id: 'voc_healthcare',
    name: 'Healthcare & General Duty Assistant (NSQF)',
    nativeNames: {
      en: 'Healthcare & Patient Care (Vocational)',
      as: 'স্বাস্থ্যসেৱা ও ৰোগী পৰিচৰ্যা (বৃত্তিমূলক)',
      hi: 'स्वास्थ्य सेवा एवं नर्सिंग (व्यावसायिक)',
      bn: 'স্বাস্থ্যসেবা ও রোগী পরিচর্যা (বৃত্তিমূলক)',
    },
    description:
      'Hospital Hygiene, Vital Signs Monitoring, First Aid, Infection Control, Medical Terminology & Patient Care.',
    isVocational: true,
    categoryTag: 'Vocational Elective (NSQF)',
  },
  voc_beauty_wellness: {
    id: 'voc_beauty_wellness',
    name: 'Beauty & Wellness (NSQF Vocational)',
    nativeNames: {
      en: 'Beauty & Wellness (Vocational)',
      as: 'সৌন্দৰ্য চৰ্চা ও সুস্থতা (বৃত্তিমূলক)',
      hi: 'ब्यूटी एवं वेलनेस (व्यावसायिक)',
      bn: 'সৌন্দর্য চর্চা ও সুস্থতা (বৃত্তিমূলক)',
    },
    description:
      'Skincare & Haircare Anatomy, Salon Hygiene & Sterilization, Manicure/Pedicure, Yoga & Client Consultation.',
    isVocational: true,
    categoryTag: 'Vocational Elective (NSQF)',
  },
  voc_agriculture: {
    id: 'voc_agriculture',
    name: 'Agriculture & Horticulture (NSQF)',
    nativeNames: {
      en: 'Agriculture & Horticulture (Vocational)',
      as: 'কৃষি আৰু উদ্যান শস্য (বৃত্তিমূলক)',
      hi: 'कृषि एवं बागवानी (व्यावसायिक)',
      bn: 'কৃষি ও উদ্যানপালন (বৃত্তিমূলক)',
    },
    description:
      'Soil Health & Organic Manure, Nursery Management, Irrigation, Pest Control, Tea/Paddy & Floriculture.',
    isVocational: true,
    categoryTag: 'Vocational Elective (NSQF)',
  },
  voc_automotive: {
    id: 'voc_automotive',
    name: 'Automotive Service Technology (NSQF)',
    nativeNames: {
      en: 'Automotive Technology (Vocational)',
      as: 'অট’মটিভ সেৱা প্ৰযুক্তি (বৃত্তিমূলক)',
      hi: 'ऑटोमोटिव सेवा प्रौद्योगिकी (व्यावसायिक)',
      bn: 'অটোমোটিভ সার্ভিস টেকনোলজি (বৃত্তিমূলক)',
    },
    description:
      'IC Engines, Cooling & Lubrication, Transmission, Braking, Vehicle Electricals, EV Basics & Workshop Safety.',
    isVocational: true,
    categoryTag: 'Vocational Elective (NSQF)',
  },
  voc_electronics: {
    id: 'voc_electronics',
    name: 'Electronics & Hardware (NSQF Vocational)',
    nativeNames: {
      en: 'Electronics & Hardware (Vocational)',
      as: 'ইলেক্ট্ৰনিক্স ও হাৰ্ডৱেৰ (বৃত্তিমূলক)',
      hi: 'इलेक्ट्रॉनिक्स एवं हार्डवेयर (व्यावसायिक)',
      bn: 'ইলেকট্রনিক্স ও হার্ডওয়্যার (বৃত্তিমূলক)',
    },
    description:
      'Passive/Active Components, Soldering, Multimeter Diagnostics, PC Hardware, Solar Inverter & Appliance Repair.',
    isVocational: true,
    categoryTag: 'Vocational Elective (NSQF)',
  },
  voc_apparel_fashion: {
    id: 'voc_apparel_fashion',
    name: 'Apparel, Made-Ups & Home Furnishing (NSQF)',
    nativeNames: {
      en: 'Apparel, Made-Ups & Home Furnishing (Vocational)',
      as: 'বস্ত্ৰ, মেইড-আপছ ও গৃহ সজ্জা (বৃত্তিমূলক)',
      hi: 'परिधान, मेड-अप्स एवं होम फर्निशिंग (व्यावसायिक)',
      bn: 'পোশাক, মেড-আপস ও হোম ফার্নিশিং (বৃত্তিমূলক)',
    },
    description:
      'Textile Fibres & Assam Silk (Muga/Eri/Pat), Pattern Making, Sewing Machine Care, Tailoring, Made-Ups & Home Furnishing.',
    isVocational: true,
    categoryTag: 'Vocational Elective (NSQF)',
  },
  voc_bfsi: {
    id: 'voc_bfsi',
    name: 'Banking, Financial Services & Insurance (BFSI)',
    nativeNames: {
      en: 'Banking & Finance — BFSI (Vocational)',
      as: 'বেংকিং, বিত্তীয় সেৱা ও বীমা — BFSI (বৃত্তিমূলক)',
      hi: 'बैंकिंग, वित्तीय सेवाएं एवं बीमा — BFSI',
      bn: 'ব্যাংকিং, আর্থিক পরিষেবা ও বিমা — BFSI',
    },
    description:
      'KYC & Account Opening, UPI & Digital Banking, Loans, Microfinance, Life/Health Insurance & Financial Literacy.',
    isVocational: true,
    categoryTag: 'Vocational Elective (NSQF)',
  },
  voc_media_telecom: {
    id: 'voc_media_telecom',
    name: 'Media, Entertainment & Telecom (NSQF)',
    nativeNames: {
      en: 'Media & Telecom (Vocational)',
      as: 'মিডিয়া, মনোৰঞ্জন ও টেলিকম (বৃত্তিমূলক)',
      hi: 'मीडिया, मनोरंजन एवं टेलीकॉम (व्यावसायिक)',
      bn: 'মিডিয়া, বিনোদন ও টেলিকম (বৃত্তিমূলক)',
    },
    description:
      'Digital Photography, Audio/Video Editing, Storyboarding, Mobile/Optical Fibre Telecom Basics & Communication.',
    isVocational: true,
    categoryTag: 'Vocational Elective (NSQF)',
  },
  voc_plumbing_electrical: {
    id: 'voc_plumbing_electrical',
    name: 'Construction, Plumbing & Electrical Trades (NSQF)',
    nativeNames: {
      en: 'Construction, Plumbing & Electrical (Vocational)',
      as: 'নিৰ্মাণ, প্লাম্বিং ও বৈদ্যুতিক ট্ৰেড (বৃত্তিমূলক)',
      hi: 'निर्माण, प्लंबिंग एवं इलेक्ट्रिकल ट्रेड (व्यावसायिक)',
      bn: 'নির্মাণ, প্লাম্বিং ও ইলেকট্রিক্যাল ট্রেড (বৃত্তিমূলক)',
    },
    description:
      'Building Construction Basics, House Wiring, MCB/Earthing Safety, Pipe Fitting, Water Supply Systems, Blueprint Reading & Maintenance.',
    isVocational: true,
    categoryTag: 'Vocational Elective (NSQF)',
  },
};

export const VOCATIONAL_CHAPTER_TEMPLATES: Record<
  string,
  Array<{ title: string; overview: string; subtopics: string[] }>
> = {
  voc_it_ites: [
    {
      title: 'Unit 1: Digital Documentation & LibreOffice Writer / MS Word Styles',
      overview:
        'Creating custom styles, inserting images/tables, table of contents, mail merge, and professional formatting.',
      subtopics: ['Paragraph & Page Styles', 'Mail Merge Workflow', 'Templates & Table of Contents'],
    },
    {
      title: 'Unit 2: Electronic Spreadsheet (Advanced) — Formulas, Macros & Data Analysis',
      overview:
        'Consolidating data, subtotals, Goal Seek, Solver, linking sheets, sharing, and recording macros.',
      subtopics: ['What-If Analysis & Goal Seek', 'Linking & Consolidating Data', 'Recording & Running Macros'],
    },
    {
      title: 'Unit 3: Relational Database Management System (RDBMS) & SQL Queries',
      overview:
        'Primary/foreign keys, creating tables, SQL SELECT/INSERT/UPDATE/DELETE, forms, and reports.',
      subtopics: ['Tables & Primary Keys', 'SQL Queries & Clauses', 'Forms & Reports'],
    },
    {
      title: 'Unit 4: Web Applications, Cyber Security & Workplace Health Safety',
      overview:
        'Accessibility options, networking topologies, online transactions, phishing protection, and workplace ergonomics.',
      subtopics: ['Networking & Internet Safety', 'Digital Security & Passwords', 'Workplace Ergonomics & First Aid'],
    },
    {
      title: 'Unit 5: Domestic IT Helpdesk & CRM Communication Skills',
      overview:
        'Ticketing systems, customer call etiquette, SLA tracking, voice/non-voice BPO workflows, and documentation.',
      subtopics: ['CRM Ticketing Workflow', 'Client Communication', 'Troubleshooting Logs'],
    },
    {
      title: 'Unit 6: NSQF Practical Skills, Entrepreneurship & Board Exam Viva Prep',
      overview:
        'Employability skills, green IT practices, resume/portfolio building, and model practical exam exercises.',
      subtopics: ['Employability & Self-Management', 'Entrepreneurship Skills', 'Practical & Viva Questions'],
    },
  ],
  voc_tourism_hospitality: [
    {
      title: 'Unit 1: Introduction to Tourism Industry & Cultural Heritage of Assam & India',
      overview:
        'Types of tourism (eco, heritage, cultural, adventure), major destinations in Assam (Kaziranga, Majuli, Kamakhya) and India.',
      subtopics: ['Types of Tourism', 'Assam Eco & Heritage Circuits', 'Role of Ministry & ATDC'],
    },
    {
      title: 'Unit 2: Front Office Operations, Reservations & Guest Check-In/Out',
      overview:
        'Hotel classification, reservation lifecycle, check-in registration, PMS software basics, and guest billing.',
      subtopics: ['Reservation & Registration', 'Guest Cycle Stages', 'Concierge & Bell Desk'],
    },
    {
      title: 'Unit 3: Housekeeping Operations, Linen Care & Sanitation Standards',
      overview:
        'Room cleaning SOPs, bed making, cleaning agents, lost-and-found procedure, and workplace hygiene.',
      subtopics: ['Guest Room Inspection', 'Cleaning Agents & Tools', 'Linen & Laundry Flow'],
    },
    {
      title: 'Unit 4: Food & Beverage (F&B) Service & Kitchen Hygiene (FSSAI)',
      overview:
        'Menu planning, table setting styles, silver/buffet service etiquette, and food safety practices.',
      subtopics: ['Table Setting & Mise-en-Place', 'Service Styles', 'FSSAI Food Safety'],
    },
    {
      title: 'Unit 5: Hospitality Soft Skills, Grooming & Emergency Handling',
      overview:
        'Professional body language, handling guest complaints (LEARN model), fire safety, and first aid.',
      subtopics: ['Grooming & Etiquette', 'Complaint Resolution', 'Fire & Guest Safety'],
    },
    {
      title: 'Unit 6: Tour Packaging, Travel Documentation & Board Practical Assessment',
      overview:
        'Itinerary costing, passport/visa/ILP basics, green tourism, and board practical viva Q&As.',
      subtopics: ['Itinerary Design', 'Travel Permits & Ticketing', 'Board Practical & Viva'],
    },
  ],
  voc_retail_marketing: [
    {
      title: 'Unit 1: Fundamentals of Retail, Store Formats & Merchandising',
      overview:
        'Organised vs unorganised retail, department stores, supermarkets, e-commerce, and visual display rules.',
      subtopics: ['Organised vs Unorganised Retail', 'Store Formats', 'Visual Merchandising'],
    },
    {
      title: 'Unit 2: Store Operations, Stock Handling & Inventory Management',
      overview:
        'Receiving goods, bin cards, FIFO/LIFO stock rotation, shrinkage prevention, and barcode scanning.',
      subtopics: ['Goods Receiving & Inspection', 'FIFO Inventory Method', 'Stock Audit & Shrinkage'],
    },
    {
      title: 'Unit 3: Point of Sale (POS) Billing, Cash Handling & Digital Payments',
      overview:
        'Cash register operations, UPI/card terminal reconciliation, GST invoicing, and return/exchange policies.',
      subtopics: ['POS Terminal Workflow', 'UPI & Card Reconciliation', 'GST Billing & Returns'],
    },
    {
      title: 'Unit 4: Customer Service, Sales Pitching & Objection Handling',
      overview:
        'AIDA selling model, greeting customers, product feature-benefit mapping, and handling complaints.',
      subtopics: ['AIDA Sales Model', 'Cross-Selling & Upselling', 'Handling Customer Objections'],
    },
    {
      title: 'Unit 5: Digital Marketing, Consumer Rights & Retail Laws',
      overview:
        'Social media promotion, Consumer Protection Act 2019, Weights & Measures compliance, and store ethics.',
      subtopics: ['Digital Promotions', 'Consumer Protection Rights', 'Retail Compliance'],
    },
    {
      title: 'Unit 6: Store Safety, Employability & NSQF Practical Evaluation',
      overview:
        'Shop floor hazard control, PPE, teamwork, and board exam roleplay/viva preparation.',
      subtopics: ['Floor Safety & Evacuation', 'Teamwork & KPIs', 'Practical Viva Q&A'],
    },
  ],
  voc_healthcare: [
    {
      title: 'Unit 1: Healthcare Delivery System & Role of General Duty Assistant (GDA)',
      overview:
        'Primary/secondary/tertiary hospitals, hospital departments, medical ethics, and GDA responsibilities.',
      subtopics: ['Hospital Departments', 'Roles of GDA & Nurses', 'Patient Privacy & Ethics'],
    },
    {
      title: 'Unit 2: Human Anatomy Basics & Vital Signs Measurement',
      overview:
        'Recording body temperature, pulse rate, respiration rate, blood pressure (BP), and SpO2 charting.',
      subtopics: ['Organ Systems Overview', 'Thermometer & BP Cuff Use', 'Vital Chart Documentation'],
    },
    {
      title: 'Unit 3: Infection Control, Hand Hygiene & Biomedical Waste Management',
      overview:
        'WHO 5 moments of hand hygiene, PPE donning/doffing, autoclaving, and colour-coded BMW bins.',
      subtopics: ['WHO Handwashing Steps', 'Sterilization & Disinfection', 'Yellow/Red/White/Blue Bins'],
    },
    {
      title: 'Unit 4: Patient Comfort, Bed Making, Positioning & Mobility Support',
      overview:
        'Occupied/unoccupied bed making, Fowler’s/lateral positions, wheelchair transfer, and bedsore care.',
      subtopics: ['Hospital Bed Making', 'Safe Patient Transfer', 'Preventing Pressure Ulcers'],
    },
    {
      title: 'Unit 5: First Aid, Emergency Triage & Basic Medical Terminology',
      overview:
        'CPR basics, bleeding/burn/fracture first aid, common medical prefixes/suffixes, and emergency escalation.',
      subtopics: ['CPR & Choking First Aid', 'Wound & Burn Care', 'Medical Abbreviations'],
    },
    {
      title: 'Unit 6: Patient Communication, Nutrition Support & Board Practical Prep',
      overview:
        'Therapeutic communication, feeding/hydration assistance, empathetic care, and NSQF viva questions.',
      subtopics: ['Empathetic Communication', 'Therapeutic Diets', 'Practical & Viva Checklist'],
    },
  ],
  voc_beauty_wellness: [
    {
      title: 'Unit 1: Career in Beauty & Wellness, Salon Hygiene & Sterilization',
      overview:
        'Salon safety rules, sanitation vs disinfection vs sterilization, MSDS sheets, and personal grooming.',
      subtopics: ['Sanitation & Sterilization', 'Salon Workstation Setup', 'Client Hygiene Safety'],
    },
    {
      title: 'Unit 2: Skin Anatomy, Skin Types & Basic Facial Care',
      overview:
        'Epidermis/dermis structure, normal/oily/dry/combination skin diagnosis, CTM routine, and facial massage.',
      subtopics: ['Skin Layers & Functions', 'CTM Routine', 'Facial Massage Strokes'],
    },
    {
      title: 'Unit 3: Hair Structure, Scalp Analysis, Hair Care & Styling',
      overview:
        'Hair shaft layers, shampooing, conditioning, blow-drying safety, and traditional/modern styling.',
      subtopics: ['Hair & Scalp Disorders', 'Shampoo & Conditioning SOP', 'Thermal Styling Safety'],
    },
    {
      title: 'Unit 4: Manicure, Pedicure, Nail Anatomy & Mehendi / Makeup Basics',
      overview:
        'Nail structure, cuticle care, hand/foot spa massage, colour wheel, and occasion makeup hygiene.',
      subtopics: ['Nail Care Tools', 'Manicure & Pedicure Steps', 'Makeup Brush Hygiene'],
    },
    {
      title: 'Unit 5: Yoga, Nutrition, Stress Relief & Holistic Wellness',
      overview:
        'Balanced nutrition for skin/hair, basic pranayama, posture ergonomics, and wellness counselling.',
      subtopics: ['Beauty Nutrition', 'Pranayama & Posture', 'Wellness Consultation'],
    },
    {
      title: 'Unit 6: Client Consultation, Salon Entrepreneurship & Board Practical Exam',
      overview:
        'Consultation cards, patch testing, booking management, costing, and NSQF practical viva Q&As.',
      subtopics: ['Patch Test Protocol', 'Salon Record Keeping', 'Practical & Viva Prep'],
    },
  ],
  voc_agriculture: [
    {
      title: 'Unit 1: Soil Science, Soil Testing & Integrated Nutrient Management',
      overview:
        'Soil texture, pH, NPK nutrients, vermicomposting, green manuring, and soil health card interpretation.',
      subtopics: ['Soil pH & Nutrients', 'Vermicompost Production', 'Organic vs Biofertilizers'],
    },
    {
      title: 'Unit 2: Nursery Management, Seed Treatment & Plant Propagation',
      overview:
        'Seed germination testing, raised seedbeds, grafting, budding, layering, and polyhouse nurseries.',
      subtopics: ['Seed Selection & Treatment', 'Grafting & Layering', 'Nursery Care'],
    },
    {
      title: 'Unit 3: Agronomy & Regional Crops of Assam (Paddy, Tea, Pulses & Oilseeds)',
      overview:
        'Sali/Ahu/Boro rice cultivation, mustard, tea bush pruning/plucking basics, and crop rotation.',
      subtopics: ['Paddy Cultivation Practices', 'Assam Tea & Spice Basics', 'Cropping Systems'],
    },
    {
      title: 'Unit 4: Horticulture — Vegetable, Fruit & Floriculture Cultivation',
      overview:
        'Kitchen gardens, banana/citrus/pineapple orchard care, orchid & marigold floriculture, and post-harvest handling.',
      subtopics: ['Olericulture & Pomology', 'Floriculture Crops', 'Harvesting & Grading'],
    },
    {
      title: 'Unit 5: Micro-Irrigation, Water Conservation & Integrated Pest Management (IPM)',
      overview:
        'Drip/sprinkler irrigation, cultural/biological/mechanical pest control, and safe sprayer calibration.',
      subtopics: ['Drip & Sprinkler Systems', 'IPM & Bio-Pesticides', 'Sprayer Safety'],
    },
    {
      title: 'Unit 6: Agri-Business, Dairy/Poultry Integration & Board Practical Viva',
      overview:
        'FPOs, Kisan Credit Card, integrated farming systems, storage, and NSQF board practical Q&As.',
      subtopics: ['Integrated Farming System', 'Agri-Marketing & Storage', 'Practical & Viva Prep'],
    },
  ],
  voc_automotive: [
    {
      title: 'Unit 1: History of Automobiles, Vehicle Layout & Workshop Safety',
      overview:
        'Chassis & frame types, front/rear/all-wheel drive, hand/precision tools, PPE, and fire safety.',
      subtopics: ['Chassis & Drive Layouts', 'Precision Measuring Tools', 'Workshop Safety Rules'],
    },
    {
      title: 'Unit 2: Internal Combustion (IC) Engines — 2-Stroke & 4-Stroke Cycles',
      overview:
        'Engine components (piston, crankshaft, valves), petrol vs diesel cycle, cooling, and lubrication systems.',
      subtopics: ['Four-Stroke Cycle', 'Petrol vs Diesel Engines', 'Cooling & Lubrication'],
    },
    {
      title: 'Unit 3: Transmission, Clutch, Gearbox, Differential & Axles',
      overview:
        'Single-plate clutch, synchromesh gearbox, propeller shaft, differential working, and tyre maintenance.',
      subtopics: ['Clutch & Gearbox Working', 'Differential Mechanism', 'Wheel Alignment & Tyres'],
    },
    {
      title: 'Unit 4: Braking, Suspension & Steering Systems',
      overview:
        'Hydraulic disc/drum brakes, ABS basics, leaf/coil springs, shock absorbers, and power steering.',
      subtopics: ['Hydraulic & ABS Brakes', 'Suspension Components', 'Steering Geometry'],
    },
    {
      title: 'Unit 5: Automotive Electricals, Battery, Emission Norms & EV Basics',
      overview:
        '12V lead-acid battery care, starter & alternator, BS-VI emission control, and electric vehicle powertrain.',
      subtopics: ['Battery & Charging Circuit', 'BS-VI & Catalytic Converter', 'EV Motor & Battery Basics'],
    },
    {
      title: 'Unit 6: Periodic Maintenance, Customer Job Card & Board Practical Viva',
      overview:
        'Oil/filter change SOP, troubleshooting checklist, service advisor skills, and board practical exam Q&As.',
      subtopics: ['Periodic Service Checklist', 'Customer Job Card', 'Practical & Viva Exam'],
    },
  ],
  voc_electronics: [
    {
      title: 'Unit 1: Fundamentals of Electricity, Ohm’s Law & Passive Components',
      overview:
        'AC/DC basics, resistor colour coding, capacitors, inductors, transformers, and series-parallel circuits.',
      subtopics: ['Resistor Colour Code', 'Capacitors & Inductors', 'AC vs DC Circuits'],
    },
    {
      title: 'Unit 2: Semiconductors, Diodes, Transistors & Logic Gates',
      overview:
        'PN junction diodes, bridge rectifiers, Zener voltage regulator, BJT switching/amplification, and basic gates.',
      subtopics: ['Rectifiers & Regulators', 'Transistor Biasing', 'AND/OR/NOT/NAND Gates'],
    },
    {
      title: 'Unit 3: Electronic Tools, Multimeter Testing & Soldering Practice',
      overview:
        'Digital multimeter usage, breadboard prototyping, PCB soldering/desoldering SOP, and ESD safety.',
      subtopics: ['Digital Multimeter Checks', 'PCB Soldering Technique', 'ESD & Lab Safety'],
    },
    {
      title: 'Unit 4: Computer Hardware, Motherboard Assembly & Troubleshooting',
      overview:
        'SMPS power supply, CPU/RAM/SSD installation, BIOS/POST beep codes, and peripheral maintenance.',
      subtopics: ['SMPS & Motherboard Slots', 'RAM/Storage Upgrades', 'Hardware Diagnostics'],
    },
    {
      title: 'Unit 5: Home Appliances, UPS / Solar Inverter & Wiring Repair',
      overview:
        'Mixer-grinder, electric iron, ceiling fan, LED driver circuits, and solar UPS battery maintenance.',
      subtopics: ['Mixer & Iron Fault Finding', 'LED Driver Repair', 'UPS & Solar Inverter'],
    },
    {
      title: 'Unit 6: Field Technician Documentation, E-Waste & Board Practical Viva',
      overview:
        'Service estimation, e-waste disposal norms, customer communication, and NSQF board viva Q&As.',
      subtopics: ['E-Waste Management', 'Customer Service SOP', 'Board Practical & Viva'],
    },
  ],
  voc_apparel_fashion: [
    {
      title: 'Unit 1: Textile Fibres, Yarn Construction & Assam Heritage Weaves',
      overview:
        'Natural vs synthetic fibres, weave structures (plain, twill, satin), and Assam Muga, Eri, and Pat silk.',
      subtopics: ['Fibre Identification Tests', 'Basic Weave Types', 'Assam Muga, Eri & Pat'],
    },
    {
      title: 'Unit 2: Elements of Fashion Design, Colour Theory & Sketching',
      overview:
        'Line, silhouette, texture, warm/cool colour schemes, fabric draping, and seasonal fashion trends.',
      subtopics: ['Design Principles', 'Colour Wheel Harmony', 'Fashion Illustration'],
    },
    {
      title: 'Unit 3: Body Measurements, Drafting & Pattern Making Techniques',
      overview:
        'Taking accurate anthropometric measurements, basic bodice/sleeve/skirt blocks, and seam allowances.',
      subtopics: ['Measurement Charting', 'Drafting & Grading', 'Pattern Markings'],
    },
    {
      title: 'Unit 4: Sewing Machine Parts, Maintenance & Basic Stitches',
      overview:
        'Lockstitch vs overlock machines, threading, tension adjustment, hand stitches, and seam finishes.',
      subtopics: ['Sewing Machine Anatomy', 'Tension & Troubleshooting', 'Hand & Machine Stitches'],
    },
    {
      title: 'Unit 5: Garment Cutting, Made-Ups, Home Furnishing & Traditional Motifs',
      overview:
        'Fabric grain alignment, marker layout, darts/pleats/zippers, cushion/curtain/bedlinen home furnishing assembly, and traditional embroidery care.',
      subtopics: ['Fabric Layout & Cutting', 'Made-Ups & Home Furnishing', 'Darts, Plackets & Finishing'],
    },
    {
      title: 'Unit 6: Quality Inspection, Boutique Costing & Board Practical Exam',
      overview:
        'Checking garment & home furnishing defects, fabric consumption & pricing, boutique entrepreneurship, and practical viva.',
      subtopics: ['Quality Control Checklist', 'Costing & Pricing', 'Practical & Viva Q&A'],
    },
  ],
  voc_bfsi: [
    {
      title: 'Unit 1: Indian Financial System, RBI & Structure of Banking',
      overview:
        'Commercial, cooperative, RRB, and small finance banks; RBI monetary roles and financial inclusion.',
      subtopics: ['Types of Indian Banks', 'Role of RBI', 'Jan Dhan & Financial Inclusion'],
    },
    {
      title: 'Unit 2: Deposit Accounts, KYC Norms & Negotiable Instruments',
      overview:
        'Savings/Current/FD/RD accounts, KYC/AML documents, cheque crossing, endorsement, and dishonour.',
      subtopics: ['Savings vs Current vs FD', 'KYC & AML Compliance', 'Cheques & Demand Drafts'],
    },
    {
      title: 'Unit 3: Digital Banking, UPI, NEFT/RTGS/IMPS & Cyber Fraud Safety',
      overview:
        'UPI architecture, AePS micro-ATMs, NEFT/RTGS limits, OTP/phishing hygiene, and banking ombudsman.',
      subtopics: ['UPI & AePS Workflows', 'NEFT, RTGS & IMPS', 'Digital Fraud Prevention'],
    },
    {
      title: 'Unit 4: Retail Loans, Credit Score (CIBIL) & Microfinance / SHGs',
      overview:
        'Secured vs unsecured loans, EMI & interest calculation, collateral, MUDRA loans, and SHG linkage.',
      subtopics: ['EMI & Interest Basics', 'Credit Score Factors', 'MUDRA & SHG Banking'],
    },
    {
      title: 'Unit 5: Life, Health & General Insurance Principles (IRDAI)',
      overview:
        'Utmost good faith, insurable interest, indemnity, term vs endowment plans, and PMJJBY/PMSBY/PMFBY.',
      subtopics: ['Principles of Insurance', 'Term & Health Plans', 'Claim Settlement Process'],
    },
    {
      title: 'Unit 6: Mutual Funds Basics, Customer Advisory & Board Practical Viva',
      overview:
        'SIP, NAV, risk-return profiling, Business Correspondent ethics, and NSQF board viva questions.',
      subtopics: ['SIP & Compounding', 'BC/BF Customer Ethics', 'Board Practical & Viva'],
    },
  ],
  voc_media_telecom: [
    {
      title: 'Unit 1: Mass Media Basics, Visual Storytelling & Storyboarding',
      overview:
        'Print, broadcast & digital media workflows, script formatting, camera angles, and shot composition.',
      subtopics: ['Media Formats', 'Rule of Thirds & Framing', 'Storyboarding'],
    },
    {
      title: 'Unit 2: Digital Photography, Lighting & Audio Recording Fundamentals',
      overview:
        'Exposure triangle (ISO, aperture, shutter speed), three-point lighting, microphone types, and clean audio.',
      subtopics: ['Exposure Triangle', 'Three-Point Lighting', 'Microphones & Acoustics'],
    },
    {
      title: 'Unit 3: Non-Linear Video Editing, Graphic Design & Colour Correction',
      overview:
        'Timeline cutting, transitions, audio syncing, lower thirds, typography, and export codecs.',
      subtopics: ['Timeline & Cuts', 'Typography & Graphics', 'Audio Mixing & Export'],
    },
    {
      title: 'Unit 4: Telecom Basics — Cellular Generations (4G/5G) & Optical Fibre',
      overview:
        'RF spectrum, base transceiver stations, FTTH optical fibre splicing basics, and broadband troubleshooting.',
      subtopics: ['4G LTE & 5G Architecture', 'Optical Fibre & FTTH', 'Signal Testing'],
    },
    {
      title: 'Unit 5: Smartphone Hardware, Network Configuration & Customer Support',
      overview:
        'Router/Wi-Fi setup, APN settings, VoLTE diagnostics, and field telecom technician safety.',
      subtopics: ['Wi-Fi & Router Setup', 'Device Diagnostics', 'Tower & Field Safety'],
    },
    {
      title: 'Unit 6: Media Ethics, Copyright & NSQF Board Practical Assessment',
      overview:
        'Creative Commons, fact-checking, portfolio presentation, and board exam practical viva Q&As.',
      subtopics: ['Media Law & Copyright', 'Digital Portfolio', 'Practical & Viva Q&A'],
    },
  ],
  voc_plumbing_electrical: [
    {
      title: 'Unit 1: Construction Site Safety, Trade Tools, Measurement & PPE',
      overview:
        'Masonry & construction basics, electrical insulated tools, pipe wrenches, spirit level, Vernier/tape reading, and lockout-tagout safety.',
      subtopics: ['Construction Masonry & Tools', 'Insulated Tools & PPE', 'First Aid & Site Safety'],
    },
    {
      title: 'Unit 2: Domestic Electrical Wiring, Switches, MCBs & Earthing',
      overview:
        'Phase-neutral-earth coding, one-way/staircase wiring, MCB/RCCB trip protection, and plate earthing.',
      subtopics: ['Wiring Circuits & Symbols', 'MCB, ELCB & Fuse Selection', 'Pipe & Plate Earthing'],
    },
    {
      title: 'Unit 3: Electrical Motors, Inverters & Energy Meter Reading',
      overview:
        'Single-phase pump wiring, inverter changeover connection, kWh billing calculation, and fault tracing.',
      subtopics: ['Submersible & Water Pumps', 'Inverter Wiring', 'Energy & Load Calculation'],
    },
    {
      title: 'Unit 4: Plumbing Pipes, Fittings, Valves & Jointing Techniques',
      overview:
        'PVC, CPVC, PPR, and GI pipes; elbows, tees, gate/ball valves, solvent cement, and threading.',
      subtopics: ['CPVC vs PVC vs GI Pipes', 'Solvent Cement & Threading', 'Valves & Taps'],
    },
    {
      title: 'Unit 5: Sanitary Fixtures, Rainwater Harvesting & Drainage Maintenance',
      overview:
        'Traps (P/S/bottle), overhead tank piping, leak repair, rainwater filtration, and septic slope norms.',
      subtopics: ['Water Traps & Fixtures', 'Overhead Tank Layout', 'Rainwater Harvesting'],
    },
    {
      title: 'Unit 6: Construction Blueprint Reading, Material Estimation & Board Viva',
      overview:
        'Reading civil, wiring, and plumbing layout drawings, bill of materials (BOM) estimation, and NSQF viva Q&As.',
      subtopics: ['Civil & Layout Blueprint Reading', 'Bill of Materials Costing', 'Practical & Viva Prep'],
    },
  ],
};
