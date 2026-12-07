import type { LiveSession, SyllabusChapter, VideoLesson } from '../types/edu.ts';

export const SYLLABUS_CHAPTERS: SyllabusChapter[] = [
  // ================= SEBA TRACK =================
  {
    id: 'seba-sci-ch10',
    track: 'SEBA',
    subject: 'General Science',
    classOrLevel: 'Class 10 (HSLC)',
    chapterNumber: 10,
    title: 'Light — Reflection and Refraction',
    isFreeSample: true,
    topics: [
      { id: 'seba-sci-10-t1', title: 'Laws of Reflection & Spherical Mirrors', estimatedMinutes: 25 },
      { id: 'seba-sci-10-t2', title: 'Mirror Formula & Magnification Sign Convention', estimatedMinutes: 30 },
      { id: 'seba-sci-10-t3', title: 'Snell’s Law of Refraction & Refractive Index', estimatedMinutes: 25 },
      { id: 'seba-sci-10-t4', title: 'Lens Formula & Power of a Lens (Dioptre)', estimatedMinutes: 30 },
    ],
    notes: {
      overview:
        'Spherical mirrors (concave and convex) and spherical lenses form the foundation of geometric optics in SEBA HSLC General Science. Using the New Cartesian Sign Convention, distances measured in the direction of incident light are positive, while those opposite to it are negative. Concave mirrors converge parallel rays and form real or virtual images depending on object distance; convex mirrors always produce diminished, erect virtual images.',
      formulasAndRules: [
        'Mirror Formula: 1/f = 1/v + 1/u, where f = focal length, v = image distance, u = object distance',
        'Magnification (Mirror): m = h\'/h = -v/u',
        'Snell’s Law: sin(i) / sin(r) = n₂₁ (constant for a given media pair)',
        'Lens Formula: 1/f = 1/v - 1/u',
        'Power of a Lens: P = 1 / f (in metres), SI Unit = Dioptre (D)',
      ],
      commonMistakes: [
        'Forgetting that object distance (u) is always negative in the New Cartesian Sign Convention.',
        'Confusing the sign in the mirror formula (+1/u) with the lens formula (-1/u).',
        'Using focal length in centimetres instead of metres when computing Lens Power in Dioptres.',
      ],
    },
    qaBank: [
      {
        id: 'seba-sci-10-q2a',
        marks: 2,
        examYearTag: 'SEBA HSLC 2023',
        question: 'Define the principal focus of a concave mirror and state its relation with the radius of curvature.',
        answer:
          'The principal focus (F) of a concave mirror is a point on the principal axis where light rays parallel to the principal axis converge after reflection from the mirror. For spherical mirrors of small aperture, the radius of curvature (R) is equal to twice the focal length (f), i.e., R = 2f.',
        keyPoints: [
          'Rays parallel to principal axis converge at F after reflection.',
          'Formula: R = 2f or f = R / 2.',
        ],
      },
      {
        id: 'seba-sci-10-q2b',
        marks: 2,
        examYearTag: 'SEBA HSLC 2022',
        question: 'Why do we prefer a convex mirror as a rear-view mirror in vehicles?',
        answer:
          'A convex mirror is preferred as a rear-view mirror because it always forms an erect, though diminished, image of distant objects and curves outward to provide a much wider field of view than a plane mirror, enabling drivers to monitor traffic safely behind them.',
        keyPoints: [
          'Always forms an erect virtual image.',
          'Provides a wider field of view due to outward curvature.',
        ],
      },
      {
        id: 'seba-sci-10-q3a',
        marks: 3,
        examYearTag: 'SEBA HSLC 2024',
        question: 'An object 4 cm in size is placed at 25 cm in front of a concave mirror of focal length 15 cm. Find the position and nature of the image.',
        answer:
          'Given: h = +4 cm, u = -25 cm, f = -15 cm. Using Mirror Formula: 1/v + 1/u = 1/f => 1/v = 1/(-15) - 1/(-25) = -1/15 + 1/25 = (-5 + 3)/75 = -2/75. Therefore, v = -37.5 cm. Since v is negative, the image is formed 37.5 cm in front of the mirror. Magnification m = -v/u = -(-37.5)/(-25) = -1.5. Hence the image is real, inverted, and enlarged (height = -6 cm).',
        keyPoints: [
          'Apply sign convention: u = -25 cm, f = -15 cm.',
          'Compute v = -37.5 cm (in front of mirror).',
          'State nature: real, inverted, magnified (6 cm).',
        ],
      },
      {
        id: 'seba-sci-10-q4a',
        marks: 4,
        examYearTag: 'SEBA HSLC Model',
        question: 'State the two laws of refraction of light. If the speed of light in glass is 2 × 10⁸ m/s and in vacuum is 3 × 10⁸ m/s, find the refractive index of glass and explain what the value physically signifies.',
        answer:
          'Laws of Refraction: (1) The incident ray, the refracted ray, and the normal to the interface of two transparent media at the point of incidence all lie in the same plane. (2) Snell’s Law: The ratio of sine of angle of incidence to the sine of angle of refraction is constant for light of a given colour and a given pair of media (sin i / sin r = n₂₁).\n\nCalculation: Absolute refractive index of glass n_g = c / v = (3 × 10⁸ m/s) / (2 × 10⁸ m/s) = 1.5. Physical significance: Light travels 1.5 times slower in glass than in vacuum, indicating glass is optically denser than air/vacuum.',
        keyPoints: [
          'State coplanar law and Snell’s Law accurately.',
          'Show n = c / v = 1.5 calculation with units cancelling.',
          'Explain optical density and speed reduction.',
        ],
      },
    ],
    mcqs: [
      {
        id: 'seba-sci-10-mcq1',
        question: 'The focal length of a convex lens is 50 cm. What is its optical power?',
        options: ['+2.0 D', '-2.0 D', '+0.5 D', '+5.0 D'],
        correctIndex: 0,
        explanation: 'Convert f = 50 cm = 0.5 m. Power P = 1 / 0.5 = +2.0 Dioptre.',
      },
      {
        id: 'seba-sci-10-mcq2',
        question: 'Where should an object be placed in front of a convex lens to get a real image of the same size?',
        options: ['At focus F₁', 'At 2F₁', 'Between F₁ and 2F₁', 'At infinity'],
        correctIndex: 1,
        explanation: 'An object placed at 2F₁ produces a real, inverted image of equal size at 2F₂.',
      },
    ],
  },
  {
    id: 'seba-math-ch4',
    track: 'SEBA',
    subject: 'Mathematics',
    classOrLevel: 'Class 10 (HSLC)',
    chapterNumber: 4,
    title: 'Quadratic Equations & Discriminant Analysis',
    isFreeSample: false,
    topics: [
      { id: 'seba-m-4-t1', title: 'Standard Form ax² + bx + c = 0 & Factorisation', estimatedMinutes: 25 },
      { id: 'seba-m-4-t2', title: 'Quadratic Formula (Sridharacharya Method)', estimatedMinutes: 30 },
      { id: 'seba-m-4-t3', title: 'Nature of Roots via Discriminant D = b² - 4ac', estimatedMinutes: 25 },
    ],
    notes: {
      overview:
        'A quadratic equation in variable x has the standard form ax² + bx + c = 0 where a, b, c are real numbers and a ≠ 0. Roots are found either by splitting the middle term or applying the quadratic formula x = [-b ± √(b² - 4ac)] / 2a.',
      formulasAndRules: [
        'Standard Form: ax² + bx + c = 0 (a ≠ 0)',
        'Discriminant: D = b² - 4ac',
        'D > 0: Two distinct real roots | D = 0: Two equal real roots | D < 0: No real roots',
      ],
      commonMistakes: [
        'Omitting the condition a ≠ 0 when defining a quadratic equation.',
        'Dropping the negative sign on b or c when substituting into b² - 4ac.',
      ],
    },
    qaBank: [
      {
        id: 'seba-m-4-q2',
        marks: 2,
        examYearTag: 'SEBA HSLC 2023',
        question: 'Find the value of k for which the quadratic equation 2x² + kx + 3 = 0 has two equal real roots.',
        answer:
          'For equal real roots, Discriminant D = b² - 4ac = 0. Here a = 2, b = k, c = 3. Thus k² - 4(2)(3) = 0 => k² = 24 => k = ±√24 = ±2√6.',
        keyPoints: ['Set D = 0.', 'Substitute a = 2, b = k, c = 3.', 'Keep ± sign for k = ±2√6.'],
      },
      {
        id: 'seba-m-4-q3',
        marks: 3,
        examYearTag: 'SEBA HSLC 2022',
        question: 'Find two consecutive positive integers, sum of whose squares is 365.',
        answer:
          'Let the integers be x and x + 1. According to the problem: x² + (x + 1)² = 365 => 2x² + 2x + 1 - 365 = 0 => x² + x - 182 = 0. Factorising: (x + 14)(x - 13) = 0. Since x is positive, x = 13. Therefore, the two integers are 13 and 14.',
        keyPoints: ['Form equation x² + (x+1)² = 365.', 'Simplify to x² + x - 182 = 0.', 'Reject negative root -14.'],
      },
      {
        id: 'seba-m-4-q4',
        marks: 4,
        examYearTag: 'SEBA HSLC 2024',
        question: 'A train travels 360 km at a uniform speed. If the speed had been 5 km/h more, it would have taken 1 hour less for the same journey. Find the speed of the train.',
        answer:
          'Let uniform speed be x km/h. Original time = 360/x hours. Increased speed = (x + 5) km/h, new time = 360/(x + 5) hours. Difference: 360/x - 360/(x + 5) = 1. Multiplying by x(x + 5): 360(x + 5) - 360x = x² + 5x => x² + 5x - 1800 = 0. Factorising: (x + 45)(x - 40) = 0. Since speed cannot be negative, x = 40 km/h.',
        keyPoints: ['Time = Distance / Speed.', 'Set up 360/x - 360/(x+5) = 1.', 'Solve x² + 5x - 1800 = 0 => 40 km/h.'],
      },
    ],
    mcqs: [
      {
        id: 'seba-m-4-mcq1',
        question: 'If the roots of ax² + bx + c = 0 are equal, then c is equal to:',
        options: ['b² / 4a', '-b² / 4a', 'b / 2a', 'b² / 2a'],
        correctIndex: 0,
        explanation: 'D = b² - 4ac = 0 => 4ac = b² => c = b² / 4a.',
      },
    ],
  },
  {
    id: 'seba-soc-assam',
    track: 'SEBA',
    subject: 'Social Science',
    classOrLevel: 'Class 10 (HSLC)',
    chapterNumber: 1,
    title: 'Partition of Bengal (1905) & Swadeshi Movement',
    isFreeSample: false,
    topics: [
      { id: 'seba-soc-1-t1', title: 'Lord Curzon’s Partition Plan & Administrative Pretext', estimatedMinutes: 20 },
      { id: 'seba-soc-1-t2', title: 'Boycott, Swadeshi & National Education in Assam/Bengal', estimatedMinutes: 30 },
      { id: 'seba-soc-1-t3', title: 'Annulment of Partition (1911) & Creation of Assam Chief Commissionership', estimatedMinutes: 20 },
    ],
    notes: {
      overview:
        'Lord Curzon partitioned Bengal on 16 October 1905, merging Eastern Bengal with Assam to create "Eastern Bengal and Assam" with Dhaka as its capital. While Britain cited administrative convenience, the real motive was to weaken rising nationalist unity. This sparked the Swadeshi and Boycott movements across Bengal and Assam.',
      formulasAndRules: [
        'Date of Implementation: 16 October 1905 (observed as Raksha Bandhan & Mourning Day)',
        'Key Assam Leaders: Ambikagiri Raichoudhury, Padmanath Gohain Baruah, Manik Chandra Barua',
        'Annulment: 12 December 1911 at the Delhi Durbar by King George V',
      ],
      commonMistakes: [
        'Mixing up the announcement date (19 July 1905) with the enforcement date (16 October 1905).',
      ],
    },
    qaBank: [
      {
        id: 'seba-soc-1-q2',
        marks: 2,
        examYearTag: 'SEBA HSLC 2023',
        question: 'Mention two ways in which the Swadeshi Movement influenced Assam.',
        answer:
          'First, nationalist newspapers and literary associations such as the Assam Association protested the merger with East Bengal. Second, leaders like Ambikagiri Raichoudhury inspired youth through revolutionary plays and promotion of indigenous Assamese handloom and khadi.',
        keyPoints: ['Assam Association political protests.', 'Indigenous weaving and Ambikagiri Raichoudhury’s cultural awakening.'],
      },
      {
        id: 'seba-soc-1-q3',
        marks: 3,
        examYearTag: 'SEBA HSLC 2022',
        question: 'What were the three major objectives of Lord Curzon behind the Partition of Bengal in 1905?',
        answer:
          '1) To break the political solidarity of Bengali-speaking nationalists who led the Indian National Congress.\n2) To create a communal rift between Hindu-majority West Bengal and Muslim-majority Eastern Bengal.\n3) To appease European tea planters in Assam by linking Assam directly with the port of Chittagong.',
        keyPoints: ['Weaken Congress leadership.', 'Divide-and-rule strategy.', 'Commercial benefit for tea export via Chittagong.'],
      },
      {
        id: 'seba-soc-1-q4',
        marks: 4,
        examYearTag: 'SEBA HSLC 2024',
        question: 'Discuss the constructive programmes undertaken during the Swadeshi Movement in education, industry, and national culture.',
        answer:
          'Constructive Swadeshi transformed protest into self-reliance (Atma Shakti): (1) National Education: Establishment of National Council of Education (1906), Bengal National College under Aurobindo Ghosh, and technical schools. (2) Indigenous Industry: Founding of Bengal Chemicals (Acharya Prafulla Chandra Ray), Banga Lakshmi Cotton Mills, and indigenous banking/insurance. (3) Culture & Press: Songs by Rabindranath Tagore ("Amar Sonar Bangla"), Mukunda Das’s folk plays, and nationalist journals like Bande Mataram and Jugantar.',
        keyPoints: ['National Council of Education.', 'Bengal Chemicals & Swadeshi mills.', 'Tagore’s songs and nationalist press.'],
      },
    ],
    mcqs: [
      {
        id: 'seba-soc-1-mcq1',
        question: 'Who founded Bengal Chemicals & Pharmaceutical Works during the Swadeshi era?',
        options: ['Acharya Prafulla Chandra Ray', 'Surendranath Banerjee', 'Bipin Chandra Pal', 'Rashbehari Ghosh'],
        correctIndex: 0,
        explanation: 'Acharya Prafulla Chandra Ray pioneered indigenous pharmaceutical manufacturing via Bengal Chemicals.',
      },
    ],
  },

  // ================= CBSE TRACK =================
  {
    id: 'cbse-phy-ch12',
    track: 'CBSE',
    subject: 'Physics',
    classOrLevel: 'Class 12 (NCERT)',
    chapterNumber: 12,
    title: 'Current Electricity & Kirchhoff’s Laws',
    isFreeSample: true,
    topics: [
      { id: 'cbse-phy-12-t1', title: 'Drift Velocity, Mobility & Ohm’s Law Derivation', estimatedMinutes: 30 },
      { id: 'cbse-phy-12-t2', title: 'EMF, Terminal Voltage & Internal Resistance of a Cell', estimatedMinutes: 25 },
      { id: 'cbse-phy-12-t3', title: 'Kirchhoff’s Junction Rule & Loop Rule', estimatedMinutes: 30 },
      { id: 'cbse-phy-12-t4', title: 'Balanced Wheatstone Bridge Principle', estimatedMinutes: 25 },
    ],
    notes: {
      overview:
        'Current electricity bridges microscopic electron drift with macroscopic circuit laws. Free electrons accelerate opposite to the applied electric field between collisions, yielding a steady drift velocity v_d = (eEτ)/m. Kirchhoff’s two rules conserve electric charge (junction rule) and electrostatic energy (loop rule) in multi-loop networks.',
      formulasAndRules: [
        'Drift Velocity: v_d = (eEτ) / m',
        'Current & Drift Relation: I = n e A v_d',
        'Terminal Potential Difference: V = E - I r (during discharging)',
        'Wheatstone Bridge Balance Condition: R₁ / R₂ = R₃ / R₄',
      ],
      commonMistakes: [
        'Reversing the sign of potential drop when traversing against current in Kirchhoff’s Loop Rule.',
        'Confusing EMF (open-circuit potential difference) with terminal voltage when current flows.',
      ],
    },
    qaBank: [
      {
        id: 'cbse-phy-12-q2',
        marks: 2,
        examYearTag: 'CBSE 2024',
        question: 'Define relaxation time of free electrons. How does resistivity of a metallic conductor change with rise in temperature?',
        answer:
          'Relaxation time (τ) is the average time interval between two successive collisions of a free electron with positive metal ions inside a conductor. As temperature rises, thermal agitation increases collision frequency, reducing τ. Since resistivity ρ = m / (n e² τ), resistivity increases with temperature.',
        keyPoints: ['Average time between collisions (τ).', 'ρ ∝ 1/τ; higher T reduces τ, increasing ρ.'],
      },
      {
        id: 'cbse-phy-12-q3',
        marks: 3,
        examYearTag: 'CBSE 2023',
        question: 'Derive the relation between electric current I and drift velocity v_d for a conductor of cross-sectional area A and electron number density n.',
        answer:
          'Consider a cylindrical conductor of area A and free electron density n. In time Δt, electrons move a distance Δx = v_d Δt. Volume swept = A v_d Δt. Number of electrons crossing = n A v_d Δt. Total charge crossing ΔQ = n e A v_d Δt. Since current I = ΔQ / Δt, we obtain I = n e A v_d.',
        keyPoints: ['Volume = A v_d Δt.', 'Charge ΔQ = n e A v_d Δt.', 'Result: I = n e A v_d.'],
      },
      {
        id: 'cbse-phy-12-q4',
        marks: 4,
        examYearTag: 'CBSE Sample Paper',
        question: 'State Kirchhoff’s two rules for electrical networks and use them to derive the balance condition for a Wheatstone bridge.',
        answer:
          '1) Junction Rule (Conservation of Charge): At any junction, algebraic sum of currents is zero (ΣI = 0).\n2) Loop Rule (Conservation of Energy): Algebraic sum of changes in potential around any closed loop is zero (ΣΔV = 0).\n\nBridge Derivation: In a Wheatstone bridge with resistors R₁, R₂, R₃, R₄ and galvanometer current I_g = 0 at balance: I₁ = I₃ and I₂ = I₄. Applying Loop Rule to loop ABDA: -I₁R₁ + I₂R₂ = 0 => I₁/I₂ = R₂/R₁. Applying Loop Rule to loop BCDB: -I₃R₃ + I₄R₄ = 0 => I₁/I₂ = R₄/R₃. Equating gives R₁/R₂ = R₃/R₄.',
        keyPoints: ['State both conservation principles.', 'Set I_g = 0 at null deflection.', 'Solve two independent loops to obtain R₁/R₂ = R₃/R₄.'],
      },
    ],
    mcqs: [
      {
        id: 'cbse-phy-12-mcq1',
        question: 'Kirchhoff’s First Law (ΣI = 0) and Second Law (ΣΔV = 0) are based respectively on conservation of:',
        options: ['Charge and Energy', 'Energy and Charge', 'Momentum and Charge', 'Mass and Energy'],
        correctIndex: 0,
        explanation: 'Junction rule conserves electric charge; Loop rule conserves energy in a conservative electrostatic field.',
      },
    ],
  },
  {
    id: 'cbse-chem-ch2',
    track: 'CBSE',
    subject: 'Chemistry',
    classOrLevel: 'Class 12 (NCERT)',
    chapterNumber: 2,
    title: 'Electrochemistry & Nernst Equation',
    isFreeSample: false,
    topics: [
      { id: 'cbse-chem-2-t1', title: 'Galvanic Cells & Standard Electrode Potential', estimatedMinutes: 25 },
      { id: 'cbse-chem-2-t2', title: 'Nernst Equation & Equilibrium Constant Kc', estimatedMinutes: 30 },
      { id: 'cbse-chem-2-t3', title: 'Kohlrausch’s Law & Molar Conductivity', estimatedMinutes: 25 },
    ],
    notes: {
      overview:
        'Electrochemistry relates spontaneous chemical redox reactions to electrical work (ΔG° = -nFE°_cell). The Nernst equation quantifies how cell potential varies with ion concentration and temperature.',
      formulasAndRules: [
        'Nernst Equation (at 298 K): E_cell = E°_cell - (0.0591 / n) log₁₀(Q)',
        'Gibbs Energy: ΔG° = -n F E°_cell (F = 96487 C/mol)',
        'Kohlrausch Law: Λ°_m(AxBy) = x λ°(A^y+) + y λ°(B^x-)',
      ],
      commonMistakes: [
        'Using natural log (ln) with 0.0591 instead of base-10 log (log₁₀).',
      ],
    },
    qaBank: [
      {
        id: 'cbse-chem-2-q2',
        marks: 2,
        examYearTag: 'CBSE 2023',
        question: 'State Kohlrausch’s law of independent migration of ions and give one application.',
        answer:
          'At infinite dilution, when dissociation is complete, each ion makes a definite contribution towards molar conductivity of the electrolyte irrespective of the nature of the other ion associated with it. Application: Calculating Λ°_m for weak electrolytes like CH₃COOH.',
        keyPoints: ['Independent ionic contribution at infinite dilution.', 'Determines Λ°_m of weak electrolytes.'],
      },
      {
        id: 'cbse-chem-2-q3',
        marks: 3,
        examYearTag: 'CBSE 2024',
        question: 'Calculate the EMF of the cell Mg(s) | Mg²⁺(0.001 M) || Cu²⁺(0.0001 M) | Cu(s) at 298 K. Given E°_cell = 2.71 V.',
        answer:
          'Reaction: Mg + Cu²⁺ → Mg²⁺ + Cu (n = 2). Nernst Equation: E_cell = 2.71 - (0.0591 / 2) log([Mg²⁺]/[Cu²⁺]) = 2.71 - 0.02955 log(10⁻³ / 10⁻⁴) = 2.71 - 0.02955 × log(10) = 2.71 - 0.02955 = 2.68 V.',
        keyPoints: ['Identify n = 2 electrons.', 'Substitute Q = 10⁻³ / 10⁻⁴ = 10.', 'E_cell = 2.68 V.'],
      },
      {
        id: 'cbse-chem-2-q4',
        marks: 4,
        examYearTag: 'CBSE Sample Paper',
        question: 'Explain Faraday’s two laws of electrolysis and calculate the mass of copper deposited at cathode when 2 A current is passed through CuSO₄ solution for 30 minutes (At. mass Cu = 63.5 g/mol).',
        answer:
          'First Law: Mass deposited is proportional to charge passed (w = Z I t).\nSecond Law: When same charge passes through different electrolytes, masses deposited are proportional to their chemical equivalent weights.\n\nCalculation: Q = I × t = 2 A × (30 × 60 s) = 3600 C. Cu²⁺ + 2e⁻ → Cu requires 2F = 2 × 96500 C to deposit 63.5 g. Mass deposited = (63.5 × 3600) / (2 × 96500) = 1.184 g.',
        keyPoints: ['State both laws clearly.', 'Convert 30 min = 1800 s.', 'Use 2F for Cu²⁺ reduction => 1.184 g.'],
      },
    ],
    mcqs: [
      {
        id: 'cbse-chem-2-mcq1',
        question: 'At equilibrium, the cell potential E_cell is equal to:',
        options: ['Zero', 'E°_cell', 'RT / nF', 'Infinity'],
        correctIndex: 0,
        explanation: 'At equilibrium ΔG = 0, so E_cell = 0 and Q = Kc.',
      },
    ],
  },

  // ================= JEE TRACK =================
  {
    id: 'jee-phy-rot',
    track: 'JEE',
    subject: 'Physics',
    classOrLevel: 'JEE Main & Advanced',
    chapterNumber: 7,
    title: 'Rotational Dynamics & Moment of Inertia',
    isFreeSample: true,
    topics: [
      { id: 'jee-phy-7-t1', title: 'Parallel & Perpendicular Axis Theorems', estimatedMinutes: 35 },
      { id: 'jee-phy-7-t2', title: 'Torque, Angular Momentum Conservation (L = Iω)', estimatedMinutes: 40 },
      { id: 'jee-phy-7-t3', title: 'Rolling Without Slipping on Inclined Planes', estimatedMinutes: 40 },
    ],
    notes: {
      overview:
        'Rigid body rotation extends Newton’s laws using Torque (τ = r × F = Iα) and Angular Momentum (L = r × p = Iω). Pure rolling combines translation of the centre of mass and rotation about the centre of mass such that the point of contact has zero instantaneous velocity relative to the surface (v_cm = ωR).',
      formulasAndRules: [
        'Parallel Axis Theorem: I = I_cm + M d²',
        'Perpendicular Axis Theorem (planar lamina): I_z = I_x + I_y',
        'Rolling Acceleration on Incline θ: a = (g sinθ) / (1 + I_cm / MR²)',
        'Total Kinetic Energy in Rolling: K = ½ M v_cm² (1 + k² / R²)',
      ],
      commonMistakes: [
        'Applying the Perpendicular Axis Theorem to 3D bodies like spheres or cylinders (valid only for 2D planar laminas).',
        'Assuming static friction always equals μ_s N during pure rolling.',
      ],
    },
    qaBank: [
      {
        id: 'jee-phy-7-q2',
        marks: 2,
        examYearTag: 'JEE Concept Core',
        question: 'State the conditions under which angular momentum of a particle or system remains conserved.',
        answer:
          'Since net external torque τ_ext = dL / dt, total angular momentum L of a system remains conserved whenever the net external torque acting on the system about the chosen axis is zero (τ_ext = 0).',
        keyPoints: ['τ_ext = dL / dt.', 'Zero net external torque => L = constant.'],
      },
      {
        id: 'jee-phy-7-q3',
        marks: 3,
        examYearTag: 'JEE Main 2024',
        question: 'A solid cylinder and a hollow cylinder of equal mass M and radius R roll down an inclined plane without slipping from rest. Which reaches the bottom first and why?',
        answer:
          'Acceleration down an incline is a = (g sinθ) / (1 + k²/R²). For a solid cylinder, k²/R² = 1/2, giving a_solid = (2/3) g sinθ. For a hollow cylinder, k²/R² = 1, giving a_hollow = (1/2) g sinθ. Since a_solid > a_hollow, the solid cylinder reaches the bottom first.',
        keyPoints: ['Solid cylinder I = ½MR² => a = (2/3)g sinθ.', 'Hollow cylinder I = MR² => a = (1/2)g sinθ.'],
      },
      {
        id: 'jee-phy-7-q4',
        marks: 4,
        examYearTag: 'JEE Advanced Prep',
        question: 'Derive the expression for minimum coefficient of static friction μ_min required for a rigid body of radius of gyration k to roll without slipping down an incline of angle θ.',
        answer:
          'Along the incline: Mg sinθ - f_s = M a_cm. Torque about CM: f_s R = I_cm α = (M k²)(a_cm / R), so f_s = M a_cm (k²/R²). Substituting gives a_cm = (g sinθ) / (1 + k²/R²), and f_s = (Mg sinθ) / (1 + R²/k²). For no slipping, f_s ≤ μ_s N = μ_s Mg cosθ. Thus μ_min = (tanθ) / (1 + R²/k²).',
        keyPoints: ['Force equation & torque equation about CM.', 'No-slip condition a_cm = αR.', 'Inequality f_s ≤ μ_s Mg cosθ.'],
      },
    ],
    mcqs: [
      {
        id: 'jee-phy-7-mcq1',
        question: 'A solid sphere rolls without slipping down a 30° incline. Its linear acceleration is:',
        options: ['(5/14)g', '(5/7)g', '(1/3)g', '(2/5)g'],
        correctIndex: 0,
        explanation: 'For solid sphere k²/R² = 2/5. a = g sin30° / (1 + 2/5) = (g/2) / (7/5) = (5/14)g.',
      },
      {
        id: 'jee-phy-7-mcq2',
        question: 'Moment of inertia of a uniform circular disc of mass M and radius R about a tangent in its own plane is:',
        options: ['(5/4)MR²', '(3/2)MR²', '(1/2)MR²', '(1/4)MR²'],
        correctIndex: 0,
        explanation: 'Diameter I_d = ¼MR². By parallel axis theorem: I_tangent = ¼MR² + MR² = (5/4)MR².',
      },
    ],
  },
  {
    id: 'jee-math-calc',
    track: 'JEE',
    subject: 'Mathematics',
    classOrLevel: 'JEE Main & Advanced',
    chapterNumber: 5,
    title: 'Definite Integration & King’s Property',
    isFreeSample: false,
    topics: [
      { id: 'jee-m-5-t1', title: 'Fundamental Theorem of Calculus & Leibniz Rule', estimatedMinutes: 35 },
      { id: 'jee-m-5-t2', title: 'King’s Property ∫f(x)dx = ∫f(a+b-x)dx', estimatedMinutes: 40 },
      { id: 'jee-m-5-t3', title: 'Reduction Formulas & Area Bounded by Curves', estimatedMinutes: 35 },
    ],
    notes: {
      overview:
        'Definite integration is one of the highest-weightage chapters in JEE Main & Advanced. Mastering symmetry properties—especially King’s Property and Queen’s Property—allows rapid evaluation of trigonometric and logarithmic integrals.',
      formulasAndRules: [
        'King’s Property: ∫[a to b] f(x) dx = ∫[a to b] f(a + b - x) dx',
        'Even/Odd Symmetry: ∫[-a to a] f(x) dx = 2∫[0 to a] f(x) dx if even, 0 if odd',
        'Leibniz Differentiation Rule: d/dx ∫[g(x) to h(x)] f(t) dt = f(h(x))h\'(x) - f(g(x))g\'(x)',
      ],
      commonMistakes: [
        'Forgetting to check domain discontinuities inside [a, b] before integrating.',
      ],
    },
    qaBank: [
      {
        id: 'jee-m-5-q2',
        marks: 2,
        examYearTag: 'JEE Main 2023',
        question: 'Evaluate I = ∫[0 to π/2] sin²x / (sin²x + cos²x) dx? Better: evaluate ∫[0 to π/2] √sin x / (√sin x + √cos x) dx.',
        answer:
          'Let I = ∫[0 to π/2] √sin x / (√sin x + √cos x) dx. Applying King’s Property (x → π/2 - x): I = ∫[0 to π/2] √cos x / (√cos x + √sin x) dx. Adding both equations: 2I = ∫[0 to π/2] 1 dx = π/2 => I = π/4.',
        keyPoints: ['Substitute x → π/2 - x.', 'Add original and transformed integrals: 2I = π/2.'],
      },
      {
        id: 'jee-m-5-q3',
        marks: 3,
        examYearTag: 'JEE Main 2024',
        question: 'Evaluate I = ∫[0 to π/4] log(1 + tan x) dx using definite integral properties.',
        answer:
          'Using x → π/4 - x: I = ∫[0 to π/4] log(1 + tan(π/4 - x)) dx = ∫[0 to π/4] log(1 + (1 - tan x)/(1 + tan x)) dx = ∫[0 to π/4] log(2 / (1 + tan x)) dx = ∫[0 to π/4] log 2 dx - I. Thus 2I = (π/4) log 2 => I = (π/8) log 2.',
        keyPoints: ['Expand tan(π/4 - x) = (1 - tan x)/(1 + tan x).', 'Isolate log 2 - log(1 + tan x).'],
      },
      {
        id: 'jee-m-5-q4',
        marks: 4,
        examYearTag: 'JEE Advanced Pattern',
        question: 'Find the derivative of F(x) = ∫[x² to x³] (1 / log t) dt for x > 1 using the Leibniz rule and evaluate F\'(2).',
        answer:
          'By Leibniz’s Rule: F\'(x) = (1 / log(x³)) · d/dx(x³) - (1 / log(x²)) · d/dx(x²) = 3x² / (3 log x) - 2x / (2 log x) = (x² - x) / log x. At x = 2: F\'(2) = (4 - 2) / log 2 = 2 / ln 2.',
        keyPoints: ['Differentiate upper and lower limits.', 'Use log(x^k) = k log x.', 'Evaluate at x = 2 cleanly.'],
      },
    ],
    mcqs: [
      {
        id: 'jee-m-5-mcq1',
        question: 'The value of ∫[-1 to 1] x³ cos⁴x dx is:',
        options: ['0', '2/5', 'π/4', '1'],
        correctIndex: 0,
        explanation: 'f(-x) = (-x)³ cos⁴(-x) = -f(x), so the integrand is odd over symmetric interval [-1, 1], giving 0.',
      },
    ],
  },

  // ================= NEET TRACK =================
  {
    id: 'neet-bio-phys',
    track: 'NEET',
    subject: 'Biology',
    classOrLevel: 'NEET UG (NCERT XI)',
    chapterNumber: 17,
    title: 'Breathing, Exchange of Gases & Bohr Effect',
    isFreeSample: true,
    topics: [
      { id: 'neet-bio-17-t1', title: 'Respiratory Volumes & Capacities (TV, IRV, ERV, RV)', estimatedMinutes: 25 },
      { id: 'neet-bio-17-t2', title: 'Alveolar Gas Exchange & Partial Pressure Gradients', estimatedMinutes: 25 },
      { id: 'neet-bio-17-t3', title: 'Oxygen-Haemoglobin Dissociation Curve & Bohr Effect', estimatedMinutes: 35 },
    ],
    notes: {
      overview:
        'NEET UG Biology tests exact NCERT values for lung capacities and gas partial pressures. About 97% of O₂ is transported bound to haemoglobin as oxyhaemoglobin, forming a sigmoid dissociation curve. High pCO₂, high H⁺ (low pH), and high temperature shift the curve right (Bohr effect), promoting O₂ unloading in active tissues.',
      formulasAndRules: [
        'Tidal Volume (TV) ≈ 500 mL | Inspiratory Reserve (IRV) ≈ 2500–3000 mL',
        'Vital Capacity (VC) = ERV + TV + IRV',
        'Alveolar pO₂ = 104 mmHg | Systemic Tissue pO₂ = 40 mmHg',
        'CO₂ Transport: 70% as Bicarbonate (HCO₃⁻), 20–25% Carbamino-Hb, 7% dissolved in plasma',
      ],
      commonMistakes: [
        'Confusing Vital Capacity (excludes Residual Volume) with Total Lung Capacity (includes RV).',
        'Mixing up right shift (dissociation in tissues) vs left shift (association in alveoli).',
      ],
    },
    qaBank: [
      {
        id: 'neet-bio-17-q2',
        marks: 2,
        examYearTag: 'NEET NCERT Core',
        question: 'Define Tidal Volume (TV) and Vital Capacity (VC) with their standard adult human values.',
        answer:
          'Tidal Volume (TV) is the volume of air inspired or expired during normal quiet respiration (approx. 500 mL per breath). Vital Capacity (VC) is the maximum volume of air a person can breathe in after forced expiration (VC = ERV + TV + IRV, approx. 3500–4600 mL).',
        keyPoints: ['TV = 500 mL.', 'VC = ERV + TV + IRV.'],
      },
      {
        id: 'neet-bio-17-q3',
        marks: 3,
        examYearTag: 'NEET Conceptual',
        question: 'Explain the three ways carbon dioxide is transported from tissues to the lungs.',
        answer:
          '1) Nearly 70% of CO₂ enters RBCs, reacts with water via carbonic anhydrase to form H₂CO₃, and dissociates into bicarbonate ions (HCO₃⁻) carried in plasma.\n2) Around 20–25% binds to amino groups of haemoglobin forming carbamino-haemoglobin.\n3) Approximately 7% travels in dissolved physical state in blood plasma.',
        keyPoints: ['70% Bicarbonate via carbonic anhydrase.', '20–25% Carbamino-haemoglobin.', '7% Dissolved in plasma.'],
      },
      {
        id: 'neet-bio-17-q4',
        marks: 4,
        examYearTag: 'NEET High-Yield',
        question: 'Describe the Oxygen-Haemoglobin dissociation curve and explain four physiological factors that shift the curve to the right.',
        answer:
          'The oxygen-haemoglobin dissociation curve plots percentage saturation of haemoglobin with O₂ against partial pressure of O₂ (pO₂) and has a characteristic sigmoid (S-shaped) shape due to cooperative binding.\n\nRight Shift (Bohr Effect — promotes O₂ release in tissues): Caused by (1) Lower pO₂, (2) Higher pCO₂, (3) Higher H⁺ concentration / Lower pH, and (4) Higher body temperature (plus elevated 2,3-BPG). Conversely, alveoli show high pO₂, low pCO₂, and lower H⁺, shifting the curve left for O₂ loading.',
        keyPoints: ['Sigmoid shape due to cooperative O₂ binding.', 'Right shift: ↑pCO₂, ↑H⁺ (↓pH), ↑Temp, ↓pO₂.'],
      },
    ],
    mcqs: [
      {
        id: 'neet-bio-17-mcq1',
        question: 'Which enzyme accelerates the conversion of CO₂ and H₂O to H₂CO₃ inside RBCs?',
        options: ['Carbonic anhydrase', 'Carboxypeptidase', 'Catalase', 'Peroxidase'],
        correctIndex: 0,
        explanation: 'Carbonic anhydrase (present in highest concentration in RBCs) drives rapid bicarbonate formation.',
      },
      {
        id: 'neet-bio-17-mcq2',
        question: 'What is the partial pressure of oxygen (pO₂) in atmospheric air and in alveoli respectively?',
        options: ['159 mmHg and 104 mmHg', '104 mmHg and 40 mmHg', '95 mmHg and 40 mmHg', '159 mmHg and 95 mmHg'],
        correctIndex: 0,
        explanation: 'NCERT Table 17.1: Atmospheric pO₂ = 159 mmHg; Alveoli pO₂ = 104 mmHg.',
      },
    ],
  },
  {
    id: 'neet-chem-org',
    track: 'NEET',
    subject: 'Chemistry',
    classOrLevel: 'NEET UG (Organic)',
    chapterNumber: 12,
    title: 'Aldehydes, Ketones & Named Reactions',
    isFreeSample: false,
    topics: [
      { id: 'neet-c-12-t1', title: 'Nucleophilic Addition Reactivity Order', estimatedMinutes: 25 },
      { id: 'neet-c-12-t2', title: 'Aldol Condensation & Cross-Aldol Products', estimatedMinutes: 35 },
      { id: 'neet-c-12-t3', title: 'Cannizzaro Reaction & Tollens’ / Fehling’s Tests', estimatedMinutes: 30 },
    ],
    notes: {
      overview:
        'Aldehydes are more reactive than ketones toward nucleophilic addition due to lesser steric hindrance and smaller +I effect. Alpha-hydrogen presence differentiates Aldol condensation (requires α-H) from Cannizzaro disproportionation (no α-H).',
      formulasAndRules: [
        'Reactivity Order: HCHO > CH₃CHO > CH₃COCH₃',
        'Aldol Requirement: Dilute NaOH + ≥ 1 α-hydrogen',
        'Cannizzaro Requirement: Conc. NaOH + zero α-hydrogen (e.g., HCHO, C₆H₅CHO)',
      ],
      commonMistakes: [
        'Applying Fehling’s test positively to aromatic aldehydes like benzaldehyde (benzaldehyde gives Tollens’ test, not Fehling’s).',
      ],
    },
    qaBank: [
      {
        id: 'neet-c-12-q2',
        marks: 2,
        examYearTag: 'NEET 2023',
        question: 'Why are aldehydes generally more reactive than ketones in nucleophilic addition reactions?',
        answer:
          'First, ketones have two alkyl groups exerting +I inductive effect, reducing electrophilicity of the carbonyl carbon more than in aldehydes. Second, two bulky alkyl groups cause greater steric hindrance to the incoming nucleophile.',
        keyPoints: ['Electronic (+I) reduction of δ+ on carbonyl carbon.', 'Steric hindrance in tetrahedral transition state.'],
      },
      {
        id: 'neet-c-12-q3',
        marks: 3,
        examYearTag: 'NEET 2022',
        question: 'Distinguish between Aldol condensation and Cannizzaro reaction with one balanced chemical example each.',
        answer:
          'Aldol condensation occurs in aldehydes/ketones possessing α-hydrogen with dilute alkali to form β-hydroxy aldehydes (e.g., 2 CH₃CHO + dil. NaOH → CH₃-CH(OH)-CH₂-CHO). Cannizzaro reaction occurs in aldehydes lacking α-hydrogen with concentrated alkali causing self-oxidation and reduction (e.g., 2 HCHO + conc. NaOH → CH₃OH + HCOONa).',
        keyPoints: ['α-H presence vs absence.', 'Dilute vs concentrated alkali.', 'β-hydroxy product vs alcohol + carboxylate salt.'],
      },
      {
        id: 'neet-c-12-q4',
        marks: 4,
        examYearTag: 'NEET Master Bank',
        question: 'How will you chemically distinguish between: (a) Propanal and Propanone, and (b) Benzaldehyde and Acetophenone?',
        answer:
          '(a) Propanal vs Propanone: Warm with Tollens’ reagent (ammoniacal AgNO₃). Propanal forms a bright silver mirror; Propanone does not react. Alternatively, Propanone gives a yellow precipitate of CHI₃ with I₂/NaOH (Iodoform test), whereas Propanal does not.\n(b) Benzaldehyde vs Acetophenone: Benzaldehyde gives a positive Tollens’ silver mirror test (negative iodoform), while Acetophenone (a methyl ketone) gives a yellow iodoform precipitate with I₂/NaOH.',
        keyPoints: ['Tollens’ test for aldehydes.', 'Iodoform test for CH₃CO- groups.'],
      },
    ],
    mcqs: [
      {
        id: 'neet-c-12-mcq1',
        question: 'Which of the following aldehydes undergoes the Cannizzaro reaction?',
        options: ['Benzaldehyde', 'Acetaldehyde', 'Propanal', '2-Methylpropanal'],
        correctIndex: 0,
        explanation: 'Benzaldehyde (C₆H₅CHO) has no α-hydrogen on the ipso ring carbon attached to -CHO.',
      },
    ],
  },

  // ================= GOVT JOBS TRACK =================
  {
    id: 'govt-adre-assam',
    track: 'GOVT_JOBS',
    subject: 'Assam GK & Indian Polity (ADRE / State PSC)',
    classOrLevel: 'ADRE Grade III & IV / APSC',
    chapterNumber: 1,
    title: 'Assam History, Geography & Constitutional Framework',
    isFreeSample: true,
    topics: [
      { id: 'govt-adre-1-t1', title: 'Ahom Dynasty Administration & Lachit Borphukan', estimatedMinutes: 25 },
      { id: 'govt-adre-1-t2', title: 'Brahmaputra River System, National Parks & Ramsar Sites', estimatedMinutes: 25 },
      { id: 'govt-adre-1-t3', title: 'Fundamental Rights, Sixth Schedule & Panchayati Raj', estimatedMinutes: 30 },
    ],
    notes: {
      overview:
        'Assam Direct Recruitment Examination (ADRE) and State/Central Govt exams combine regional heritage, geography, and Indian Constitutional governance. Key focus areas include the Paik system under Momai Tamuli Borbarua, the Battle of Saraighat (1671), Assam’s 7 National Parks, and Sixth Schedule Autonomous Councils (BTC, Dima Hasao, Karbi Anglong).',
      formulasAndRules: [
        'Battle of Saraighat: 1671 (Ahom commander Lachit Borphukan defeated Mughal forces)',
        'Assam National Parks (7): Kaziranga, Manas, Nameri, Orang, Dibru-Saikhowa, Dehing Patkai, Raimona',
        'Sixth Schedule of Constitution: Special autonomous administration in Assam, Meghalaya, Tripura, Mizoram',
        'Fundamental Rights: Articles 12–35 (Part III) | DPSP: Articles 36–51 (Part IV)',
      ],
      commonMistakes: [
        'Confusing the 73rd Amendment (Panchayati Raj) with the 74th Amendment (Municipalities).',
        'Forgetting Raimona and Dehing Patkai were added in 2021 as Assam’s 6th and 7th National Parks.',
      ],
    },
    qaBank: [
      {
        id: 'govt-adre-1-q2',
        marks: 2,
        examYearTag: 'ADRE / APSC',
        question: 'What was the Paik system in Ahom administration and who systematized it?',
        answer:
          'The Paik system was a socio-economic and military service organization of the Ahom kingdom where every adult male (Paik) aged 15–50 rendered state or military service in groups of four (Got) in return for tax-free agricultural land. It was systematized in 1609 by Momai Tamuli Borbarua under King Pratap Singha.',
        keyPoints: ['Four Paiks formed one Got.', 'Systematized by Momai Tamuli Borbarua (1609).'],
      },
      {
        id: 'govt-adre-1-q3',
        marks: 3,
        examYearTag: 'SSC / Polity Core',
        question: 'Differentiate between Fundamental Rights (Part III) and Directive Principles of State Policy (Part IV) of the Indian Constitution.',
        answer:
          '1) Justiciability: Fundamental Rights (Art. 12–35) are legally enforceable by courts via writs (Art. 32/226); DPSPs (Art. 36–51) are non-justiciable policy guidelines.\n2) Objective: Fundamental Rights establish political democracy; DPSPs promote socio-economic welfare.\n3) Origin: Inspired by the US Bill of Rights vs Irish Constitution.',
        keyPoints: ['Justiciable vs Non-justiciable.', 'Political vs Socio-economic democracy.', 'USA vs Ireland inspiration.'],
      },
      {
        id: 'govt-adre-1-q4',
        marks: 4,
        examYearTag: 'ADRE / UPSC Prelims',
        question: 'Explain the significance of the Sixth Schedule in Assam and name the three Autonomous Councils governed under it in Assam.',
        answer:
          'The Sixth Schedule (Article 244(2) and 275(1)) provides decentralized tribal self-governance through Autonomous District Councils (ADCs) empowered with legislative, executive, and limited judicial authority over land, forest, agriculture, and customary laws.\n\nIn Assam, three councils operate under the Sixth Schedule:\n1) Bodoland Territorial Council (BTC)\n2) Karbi Anglong Autonomous Council (KAAC)\n3) Dima Hasao Autonomous District Council (DHADC).',
        keyPoints: ['Article 244(2) & 275(1).', 'Legislative/executive powers over land and local customs.', 'BTC, KAAC, DHADC.'],
      },
    ],
    mcqs: [
      {
        id: 'govt-adre-1-mcq1',
        question: 'Which is the newest (7th) National Park of Assam?',
        options: ['Dehing Patkai National Park', 'Raimona National Park', 'Orang National Park', 'Nameri National Park'],
        correctIndex: 0,
        explanation: 'Raimona became the 6th and Dehing Patkai was notified as the 7th National Park of Assam in June 2021.',
      },
      {
        id: 'govt-adre-1-mcq2',
        question: 'Which Article of the Indian Constitution is called the "Heart and Soul" of the Constitution by Dr. B.R. Ambedkar?',
        options: ['Article 32', 'Article 21', 'Article 14', 'Article 356'],
        correctIndex: 0,
        explanation: 'Article 32 (Right to Constitutional Remedies) empowers citizens to move the Supreme Court directly.',
      },
    ],
  },
  {
    id: 'govt-ssc-quant',
    track: 'GOVT_JOBS',
    subject: 'Quantitative Aptitude (SSC / Banking / RRB)',
    classOrLevel: 'SSC CGL, IBPS PO & Railways',
    chapterNumber: 3,
    title: 'Percentage, Profit-Loss & Time-Work Shortcuts',
    isFreeSample: false,
    topics: [
      { id: 'govt-quant-3-t1', title: 'Fraction-to-Percentage Conversion Table & Successive Change', estimatedMinutes: 25 },
      { id: 'govt-quant-3-t2', title: 'Cost Price, Marked Price, Discount & Dishonest Dealer Tricks', estimatedMinutes: 30 },
      { id: 'govt-quant-3-t3', title: 'LCM Efficiency Method for Time, Work & Pipes', estimatedMinutes: 30 },
    ],
    notes: {
      overview:
        'Speed and accuracy in SSC, Banking, and Railway exams rely on replacing decimal percentages with standard fractions (e.g., 16.66% = 1/6, 12.5% = 1/8) and solving Time & Work via Total Work = LCM of days.',
      formulasAndRules: [
        'Successive Percentage Change: a + b + (ab)/100 %',
        'CP to MP Ratio: CP / MP = (100 - Discount%) / (100 + Profit%)',
        'Time & Work Efficiency: Total Work = Efficiency × Time',
      ],
      commonMistakes: [
        'Calculating discount percentage on Cost Price instead of Marked Price.',
      ],
    },
    qaBank: [
      {
        id: 'govt-quant-3-q2',
        marks: 2,
        examYearTag: 'SSC CGL Tier-1',
        question: 'If the price of sugar increases by 25%, by what percentage must a household reduce consumption so expenditure remains unchanged?',
        answer:
          '25% = +1/4 (price goes from 4 to 5). To keep expenditure constant, consumption must drop from 5 to 4, i.e., reduction = 1/5 = 20%. Formula check: [r / (100 + r)] × 100 = (25/125) × 100 = 20%.',
        keyPoints: ['Use fraction 1/4 => 1/(4+1) = 1/5 = 20%.'],
      },
      {
        id: 'govt-quant-3-q3',
        marks: 3,
        examYearTag: 'IBPS Clerk / RRB',
        question: 'A shopkeeper allows a discount of 20% on Marked Price and still earns a 20% profit. If Cost Price is ₹400, find the Marked Price.',
        answer:
          'Using CP / MP = (100 - D%) / (100 + P%): 400 / MP = (100 - 20) / (100 + 20) = 80 / 120 = 2 / 3. Therefore MP = 400 × (3 / 2) = ₹600.',
        keyPoints: ['Direct ratio CP : MP = (100-D) : (100+P).', '400 × 3/2 = ₹600.'],
      },
      {
        id: 'govt-quant-3-q4',
        marks: 4,
        examYearTag: 'SSC CGL / ADRE',
        question: 'A can complete a work in 12 days and B in 18 days. They work together for 4 days, after which A leaves. In how many more days will B finish the remaining work?',
        answer:
          'Total Work = LCM(12, 18) = 36 units. Efficiency of A = 36/12 = 3 units/day; B = 36/18 = 2 units/day. Combined efficiency = 5 units/day. Work done in 4 days = 4 × 5 = 20 units. Remaining work = 36 - 20 = 16 units. Time taken by B alone = 16 / 2 = 8 days.',
        keyPoints: ['LCM(12, 18) = 36 units.', '4 days work = 20 units.', 'Remaining 16 / 2 = 8 days.'],
      },
    ],
    mcqs: [
      {
        id: 'govt-quant-3-mcq1',
        question: 'Two successive discounts of 20% and 10% are equivalent to a single discount of:',
        options: ['28%', '30%', '25%', '27.5%'],
        correctIndex: 0,
        explanation: 'Net discount = 20 + 10 - (20×10)/100 = 30 - 2 = 28%.',
      },
    ],
  },
];

export const VIDEO_LESSONS: VideoLesson[] = [
  {
    id: 'vid-seba-optics',
    track: 'SEBA',
    chapterId: 'seba-sci-ch10',
    title: 'Mastering Mirror & Lens Formula with Sign Convention',
    instructor: 'আমাৰ সপোন · PPT Slideshow Studio',
    durationMinutes: 18,
    thumbnail: 'ppt-slideshow',
    isFreeSample: true,
    segments: [
      {
        timestamp: '00:00',
        heading: 'New Cartesian Sign Convention',
        boardNote: 'Pole (P) = Origin | Incident Ray (+X) | Object u < 0 always',
        spokenSummary:
          'Place the pole of the mirror at the origin. All distances measured against the incoming ray from the left are negative, so object distance u is always negative.',
      },
      {
        timestamp: '06:15',
        heading: 'Mirror Formula & Numerical Solving',
        boardNote: '1/f = 1/v + 1/u  |  m = -v/u  (Real image => m < 0)',
        spokenSummary:
          'Always write signs of f and u before substituting. Negative magnification confirms the image is real and inverted.',
      },
      {
        timestamp: '12:40',
        heading: 'Lens Power & SEBA 4-Mark Checklist',
        boardNote: 'P = 1 / f(m) in Dioptres (D)  |  Convex (+), Concave (-)',
        spokenSummary:
          'Convert focal length from centimetres to metres first, then state the nature of the lens with the sign of power.',
      },
    ],
  },
  {
    id: 'vid-cbse-circuits',
    track: 'CBSE',
    chapterId: 'cbse-phy-ch12',
    title: 'Kirchhoff’s Laws & Balanced Wheatstone Bridge Visualized',
    instructor: 'আমাৰ সপোন · PPT Slideshow Studio',
    durationMinutes: 22,
    thumbnail: 'ppt-slideshow',
    isFreeSample: true,
    segments: [
      {
        timestamp: '00:00',
        heading: 'Microscopic Drift Velocity to Ohm’s Law',
        boardNote: 'I = n e A v_d  |  ρ = m / (n e² τ)',
        spokenSummary:
          'Higher temperature increases ion vibration, shortening relaxation time tau and raising metallic resistivity.',
      },
      {
        timestamp: '09:30',
        heading: 'Loop Rule Sign Discipline',
        boardNote: 'Along current across R: -IR | Battery - to +: +E',
        spokenSummary:
          'Fix a clockwise or anticlockwise traversal direction and stick to it consistently around each closed mesh.',
      },
    ],
  },
  {
    id: 'vid-jee-rot',
    track: 'JEE',
    chapterId: 'jee-phy-rot',
    title: 'Pure Rolling & Incline Friction Bounds for JEE Advanced',
    instructor: 'আমাৰ সপোন · PPT Slideshow Studio',
    durationMinutes: 26,
    thumbnail: 'ppt-slideshow',
    isFreeSample: true,
    segments: [
      {
        timestamp: '00:00',
        heading: 'Instantaneous Axis of Rotation',
        boardNote: 'v_contact = v_cm - ωR = 0  =>  a_cm = αR',
        spokenSummary:
          'At the contact point in pure rolling, velocity is zero so static friction does zero net work and mechanical energy stays conserved.',
      },
      {
        timestamp: '14:10',
        heading: 'Comparing Rolling Bodies on an Incline',
        boardNote: 'a = g sinθ / (1 + k²/R²) : Solid Sphere > Disc > Ring',
        spokenSummary:
          'The body with the smallest k-squared over R-squared ratio accelerates fastest down the incline.',
      },
    ],
  },
  {
    id: 'vid-neet-bohr',
    track: 'NEET',
    chapterId: 'neet-bio-phys',
    title: 'NCERT Line-by-Line: Haemoglobin Dissociation & Bohr Effect',
    instructor: 'আমাৰ সপোন · PPT Slideshow Studio',
    durationMinutes: 20,
    thumbnail: 'ppt-slideshow',
    isFreeSample: true,
    segments: [
      {
        timestamp: '00:00',
        heading: 'Alveolar vs Tissue Partial Pressures',
        boardNote: 'Alveoli: pO₂ = 104, pCO₂ = 40 | Tissues: pO₂ = 40, pCO₂ = 45',
        spokenSummary:
          'Diffusion happens strictly down partial pressure gradients across the thin three-layer respiratory membrane.',
      },
      {
        timestamp: '10:20',
        heading: 'Right Shift vs Left Shift Triggers',
        boardNote: 'Right Shift (Tissues): ↑CO₂, ↑H⁺, ↓pH, ↑Temp → O₂ Unloading',
        spokenSummary:
          'Active muscles produce CO₂ and heat, shifting the sigmoid curve right so haemoglobin releases oxygen rapidly.',
      },
    ],
  },
  {
    id: 'vid-govt-quant',
    track: 'GOVT_JOBS',
    chapterId: 'govt-ssc-quant',
    title: 'LCM Efficiency & Ratio Shortcuts for ADRE, SSC & Banking',
    instructor: 'আমাৰ সপোন · PPT Slideshow Studio',
    durationMinutes: 19,
    thumbnail: 'ppt-slideshow',
    isFreeSample: true,
    segments: [
      {
        timestamp: '00:00',
        heading: 'CP to MP Instant Ratio Formula',
        boardNote: 'CP / MP = (100 - Discount%) / (100 + Profit%)',
        spokenSummary:
          'Skip multi-step selling price intermediates by jumping straight from Cost Price to Marked Price with one ratio.',
      },
      {
        timestamp: '09:45',
        heading: 'Time & Work LCM Grid',
        boardNote: 'Total Work = LCM(Days) | Efficiency = Work / Days',
        spokenSummary:
          'Represent total work as an integer LCM rather than fractions so leaving-early problems solve in under 20 seconds.',
      },
    ],
  },
];

export const LIVE_SESSIONS: LiveSession[] = [
  {
    id: 'live-seba-hslc',
    track: 'SEBA',
    title: 'SEBA HSLC 2026: 4-Mark Ray Diagrams & Numerical Marathon',
    instructor: 'আমাৰ সপোন · Live Slideshow',
    scheduleLabel: 'Live Now · Morning Batch',
    durationLabel: '60 mins',
    status: 'LIVE',
    thumbnail: 'ppt-slideshow',
    topicSummary: 'Live walkthrough of concave mirror & convex lens ray diagrams plus Assamese/English terminology tips.',
    isPremiumOnly: false,
  },
  {
    id: 'live-neet-bio',
    track: 'NEET',
    title: 'NEET UG Human Physiology: High-Yield Assertion-Reason Drill',
    instructor: 'আমাৰ সপোন · Live Slideshow',
    scheduleLabel: 'Today · 6:30 PM IST',
    durationLabel: '75 mins',
    status: 'UPCOMING',
    thumbnail: 'ppt-slideshow',
    topicSummary: 'Solving 40 NCERT assertion-reason MCQs covering breathing, cardiac cycle, and counter-current mechanism.',
    isPremiumOnly: false,
  },
  {
    id: 'live-jee-calc',
    track: 'JEE',
    title: 'JEE Main Calculus: Definite Integrals & King’s Property PYQs',
    instructor: 'আমাৰ সপোন · Live Slideshow',
    scheduleLabel: 'Tomorrow · 5:00 PM IST',
    durationLabel: '90 mins',
    status: 'UPCOMING',
    thumbnail: 'ppt-slideshow',
    topicSummary: '2021–2025 JEE Main definite integral shortcuts, symmetry cancellation, and Leibniz differentiation.',
    isPremiumOnly: true,
  },
  {
    id: 'replay-govt-adre',
    track: 'GOVT_JOBS',
    title: 'ADRE & SSC Quant: Percentage-to-Fraction Speed Workshop',
    instructor: 'আমাৰ সপোন · Video Slideshow',
    scheduleLabel: 'Recorded Replay · 48 mins',
    durationLabel: '48 mins',
    status: 'REPLAY',
    thumbnail: 'ppt-slideshow',
    topicSummary: 'Complete replay covering Assam GK revision, profit-loss tricks, and data interpretation charts.',
    isPremiumOnly: false,
  },
  {
    id: 'replay-cbse-elec',
    track: 'CBSE',
    title: 'CBSE Class 12 Boards: Kirchhoff Loop & Bridge Derivation Replay',
    instructor: 'আমাৰ সপোন · Video Slideshow',
    scheduleLabel: 'Recorded Replay · 52 mins',
    durationLabel: '52 mins',
    status: 'REPLAY',
    thumbnail: 'ppt-slideshow',
    topicSummary: 'Step-by-step board marking scheme breakdown for 3-mark and 4-mark numericals in Current Electricity.',
    isPremiumOnly: true,
  },
];
