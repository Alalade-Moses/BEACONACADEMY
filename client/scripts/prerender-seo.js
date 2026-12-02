import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PAGE_SEO, BASE_URL } from '../src/seo/seoConfig.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, '../dist');

const escapeHtml = (value = '') =>
  String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/**
 * Unique, accurate semantic HTML snapshots rendered inside <div id="root"> at build time.
 * React replaces <div id="root"> cleanly on client mount, while Googlebot Wave-1 HTML crawling
 * immediately sees each page's unique <h1>, real descriptive copy, and internal links.
 */
const PAGE_SNAPSHOT_CONTENT = {
  '/': {
    h1: 'Online Tutoring for UK GCSE, A-Level & International Students',
    intro:
      'Beacon Bridge Academics connects students across the UK, US, Canada, and worldwide with DBS-checked UK curriculum specialists through live interactive virtual classrooms and real-time parent progress oversight.',
    bullets: [
      'Live 1-on-1 and small-group tuition aligned with AQA, Edexcel, OCR, WJEC, CIE Cambridge, IB, AP, and Canadian curricula',
      'Key Stage 2, Key Stage 3, GCSE, A-Level, IELTS Academic & UKVI, Coding, and Graphics Design tracks',
      'Complimentary 20-minute diagnostic consultation with Academic Advisor Mr. Gideon Babs',
      'Recorded live lessons, Enhanced DBS safeguarding, and transparent parent progress tracking'
    ]
  },
  '/about': {
    h1: 'About Beacon Bridge Academics — UK Curriculum Specialists & Mission',
    intro:
      'Founded to bridge academic ambition with specialist UK instruction, Beacon Bridge Academics delivers safeguarding-first online tuition led by verified subject educators and former examiners.',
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
      'Explore structured monthly tuition bundles and flexible pay-as-you-go hourly coaching across Key Stage 2, Key Stage 3, GCSE, UK A-Level, Canadian High School, US AP, IELTS, Software Development, and Graphics Design.',
    bullets: [
      'GCSE 5-Subject Core Bundle (Maths, English Language & Literature, Biology, Chemistry, Physics) aligned with AQA, Edexcel, and OCR',
      'UK A-Level 3-Subject Specialist Program covering Mathematics, Sciences, Economics, Humanities, and Computing',
      'Canada Grade 11–12 & US AP University Preparation with exam-board mark scheme mastery',
      'IELTS Academic & UKVI preparation plus career-ready Coding and Graphics Design tracks'
    ]
  },
  '/how-it-works': {
    h1: 'How Beacon Bridge Academics Works — 4-Stage Online Tutoring Methodology',
    intro:
      'Our structured 4-stage methodology transforms exam preparation from passive textbook reading into measurable grade progression.',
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
      'Speak directly with Academic Advisor Mr. Gideon Babs and our admissions team to review recent mock results, diagnose syllabus gaps, and design a tailored tuition roadmap for your child.',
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
      'Read practical UK GCSE and A-Level revision guides, 30-day exam preparation plans, parent study advice, and upcoming seminar flyers written by Beacon Bridge Academics curriculum specialists.',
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
      'Find clear answers to common parent and student questions regarding UK GCSE, A-Level, KS2, KS3, and IELTS online tuition, safeguarding, virtual classrooms, schedules, and tuition fees.',
    bullets: [
      'How live interactive virtual classrooms, lesson recordings, and homework marking work',
      'Exam boards supported: AQA, Edexcel, OCR, WJEC/Eduqas, CIE Cambridge, IB, and AP',
      'Safeguarding & Enhanced DBS verification standards for all tutors',
      'Monthly bundles, pay-as-you-go hourly options, and bank transfer verification'
    ]
  },
  '/contact': {
    h1: 'Contact Beacon Bridge Academics — Admissions & Academic Support',
    intro:
      'Get in touch with Beacon Bridge Academics in Gainsborough, United Kingdom for tuition enquiries, parent consultations, safeguarding queries, or institutional partnerships.',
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
    bullets: [
      'Teach motivated GCSE students across the UK, Canada, the US, Australia, and worldwide across 12 GCSE subjects',
      'Built-in live interactive virtual classroom with whiteboards, slide decks, and attendance tools',
      'Rigorous UK DfE KCSIE safeguarding and Enhanced DBS vetting standards',
      'Flexible online scheduling and dedicated academic administration support'
    ]
  },
  '/ielts-registration': {
    h1: 'IELTS Academic & UKVI Online Preparation Registration',
    intro:
      'Enrol in structured IELTS Academic or IELTS UKVI coaching with Beacon Bridge Academics covering Listening, Reading, Writing Task 1 & 2, and Speaking mock interviews for £100/month.',
    bullets: [
      'Targeted Band 7.0–8.5+ exam technique and official marking-criteria coaching',
      'Academic and UKVI preparation tracks for UK university and visa applicants',
      'Live speaking simulations, timed writing corrections, and structured study roadmap',
      'Simple online registration with transparent fee verification'
    ]
  },
  '/register': {
    h1: 'Register with Beacon Bridge Academics — Student & Parent Enrolment',
    intro:
      'Complete your joint parent-student registration for KS2, KS3, GCSE, UK A-Level, Canadian High School, US AP, Coding (Software Development), or Graphics Design tuition.',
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
    bullets: [
      'Clear tuition fee structure, invoicing, and payment verification procedures',
      'Lesson attendance, rescheduling notice periods, and academic conduct standards',
      'Intellectual property protections for curriculum resources and study materials',
      'Governed by the laws of England and Wales'
    ]
  },
  '/security': {
    h1: 'Security & Child Safeguarding Policy — UK DfE KCSIE Compliance',
    intro:
      'Beacon Bridge Academics upholds strict child protection and cybersecurity standards aligned with UK Department for Education Keeping Children Safe in Education (KCSIE) guidance.',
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
    bullets: [
      '12 specialist UK GCSE subjects across Sciences, Mathematics, English, Humanities, and Business',
      'Safeguarding-first vetting aligned with UK DfE KCSIE standards and Enhanced DBS checks',
      'Simple registration including qualifications, pedagogical statement, and 3-minute video intro',
      'Priority contact when GCSE tutor onboarding opens'
    ]
  }
};

function buildSemanticRootHtml(route, config) {
  const isWaitlist = route === '/tutor-waitlist';
  const snap = PAGE_SNAPSHOT_CONTENT[route] || {
    h1: config.title,
    intro: config.description,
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

  const bulletHtml =
    snap.bullets && snap.bullets.length > 0
      ? `<ul>${snap.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>`
      : '';

  return `<div id="root" class="h-full flex flex-col"><main style="max-width:960px;margin:0 auto;padding:32px 20px;font-family:Inter,system-ui,sans-serif;color:#0f172a"><header style="margin-bottom:24px"><p style="font-weight:800;color:#050167;margin:0 0 8px">Beacon Bridge Academics</p><nav aria-label="Primary navigation" style="font-size:14px;line-height:1.8">${navLinks}</nav></header><article><h1 style="font-size:32px;font-weight:900;color:#001f3f;margin:0 0 16px">${escapeHtml(snap.h1)}</h1><p style="font-size:16px;line-height:1.7;color:#334155;margin:0 0 20px">${escapeHtml(snap.intro)}</p>${bulletHtml}</article></main></div>`;
}

function prerenderSeoPages() {
  const templatePath = path.join(distDir, 'index.html');
  if (!fs.existsSync(templatePath)) {
    console.error(`[prerender-seo] Error: ${templatePath} not found. Run "vite build" first.`);
    process.exit(1);
  }

  const baseHtml = fs.readFileSync(templatePath, 'utf-8');
  console.log(
    `[prerender-seo] Generating static HTML with unique SEO metadata, Schema & semantic content for ${Object.keys(PAGE_SEO).length} public routes...`
  );

  // Extra aliases to generate
  const allRoutes = {
    ...PAGE_SEO,
    '/consultation': PAGE_SEO['/book-consultation'],
    '/tutor/apply': PAGE_SEO['/apply-to-teach'],
    '/register/ielts': PAGE_SEO['/ielts-registration']
  };

  for (const [route, config] of Object.entries(allRoutes)) {
    const canonicalUrl = config.canonicalUrl || `${BASE_URL}${route === '/' ? '/' : route}`;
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

    // 8. Inject unique semantic HTML snapshot inside <div id="root"> for immediate Wave-1 Googlebot indexing
    const semanticRoot = buildSemanticRootHtml(config.canonicalPath || route, config);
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
