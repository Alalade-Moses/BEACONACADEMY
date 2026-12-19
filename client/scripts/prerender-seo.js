import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PAGE_SEO, BASE_URL } from '../src/seo/seoConfig.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, '../dist');
const BACKEND_ORIGIN = process.env.SEO_BACKEND_ORIGIN || 'https://beaconbridge-server-production.up.railway.app';

const escapeHtml = (value = '') =>
  String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/**
 * Rich, authentic, non-cloaked semantic HTML snapshots rendered inside <div id="root"> at build time.
 * React replaces <div id="root"> seamlessly on client hydration, while Googlebot Wave-1 HTML crawling
 * immediately indexes substantial, accurate page copy, structured headings, FAQs, and internal links.
 */
const PAGE_SNAPSHOT_CONTENT = {
  '/': {
    h1: 'Online Tutoring for UK GCSE, A-Level & International Students',
    intro:
      'Beacon Bridge Academics connects students across the UK, US, Canada, Australia, and worldwide with DBS-checked UK curriculum specialists through live interactive virtual classrooms, shared whiteboards, recorded lessons, and real-time parent progress oversight.',
    sections: [
      {
        heading: 'Every Subject & Exam Board Covered',
        body: 'Our specialist tutors teach Key Stage 2 (KS2 SATs & Primary Numeracy), Key Stage 3 (Year 7–9 Maths, English & Science), GCSE (AQA, Edexcel, OCR, WJEC/Eduqas, CIE IGCSE), UK A-Level, Canadian Senior Secondary (OSSD & AP), US High School & AP, IELTS Academic & UKVI (£100/month), Full-Stack Coding (Software Development), and Professional Graphics Design.'
      },
      {
        heading: 'Built Around Measurable Exam Progress & Safeguarding',
        body: 'Every family starts with a complimentary 20-minute diagnostic consultation with Academic Advisor Mr. Gideon Babs to pinpoint syllabus gaps and design an individualised study roadmap. All educators undergo Enhanced DBS vetting aligned with UK DfE Keeping Children Safe in Education (KCSIE) guidance, and parents receive transparent weekly attendance, homework, and progress updates.'
      }
    ],
    bullets: [
      'Live 1-on-1 and small-group tuition aligned with AQA, Edexcel, OCR, WJEC, CIE Cambridge, IB, AP, and Canadian curricula',
      'Key Stage 2 (£149/mo), Key Stage 3 (£210/mo), GCSE 5-Subject Core (£249/mo), UK A-Level 3-Subject (£299/mo or £45/hr), Canada Grade 11–12 & US AP (£300/mo), and IELTS (£100/mo)',
      'Complimentary 20-minute diagnostic consultation with Academic Advisor Mr. Gideon Babs',
      'Interactive virtual classroom with live video, crystal-clear audio, annotated past papers, and rewatchable recordings'
    ]
  },
  '/about': {
    h1: 'About Beacon Bridge Academics — UK Curriculum Specialists & Mission',
    intro:
      'Founded to bridge academic ambition with specialist UK instruction, Beacon Bridge Academics delivers safeguarding-first online tuition led by verified subject educators, qualified teachers, and former exam markers.',
    sections: [
      {
        heading: 'Our Academic Heritage & UK Safeguarding Standards',
        body: 'Based in Gainsborough, United Kingdom, Beacon Bridge Academics serves families across England, Scotland, Wales, Northern Ireland, Canada, the United States, Australia, and international expatriate communities. Every tutor is vetted under UK DfE KCSIE guidance including Enhanced DBS checks, identity verification, qualification verification, and live classroom quality monitoring.'
      },
      {
        heading: 'Transparent Parent Oversight & Honest Academic Guidance',
        body: 'Academic advisory is led by Mr. Gideon Babs. We never make unrealistic promises; instead, we diagnose exact syllabus gaps, teach directly to the student’s exam board mark scheme, and give parents a dedicated Parent Portal showing live attendance records, homework completion, and assessment feedback.'
      }
    ],
    bullets: [
      'Strict UK DfE KCSIE safeguarding standards and Enhanced DBS vetting for every educator',
      'Academic advisory led by Mr. Gideon Babs, helping families pinpoint syllabus gaps before exams',
      'Dedicated parent oversight portal tracking attendance, homework feedback, and mock progression',
      'Serving students across the United Kingdom, Canada, the United States, Australia, and globally'
    ]
  },
  '/curriculum': {
    h1: 'UK GCSE, A-Level & International Online Tutoring Curriculum',
    intro:
      'Explore structured monthly tuition bundles and flexible pay-as-you-go hourly coaching across Key Stage 2, Key Stage 3, GCSE, UK A-Level, Canadian High School, US AP, IELTS Academic & UKVI, Coding (Software Development), and Graphics Design.',
    sections: [
      {
        heading: 'UK National Curriculum & Exam Boards (AQA, Edexcel, OCR, WJEC)',
        body: 'Our programmes map directly to your child’s exact school syllabus and examination board. Core tracks include Key Stage 2 Foundation & SATs (£149/month), Key Stage 3 Maths, English & Science Bridge (£210/month), GCSE 5-Subject Core Bundle covering Mathematics, English Language & Literature, Biology, Chemistry, and Physics (£249/month), and UK A-Level 3-Subject Specialist Tuition (£299/month or £45/hour).'
      },
      {
        heading: 'International Curricula, IELTS & Career Skills Tracks',
        body: 'We also deliver Canadian Senior Secondary Grade 11–12 & OSSD (£300/month), US High School & College Board AP Mastery (£300/month), IELTS Academic & UKVI Exam Preparation (£100/month), Software Development Coding (Frontend £300/month, Backend £340/month, or £40/hour), and Graphics Design & UI/UX (£200/month).'
      }
    ],
    bullets: [
      'GCSE 5-Subject Core Bundle (Maths, English Language & Literature, Biology, Chemistry, Physics) aligned with AQA, Edexcel, and OCR',
      'UK A-Level 3-Subject Specialist Program covering Pure & Further Maths, Sciences, Economics, Humanities, and Computing',
      'Canada Grade 11–12 & US AP University Preparation with exam-board mark scheme mastery',
      'IELTS Academic & UKVI preparation (£100/mo) plus career-ready Coding and Graphics Design tracks'
    ]
  },
  '/how-it-works': {
    h1: 'How Beacon Bridge Academics Works — 4-Stage Online Tutoring Methodology',
    intro:
      'Our structured 4-stage methodology transforms exam preparation from passive textbook reading into measurable grade progression, backed by live interactive virtual classrooms and real-time parent tracking.',
    sections: [
      {
        heading: 'From Diagnostic Assessment to Exam-Day Mastery',
        body: 'Stage 1 begins with a complimentary 20-minute diagnostic consultation to review mock results, school reports, and exam boards. Stage 2 builds a personalised study roadmap targeting high-impact specification gaps. Stage 3 delivers live lessons inside our bespoke browser virtual classroom featuring interactive whiteboards, annotated slides, and past-paper mark schemes. Stage 4 provides weekly graded assignments, rewatchable recordings, and live parent portal visibility.'
      }
    ],
    bullets: [
      'Stage 1: Complimentary 20-minute academic diagnostic consultation to identify exact topic gaps',
      'Stage 2: Individualised study roadmap matched to your child’s exact exam board (AQA, Edexcel, OCR, WJEC)',
      'Stage 3: Live interactive virtual classroom lessons with shared whiteboard, slides, and past-paper walkthroughs',
      'Stage 4: Weekly homework feedback, lesson recordings, and real-time parent progress reporting'
    ]
  },
  '/book-consultation': {
    h1: 'Book a Free 20-Minute Academic Diagnostic Consultation',
    intro:
      'Speak directly with Academic Advisor Mr. Gideon Babs and our admissions team to review recent mock results, diagnose syllabus gaps, and design a tailored online tuition roadmap for your child.',
    sections: [
      {
        heading: 'What Happens During Your Complimentary Consultation',
        body: 'During your 20-minute session, we review your child’s current year group, target exam grades, school curriculum (UK GCSE, A-Level, KS2, KS3, US AP, Canadian OSSD, or IELTS), and preferred schedule. There is zero obligation and complete transparency on monthly bundles and hourly plans.'
      }
    ],
    bullets: [
      '100% complimentary, no-obligation 20-minute parent & student consultation',
      'Tailored recommendations for KS2, KS3, GCSE, A-Level, IELTS, and international exam boards',
      'Clear guidance on monthly bundles vs. flexible pay-as-you-go hourly tutoring',
      'Direct support via info@beaconbridgeacademics.co.uk or WhatsApp +44 7414 663733'
    ]
  },
  '/blog': {
    h1: 'Academic Insights, Revision Blueprints & Event Flyers',
    intro:
      'Read practical UK GCSE and A-Level revision guides, 30-day exam preparation blueprints, parent study advice, and upcoming academic seminar flyers written by Beacon Bridge Academics curriculum specialists.',
    sections: [
      {
        heading: 'Evidence-Based Study Guides for UK & International Families',
        body: 'Our editorial journal covers active recall, spaced repetition, AQA/Edexcel/OCR mark scheme strategies, A-Level university preparation, IELTS band-score coaching, and practical routines parents can use to support calm, consistent revision at home.'
      }
    ],
    bullets: [
      'GCSE Mastery and A-Level & University admission strategies',
      'Proven exam techniques: retrieval practice, spaced study, command words, and past-paper mark schemes',
      'Practical parent guides for supporting calm, consistent revision routines at home',
      'Official academic workshop and revision bootcamp announcements'
    ]
  },
  '/faq': {
    h1: 'Frequently Asked Questions — Online Tutoring UK & Admissions',
    intro:
      'Find clear, honest answers to common parent and student questions regarding UK GCSE, A-Level, KS2, KS3, and IELTS online tuition, safeguarding, virtual classrooms, schedules, and tuition fees.',
    sections: [
      {
        heading: 'Key Questions About Beacon Bridge Academics',
        body: 'We support GCSE, A-Level, KS2, KS3, US AP, Canadian Grade 11–12, IELTS Academic & UKVI, Coding, and Graphics Design. Every tutor passes Enhanced DBS and qualification vetting, lessons run live in our browser virtual classroom with recordings, and parents monitor attendance and homework in real time.'
      }
    ],
    bullets: [
      'How does online tutoring work? Live interactive virtual classrooms with video, crystal-clear audio, digital whiteboard, and slide annotations.',
      'Which exam boards do you support? AQA, Edexcel, OCR, WJEC/Eduqas, CIE Cambridge, IB, US AP, and Canadian provincial curricula.',
      'How much does tuition cost? Monthly plans start from £100/month for IELTS, £149/month for KS2, £210/month for KS3, £249/month for GCSE, £299/month for UK A-Level (or £45/hour), and £300/month for Canada Grade 11–12 & US AP.',
      'Is online tutoring safe? Yes — Enhanced DBS checks, KCSIE safeguarding policies, recorded lessons, and linked parent accounts.'
    ]
  },
  '/contact': {
    h1: 'Contact Beacon Bridge Academics — Admissions & Academic Support',
    intro:
      'Get in touch with Beacon Bridge Academics in Gainsborough, United Kingdom for tuition enquiries, parent consultations, safeguarding queries, or institutional partnerships.',
    sections: [
      {
        heading: 'Direct UK Admissions & Parent Support',
        body: 'Our UK academic advisory team responds promptly to parent and student messages regarding GCSE and A-Level enrolment, IELTS registration, homeschooling support, and tutor recruitment.'
      }
    ],
    bullets: [
      'Email: info@beaconbridgeacademics.co.uk',
      'Phone & WhatsApp: +44 7414 663733',
      'Registered UK Office: 41 Great Oaks Avenue, Warren Wood, Gainsborough, DN21 1AE, United Kingdom',
      'Fast response from our UK admissions and academic advisory team'
    ]
  },
  '/apply-to-teach': {
    h1: 'Apply to Teach GCSE — Join the Beacon Bridge Academics Educator Faculty',
    intro:
      'We are hiring qualified UK and international GCSE subject specialists, secondary school teachers, and experienced UK exam board markers (AQA, Edexcel, OCR) to teach GCSE students online.',
    sections: [
      {
        heading: 'Why Qualified GCSE Educators Teach With Beacon Bridge',
        body: 'Teach motivated students across the UK, US, Canada, and Australia inside our purpose-built virtual classroom featuring multi-slide uploads, real-time whiteboards, automated attendance, and safeguarding compliance.'
      }
    ],
    bullets: [
      'Teach motivated GCSE students across 12 specialist UK GCSE subjects',
      'Built-in live interactive virtual classroom with whiteboards, slide decks, and attendance tools',
      'Rigorous UK DfE KCSIE safeguarding and Enhanced DBS vetting standards',
      'Flexible online scheduling and dedicated academic administration support'
    ]
  },
  '/ielts-registration': {
    h1: 'IELTS Academic & UKVI Online Preparation Registration',
    intro:
      'Enrol in structured IELTS Academic or IELTS UKVI coaching with Beacon Bridge Academics covering Listening, Reading, Writing Task 1 & 2, and Speaking mock interviews for £100/month.',
    sections: [
      {
        heading: 'Targeted Band 7.0–8.5+ Preparation for University & UKVI',
        body: 'Work live with specialist English & IELTS coaches who dissect Task 1 charts, Task 2 essay coherence, lexical resource, and full speaking interview simulations with line-by-line examiner feedback.'
      }
    ],
    bullets: [
      'Targeted Band 7.0–8.5+ exam technique and official marking-criteria coaching',
      'Academic and UKVI preparation tracks for UK university and visa applicants',
      'Live speaking simulations, timed writing corrections, and structured study roadmap',
      'Simple online registration with transparent £100/month tuition and dedicated student dashboard'
    ]
  },
  '/register': {
    h1: 'Register with Beacon Bridge Academics — Student & Parent Enrolment',
    intro:
      'Complete your joint parent-student registration for KS2, KS3, GCSE, UK A-Level, Canadian High School, US AP, Coding (Software Development), or Graphics Design tuition.',
    sections: [
      {
        heading: 'Linked Parent & Student Accounts for Full Transparency',
        body: 'Registering creates both a Student Learning Portal (live classroom, slides, assignments, recordings) and a linked Parent Oversight Portal (attendance logs, homework alerts, tuition records, and progress reports).'
      }
    ],
    bullets: [
      'Creates linked student and parent portal accounts for transparent progress oversight',
      'Choose structured monthly multi-subject bundles or flexible pay-as-you-go hourly tutoring',
      'Immediate access to onboarding instructions and tuition verification',
      'Dedicated academic onboarding support from our UK admissions team'
    ]
  },
  '/privacy': {
    h1: 'Privacy Policy — UK GDPR & Data Protection Act 2018',
    intro:
      'Learn how Beacon Bridge Academics collects, protects, and processes student, parent, and tutor personal data in strict compliance with UK GDPR, the Data Protection Act 2018, and child safeguarding standards.',
    sections: [
      {
        heading: 'Lawful Data Processing & Student Confidentiality',
        body: 'Beacon Bridge Academics Ltd. processes academic, enrolment, attendance, and safeguarding records strictly for educational delivery and statutory child protection. Families can exercise full data access, correction, and erasure rights via info@beaconbridgeacademics.co.uk.'
      }
    ],
    bullets: [
      'Transparent lawful bases for processing academic, enrolment, and safeguarding records',
      'Encrypted storage and restricted access controls for lesson recordings and assessments',
      'Clear retention schedules and data subject rights (access, rectification, erasure)',
      'Dedicated data protection contact via info@beaconbridgeacademics.co.uk'
    ]
  },
  '/terms': {
    h1: 'Terms of Service — Beacon Bridge Academics Tuition Agreement',
    intro:
      'Review the official Terms of Service governing online tuition enrolment, lesson scheduling, attendance, payment terms, rescheduling policies, and acceptable platform conduct at Beacon Bridge Academics.',
    sections: [
      {
        heading: 'Transparent Tuition Terms & Lesson Policies',
        body: 'Our terms outline enrolment confirmation, monthly tuition verification, 24-hour notice periods for rescheduling, safeguarding expectations inside live classrooms, and intellectual property protections under the laws of England and Wales.'
      }
    ],
    bullets: [
      'Clear tuition fee structure, invoicing, and payment verification procedures',
      'Lesson attendance, 24-hour rescheduling notice periods, and academic conduct standards',
      'Intellectual property protections for curriculum resources and study materials',
      'Governed by the laws of England and Wales'
    ]
  },
  '/security': {
    h1: 'Security & Child Safeguarding Policy — UK DfE KCSIE Compliance',
    intro:
      'Beacon Bridge Academics upholds strict child protection and cybersecurity standards aligned with UK Department for Education Keeping Children Safe in Education (KCSIE) guidance.',
    sections: [
      {
        heading: 'Zero-Trust Platform Security & Child Protection',
        body: 'All live classroom sessions are authenticated, encrypted via TLS/WebRTC, and recorded for safeguarding assurance. Every educator passes Enhanced DBS and Barred List checks before teaching.'
      }
    ],
    bullets: [
      'Enhanced DBS checks, Barred List verification, and reference vetting for all educators',
      'All live virtual classroom sessions are recorded for child protection and quality assurance',
      'End-to-end TLS encryption, strict Content Security Policy, and role-based access controls',
      'Clear safeguarding reporting procedures for students, parents, and staff'
    ]
  },
  '/tutor-waitlist': {
    h1: 'Beacon Bridge Academics — GCSE Tutor Waiting List',
    intro:
      'Teach GCSE with Beacon Bridge Academics from day one. Join our pre-launch GCSE tutor waiting list to teach motivated students across the UK, US, Canada, and Australia across 12 UK GCSE subjects.',
    sections: [
      {
        heading: 'Priority Onboarding for Qualified GCSE Specialists',
        body: 'Register your subject expertise, teaching qualifications, pedagogical statement, and 3-minute introduction video to receive priority onboarding when new GCSE teaching cohorts open.'
      }
    ],
    bullets: [
      '12 specialist UK GCSE subjects across Sciences, Mathematics, English, Humanities, and Business',
      'Safeguarding-first vetting aligned with UK DfE KCSIE standards and Enhanced DBS checks',
      'Simple registration including qualifications, pedagogical statement, and 3-minute video intro',
      'Priority contact when GCSE tutor onboarding opens'
    ]
  },
  '/webinar': {
    h1: 'Beacon Bridge Academics — Interactive Tuition & Enrolment Planner',
    intro:
      'Choose your child\'s academic pathway, compare official Beacon Bridge monthly packages and pay-as-you-go hourly coaching across KS2, KS3, GCSE, UK A-Level, Canada Grade 11–12, US AP, Coding, Graphics Design, and IELTS, and proceed straight to family registration.',
    sections: [
      {
        heading: 'Transparent Official Monthly & Hourly Programmes',
        body: 'Key Stage 2 (£149/month), Key Stage 3 (£210/month), GCSE 5-Subject Core Bundle (£249/month), UK A-Level 3-Subject Specialist (£299/month or £45/hour), Canada Grade 11–12 & US AP (£300/month), Frontend Coding (£300/month), Backend Coding (£340/month, hourly £40/hour), Graphics Design (£200/month), and IELTS Academic & UKVI (£100/month).'
      }
    ],
    bullets: [
      'Step-by-step programme selector tailored for parents attending Beacon Bridge webinars & consultations',
      'Direct handover into unified single-child or multi-child family registration',
      'Enhanced DBS-checked UK educators, live virtual classrooms, attendance tracking & recorded lessons',
      'Support for AQA, Pearson Edexcel, OCR, WJEC/Eduqas, OSSD, AP, and IELTS Academic/UKVI'
    ]
  }
};

async function fetchPublishedBlogPosts() {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const res = await fetch(`${BACKEND_ORIGIN}/api/blog`, {
        signal: controller.signal,
        headers: { Accept: 'application/json' }
      });
      if (!res.ok) return [];
      const data = await res.json();
      if (data?.success && Array.isArray(data.posts)) {
        return data.posts.filter((p) => p && p.slug && p.status === 'published');
      }
      return [];
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return [];
  }
}

function buildSemanticRootHtml(route, config, liveBlogPosts = []) {
  const isWaitlist = route === '/tutor-waitlist';
  const snap = PAGE_SNAPSHOT_CONTENT[route] || {
    h1: config.title,
    intro: config.description,
    sections: [],
    bullets: []
  };

  const navLinks = isWaitlist
    ? `<a href="https://tutors.beaconbridgeacademics.co.uk/">Tutor Waiting List</a>`
    : [
        ['/', 'Home'],
        ['/about', 'About Us'],
        ['/curriculum', 'Curriculum & Courses'],
        ['/how-it-works', 'How It Works'],
        ['/book-consultation', 'Book Free Consultation'],
        ['/blog', 'Academic Blog'],
        ['/faq', 'FAQ'],
        ['/apply-to-teach', 'Apply to Teach'],
        ['/ielts-registration', 'IELTS Preparation'],
        ['/register', 'Register'],
        ['/contact', 'Contact Us'],
        ['/privacy', 'Privacy Policy'],
        ['/terms', 'Terms of Service'],
        ['/security', 'Safeguarding & Security']
      ]
        .map(([href, label]) => `<a href="${href}">${escapeHtml(label)}</a>`)
        .join(' · ');

  const sectionHtml = (snap.sections || [])
    .map(
      (s) =>
        `<section style="margin:20px 0"><h2 style="font-size:22px;font-weight:800;color:#050167;margin:0 0 8px">${escapeHtml(s.heading)}</h2><p style="font-size:15px;line-height:1.7;color:#334155;margin:0">${escapeHtml(s.body)}</p></section>`
    )
    .join('');

  const bulletHtml =
    snap.bullets && snap.bullets.length > 0
      ? `<ul style="margin:16px 0;padding-left:20px;line-height:1.8">${snap.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>`
      : '';

  // Bake full FAQ Q&As directly into /faq Wave-1 HTML so Google matches FAQPage JSON-LD 1:1
  let faqHtml = '';
  if (route === '/faq' && Array.isArray(config.schema?.mainEntity)) {
    faqHtml = `<section style="margin-top:24px">${config.schema.mainEntity
      .map(
        (q) =>
          `<div style="margin-bottom:16px"><h2 style="font-size:18px;font-weight:700;color:#001f3f;margin:0 0 6px">${escapeHtml(q.name)}</h2><p style="font-size:15px;line-height:1.7;color:#334155;margin:0">${escapeHtml(q.acceptedAnswer?.text || '')}</p></div>`
      )
      .join('')}</section>`;
  }

  // Bake direct <a href="/blog/:slug"> links into /blog and / Homepage Wave-1 HTML
  let blogLinksHtml = '';
  if ((route === '/blog' || route === '/') && liveBlogPosts.length > 0) {
    const slice = route === '/' ? liveBlogPosts.slice(0, 6) : liveBlogPosts.slice(0, 30);
    blogLinksHtml = `<section style="margin-top:28px"><h2 style="font-size:22px;font-weight:800;color:#050167;margin:0 0 12px">Published Academic Guides &amp; Event Flyers</h2>${slice
      .map(
        (p) =>
          `<article style="margin-bottom:14px"><h3 style="font-size:18px;font-weight:700;margin:0 0 4px"><a href="/blog/${encodeURIComponent(p.slug)}">${escapeHtml(p.title)}</a></h3>${p.excerpt ? `<p style="font-size:14px;color:#334155;margin:0">${escapeHtml(p.excerpt)}</p>` : ''}</article>`
      )
      .join('')}</section>`;
  }

  return `<div id="root" class="h-full flex flex-col"><main style="max-width:960px;margin:0 auto;padding:32px 20px;font-family:Inter,system-ui,sans-serif;color:#0f172a"><header style="margin-bottom:24px"><p style="font-weight:800;color:#050167;margin:0 0 8px">Beacon Bridge Academics</p><nav aria-label="Primary navigation" style="font-size:14px;line-height:1.8">${navLinks}</nav></header><article><h1 style="font-size:32px;font-weight:900;color:#001f3f;margin:0 0 16px">${escapeHtml(snap.h1)}</h1><p style="font-size:16px;line-height:1.7;color:#334155;margin:0 0 20px">${escapeHtml(snap.intro)}</p>${sectionHtml}${bulletHtml}${faqHtml}${blogLinksHtml}</article></main></div>`;
}

async function prerenderSeoPages() {
  const templatePath = path.join(distDir, 'index.html');
  if (!fs.existsSync(templatePath)) {
    console.error(`[prerender-seo] Error: ${templatePath} not found. Run "vite build" first.`);
    process.exit(1);
  }

  const baseHtml = fs.readFileSync(templatePath, 'utf-8');
  const liveBlogPosts = await fetchPublishedBlogPosts();
  console.log(
    `[prerender-seo] Generating static HTML with unique SEO metadata, Schema & rich semantic content for ${Object.keys(PAGE_SEO).length} canonical routes (${liveBlogPosts.length} live blog post links baked)...`
  );

  for (const [route, config] of Object.entries(PAGE_SEO)) {
    const canonicalPath = config.canonicalPath || route;
    const canonicalUrl = config.canonicalUrl || `${BASE_URL}${canonicalPath === '/' ? '/' : canonicalPath}`;
    const pageTitle = config.title;
    const pageDesc = config.description;
    const pageImage = config.ogImage || `${BASE_URL}/hero/slide-live-lessons.jpg`;
    const pageImageAlt = config.ogImageAlt || pageTitle;
    const robots = config.robots || 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
    const schemaString = JSON.stringify(config.schema, null, 2).replace(/</g, '\\u003c');

    let pageHtml = baseHtml;

    // 1. Replace <title>
    pageHtml = pageHtml.replace(/<title>.*?<\/title>/i, () => `<title>${escapeHtml(pageTitle)}</title>`);

    // 2. Replace <meta name="description" ...>
    pageHtml = pageHtml.replace(
      /<meta\s+name=["']description["']\s+content=["'][^"']*["']\s*\/?>/i,
      () => `<meta name="description" content="${escapeHtml(pageDesc)}" />`
    );

    // 3. Replace <link rel="canonical" ...> and hreflang alternates
    pageHtml = pageHtml.replace(
      /<link\s+rel=["']canonical["']\s+href=["'][^"']*["']\s*\/?>/i,
      () => `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`
    );
    pageHtml = pageHtml.replace(
      /<link\s+rel=["']alternate["']\s+hreflang=["']en-GB["']\s+href=["'][^"']*["']\s*\/?>/i,
      () => `<link rel="alternate" hreflang="en-GB" href="${escapeHtml(canonicalUrl)}" />`
    );
    pageHtml = pageHtml.replace(
      /<link\s+rel=["']alternate["']\s+hreflang=["']x-default["']\s+href=["'][^"']*["']\s*\/?>/i,
      () => `<link rel="alternate" hreflang="x-default" href="${escapeHtml(canonicalUrl)}" />`
    );

    // 4. Replace <meta name="robots" ...>
    pageHtml = pageHtml.replace(
      /<meta\s+name=["']robots["']\s+content=["'][^"']*["']\s*\/?>/i,
      () => `<meta name="robots" content="${escapeHtml(robots)}" />`
    );

    // 5. Replace Open Graph
    pageHtml = pageHtml.replace(
      /<meta\s+property=["']og:title["']\s+content=["'][^"']*["']\s*\/?>/i,
      () => `<meta property="og:title" content="${escapeHtml(pageTitle)}" />`
    );
    pageHtml = pageHtml.replace(
      /<meta\s+property=["']og:description["']\s+content=["'][^"']*["']\s*\/?>/i,
      () => `<meta property="og:description" content="${escapeHtml(pageDesc)}" />`
    );
    pageHtml = pageHtml.replace(
      /<meta\s+property=["']og:url["']\s+content=["'][^"']*["']\s*\/?>/i,
      () => `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`
    );
    pageHtml = pageHtml.replace(
      /<meta\s+property=["']og:image["']\s+content=["'][^"']*["']\s*\/?>/i,
      () => `<meta property="og:image" content="${escapeHtml(pageImage)}" />`
    );
    pageHtml = pageHtml.replace(
      /<meta\s+property=["']og:image:alt["']\s+content=["'][^"']*["']\s*\/?>/i,
      () => `<meta property="og:image:alt" content="${escapeHtml(pageImageAlt)}" />`
    );

    // 6. Replace Twitter Cards
    pageHtml = pageHtml.replace(
      /<meta\s+name=["']twitter:title["']\s+content=["'][^"']*["']\s*\/?>/i,
      () => `<meta name="twitter:title" content="${escapeHtml(pageTitle)}" />`
    );
    pageHtml = pageHtml.replace(
      /<meta\s+name=["']twitter:description["']\s+content=["'][^"']*["']\s*\/?>/i,
      () => `<meta name="twitter:description" content="${escapeHtml(pageDesc)}" />`
    );
    pageHtml = pageHtml.replace(
      /<meta\s+name=["']twitter:url["']\s+content=["'][^"']*["']\s*\/?>/i,
      () => `<meta name="twitter:url" content="${escapeHtml(canonicalUrl)}" />`
    );
    pageHtml = pageHtml.replace(
      /<meta\s+name=["']twitter:image["']\s+content=["'][^"']*["']\s*\/?>/i,
      () => `<meta name="twitter:image" content="${escapeHtml(pageImage)}" />`
    );

    // 7. Replace Schema.org JSON-LD Script
    const schemaTag = `<script type="application/ld+json" id="bb-page-schema">\n${schemaString}\n    </script>`;
    if (pageHtml.includes('<script type="application/ld+json"')) {
      pageHtml = pageHtml.replace(
        /<script\s+type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/i,
        () => schemaTag
      );
    } else {
      pageHtml = pageHtml.replace('</head>', () => `    ${schemaTag}\n  </head>`);
    }

    // 8. Inject rich semantic HTML snapshot inside <div id="root"> for immediate Wave-1 Googlebot indexing
    const semanticRoot = buildSemanticRootHtml(canonicalPath, config, liveBlogPosts);
    pageHtml = pageHtml.replace(/<div\s+id=["']root["'][^>]*>[\s\S]*?<\/div>/i, () => semanticRoot);

    // Write file
    if (route === '/') {
      fs.writeFileSync(templatePath, pageHtml, 'utf-8');
      console.log(`[prerender-seo] -> Generated index.html for /`);
    } else {
      const cleanRoute = route.startsWith('/') ? route.slice(1) : route;
      const targetDir = path.join(distDir, cleanRoute);
      if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
      }
      const targetFile = path.join(targetDir, 'index.html');
      fs.writeFileSync(targetFile, pageHtml, 'utf-8');

      if (!cleanRoute.includes('/')) {
        const flatFile = path.join(distDir, `${cleanRoute}.html`);
        fs.writeFileSync(flatFile, pageHtml, 'utf-8');
      }
      console.log(`[prerender-seo] -> Generated ${cleanRoute}/index.html & ${cleanRoute}.html`);
    }
  }

  console.log('[prerender-seo] SEO static prerender complete!');
}

prerenderSeoPages();
