export const BASE_URL = 'https://www.beaconbridgeacademics.co.uk';

export const ORGANIZATION_SCHEMA = {
  '@type': 'EducationalOrganization',
  '@id': `${BASE_URL}/#organization`,
  'name': 'Beacon Bridge Academics',
  'url': BASE_URL,
  'logo': `${BASE_URL}/logo.png?v=20261205`,
  'email': 'info@beaconbridgeacademics.co.uk',
  'telephone': '+44 7414 663733',
  'description': 'Leading online academic institution providing curriculum-aligned tutoring and live interactive virtual classrooms for students in the UK, Canada, the US, and worldwide.',
  'sameAs': [
    'https://www.facebook.com/BeaconAcademics',
    'https://www.youtube.com/@BeaconBridgeAcademics',
    'https://www.tiktok.com/@beacon.academics.uk',
    'https://www.instagram.com/bbacademicsuk/',
    'https://x.com/BBacademicsuk'
  ],
  'address': {
    '@type': 'PostalAddress',
    'streetAddress': '41 Great Oaks Avenue, Warren Wood',
    'addressLocality': 'Gainsborough',
    'postalCode': 'DN21 1AE',
    'addressCountry': 'GB'
  },
  'priceRange': '££',
  'currenciesAccepted': 'GBP',
  'areaServed': ['United Kingdom', 'Canada', 'United States', 'International'],
  'contactPoint': [
    {
      '@type': 'ContactPoint',
      'telephone': '+44 7414 663733',
      'contactType': 'admissions and customer service',
      'email': 'info@beaconbridgeacademics.co.uk',
      'availableLanguage': ['English'],
      'areaServed': ['GB', 'CA', 'US', 'International']
    }
  ]
};

export const PAGE_SEO = {
  '/': {
    title: 'Online Tutoring UK | GCSE & A-Level Tutors | Beacon Bridge Academics',
    description: 'Premier online tutoring for UK GCSEs, A-Levels, and international curricula. Learn with specialist educators through interactive live virtual classrooms at Beacon Bridge Academics.',
    canonicalPath: '/',
    ogImage: `${BASE_URL}/hero/slide-live-lessons.jpg`,
    ogImageAlt: 'Beacon Bridge Academics Live Interactive Virtual Classroom & UK Online Tutoring',
    robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    schema: {
      '@context': 'https://schema.org',
      '@graph': [
        ORGANIZATION_SCHEMA,
        {
          '@type': 'WebSite',
          '@id': `${BASE_URL}/#website`,
          'url': BASE_URL,
          'name': 'Beacon Bridge Academics',
          'description': 'Online Tutoring for GCSE, A-Level, and International Curricula',
          'publisher': {
            '@id': `${BASE_URL}/#organization`
          }
        }
      ]
    }
  },
  '/about': {
    title: 'About Us | UK Curriculum Specialists & Mission | Beacon Bridge Academics',
    description: 'Learn about Beacon Bridge Academics: our UK curriculum specialists, DBS-checked educators, transparent parent oversight, and mission to help every child thrive.',
    canonicalPath: '/about',
    ogImage: `${BASE_URL}/pages/about-hero.jpg`,
    ogImageAlt: 'About Beacon Bridge Academics — UK Curriculum Specialists & Safeguarding First',
    robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    schema: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'AboutPage',
          '@id': `${BASE_URL}/about#aboutpage`,
          'url': `${BASE_URL}/about`,
          'name': 'About Beacon Bridge Academics',
          'description': 'Online academic institution providing curriculum-specialist tuition and virtual classrooms across the UK and internationally.',
          'mainEntity': {
            '@id': `${BASE_URL}/#organization`
          }
        },
        {
          ...ORGANIZATION_SCHEMA,
          'employee': [
            {
              '@type': 'Person',
              'name': 'Mr. Gideon Babs',
              'jobTitle': 'Academic Advisor & Admissions Director',
              'image': `${BASE_URL}/advisor.jpg`,
              'description': 'Senior Academic Advisor directing GCSE & A-Level diagnostic assessments and individualized study blueprints.'
            }
          ]
        }
      ]
    }
  },
  '/contact': {
    title: 'Contact Us | Academic Consultations & Enquiries | Beacon Bridge Academics',
    description: 'Contact Beacon Bridge Academics. Speak directly with our UK Academic Advisor, request information on tuition plans, or book a free diagnostic assessment.',
    canonicalPath: '/contact',
    ogImage: `${BASE_URL}/pages/contact-hero.jpg`,
    ogImageAlt: 'Contact Beacon Bridge Academics Admissions & Academic Advisors',
    robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    schema: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'ContactPage',
          '@id': `${BASE_URL}/contact#contactpage`,
          'url': `${BASE_URL}/contact`,
          'name': 'Contact Beacon Bridge Academics',
          'description': 'Contact Beacon Bridge Academics for elite online tutoring inquiries, GCSE & A-Level admissions, and consultations.',
          'mainEntity': {
            '@id': `${BASE_URL}/#organization`
          }
        },
        ORGANIZATION_SCHEMA
      ]
    }
  },
  '/curriculum': {
    title: 'Curriculum & Courses | UK GCSE, A-Level & Global Tutoring | Beacon Bridge Academics',
    description: 'Explore our curriculum offerings across Key Stage 3, GCSE, A-Level, IB, AP, and Canadian High School. Rigorous syllabus mastery aligned with AQA, Edexcel, and OCR.',
    canonicalPath: '/curriculum',
    ogImage: `${BASE_URL}/pages/curriculum-hero.jpg`,
    ogImageAlt: 'Beacon Bridge Academics UK GCSE, A-Level & International Curriculum Courses',
    robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    schema: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Service',
          '@id': `${BASE_URL}/curriculum#service`,
          'url': `${BASE_URL}/curriculum`,
          'name': 'Beacon Bridge Online Tutoring & Exam Preparation Services',
          'serviceType': 'Online Academic Tutoring',
          'provider': {
            '@id': `${BASE_URL}/#organization`
          },
          'areaServed': ['United Kingdom', 'Canada', 'United States', 'International']
        },
        {
          ...ORGANIZATION_SCHEMA,
          'hasOfferCatalog': {
            '@type': 'OfferCatalog',
            'name': 'Curriculum Programs & Courses',
            'itemListElement': [
              {
                '@type': 'Offer',
                'itemOffered': {
                  '@type': 'Course',
                  'name': 'GCSE 5-Subject Core Bundle',
                  'description': 'Comprehensive GCSE preparation covering Mathematics, English Language & Literature, Chemistry, Biology, and Physics across AQA, Edexcel, and OCR boards.',
                  'provider': { '@id': `${BASE_URL}/#organization` }
                }
              },
              {
                '@type': 'Offer',
                'itemOffered': {
                  '@type': 'Course',
                  'name': 'UK A-Level 3-Subject Specialist Program',
                  'description': 'Tailored 3-subject A-Level preparation covering Pure & Further Maths, Sciences, Economics, English, and Computing.',
                  'provider': { '@id': `${BASE_URL}/#organization` }
                }
              },
              {
                '@type': 'Offer',
                'itemOffered': {
                  '@type': 'Course',
                  'name': 'Canada Senior Secondary (Grade 11/12) & AP',
                  'description': 'University preparatory program focusing on Advanced Functions, Calculus & Vectors, Sciences, and English.',
                  'provider': { '@id': `${BASE_URL}/#organization` }
                }
              },
              {
                '@type': 'Offer',
                'itemOffered': {
                  '@type': 'Course',
                  'name': 'US High School & AP Mastery',
                  'description': 'Advanced Placement test preparation and mastery across AP Calculus, AP Chemistry, AP Physics, and AP Biology.',
                  'provider': { '@id': `${BASE_URL}/#organization` }
                }
              }
            ]
          }
        }
      ]
    }
  },
  '/how-it-works': {
    title: 'How It Works | 4-Stage Online Tutoring Methodology | Beacon Bridge Academics',
    description: 'Discover the Beacon Bridge 4-stage tutoring framework: diagnostic assessment, bespoke study plan, live interactive virtual classrooms, and real-time parent progress tracking.',
    canonicalPath: '/how-it-works',
    ogImage: `${BASE_URL}/hero/slide-parent-progress.jpg`,
    ogImageAlt: 'Beacon Bridge Academics 4-Stage Online Tutoring & Parent Progress Tracking',
    robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    schema: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Service',
          '@id': `${BASE_URL}/how-it-works#service`,
          'url': `${BASE_URL}/how-it-works`,
          'name': 'Beacon Bridge 4-Stage Online Tutoring Learning Methodology',
          'serviceType': 'Online Academic Tutoring Service',
          'description': 'A structured 4-step framework: 20-minute diagnostic, tailored syllabus blueprint, interactive live virtual classroom, and continuous parent oversight.',
          'provider': {
            '@id': `${BASE_URL}/#organization`
          }
        },
        ORGANIZATION_SCHEMA
      ]
    }
  },
  '/book-consultation': {
    title: 'Book a Consultation | Free Academic Diagnostic | Beacon Bridge Academics',
    description: 'Schedule a 1-on-1 consultation with Academic Advisor Mr. Gideon Babs. Review mock results, identify syllabus gaps, and design a bespoke learning roadmap.',
    canonicalPath: '/book-consultation',
    ogImage: `${BASE_URL}/advisor.jpg`,
    ogImageAlt: 'Book a Free Academic Consultation with Mr. Gideon Babs at Beacon Bridge Academics',
    robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    schema: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'ContactPage',
          '@id': `${BASE_URL}/book-consultation#contactpage`,
          'url': `${BASE_URL}/book-consultation`,
          'name': 'Book a Free 20-Minute Academic Diagnostic Consultation',
          'description': 'One-on-one consultation with senior educational advisor Mr. Gideon Babs to evaluate student performance and curriculum needs.',
          'mainEntity': {
            '@id': `${BASE_URL}/#organization`
          }
        },
        {
          '@type': 'Service',
          'name': 'Complimentary 20-Minute Academic Consultation',
          'provider': {
            '@id': `${BASE_URL}/#organization`
          }
        }
      ]
    }
  },
  '/blog': {
    title: 'Academic Insights & News | Study Guides & Events | Beacon Bridge Academics',
    description: 'Read educational insights, GCSE & A-Level revision strategies, exam techniques, and official event announcements from the Beacon Bridge Academics faculty.',
    canonicalPath: '/blog',
    ogImage: `${BASE_URL}/pages/blog-hero.jpg`,
    ogImageAlt: 'Beacon Bridge Academics Blog, Study Guides & Exam Revision Insights',
    robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    schema: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Blog',
          '@id': `${BASE_URL}/blog#blog`,
          'url': `${BASE_URL}/blog`,
          'name': 'Beacon Bridge Academics Insights, Revision Guides & Events',
          'description': 'Academic revision blueprints, exam techniques, and event announcements from verified UK educators.',
          'publisher': {
            '@id': `${BASE_URL}/#organization`
          }
        },
        ORGANIZATION_SCHEMA
      ]
    }
  },
  '/apply-to-teach': {
    title: 'Teach With Us | GCSE Tutor Applications | Beacon Bridge Academics',
    description: 'Apply to join the Beacon Bridge Academics GCSE teaching faculty. We are hiring qualified UK and international GCSE educators with subject mastery and a dedication to student excellence.',
    canonicalPath: '/apply-to-teach',
    ogImage: `${BASE_URL}/pages/teach-hero.jpg`,
    ogImageAlt: 'Teach With Beacon Bridge Academics — Qualified UK GCSE Tutors',
    robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    schema: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebPage',
          '@id': `${BASE_URL}/apply-to-teach#webpage`,
          'url': `${BASE_URL}/apply-to-teach`,
          'name': 'GCSE Tutor Faculty Recruitment | Beacon Bridge Academics',
          'description': 'Join the GCSE teaching faculty at Beacon Bridge Academics. Opportunities for qualified GCSE teachers and UK exam board specialists.',
          'publisher': {
            '@id': `${BASE_URL}/#organization`
          }
        },
        ORGANIZATION_SCHEMA
      ]
    }
  },
  '/privacy': {
    title: 'Privacy Policy | UK GDPR & Data Protection | Beacon Bridge Academics',
    description: 'Read the Beacon Bridge Academics Privacy Policy. Learn how we safeguard your personal data, ensure student confidentiality, and comply with UK GDPR and DPA 2018.',
    canonicalPath: '/privacy',
    ogImage: `${BASE_URL}/classrooms/class-6.jpg`,
    ogImageAlt: 'Beacon Bridge Academics Privacy Policy & UK GDPR Data Protection',
    robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    schema: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebPage',
          '@id': `${BASE_URL}/privacy#webpage`,
          'url': `${BASE_URL}/privacy`,
          'name': 'Privacy Policy | Beacon Bridge Academics',
          'description': 'Statutory UK GDPR, DPA 2018, and KCSIE child protection privacy policy for Beacon Bridge Academics.',
          'publisher': {
            '@id': `${BASE_URL}/#organization`
          }
        },
        ORGANIZATION_SCHEMA
      ]
    }
  },
  '/terms': {
    title: 'Terms of Service | Tutoring Agreement & Policies | Beacon Bridge Academics',
    description: 'Terms of Service for Beacon Bridge Academics. Details our tuition agreements, payment terms, lesson attendance, cancellation policies, and user conduct.',
    canonicalPath: '/terms',
    ogImage: `${BASE_URL}/classrooms/class-4.jpg`,
    ogImageAlt: 'Beacon Bridge Academics Terms of Service & Tutoring Agreement',
    robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    schema: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebPage',
          '@id': `${BASE_URL}/terms#webpage`,
          'url': `${BASE_URL}/terms`,
          'name': 'Terms of Service | Beacon Bridge Academics',
          'description': 'Official terms and conditions of service for Beacon Bridge Academics.',
          'publisher': {
            '@id': `${BASE_URL}/#organization`
          }
        },
        ORGANIZATION_SCHEMA
      ]
    }
  },
  '/security': {
    title: 'Security & Safeguarding Policy | KCSIE Compliance | Beacon Bridge Academics',
    description: 'Beacon Bridge Academics safeguarding and platform security framework. Enhanced DBS verification, recorded lessons, end-to-end encryption, and KCSIE compliance.',
    canonicalPath: '/security',
    ogImage: `${BASE_URL}/classrooms/class-3.jpg`,
    ogImageAlt: 'Beacon Bridge Academics Safeguarding & Platform Security Standards',
    robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    schema: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebPage',
          '@id': `${BASE_URL}/security#webpage`,
          'url': `${BASE_URL}/security`,
          'name': 'Security & Safeguarding Policy | Beacon Bridge Academics',
          'description': 'Comprehensive platform security standards, safeguarding guidelines, and KCSIE compliance at Beacon Bridge Academics.',
          'publisher': {
            '@id': `${BASE_URL}/#organization`
          }
        },
        ORGANIZATION_SCHEMA
      ]
    }
  },
  '/ielts-registration': {
    title: 'IELTS Registration | Academic & UKVI Exam Preparation | Beacon Bridge Academics',
    description: 'Register for IELTS Academic & UKVI exam preparation at Beacon Bridge Academics. Expert coaching, £100/month, structured study plan, payment proof upload.',
    canonicalPath: '/ielts-registration',
    ogImage: `${BASE_URL}/hero/slide-exam-results.jpg`,
    ogImageAlt: 'IELTS Academic & UKVI Exam Preparation at Beacon Bridge Academics',
    robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    schema: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Course',
          '@id': `${BASE_URL}/ielts-registration#course`,
          'url': `${BASE_URL}/ielts-registration`,
          'name': 'IELTS Academic & UKVI Exam Preparation',
          'description': 'Intensive IELTS preparation programme covering all four skills: Listening, Reading, Writing and Speaking. Available as Academic or UKVI track.',
          'provider': {
            '@id': `${BASE_URL}/#organization`
          },
          'hasCourseInstance': {
            '@type': 'CourseInstance',
            'courseMode': 'online',
            'courseWorkload': 'PT4H'
          },
          'offers': {
            '@type': 'Offer',
            'category': 'Paid',
            'price': '100',
            'priceCurrency': 'GBP',
            'availability': 'https://schema.org/InStock'
          }
        },
        ORGANIZATION_SCHEMA
      ]
    }
  },
  '/register': {
    title: 'Register with Us | Student & Parent Portal | Beacon Bridge Academics',
    description: 'Joint parent-student registration for KS2, KS3, GCSE, UK A-Level, Canada Grade 11–12, Coding (Software Development), and Graphics Design.',
    canonicalPath: '/register',
    ogImage: `${BASE_URL}/hero/slide-beyond-school.jpg`,
    ogImageAlt: 'Register with Beacon Bridge Academics — Student & Parent Enrolment',
    robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    schema: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebPage',
          '@id': `${BASE_URL}/register#webpage`,
          'url': `${BASE_URL}/register`,
          'name': 'Register with Us | Beacon Bridge Academics',
          'publisher': {
            '@id': `${BASE_URL}/#organization`
          }
        },
        ORGANIZATION_SCHEMA
      ]
    }
  },
  '/faq': {
    title: 'Frequently Asked Questions (FAQ) | Beacon Bridge Academics',
    description: 'Answers to common parent and student questions about UK GCSE, A-Level, KS2, KS3, IELTS online tutoring, safeguarding, virtual classrooms, and tuition plans.',
    canonicalPath: '/faq',
    ogImage: `${BASE_URL}/hero/side-student.jpg`,
    ogImageAlt: 'Beacon Bridge Academics Frequently Asked Questions for Parents & Students',
    robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    schema: {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      '@id': `${BASE_URL}/faq#faqpage`,
      'url': `${BASE_URL}/faq`,
      'name': 'Frequently Asked Questions | Beacon Bridge Academics',
      'mainEntity': [
        {
          '@type': 'Question',
          'name': 'What is Beacon Bridge Academics?',
          'acceptedAnswer': {
            '@type': 'Answer',
            'text': "Beacon Bridge Academics is an online academic support company for students in the UK, the US, Canada and Australia. We provide live online lessons with teachers trained in your child's curriculum, and a parent account so you can follow their progress."
          }
        },
        {
          '@type': 'Question',
          'name': 'How does online tutoring work?',
          'acceptedAnswer': {
            '@type': 'Answer',
            'text': 'Lessons take place live in our virtual classroom, with video, audio, a digital whiteboard and real-time annotation of slides and PDFs. Your child joins from a laptop or tablet at a time that suits your family.'
          }
        },
        {
          '@type': 'Question',
          'name': 'Which curricula and exam boards do you support?',
          'acceptedAnswer': {
            '@type': 'Answer',
            'text': "We support GCSE and A-Level for UK students, along with the US, Canadian and Australian curricula. Tell us your child's exam board at your consultation (AQA, Edexcel, OCR, WJEC/Eduqas), and we will match the teaching to it."
          }
        },
        {
          '@type': 'Question',
          'name': 'Can online tutoring help my child pass their GCSEs?',
          'acceptedAnswer': {
            '@type': 'Answer',
            'text': "Targeted tutoring helps students fill gaps, practise exam technique and build confidence. We cannot promise a particular grade, but we can promise teaching focused on exactly what your child's exam requires."
          }
        },
        {
          '@type': 'Question',
          'name': 'Is online tutoring with Beacon Bridge Academics safe?',
          'acceptedAnswer': {
            '@type': 'Answer',
            'text': 'Safeguarding is built into how we work. Parents register with their child, every family has a consultation first, and every teacher is checked (including DBS and document verification) before working with children. Lessons take place inside our own secure classroom.'
          }
        },
        {
          '@type': 'Question',
          'name': 'Do you help homeschooled students?',
          'acceptedAnswer': {
            '@type': 'Answer',
            'text': 'Yes. Teachers can provide subject expertise, structure and exam preparation for homeschooled students at GCSE and A-Level.'
          }
        },
        {
          '@type': 'Question',
          'name': "How do I follow my child's progress?",
          'acceptedAnswer': {
            '@type': 'Answer',
            'text': 'Your parent account shows progress, attendance and announcements. You also receive an email whenever a teacher sets homework, and again when it has been completed.'
          }
        },
        {
          '@type': 'Question',
          'name': 'How much does online tutoring cost?',
          'acceptedAnswer': {
            '@type': 'Answer',
            'text': 'Lesson prices depend on the subject, level and plan — from £100/month for IELTS Academic & UKVI, £149/month for KS2, £210/month for KS3, £249/month for GCSE 5-Subject Core, £299/month for UK A-Level (or £45/hour), £300/month for Canada Grade 11–12 & US AP, £300/month for Frontend Coding and £340/month for Backend Coding (or £40/hour), and £200/month for Graphics Design.'
          }
        },
        {
          '@type': 'Question',
          'name': 'What does my child need to join lessons?',
          'acceptedAnswer': {
            '@type': 'Answer',
            'text': 'A laptop or tablet with a camera, a microphone and a reliable internet connection is enough. Your child joins our live classroom from a web browser, and a quiet space helps them concentrate.'
          }
        },
        {
          '@type': 'Question',
          'name': 'Can you help if my child has moved from another school system?',
          'acceptedAnswer': {
            '@type': 'Answer',
            'text': 'Yes. Our teachers are trained across UK, US, Canadian and Australian curricula, so they understand what your child has already learned and what they need to catch up on.'
          }
        },
        {
          '@type': 'Question',
          'name': 'What age groups and year groups do you teach?',
          'acceptedAnswer': {
            '@type': 'Answer',
            'text': 'We teach students from Key Stage 2 (Year 3–6, ages 7+) through Key Stage 3 (Year 7–9), GCSE (Year 10–11), and A-Level (Year 12–13), as well as Canadian Grade 11–12, US AP, IELTS Academic & UKVI, Coding (Software Development), and Graphics Design.'
          }
        },
        {
          '@type': 'Question',
          'name': 'How do I get started?',
          'acceptedAnswer': {
            '@type': 'Answer',
            'text': 'Register as a family (or register directly for IELTS), book a free 20-minute consultation with our academic advisor, and our team will complete your onboarding.'
          }
        }
      ]
    }
  },
  '/payment-proof': {
    title: 'Payment Proof Submission | Beacon Bridge Academics',
    description: 'Submit or update your monthly tuition bank transfer reference and receipt slip for Beacon Bridge Academics verification.',
    canonicalPath: '/payment-proof',
    ogImage: `${BASE_URL}/classrooms/class-2.jpg`,
    ogImageAlt: 'Beacon Bridge Academics Tuition Payment Proof Verification',
    robots: 'noindex, follow',
    schema: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      '@id': `${BASE_URL}/payment-proof#webpage`,
      'url': `${BASE_URL}/payment-proof`,
      'name': 'Payment Proof Submission | Beacon Bridge Academics',
      'publisher': {
        '@id': `${BASE_URL}/#organization`
      }
    }
  },
  '/tutor-waitlist': {
    title: 'Tutor Waiting List | Teach GCSE Online | Beacon Bridge Academics',
    description: 'Beacon Bridge Academics is launching soon. Join the GCSE tutor waiting list to teach motivated GCSE students across the UK, US, Canada and Australia.',
    canonicalPath: '/tutor-waitlist',
    canonicalUrl: 'https://tutors.beaconbridgeacademics.co.uk/',
    ogImage: `${BASE_URL}/pages/teach-hero.jpg`,
    ogImageAlt: 'Beacon Bridge Academics Tutor Waiting List — Teach GCSE Online',
    robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    schema: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      '@id': 'https://tutors.beaconbridgeacademics.co.uk/#waitlist',
      'url': 'https://tutors.beaconbridgeacademics.co.uk/',
      'name': 'Beacon Bridge Academics GCSE Tutor Waiting List',
      'description': 'Pre-launch GCSE tutor waiting list for Beacon Bridge Academics across the UK, US, Canada and Australia.',
      'publisher': {
        '@id': `${BASE_URL}/#organization`
      }
    }
  },
  '/webinar': {
    title: 'Interactive Tuition & Enrolment Planner | Beacon Bridge Academics',
    description: 'Choose your child\'s academic pathway, compare Beacon Bridge Academics monthly tuition bundles and flexible hourly plans across KS2, KS3, GCSE, UK A-Level, Canada, US AP, Coding, Graphics Design, and IELTS, and enrol directly.',
    canonicalPath: '/webinar',
    canonicalUrl: 'https://webinar.beaconbridgeacademics.co.uk/',
    ogImage: `${BASE_URL}/pages/curriculum-hero.jpg`,
    ogImageAlt: 'Beacon Bridge Academics Interactive Tuition & Webinar Enrolment Planner',
    robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    schema: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      '@id': 'https://webinar.beaconbridgeacademics.co.uk/#planner',
      'url': 'https://webinar.beaconbridgeacademics.co.uk/',
      'name': 'Beacon Bridge Academics Interactive Tuition & Webinar Enrolment Planner',
      'description': 'Interactive 3-step tuition selector for UK KS2, KS3, GCSE, A-Level, International, Coding, Graphics Design, and IELTS programmes.',
      'publisher': {
        '@id': `${BASE_URL}/#organization`
      }
    }
  }
};
