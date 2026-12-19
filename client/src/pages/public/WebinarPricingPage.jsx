import React, { useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { SEO } from '../../components/common/SEO';
import {
  GraduationCap,
  BookOpen,
  Code2,
  Palette,
  Globe2,
  Globe,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  Clock,
  Users,
  MessageCircle,
  CalendarCheck,
  Award,
  Check,
  Layers
} from 'lucide-react';

const MAIN_SITE_ORIGIN = 'https://www.beaconbridgeacademics.co.uk';
const WHATSAPP_NUMBER = '447414663733';

const PATHWAYS = [
  {
    id: 'ks2',
    badge: 'Primary · Year 3–6',
    title: 'Key Stage 2 (KS2)',
    summary: 'Primary Maths, English, SPaG, Reading & Year 6 SATs / 11+ preparation.',
    fromPrice: '£149/mo',
    icon: Sparkles,
    accent: 'from-amber-500 to-orange-600'
  },
  {
    id: 'ks3',
    badge: 'Secondary · Year 7–9',
    title: 'Key Stage 3 (KS3)',
    summary: 'Core Maths, English & Combined Science foundation bridge before GCSE.',
    fromPrice: '£210/mo',
    icon: BookOpen,
    accent: 'from-blue-600 to-indigo-700'
  },
  {
    id: 'gcse',
    badge: 'Exam Years · Year 10–11',
    title: 'GCSE Core Bundle',
    summary: '5-Subject Core GCSE mastery aligned with AQA, Edexcel, OCR & WJEC.',
    fromPrice: '£249/mo',
    icon: GraduationCap,
    accent: 'from-[#050167] to-[#001f3f]',
    popular: true
  },
  {
    id: 'alevel',
    badge: 'Sixth Form · Year 12–13',
    title: 'UK A-Level Specialist',
    summary: 'Pick 3 A-Level subjects with past-paper mark-scheme mastery & UCAS prep.',
    fromPrice: '£299/mo',
    icon: Award,
    accent: 'from-purple-600 to-indigo-800'
  },
  {
    id: 'international',
    badge: 'Canada & US Curricula',
    title: 'Canada Gr. 11–12 & US AP',
    summary: 'Ontario OSSD (MHF4U, MCV4U, SCH4U) and College Board AP mastery.',
    fromPrice: '£300/mo',
    icon: Globe,
    accent: 'from-teal-600 to-cyan-700'
  },
  {
    id: 'career',
    badge: 'Tech & Creative Tracks',
    title: 'Coding & Graphics Design',
    summary: 'Frontend Coding (£300/mo), Backend Coding (£340/mo) & Graphics Design (£200/mo).',
    fromPrice: 'From £200/mo',
    icon: Code2,
    accent: 'from-sky-600 to-blue-800'
  },
  {
    id: 'ielts',
    badge: 'University & UKVI',
    title: 'IELTS Academic & UKVI',
    summary: 'Target Band 7.5+ intensive 1-on-1 Writing, Speaking, Reading & Listening.',
    fromPrice: '£100/mo',
    icon: Globe2,
    accent: 'from-emerald-600 to-teal-700'
  }
];

const PROGRAMMES_BY_PATHWAY = {
  ks2: [
    {
      id: 'ks2-bundle',
      courseSlug: 'ks2-foundation-sats',
      track: '',
      badge: 'Full Primary Package',
      title: 'Key Stage 2 Foundation & SATs (Year 3–6)',
      description: 'Warm, structured primary teaching covering KS2 Mathematics, English Reading & Comprehension, SPaG, and Year 6 SATs / 11+ preparation.',
      monthlyPrice: 149,
      wasPrice: 199,
      hourlyRate: null,
      hourlyNote: null,
      included: [
        'KS2 Mathematics, English Reading, SPaG & Writing',
        'Year 6 SATs & 11+ Grammar readiness coaching',
        'Live interactive virtual classroom + session recordings',
        'Linked Parent Portal with live attendance & 0–100% progress'
      ],
      recommended: true
    }
  ],
  ks3: [
    {
      id: 'ks3-bridge',
      courseSlug: 'ks3-foundation-bridge',
      track: '',
      badge: 'Core 3-Subject Bridge',
      title: 'Key Stage 3 Foundation Bridge (Year 7–9)',
      description: 'Close learning gaps early across KS3 Mathematics, English, and Combined Sciences to build strong GCSE readiness.',
      monthlyPrice: 210,
      wasPrice: 260,
      hourlyRate: 40,
      hourlyNote: '£40/hour per subject (1-on-1 live lesson)',
      included: [
        'KS3 Mathematics, English & Combined Sciences included',
        'UK National Curriculum specification pacing',
        'Enhanced DBS-checked tutors + recorded lessons',
        'Real-time Parent Portal attendance & progress tracking'
      ],
      recommended: true
    }
  ],
  gcse: [
    {
      id: 'gcse-5-core',
      courseSlug: 'gcse-5-subject-bundle',
      track: '',
      badge: 'Most Popular · 5 Subjects',
      title: 'GCSE 5-Subject Core Bundle (Year 10–11)',
      description: 'Mathematics, English Language & Literature, Biology, Chemistry, and Physics tailored to AQA, Edexcel, OCR, or WJEC. Opt out of any subject freely on registration.',
      monthlyPrice: 249,
      wasPrice: 299,
      hourlyRate: 40,
      hourlyNote: '£40/hour per individual GCSE subject',
      included: [
        'All 5 core GCSE subjects in one fixed monthly package',
        'Matched to your exact exam board (AQA, Edexcel, OCR, WJEC)',
        'Past-paper mark-scheme dissection & graded homework',
        'Live recordings + Parent Portal 0–100% attendance progress'
      ],
      recommended: true
    }
  ],
  alevel: [
    {
      id: 'uk-alevel-3',
      courseSlug: 'uk-a-level-3-subject-program',
      track: '',
      badge: 'Sixth Form Specialist',
      title: 'UK A-Level 3-Subject Specialist Program (Year 12–13)',
      description: 'Choose your 3 A-Level subjects from Pure & Further Maths, Sciences, Economics, English Literature, History, Psychology, Business, or Computer Science.',
      monthlyPrice: 299,
      wasPrice: 360,
      hourlyRate: 45,
      hourlyNote: '£45/hour per A-Level subject (1-on-1 specialist)',
      included: [
        'Pick any 3 A-Level subjects tailored to UCAS grade targets',
        'Synoptic exam paper & examiner mark-scheme coaching',
        'Live interactive whiteboard, slides & session recordings',
        'Parent Portal oversight with live attendance & progress logs'
      ],
      recommended: true
    }
  ],
  international: [
    {
      id: 'canada-gr11-12',
      courseSlug: 'canada-senior-secondary-program',
      track: '',
      badge: 'Ontario OSSD & Provincial',
      title: 'Canada Senior Secondary & AP (Grade 11–12)',
      description: 'Choose 3 specialist courses including MHF4U Advanced Functions, MCV4U Calculus & Vectors, SCH4U Chemistry, SPH4U Physics, SBI4U Biology, and ENG4U English.',
      monthlyPrice: 300,
      wasPrice: 360,
      hourlyRate: 45,
      hourlyNote: '£45/hour per specialist subject',
      included: [
        'Aligned to Ontario (OSSD) & Canadian provincial syllabus codes',
        'Choose 3 university-entry courses tailored to your calendar',
        'Live virtual classroom, annotated past papers & recordings',
        'Real-time Parent Portal attendance & progress reports'
      ],
      recommended: true
    },
    {
      id: 'us-ap-mastery',
      courseSlug: 'us-high-school-ap-mastery',
      track: '',
      badge: 'College Board AP',
      title: 'US High School Advanced & AP Mastery',
      description: 'Choose 3 College Board AP subjects: AP Calculus AB/BC, AP Chemistry, AP Physics 1/C, AP Biology, AP English, AP US History, AP Computer Science A, or Microeconomics.',
      monthlyPrice: 300,
      wasPrice: 360,
      hourlyRate: 45,
      hourlyNote: '£45/hour per AP subject',
      included: [
        'Aligned to official College Board AP rubrics & FRQ scoring',
        'Pick 3 AP subjects with structured mock exam walkthroughs',
        'Live classes + full recorded lesson archive for revision',
        'Linked Parent Portal with live attendance & progress tracking'
      ],
      recommended: false
    }
  ],
  career: [
    {
      id: 'coding-frontend',
      courseSlug: 'software-development',
      track: 'Frontend Coding',
      badge: 'Coding Track 1',
      title: 'Frontend Coding (Software Development)',
      description: 'Master HTML5, Responsive CSS3, Modern JavaScript (ES6+), React.js, Tailwind CSS, and REST APIs with live hands-on web portfolio projects.',
      monthlyPrice: 300,
      wasPrice: 360,
      hourlyRate: 40,
      hourlyNote: '£40/hour 1-on-1 coding mentorship',
      included: [
        'HTML5, CSS3, ES6+ JavaScript, React.js & Tailwind CSS',
        'Live code reviews & real-world portfolio web projects',
        'Dedicated software engineering mentor & session recordings',
        'Parent Portal oversight with live attendance & progress logs'
      ],
      recommended: true
    },
    {
      id: 'coding-backend',
      courseSlug: 'software-development',
      track: 'Backend Coding',
      badge: 'Coding Track 2',
      title: 'Backend Coding (Software Development)',
      description: 'Build production servers and secure APIs with Node.js, Express, PostgreSQL relational databases, MongoDB, JWT security, and cloud deployment.',
      monthlyPrice: 340,
      wasPrice: 420,
      hourlyRate: 40,
      hourlyNote: '£40/hour 1-on-1 coding mentorship',
      included: [
        'Node.js, Express, PostgreSQL, MongoDB & REST API architecture',
        'Authentication, security best practices & cloud DevOps',
        'Live hands-on engineering labs & recorded walkthroughs',
        'Parent Portal oversight with live attendance & progress logs'
      ],
      recommended: false
    },
    {
      id: 'graphics-design',
      courseSlug: 'graphics-design',
      track: 'Graphics Design',
      badge: 'Creative Studio Track',
      title: 'Graphics Design & UI/UX Studio',
      description: 'Learn visual design principles, brand identity, typography, Figma UI/UX prototyping, Adobe Illustrator vector art, and Photoshop production workflows.',
      monthlyPrice: 200,
      wasPrice: 260,
      hourlyRate: 20,
      hourlyNote: '£20/hour creative studio coaching',
      included: [
        'Figma UI/UX prototyping, wireframing & design systems',
        'Brand identity, typography, Adobe Illustrator & Photoshop',
        'Live critique sessions, portfolio building & recordings',
        'Parent Portal oversight with live attendance & progress logs'
      ],
      recommended: false
    }
  ],
  ielts: [
    {
      id: 'ielts-prep',
      courseSlug: 'ielts-academic-exam-preparation',
      track: 'IELTS Academic',
      badge: 'Dedicated IELTS Portal',
      title: 'IELTS Academic & UKVI Exam Preparation',
      description: 'Intensive 1-on-1 preparation targeting Band 7.5+ for UK University and Visa (UKVI) entry across Writing Task 1 & 2, Speaking mocks, Reading, and Listening.',
      monthlyPrice: 100,
      wasPrice: 150,
      hourlyRate: null,
      hourlyNote: null,
      isIelts: true,
      included: [
        'Writing Task 1 & Task 2 essays graded to official IELTS rubrics',
        '1-on-1 live Speaking mock interviews with examiner feedback',
        'Reading speed & Listening distractor-elimination drills',
        'Dedicated IELTS Student Dashboard (no parent account required)'
      ],
      recommended: true
    }
  ]
};

export const WebinarPricingPage = ({ isSubdomain = false }) => {
  const navigate = useNavigate();
  const [step, setStep] = useState(1); // 1 = Pathway, 2 = Programme, 3 = Billing Plan
  const [selectedPathwayId, setSelectedPathwayId] = useState(null);
  const [selectedProgId, setSelectedProgId] = useState(null);
  const [selectedBilling, setSelectedBilling] = useState('monthly'); // 'monthly' | 'hourly'

  const selectedPathway = useMemo(
    () => PATHWAYS.find((p) => p.id === selectedPathwayId) || null,
    [selectedPathwayId]
  );
  const pathwayProgrammes = useMemo(
    () => (selectedPathwayId ? PROGRAMMES_BY_PATHWAY[selectedPathwayId] || [] : []),
    [selectedPathwayId]
  );
  const selectedProg = useMemo(
    () => pathwayProgrammes.find((p) => p.id === selectedProgId) || null,
    [pathwayProgrammes, selectedProgId]
  );

  const handleSelectPathway = (pathwayId) => {
    setSelectedPathwayId(pathwayId);
    const progs = PROGRAMMES_BY_PATHWAY[pathwayId] || [];
    if (progs.length === 1) {
      // Go smoothly to Step 2 so user still sees programme + custom multi-child option, with default highlighted
      setSelectedProgId(progs[0].id);
    } else {
      setSelectedProgId(null);
    }
    setSelectedBilling('monthly');
    setStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectProgramme = (prog) => {
    setSelectedProgId(prog.id);
    setSelectedBilling('monthly');
    setStep(3);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBack = () => {
    if (step === 3) {
      setStep(2);
    } else if (step === 2) {
      setStep(1);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleContinueToRegister = () => {
    if (!selectedProg) return;

    if (selectedBilling === 'hourly') {
      const msg = encodeURIComponent(
        `Hello Beacon Bridge Academics, I attended your session and would like to arrange pay-as-you-go hourly tutoring (£${selectedProg.hourlyRate}/hr) for ${selectedProg.title}.`
      );
      window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${msg}`, '_blank', 'noopener,noreferrer');
      return;
    }

    if (selectedProg.isIelts) {
      if (isSubdomain) {
        window.location.href = `${MAIN_SITE_ORIGIN}/ielts-registration`;
      } else {
        navigate('/ielts-registration');
      }
      return;
    }

    const params = new URLSearchParams();
    params.set('course', selectedProg.courseSlug);
    if (selectedProg.track) params.set('track', selectedProg.track);

    if (isSubdomain) {
      window.location.href = `${MAIN_SITE_ORIGIN}/register?${params.toString()}`;
    } else {
      navigate(`/register?${params.toString()}`);
    }
  };

  const customWhatsAppUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
    `Hello Beacon Bridge Academics, I would like advice on a custom subject plan or multi-child family enrolment${selectedPathway ? ` for ${selectedPathway.title}` : ''}.`
  )}`;

  const mainHomeHref = isSubdomain ? MAIN_SITE_ORIGIN : '/';
  const consultHref = isSubdomain ? `${MAIN_SITE_ORIGIN}/book-consultation` : '/book-consultation';

  return (
    <div className="min-h-screen bg-[#f4f8fc] text-[#001f3f] flex flex-col">
      <SEO
        title="Interactive Tuition & Enrolment Planner | Beacon Bridge Academics"
        description="Choose your child's pathway, compare official Beacon Bridge monthly packages and flexible hourly rates across KS2, KS3, GCSE, UK A-Level, Canada, US AP, Coding, Graphics Design, and IELTS, and enrol directly."
        canonicalPath="/webinar"
      />

      {/* Executive Institutional Top Header */}
      <header className="bg-gradient-to-r from-[#001f3f] via-[#050167] to-[#001633] text-white border-b border-[#40ffa7]/25 sticky top-0 z-40 shadow-lg">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-4">
          <a href={mainHomeHref} className="inline-flex items-center gap-3 group">
            <div className="bg-white px-3 py-1.5 rounded-xl shadow-md">
              <img
                src="/logo.png?v=20261205"
                alt="Beacon Bridge Academics"
                className="h-8 sm:h-9 w-auto object-contain"
              />
            </div>
            <div className="hidden md:block">
              <span className="text-[10px] font-black uppercase tracking-[0.16em] text-[#40ffa7] block">
                Official Enrolment Desk
              </span>
              <span className="text-xs font-semibold text-slate-200">
                2026–2027 Academic Intake
              </span>
            </div>
          </a>

          <div className="flex items-center gap-2 sm:gap-3">
            <span className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold text-slate-100">
              <ShieldCheck className="w-3.5 h-3.5 text-[#40ffa7]" />
              Enhanced DBS &amp; UK DfE KCSIE Compliant
            </span>
            <a
              href={customWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#40ffa7] hover:bg-[#2be08d] text-[#001f3f] font-black text-xs shadow-md transition-all"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Speak to Advisor</span>
              <span className="sm:hidden">WhatsApp</span>
            </a>
          </div>
        </div>
      </header>

      {/* Main Centered Planner Workspace */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 pb-28 sm:pb-16">
        {/* Step Progress Bar */}
        <div className="max-w-2xl mx-auto mb-8 sm:mb-10">
          <div className="grid grid-cols-3 gap-2 sm:gap-4">
            {[
              { num: 1, label: 'Select Pathway' },
              { num: 2, label: 'Choose Programme' },
              { num: 3, label: 'Plan & Enrol' }
            ].map((item) => {
              const isCurrent = step === item.num;
              const isCompleted = step > item.num;
              return (
                <button
                  key={item.num}
                  type="button"
                  disabled={item.num > step}
                  onClick={() => item.num < step && setStep(item.num)}
                  className={`flex items-center justify-center sm:justify-start gap-2 px-3 py-2.5 rounded-2xl border text-xs font-bold transition-all ${
                    isCurrent
                      ? 'bg-[#050167] text-white border-[#050167] shadow-md shadow-[#050167]/20'
                      : isCompleted
                        ? 'bg-emerald-50 text-emerald-900 border-emerald-300 cursor-pointer hover:bg-emerald-100'
                        : 'bg-white text-slate-400 border-slate-200 cursor-not-allowed'
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-black shrink-0 ${
                      isCurrent
                        ? 'bg-[#40ffa7] text-[#001f3f]'
                        : isCompleted
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 text-slate-400'
                    }`}
                  >
                    {isCompleted ? <Check className="w-3.5 h-3.5" /> : item.num}
                  </span>
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* =============================================================== */}
        {/* STEP 1: CHOOSE ACADEMIC PATHWAY / STAGE                         */}
        {/* =============================================================== */}
        {step === 1 && (
          <section className="space-y-8">
            <div className="text-center max-w-3xl mx-auto space-y-3">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#050167]/10 border border-[#050167]/20 text-[#050167] text-xs font-extrabold uppercase tracking-wider">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Beacon Bridge Academics · Official Tuition Planner</span>
              </div>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-[#001f3f] tracking-tight leading-tight">
                Choose Your Child&apos;s Academic Pathway
              </h1>
              <p className="text-sm sm:text-base text-slate-600 max-w-2xl mx-auto leading-relaxed">
                Select your year group or specialist programme below to view transparent official monthly &amp; hourly tuition plans and proceed directly to family registration.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {PATHWAYS.map((pathway) => {
                const Icon = pathway.icon;
                return (
                  <button
                    key={pathway.id}
                    type="button"
                    onClick={() => handleSelectPathway(pathway.id)}
                    className={`group relative text-left rounded-3xl p-6 bg-white border-2 transition-all duration-200 hover:-translate-y-1 hover:shadow-xl cursor-pointer flex flex-col justify-between ${
                      pathway.popular
                        ? 'border-[#050167] shadow-lg shadow-[#050167]/10'
                        : 'border-slate-200 hover:border-[#050167]/60 shadow-sm'
                    }`}
                  >
                    {pathway.popular && (
                      <span className="absolute -top-3 right-5 px-3 py-1 rounded-full bg-[#40ffa7] text-[#001f3f] text-[10px] font-black uppercase tracking-wider shadow-sm border border-[#050167]/20">
                        Most Popular
                      </span>
                    )}

                    <div>
                      <div className="flex items-center justify-between gap-2 mb-4">
                        <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${pathway.accent} text-white flex items-center justify-center shadow-md group-hover:scale-105 transition-transform`}>
                          <Icon className="w-6 h-6" />
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-[#f0faff] border border-[#050167]/15 text-[#050167] text-[10px] font-extrabold uppercase tracking-wider">
                          {pathway.badge}
                        </span>
                      </div>

                      <h2 className="text-lg font-black text-[#001f3f] group-hover:text-[#050167] transition-colors">
                        {pathway.title}
                      </h2>
                      <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                        {pathway.summary}
                      </p>
                    </div>

                    <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-sm font-black text-[#050167]">
                        {pathway.fromPrice}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#050167] group-hover:translate-x-1 transition-transform">
                        <span>View Plans</span>
                        <ArrowRight className="w-3.5 h-3.5 text-emerald-600" />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Multi-Child Family Banner */}
            <div className="rounded-3xl bg-gradient-to-r from-[#050167] via-[#001f3f] to-[#050167] text-white p-6 sm:p-7 border border-[#40ffa7]/30 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl bg-[#40ffa7]/15 border border-[#40ffa7]/40 text-[#40ffa7] flex items-center justify-center shrink-0">
                  <Users className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-extrabold text-white">
                    Enrolling More Than One Child?
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-200 mt-1 leading-relaxed">
                    Start by picking your first child&apos;s pathway above. On the registration screen, you can add up to <strong>5 children under one linked Parent Portal</strong> with automatic itemised pricing.
                  </p>
                </div>
              </div>
              <a
                href={isSubdomain ? `${MAIN_SITE_ORIGIN}/register` : '/register'}
                className="px-5 py-3 rounded-xl bg-[#40ffa7] hover:bg-[#2be08d] text-[#001f3f] font-black text-xs whitespace-nowrap inline-flex items-center justify-center gap-2 shadow-lg shrink-0"
              >
                <span>Go Straight to Multi-Child Form</span>
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>
          </section>
        )}

        {/* =============================================================== */}
        {/* STEP 2: CHOOSE EXACT PROGRAMME / TRACK                          */}
        {/* =============================================================== */}
        {step === 2 && selectedPathway && (
          <section className="space-y-6">
            <div className="flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 shadow-xs cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Pathways</span>
              </button>
              <span className="px-3 py-1 rounded-full bg-[#050167] text-[#40ffa7] text-[11px] font-bold">
                {selectedPathway.badge}
              </span>
            </div>

            <div className="text-center max-w-2xl mx-auto space-y-2">
              <h1 className="text-2xl sm:text-4xl font-black text-[#001f3f] tracking-tight">
                Select Your {selectedPathway.title} Programme
              </h1>
              <p className="text-xs sm:text-sm text-slate-600">
                Choose the official Beacon Bridge programme below to compare monthly and hourly options.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-5xl mx-auto">
              {pathwayProgrammes.map((prog) => {
                const savings = Math.max(0, prog.wasPrice - prog.monthlyPrice);
                return (
                  <button
                    key={prog.id}
                    type="button"
                    onClick={() => handleSelectProgramme(prog)}
                    className={`group text-left rounded-3xl p-6 border-2 transition-all hover:-translate-y-1 hover:shadow-xl cursor-pointer flex flex-col justify-between ${
                      prog.recommended
                        ? 'bg-gradient-to-br from-[#050167] via-[#001f3f] to-[#050167] text-white border-[#40ffa7]/60 shadow-xl'
                        : 'bg-white text-[#001f3f] border-slate-200 hover:border-[#050167] shadow-sm'
                    }`}
                  >
                    <div>
                      <div className={`flex items-center justify-between gap-2 pb-3 mb-4 border-b ${prog.recommended ? 'border-white/15' : 'border-slate-100'}`}>
                        <span className={`text-sm font-extrabold line-through decoration-2 ${
                          prog.recommended ? 'text-rose-300 decoration-rose-400' : 'text-rose-700 decoration-rose-600'
                        }`}>
                          Was £{prog.wasPrice}/mo
                        </span>
                        {savings > 0 && (
                          <span className="px-2.5 py-0.5 rounded-full bg-[#40ffa7] text-[#001f3f] text-[10px] font-black uppercase">
                            Save £{savings}/mo
                          </span>
                        )}
                      </div>

                      <span className={`text-[10px] font-black uppercase tracking-wider block mb-1 ${
                        prog.recommended ? 'text-[#40ffa7]' : 'text-[#050167]'
                      }`}>
                        {prog.badge}
                      </span>
                      <h3 className="text-lg font-extrabold leading-snug mb-2">
                        {prog.title}
                      </h3>
                      <p className={`text-xs leading-relaxed mb-4 ${prog.recommended ? 'text-slate-200' : 'text-slate-600'}`}>
                        {prog.description}
                      </p>

                      <div className="mb-3">
                        <span className={`text-3xl font-black ${prog.recommended ? 'text-[#40ffa7]' : 'text-[#050167]'}`}>
                          £{prog.monthlyPrice}
                        </span>
                        <span className={`text-xs font-bold ml-1 ${prog.recommended ? 'text-slate-200' : 'text-slate-500'}`}>
                          / month
                        </span>
                      </div>

                      {prog.hourlyRate && (
                        <div className={`text-[11px] font-semibold px-3 py-1.5 rounded-xl inline-block ${
                          prog.recommended
                            ? 'bg-white/10 text-slate-100 border border-white/15'
                            : 'bg-slate-50 text-slate-700 border border-slate-200'
                        }`}>
                          Hourly option also available: <strong>£{prog.hourlyRate}/hr</strong>
                        </div>
                      )}
                    </div>

                    <div className={`mt-6 pt-4 border-t flex items-center justify-between text-xs font-black ${
                      prog.recommended ? 'border-white/15 text-[#40ffa7]' : 'border-slate-100 text-[#050167]'
                    }`}>
                      <span>Select Programme</span>
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    </div>
                  </button>
                );
              })}

              {/* Custom Plan / Multi-Child Advisor Card */}
              <a
                href={customWhatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group text-left rounded-3xl p-6 bg-white border-2 border-dashed border-[#050167]/30 hover:border-[#050167] hover:bg-[#f0faff]/50 transition-all hover:-translate-y-1 shadow-sm flex flex-col justify-between"
              >
                <div>
                  <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mb-4">
                    <MessageCircle className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 block mb-1">
                    Bespoke Guidance
                  </span>
                  <h3 className="text-lg font-extrabold text-[#001f3f] mb-2">
                    Customise Your Plan
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Need a tailored subject combination, homeschooling timetable, Local Authority referral quote, or help selecting courses for multiple children? Message our UK academic advisor directly on WhatsApp.
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-black text-emerald-700">
                  <span>Chat on WhatsApp (+44 7414 663733)</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </div>
              </a>
            </div>
          </section>
        )}

        {/* =============================================================== */}
        {/* STEP 3: PAYMENT PLAN COMPARISON & DIRECT REGISTER HANDOVER      */}
        {/* =============================================================== */}
        {step === 3 && selectedProg && (
          <section className="space-y-6 max-w-5xl mx-auto">
            <div className="flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 shadow-xs cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Programmes</span>
              </button>
              <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-200 text-[11px] font-bold">
                Step 3 of 3 · Ready to Enrol
              </span>
            </div>

            <div className="text-center max-w-2xl mx-auto space-y-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#050167]">
                {selectedProg.badge}
              </span>
              <h1 className="text-2xl sm:text-4xl font-black text-[#001f3f] tracking-tight">
                {selectedProg.title}
              </h1>
              <p className="text-xs sm:text-sm text-slate-600">
                Choose your preferred billing plan below. Selecting the Monthly Package takes you straight to official registration with this course pre-selected.
              </p>
            </div>

            <div className={`grid gap-6 ${selectedProg.hourlyRate ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 max-w-2xl mx-auto'}`}>
              {/* Plan 1: Monthly Tuition Package */}
              <div
                role="radio"
                aria-checked={selectedBilling === 'monthly'}
                tabIndex={0}
                onClick={() => setSelectedBilling('monthly')}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setSelectedBilling('monthly')}
                className={`relative rounded-3xl p-6 sm:p-7 border-2 transition-all cursor-pointer flex flex-col justify-between ${
                  selectedBilling === 'monthly'
                    ? 'bg-gradient-to-br from-[#050167] via-[#001f3f] to-[#050167] text-white border-[#40ffa7] ring-4 ring-[#40ffa7]/25 shadow-2xl'
                    : 'bg-white text-[#001f3f] border-slate-200 hover:border-[#050167]/60 shadow-sm'
                }`}
              >
                <span className="absolute -top-3 right-6 px-3 py-1 rounded-full bg-[#40ffa7] text-[#001f3f] text-[10px] font-black uppercase tracking-wider shadow-sm">
                  Best Value · Fixed Monthly
                </span>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <span className={`text-xs font-extrabold uppercase tracking-wider ${
                      selectedBilling === 'monthly' ? 'text-[#40ffa7]' : 'text-[#050167]'
                    }`}>
                      Monthly Tuition Package
                    </span>
                    <span
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                        selectedBilling === 'monthly' ? 'border-[#40ffa7] bg-[#40ffa7]' : 'border-slate-300'
                      }`}
                    >
                      {selectedBilling === 'monthly' && <Check className="w-3.5 h-3.5 text-[#001f3f] stroke-[3]" />}
                    </span>
                  </div>

                  <div className="flex items-baseline gap-3 mb-1">
                    <span className={`text-sm font-extrabold line-through decoration-2 ${
                      selectedBilling === 'monthly' ? 'text-rose-300 decoration-rose-400' : 'text-rose-700 decoration-rose-600'
                    }`}>
                      Was £{selectedProg.wasPrice}/mo
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[10px] font-black uppercase">
                      Save £{Math.max(0, selectedProg.wasPrice - selectedProg.monthlyPrice)}/mo
                    </span>
                  </div>

                  <div className="mb-4">
                    <span className={`text-4xl font-black ${selectedBilling === 'monthly' ? 'text-white' : 'text-[#050167]'}`}>
                      £{selectedProg.monthlyPrice}
                    </span>
                    <span className={`text-sm font-bold ml-1.5 ${selectedBilling === 'monthly' ? 'text-slate-200' : 'text-slate-500'}`}>
                      GBP / month
                    </span>
                  </div>

                  <div className={`space-y-2.5 pt-4 border-t ${selectedBilling === 'monthly' ? 'border-white/15' : 'border-slate-100'}`}>
                    {selectedProg.included.map((feat, idx) => (
                      <div key={idx} className="flex items-start gap-2.5 text-xs">
                        <CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${selectedBilling === 'monthly' ? 'text-[#40ffa7]' : 'text-emerald-600'}`} />
                        <span className={selectedBilling === 'monthly' ? 'text-slate-100' : 'text-slate-700'}>{feat}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {!selectedProg.isIelts && (
                  <div className={`mt-5 p-3 rounded-2xl text-[11px] font-semibold flex items-center gap-2 ${
                    selectedBilling === 'monthly'
                      ? 'bg-white/10 text-[#f0faff] border border-white/15'
                      : 'bg-[#f0faff] text-[#050167] border border-[#050167]/15'
                  }`}>
                    <Layers className="w-4 h-4 shrink-0 text-[#40ffa7]" />
                    <span>Add multiple children in one family checkout on the next screen.</span>
                  </div>
                )}
              </div>

              {/* Plan 2: Pay-As-You-Go Hourly Coaching (if applicable) */}
              {selectedProg.hourlyRate && (
                <div
                  role="radio"
                  aria-checked={selectedBilling === 'hourly'}
                  tabIndex={0}
                  onClick={() => setSelectedBilling('hourly')}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setSelectedBilling('hourly')}
                  className={`rounded-3xl p-6 sm:p-7 border-2 transition-all cursor-pointer flex flex-col justify-between ${
                    selectedBilling === 'hourly'
                      ? 'bg-gradient-to-br from-[#050167] via-[#001f3f] to-[#050167] text-white border-[#40ffa7] ring-4 ring-[#40ffa7]/25 shadow-2xl'
                      : 'bg-white text-[#001f3f] border-slate-200 hover:border-[#050167]/60 shadow-sm'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <span className={`text-xs font-extrabold uppercase tracking-wider ${
                        selectedBilling === 'hourly' ? 'text-[#40ffa7]' : 'text-[#050167]'
                      }`}>
                        Pay-As-You-Go Hourly
                      </span>
                      <span
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                          selectedBilling === 'hourly' ? 'border-[#40ffa7] bg-[#40ffa7]' : 'border-slate-300'
                        }`}
                      >
                        {selectedBilling === 'hourly' && <Check className="w-3.5 h-3.5 text-[#001f3f] stroke-[3]" />}
                      </span>
                    </div>

                    <div className="mb-1 text-xs font-bold text-emerald-600">
                      Flexible · No Monthly Commitment
                    </div>
                    <div className="mb-4">
                      <span className={`text-4xl font-black ${selectedBilling === 'hourly' ? 'text-white' : 'text-[#050167]'}`}>
                        £{selectedProg.hourlyRate}
                      </span>
                      <span className={`text-sm font-bold ml-1.5 ${selectedBilling === 'hourly' ? 'text-slate-200' : 'text-slate-500'}`}>
                        GBP / hour
                      </span>
                    </div>

                    <p className={`text-xs leading-relaxed mb-4 ${selectedBilling === 'hourly' ? 'text-slate-200' : 'text-slate-600'}`}>
                      {selectedProg.hourlyNote}. Ideal if your child only needs targeted 1-on-1 revision in a single subject or exam topic.
                    </p>

                    <div className={`space-y-2.5 pt-4 border-t ${selectedBilling === 'hourly' ? 'border-white/15' : 'border-slate-100'}`}>
                      {[
                        'Dedicated 1-on-1 live lesson with a DBS-vetted UK tutor',
                        'Tracked live hours & attendance in the Parent Portal',
                        'Flexible weekly scheduling arranged with our academic advisor',
                        'Switch to a monthly bundle anytime as exam season approaches'
                      ].map((feat, idx) => (
                        <div key={idx} className="flex items-start gap-2.5 text-xs">
                          <CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${selectedBilling === 'hourly' ? 'text-[#40ffa7]' : 'text-emerald-600'}`} />
                          <span className={selectedBilling === 'hourly' ? 'text-slate-100' : 'text-slate-700'}>{feat}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-5 pt-3 border-t border-slate-200/20 flex items-center justify-between text-[11px] font-semibold">
                    <span className={selectedBilling === 'hourly' ? 'text-slate-200' : 'text-slate-500'}>
                      Prefer a free 20-min diagnostic first?
                    </span>
                    <a
                      href={consultHref}
                      onClick={(e) => e.stopPropagation()}
                      className={`font-extrabold underline ${selectedBilling === 'hourly' ? 'text-[#40ffa7]' : 'text-[#050167]'}`}
                    >
                      Book Consultation
                    </a>
                  </div>
                </div>
              )}
            </div>

            {/* Desktop Action Bar */}
            <div className="hidden sm:flex flex-col sm:flex-row items-center justify-between gap-4 p-5 rounded-3xl bg-white border border-slate-200 shadow-md">
              <div className="text-left">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
                  Selected Enrolment Option
                </span>
                <p className="text-sm font-black text-[#001f3f]">
                  {selectedProg.title} &mdash;{' '}
                  <span className="text-[#050167]">
                    {selectedBilling === 'monthly'
                      ? `£${selectedProg.monthlyPrice}/month`
                      : `£${selectedProg.hourlyRate}/hour`}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={handleContinueToRegister}
                className="px-8 py-4 rounded-2xl bg-[#050167] hover:bg-[#001f3f] text-white font-black text-sm shadow-xl shadow-[#050167]/25 inline-flex items-center gap-2.5 transition-all hover:-translate-y-0.5 cursor-pointer"
              >
                <span>
                  {selectedBilling === 'monthly'
                    ? 'Continue to Registration'
                    : 'Arrange Hourly Plan via WhatsApp'}
                </span>
                <ArrowRight className="w-4 h-4 text-[#40ffa7]" />
              </button>
            </div>
          </section>
        )}
      </main>

      {/* Mobile Fixed Bottom Continue Bar on Step 3 */}
      {step === 3 && selectedProg && (
        <div className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 p-4 shadow-2xl">
          <button
            type="button"
            onClick={handleContinueToRegister}
            className="w-full py-3.5 px-5 rounded-2xl bg-[#050167] hover:bg-[#001f3f] text-white font-black text-sm shadow-lg inline-flex items-center justify-center gap-2"
          >
            <span>
              {selectedBilling === 'monthly'
                ? `Continue · £${selectedProg.monthlyPrice}/mo`
                : `Arrange Hourly · £${selectedProg.hourlyRate}/hr`}
            </span>
            <ArrowRight className="w-4 h-4 text-[#40ffa7]" />
          </button>
        </div>
      )}

      {/* Minimal Institutional Trust Footer */}
      <footer className="bg-white border-t border-slate-200 py-6 px-4 text-center text-xs text-slate-500">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <span>
            <strong className="text-[#001f3f]">Beacon Bridge Academics Ltd</strong> &bull; 41 Great Oaks Avenue, Gainsborough, DN21 1AE, UK
          </span>
          <div className="flex flex-wrap items-center justify-center gap-4 font-semibold text-[#050167]">
            <a href={mainHomeHref} className="hover:underline">Main Website</a>
            <a href={consultHref} className="hover:underline">Free 20-Min Consultation</a>
            <a href="mailto:info@beaconbridgeacademics.co.uk" className="hover:underline">info@beaconbridgeacademics.co.uk</a>
          </div>
        </div>
      </footer>
    </div>
  );
};
