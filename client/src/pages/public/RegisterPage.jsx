import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/axios';
import { SEO } from '../../components/common/SEO';
import { showError, showSuccess, showWarning, showNetworkError } from '../../utils/swal';
import {
  GraduationCap,
  Mail,
  Lock,
  User,
  Users,
  Phone,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  Clock,
  ArrowRight,
  ShieldCheck,
  FileCheck,
  Check,
  Eye,
  EyeOff,
  BookOpen,
  Sparkles,
  Globe,
  Globe2,
  Award,
  SlidersHorizontal,
  Upload,
  FileUp,
  UserPlus,
  Trash2,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

// Curriculum Subject Definitions
const GCSE_CORE_SUBJECTS = [
  'Mathematics',
  'English Language & Literature',
  'Chemistry',
  'Biology',
  'Physics'
];

const UK_ALEVEL_SUBJECTS = [
  'Mathematics',
  'Further Mathematics',
  'English Literature',
  'Chemistry',
  'Biology',
  'Physics',
  'Economics',
  'History',
  'Psychology',
  'Computer Science',
  'Business Studies'
];

const CANADA_SUBJECTS = [
  'Advanced Functions (MHF4U)',
  'Calculus & Vectors (MCV4U)',
  'English Grade 12 (ENG4U)',
  'Chemistry Grade 12 (SCH4U)',
  'Biology Grade 12 (SBI4U)',
  'Physics Grade 12 (SPH4U)',
  'Canadian & World Issues (CGW4U)'
];

const US_AP_SUBJECTS = [
  'AP Calculus AB / BC',
  'AP English Language & Composition',
  'AP Chemistry',
  'AP Physics 1 / C',
  'AP Biology',
  'AP United States History',
  'AP Computer Science A',
  'AP Microeconomics'
];

const KS2_SUBJECTS = [
  'KS2 Mathematics & Arithmetic',
  'KS2 English Reading & Comprehension',
  'KS2 SPaG & Creative Writing',
  '11+ / Primary SATs Preparation'
];

const KS3_SUBJECTS = [
  'KS3 Mathematics',
  'KS3 English',
  'KS3 Combined Sciences'
];

const SOFTWARE_FRONTEND_SUBJECTS = [
  'HTML5 & Modern Web Semantics',
  'Responsive CSS3, Flexbox & Grid',
  'JavaScript (ES6+) & DOM Architecture',
  'React.js Component Architecture & Hooks',
  'Tailwind CSS UI Component Library',
  'RESTful API Consumption & State'
];

const SOFTWARE_BACKEND_SUBJECTS = [
  'Node.js & Asynchronous Event Loop',
  'Express.js Server & Routing Architecture',
  'RESTful API Design & Best Practices',
  'PostgreSQL Relational DB & Schema Design',
  'MongoDB NoSQL Document Store',
  'JWT Authentication & Server Security'
];

const GRAPHICS_DESIGN_SUBJECTS = [
  'Visual Design Principles & Color Theory',
  'Typography & Brand Layout Systems',
  'Brand Identity, Logo & Style Guides',
  'Adobe Illustrator (Vector Illustration)',
  'Adobe Photoshop (Digital Raster & Retouching)',
  'Figma UI/UX Prototyping & Wireframing'
];

const EXAM_BOARDS = [
  { id: 'AQA', name: 'AQA (Assessment and Qualifications Alliance)' },
  { id: 'Edexcel', name: 'Pearson Edexcel' },
  { id: 'OCR', name: 'OCR (Oxford, Cambridge and RSA)' },
  { id: 'WJEC', name: 'WJEC / Eduqas' },
  { id: 'CIE', name: 'Cambridge Assessment International (CIE)' },
  { id: 'AP_US', name: 'College Board Advanced Placement (US)' },
  { id: 'Canada_Provincial', name: 'Canadian Provincial (Ontario / BC)' },
  { id: 'Primary_SATs', name: 'UK Primary National Curriculum / 11+ SATs (KS2)' },
  { id: 'Industry_Cert', name: 'Industry Professional Certification & Portfolio' }
];

const MAX_CHILDREN_PER_FAMILY = 5;

const INITIAL_COURSES = [
  {
    id: '20000000-0000-0000-0000-000000000009',
    title: 'Key Stage 2 Foundation & SATs (Year 3–6)',
    slug: 'ks2-foundation-sats',
    description: 'Primary Numeracy, English Reading & Writing, and 11+ / SATs preparation for Year 3–6 students.',
    level: 'KS2 (Year 3–6)',
    price: 149.00,
    discount_from: 199.00,
    hourly_note: null
  },
  {
    id: '20000000-0000-0000-0000-000000000005',
    title: 'Key Stage 3 Foundation Bridge (Year 7–9)',
    slug: 'ks3-foundation-bridge',
    description: 'Foundational curriculum bridge across KS3 Maths, English, and Combined Science (£210/month).',
    level: 'KS3 (Year 7–9)',
    price: 210.00,
    discount_from: 260.00,
    hourly_rate: 40.00,
    hourly_note: '£40/hour per subject (Year 7–11)'
  },
  {
    id: '20000000-0000-0000-0000-000000000001',
    title: 'GCSE 5-Subject Core Bundle',
    slug: 'gcse-5-subject-bundle',
    description: 'Comprehensive GCSE curriculum covering Mathematics, English Language & Literature, Chemistry, Biology, and Physics (£249/month).',
    level: 'GCSE (Year 10–11)',
    price: 249.00,
    discount_from: 299.00,
    hourly_rate: 40.00,
    hourly_note: '£40/hour per subject (Year 7–11)'
  },
  {
    id: '20000000-0000-0000-0000-000000000002',
    title: 'UK A-Level 3-Subject Specialist Program',
    slug: 'uk-a-level-3-subject-program',
    description: 'Choose your 3 A-Level subjects from Pure & Further Maths, Sciences, Economics, English, and Computing (£299/month or £45/hour).',
    level: 'A-Level (Year 12–13)',
    price: 299.00,
    discount_from: 360.00,
    hourly_rate: 45.00,
    hourly_note: '£45/hour per A-Level subject'
  },
  {
    id: '20000000-0000-0000-0000-000000000003',
    title: 'Canada Senior Secondary & AP Program (Grade 11/12)',
    slug: 'canada-senior-secondary-program',
    description: 'Advanced Functions, Calculus & Vectors, Sciences, and English Grade 12 for university entry (£300/month).',
    level: 'Canada Grade 11–12',
    price: 300.00,
    discount_from: 360.00,
    hourly_rate: 45.00,
    hourly_note: '£45/hour per subject'
  },
  {
    id: '20000000-0000-0000-0000-000000000004',
    title: 'US High School Advanced & AP Mastery Program',
    slug: 'us-high-school-ap-mastery',
    description: 'AP Calculus BC, AP Chemistry, AP Physics 1/C, AP Biology, and AP English Literature (£300/month).',
    level: 'US High School / AP',
    price: 300.00,
    discount_from: 360.00,
    hourly_rate: 45.00,
    hourly_note: '£45/hour per subject'
  },
  {
    id: '20000000-0000-0000-0000-000000000006',
    title: 'Coding (Software Development)',
    slug: 'software-development',
    description: 'Frontend Coding (£300/month) or Backend Coding (£340/month). Flexible 1-on-1 coding coaching at £40/hour.',
    level: 'Tech & Coding Track',
    price: 300.00,
    discount_from: 360.00,
    hourly_rate: 40.00,
    hourly_note: '£40/hour coding coaching'
  },
  {
    id: '20000000-0000-0000-0000-000000000007',
    title: 'Graphics Design',
    slug: 'graphics-design',
    description: 'Comprehensive Visual & Graphic Design monthly studio program at £200/month: Figma UI/UX prototyping, brand identity, typography, Adobe Photoshop/Illustrator.',
    level: 'Creative / Digital Arts',
    price: 200.00,
    discount_from: 260.00,
    hourly_rate: 20.00,
    hourly_note: '£20/hour studio coaching'
  }
];

const classifyCourse = (course) => {
  const slug = String(course?.slug || '').toLowerCase();
  const title = String(course?.title || '').toLowerCase();
  const isSoftware = slug.includes('software') || title.includes('software development') || title.includes('coding');
  const isGraphics = slug.includes('graphics') || title.includes('graphics design');
  const isKs2 = (slug.includes('ks2') || title.includes('key stage 2') || title.includes('ks2')) && !isSoftware && !isGraphics;
  const isGcse = (title.includes('gcse') || slug.includes('gcse')) && !isSoftware && !isGraphics;
  const isAlevel = (title.includes('a-level') || slug.includes('a-level')) && !isSoftware && !isGraphics;
  const isCanada = (title.includes('canada') || slug.includes('canada')) && !isSoftware && !isGraphics;
  const isUs = (title.includes('us high school') || slug.includes('us') || title.includes('ap mastery')) && !isSoftware && !isGraphics;
  const isKs3 = (title.includes('ks3') || slug.includes('ks3') || title.includes('key stage 3')) && !isSoftware && !isGraphics;
  const isCustom = !isKs2 && !isGcse && !isAlevel && !isCanada && !isUs && !isKs3 && !isSoftware && !isGraphics;
  return { isSoftware, isGraphics, isKs2, isGcse, isAlevel, isCanada, isUs, isKs3, isCustom };
};

// Mirrors backend store.resolveAuthoritativeCoursePrice for exact live display
const resolveChildMonthlyFee = (course, softwareTrack = 'Frontend Coding') => {
  const { isSoftware } = classifyCourse(course);
  if (isSoftware) {
    return String(softwareTrack || '').toLowerCase().includes('backend') ? 340 : 300;
  }
  const num = Number(course?.price);
  return Number.isFinite(num) && num > 0 ? Math.round(num * 100) / 100 : 249;
};

const getCourseDefaults = (course, preferredTrack = '') => {
  const kind = classifyCourse(course);
  const normalizedTrack = String(preferredTrack || '').toLowerCase().includes('backend')
    ? 'Backend Coding'
    : 'Frontend Coding';

  if (kind.isSoftware) {
    return {
      software_track: normalizedTrack,
      selected_subjects: normalizedTrack === 'Backend Coding' ? [...SOFTWARE_BACKEND_SUBJECTS] : [...SOFTWARE_FRONTEND_SUBJECTS],
      grade: 'Tech & Coding Track',
      exam_board: 'Industry_Cert'
    };
  }
  if (kind.isGraphics) {
    return {
      software_track: 'Frontend Coding',
      selected_subjects: [...GRAPHICS_DESIGN_SUBJECTS],
      grade: 'Creative / Digital Arts',
      exam_board: 'Industry_Cert'
    };
  }
  if (kind.isKs2) {
    return {
      software_track: 'Frontend Coding',
      selected_subjects: [...KS2_SUBJECTS],
      grade: 'KS2 (Year 3–6)',
      exam_board: 'Primary_SATs'
    };
  }
  if (kind.isGcse) {
    return {
      software_track: 'Frontend Coding',
      selected_subjects: [...GCSE_CORE_SUBJECTS],
      grade: 'Year 11 (GCSE)',
      exam_board: 'AQA'
    };
  }
  if (kind.isAlevel) {
    return {
      software_track: 'Frontend Coding',
      selected_subjects: ['Mathematics', 'Chemistry', 'Physics'],
      grade: 'Year 12 (A-Level)',
      exam_board: 'AQA'
    };
  }
  if (kind.isCanada) {
    return {
      software_track: 'Frontend Coding',
      selected_subjects: ['Advanced Functions (MHF4U)', 'Calculus & Vectors (MCV4U)', 'Chemistry Grade 12 (SCH4U)'],
      grade: 'Canada Grade 11–12',
      exam_board: 'Canada_Provincial'
    };
  }
  if (kind.isUs) {
    return {
      software_track: 'Frontend Coding',
      selected_subjects: ['AP Calculus AB / BC', 'AP Chemistry', 'AP Physics 1 / C'],
      grade: 'US High School / AP',
      exam_board: 'AP_US'
    };
  }
  if (kind.isKs3) {
    return {
      software_track: 'Frontend Coding',
      selected_subjects: [...KS3_SUBJECTS],
      grade: 'Year 8 (KS3)',
      exam_board: 'AQA'
    };
  }
  return {
    software_track: 'Frontend Coding',
    selected_subjects: [course?.title || 'Academic Program'],
    grade: course?.level || 'Academic Program',
    exam_board: 'AQA'
  };
};

let childKeyCounter = 1;
const createChildDraft = (courseList, preferredSlug = '', preferredTrack = '') => {
  const cleanSlug = String(preferredSlug || '').trim().toLowerCase();
  const matched = cleanSlug
    ? courseList.find((c) => String(c.slug || '').toLowerCase() === cleanSlug)
    : null;
  const chosenCourse = matched || courseList.find((c) => c.slug?.includes('gcse')) || courseList[0];
  const defaults = getCourseDefaults(chosenCourse, preferredTrack);

  return {
    clientKey: `child-${childKeyCounter++}`,
    full_name: '',
    email: '',
    password: '',
    confirm_password: '',
    phone: '',
    grade: defaults.grade,
    course_id: chosenCourse.id,
    software_track: defaults.software_track,
    selected_subjects: defaults.selected_subjects,
    exam_board: defaults.exam_board,
    has_exception: false,
    custom_exception_note: '',
    show_password: false,
    expanded: true
  };
};

export const RegisterPage = () => {
  const { registerJoint } = useAuth();
  const [searchParams] = useSearchParams();

  // Safely read optional ?course=<slug>&track=<track> handover from webinar.beaconbridgeacademics.co.uk
  const urlCourseSlug = (searchParams.get('course') || '').trim().toLowerCase();
  const urlTrack = (searchParams.get('track') || '').trim();

  const [courses, setCourses] = useState(INITIAL_COURSES);
  const [preselectedNotice, setPreselectedNotice] = useState(null);

  // Parent / Guardian state (entered once, linked to all children)
  const [parentData, setParentData] = useState({
    full_name: '',
    email: '',
    password: '',
    confirm_password: '',
    phone: '',
    relationship: 'Father'
  });
  const [showParentPass, setShowParentPass] = useState(false);

  // Multi-Child array state (1 to 5 children)
  const [children, setChildren] = useState(() => [
    createChildDraft(INITIAL_COURSES, urlCourseSlug, urlTrack)
  ]);

  // Combined Family Payment state
  const [bankReference, setBankReference] = useState('');
  const [paymentProofUrl, setPaymentProofUrl] = useState('');
  const proofFileInputRef = useRef(null);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [proofFileName, setProofFileName] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successData, setSuccessData] = useState(null);

  // Show pre-selected notice if arriving from Tuition Planner with a valid allowlisted course slug
  useEffect(() => {
    if (!urlCourseSlug) return;
    const matched = courses.find((c) => String(c.slug || '').toLowerCase() === urlCourseSlug);
    if (!matched) return;
    const { isSoftware } = classifyCourse(matched);
    const resolvedTrack = isSoftware
      ? (urlTrack.toLowerCase().includes('backend') ? 'Backend Coding' : 'Frontend Coding')
      : '';
    const fee = resolveChildMonthlyFee(matched, resolvedTrack);
    setPreselectedNotice({
      title: resolvedTrack ? `${matched.title} (${resolvedTrack})` : matched.title,
      fee
    });
  }, [urlCourseSlug, urlTrack, courses]);

  // Fetch authoritative live courses from PostgreSQL (excluding IELTS)
  useEffect(() => {
    const fetchCourses = async () => {
      try {
        const courseRes = await api.get('/courses');
        if (courseRes.data.success && Array.isArray(courseRes.data.courses) && courseRes.data.courses.length > 0) {
          const initialById = new Map(INITIAL_COURSES.map((ic) => [ic.id, ic]));
          const initialBySlug = new Map(INITIAL_COURSES.map((ic) => [ic.slug, ic]));
          const loaded = courseRes.data.courses
            .filter((c) => !c.slug?.includes('ielts') && !c.title?.toLowerCase().includes('ielts'))
            .map((c) => {
              const fallbackMeta = initialById.get(c.id) || initialBySlug.get(c.slug) || {};
              return {
                ...fallbackMeta,
                ...c,
                discount_from: c.discount_from ?? fallbackMeta.discount_from,
                hourly_rate: c.hourly_rate ?? fallbackMeta.hourly_rate,
                hourly_note: c.hourly_note ?? fallbackMeta.hourly_note
              };
            });

          if (loaded.length > 0) {
            setCourses(loaded);
            setChildren((prevChildren) =>
              prevChildren.map((child) => {
                const exists = loaded.find((c) => c.id === child.course_id);
                if (exists) return child;
                const fallbackCourse = loaded.find((c) => c.slug?.includes('gcse')) || loaded[0];
                return { ...child, course_id: fallbackCourse.id };
              })
            );
          }
        }
      } catch (err) {
        console.error('Failed to load initial courses:', err);
      }
    };

    fetchCourses();
  }, []);

  // Compute live itemised family breakdown & straight-sum monthly tuition
  const familySummary = useMemo(() => {
    const rows = children.map((child, idx) => {
      const course = courses.find((c) => c.id === child.course_id) || courses[0];
      const kind = classifyCourse(course);
      const monthlyFee = resolveChildMonthlyFee(course, child.software_track);
      const trackLabel = kind.isSoftware ? child.software_track : (kind.isGraphics ? 'Graphics Design' : null);
      const displayProgram = kind.isSoftware
        ? `${course?.title || 'Coding'} (${child.software_track})`
        : (course?.title || 'Academic Program');
      return {
        index: idx,
        clientKey: child.clientKey,
        full_name: child.full_name.trim() || `Child ${idx + 1}`,
        email: child.email.trim(),
        course,
        kind,
        trackLabel,
        displayProgram,
        exam_board: child.exam_board,
        subjects: child.selected_subjects,
        monthlyFee
      };
    });

    const totalMonthly = Math.round(rows.reduce((sum, r) => sum + r.monthlyFee, 0) * 100) / 100;
    return { rows, totalMonthly };
  }, [children, courses]);

  const handleParentChange = (e) => {
    const { name, value } = e.target;
    setParentData((prev) => ({ ...prev, [name]: value }));
  };

  const updateChild = (index, updater) => {
    setChildren((prev) =>
      prev.map((child, idx) => (idx === index ? (typeof updater === 'function' ? updater(child) : { ...child, ...updater }) : child))
    );
  };

  const handleChildCourseChange = (index, courseId) => {
    const course = courses.find((c) => c.id === courseId);
    if (!course) return;
    updateChild(index, (child) => {
      const defaults = getCourseDefaults(course, child.software_track);
      return {
        ...child,
        course_id: courseId,
        grade: defaults.grade,
        software_track: defaults.software_track,
        selected_subjects: defaults.selected_subjects,
        exam_board: defaults.exam_board
      };
    });
  };

  const handleChildSoftwareTrackChange = (index, trackName) => {
    const isBackend = String(trackName).toLowerCase().includes('backend');
    updateChild(index, {
      software_track: isBackend ? 'Backend Coding' : 'Frontend Coding',
      selected_subjects: isBackend ? [...SOFTWARE_BACKEND_SUBJECTS] : [...SOFTWARE_FRONTEND_SUBJECTS]
    });
  };

  const toggleChildSubject = (index, subjectName, isThreeSubjectPicker = false) => {
    const child = children[index];
    if (!child) return;

    if (isThreeSubjectPicker) {
      if (child.selected_subjects.includes(subjectName)) {
        updateChild(index, {
          selected_subjects: child.selected_subjects.filter((s) => s !== subjectName)
        });
      } else {
        if (child.selected_subjects.length >= 3) {
          setError(`Child ${index + 1}: This programme is structured around 3 core subjects. Uncheck one subject before selecting another.`);
          setTimeout(() => setError(''), 4000);
          return;
        }
        updateChild(index, {
          selected_subjects: [...child.selected_subjects, subjectName]
        });
      }
    } else {
      if (child.selected_subjects.includes(subjectName)) {
        if (child.selected_subjects.length <= 1) {
          setError(`Child ${index + 1}: Please keep at least 1 subject selected for the GCSE curriculum package.`);
          setTimeout(() => setError(''), 4000);
          return;
        }
        updateChild(index, {
          selected_subjects: child.selected_subjects.filter((s) => s !== subjectName)
        });
      } else {
        updateChild(index, {
          selected_subjects: [...child.selected_subjects, subjectName]
        });
      }
    }
  };

  const handleAddChild = () => {
    if (children.length >= MAX_CHILDREN_PER_FAMILY) {
      showWarning('Maximum Reached', `You can enrol up to ${MAX_CHILDREN_PER_FAMILY} children in one family registration.`);
      return;
    }
    setChildren((prev) => [
      ...prev,
      createChildDraft(courses)
    ]);
  };

  const handleRemoveChild = (index) => {
    if (children.length <= 1) return;
    setChildren((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleProofFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setProofFileName(file.name);
    try {
      setUploadingProof(true);
      const fd = new FormData();
      fd.append('file', file);
      const res = await api.post('/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      if (res.data.success) {
        setPaymentProofUrl(res.data.url);
      }
    } catch (err) {
      const isNetErr = err.message === 'Network Error' || err.code === 'ERR_NETWORK' || !err.response;
      if (isNetErr) {
        showNetworkError({
          title: 'Payment Slip Upload Failed',
          text: 'Network connection was interrupted while uploading your proof slip. Please check your internet connection and tap retry.',
          onRetry: () => proofFileInputRef.current?.click()
        });
      } else {
        showError('Upload Failed', err.response?.data?.message || err.message || 'Could not upload payment proof slip.');
      }
    } finally {
      setUploadingProof(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    // 1. Validate Parent Details
    if (!parentData.full_name.trim() || !parentData.email.trim() || !parentData.password) {
      const msg = 'Please enter parent/guardian full name, email, and password.';
      setError(msg);
      showWarning('Parent Details Incomplete', msg);
      return;
    }

    const parentNormEmail = parentData.email.trim().toLowerCase();
    if (!parentNormEmail.endsWith('@gmail.com')) {
      const msg = 'Parent account must use a valid @gmail.com email address (e.g. yourname@gmail.com).';
      setError(msg);
      showWarning('Gmail Address Required', msg);
      return;
    }

    if (parentData.password.length < 6) {
      const msg = 'Parent password must be at least 6 characters in length.';
      setError(msg);
      showWarning('Password Too Short (Parent)', msg);
      return;
    }

    if (parentData.password !== parentData.confirm_password) {
      const msg = 'The parent password and confirm password do not match. Please verify both fields.';
      setError(msg);
      showWarning('Password Mismatch (Parent)', msg);
      return;
    }

    // 2. Validate Each Child & Enforce Unique Emails Across Parent + All Siblings
    const seenEmails = new Set([parentNormEmail]);
    for (let idx = 0; idx < children.length; idx += 1) {
      const child = children[idx];
      const label = children.length > 1 ? `Child ${idx + 1}` : 'Student';
      const course = courses.find((c) => c.id === child.course_id) || courses[0];
      const kind = classifyCourse(course);

      const failChild = (title, msg) => {
        updateChild(idx, { expanded: true });
        setError(msg);
        showWarning(title, msg);
      };

      if (!child.full_name.trim() || !child.email.trim() || !child.password) {
        failChild(`${label} Details Incomplete`, `${label}: please enter full name, email, and password.`);
        return;
      }

      const childNormEmail = child.email.trim().toLowerCase();
      if (!childNormEmail.endsWith('@gmail.com')) {
        failChild('Gmail Address Required', `${label} must use a valid @gmail.com email address (e.g. studentname@gmail.com).`);
        return;
      }

      if (seenEmails.has(childNormEmail)) {
        failChild(
          'Duplicate Email Address',
          `${label} email (${childNormEmail}) must be unique and different from the parent and every other sibling.`
        );
        return;
      }
      seenEmails.add(childNormEmail);

      if (child.password.length < 6) {
        failChild(`Password Too Short (${label})`, `${label} password must be at least 6 characters in length.`);
        return;
      }

      if (child.password !== child.confirm_password) {
        failChild(`Password Mismatch (${label})`, `${label} password and confirm password do not match.`);
        return;
      }

      if ((kind.isAlevel || kind.isCanada || kind.isUs) && child.selected_subjects.length !== 3) {
        failChild(
          `Subject Selection (${label})`,
          `${label}: please select exactly 3 subjects for ${course?.title || 'this programme'} (currently selected: ${child.selected_subjects.length}).`
        );
        return;
      }

      if (child.selected_subjects.length === 0) {
        failChild(`Subject Selection (${label})`, `${label}: please select at least one subject for enrolment.`);
        return;
      }
    }

    // 3. Validate Payment Proof & Bank Reference
    if (uploadingProof) {
      showWarning('Upload in Progress', 'Please wait for your payment receipt slip to finish uploading before submitting.');
      return;
    }

    if (!bankReference.trim()) {
      const msg = 'Please enter your Bank Wire / Transfer Reference Number or Transaction ID.';
      setError(msg);
      showWarning('Bank Reference Missing', msg);
      return;
    }

    if (!paymentProofUrl) {
      showWarning('Payment Proof Slip Required', 'Please attach your bank transfer receipt or payment confirmation slip (Image or PDF) to complete registration.');
      return;
    }

    setLoading(true);

    try {
      const studentsPayload = children.map((child) => {
        const course = courses.find((c) => c.id === child.course_id) || courses[0];
        const kind = classifyCourse(course);
        return {
          full_name: child.full_name.trim(),
          email: child.email.trim().toLowerCase(),
          password: child.password,
          phone: child.phone.trim(),
          grade: `${child.grade} (${child.exam_board})`,
          course_id: child.course_id,
          course_track: kind.isSoftware ? child.software_track : (kind.isGraphics ? 'Graphics Design' : null),
          selected_subjects: child.selected_subjects,
          exam_board: child.exam_board,
          custom_exception_note: child.custom_exception_note.trim()
        };
      });

      const payload = {
        parent: {
          full_name: parentData.full_name.trim(),
          email: parentNormEmail,
          password: parentData.password,
          phone: parentData.phone.trim(),
          relationship: parentData.relationship
        },
        students: studentsPayload,
        bank_reference: bankReference.trim(),
        payment_proof_url: paymentProofUrl,
        currency: 'GBP'
      };

      const res = await registerJoint(payload);

      await showSuccess(
        children.length > 1 ? `Family Registration (${children.length} Children) Submitted!` : 'Registration Submitted Successfully!',
        children.length > 1
          ? `Thank you! Your parent account and all ${children.length} linked student profiles have been submitted with your combined payment receipt. Our administration team will verify and unlock every account together shortly.`
          : 'Thank you! Your registration and monthly tuition payment proof have been received. Our administration team is reviewing your receipt and will activate your student and parent portals shortly.'
      );

      setSuccessData({
        response: res.data,
        parentEmail: parentNormEmail,
        parentName: parentData.full_name.trim(),
        bankReference: res.data?.bank_reference || bankReference.trim(),
        totalAmount: Number(res.data?.total_amount ?? familySummary.totalMonthly),
        items: familySummary.rows.map((r, i) => ({
          ...r,
          serverAmount: res.data?.items?.[i]?.amount ?? r.monthlyFee
        }))
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      const isNetErr = err.message === 'Network Error' || err.code === 'ERR_NETWORK' || !err.response;
      if (isNetErr) {
        showNetworkError({
          title: 'Connection Timed Out',
          text: 'We detected an intermittent internet connection. Your data is preserved safely. Tap Retry Now to submit again.',
          onRetry: () => handleSubmit(e)
        });
      } else {
        const errorText = err.response?.data?.message || err.message || 'Joint registration failed. Please try again.';
        setError(errorText);
        showError('Registration Error', errorText);
      }
    } finally {
      setLoading(false);
    }
  };

  // Locked pending-verification confirmation view
  if (successData) {
    const isMultiChild = successData.items.length > 1;
    return (
      <div className="max-w-3xl mx-auto px-4 py-12">
        <div className="bg-white rounded-3xl border border-[#050167]/15 shadow-xl shadow-[#050167]/5 overflow-hidden mb-8">
          <div className="w-full bg-gradient-to-b from-[#f0faff] to-slate-50 border-b border-[#050167]/10 px-6 py-6 sm:py-7 flex items-center justify-center rounded-t-3xl">
            <Link to="/" className="inline-block group">
              <img
                src="/logo.png?v=20261205"
                alt="Beacon Bridge Academics"
                className="h-14 sm:h-16 w-auto object-contain transition-transform group-hover:scale-105"
              />
            </Link>
          </div>
        </div>

        <div className="bg-white rounded-3xl p-8 sm:p-12 border border-[#050167]/15 shadow-xl text-center">
          <div className="w-20 h-20 rounded-3xl bg-[#f0faff] border border-[#050167]/20 text-[#050167] mx-auto flex items-center justify-center mb-6">
            <Clock className="w-10 h-10 animate-pulse text-[#050167]" />
          </div>

          <span className="inline-flex items-center px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider bg-[#050167] text-[#40ffa7] border border-[#40ffa7]/30 mb-3">
            Status: Pending Admin Payment Verification
          </span>

          <h2 className="text-3xl font-extrabold text-[#001f3f] tracking-tight">
            {isMultiChild
              ? `Family Registration (${successData.items.length} Children) Submitted!`
              : 'Registration & Payment Proof Submitted!'}
          </h2>

          <p className="mt-4 text-base text-[#001f3f]/80 max-w-xl mx-auto">
            Your <strong className="text-[#050167]">Parent Account</strong> and{' '}
            <strong className="text-[#050167]">
              {isMultiChild ? `all ${successData.items.length} linked Student Accounts` : 'Student Account'}
            </strong>{' '}
            have been created. Following institutional security policy,{' '}
            <strong className="text-[#001f3f]">accounts remain locked until an administrator verifies your payment receipt</strong>.
          </p>

          <div className="mt-8 p-6 rounded-2xl bg-[#f0faff] border border-[#050167]/15 text-left space-y-4">
            <h4 className="text-sm font-bold text-[#050167] uppercase tracking-wider flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#050167]" />
              Family Registration & Combined Tuition Summary (£ GBP)
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-[#001f3f]/80 pb-4 border-b border-[#050167]/10">
              <div>
                <span className="text-[#001f3f]/60 block">Parent Account Email:</span>
                <span className="font-semibold text-[#001f3f] break-all">{successData.parentEmail}</span>
              </div>
              <div>
                <span className="text-[#001f3f]/60 block">Bank Wire Reference:</span>
                <span className="font-semibold text-[#050167]">{successData.bankReference}</span>
              </div>
              <div>
                <span className="text-[#001f3f]/60 block">Total Monthly Tuition:</span>
                <span className="font-black text-[#050167] text-sm">
                  £{Number(successData.totalAmount).toFixed(2)} GBP / month
                </span>
              </div>
            </div>

            <div className="space-y-3">
              {successData.items.map((item, idx) => (
                <div
                  key={item.clientKey || idx}
                  className="p-4 rounded-xl bg-white border border-[#050167]/15 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-[#050167] bg-[#f0faff] px-2 py-0.5 rounded-full border border-[#050167]/15 mr-2">
                        Child {idx + 1}
                      </span>
                      <span className="font-extrabold text-sm text-[#001f3f]">{item.full_name}</span>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-[#050167] text-[#40ffa7] font-black text-xs">
                      £{Number(item.serverAmount).toFixed(2)}/mo
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#001f3f]/75">
                    <div>
                      <span className="text-[#001f3f]/55">Student Login: </span>
                      <span className="font-semibold text-[#001f3f] break-all">{item.email}</span>
                    </div>
                    <div>
                      <span className="text-[#001f3f]/55">Programme: </span>
                      <span className="font-bold text-[#050167]">{item.displayProgram}</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {item.subjects.map((sub, sIdx) => (
                      <span
                        key={sIdx}
                        className="px-2 py-0.5 rounded-md bg-[#f0faff] border border-[#050167]/15 font-bold text-[#050167] text-[10px]"
                      >
                        ✓ {sub}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 p-4 rounded-xl bg-[#f0faff] border border-[#050167]/25 text-[#001f3f] text-xs text-left leading-relaxed">
            <strong className="text-[#050167]">Important Login Notice:</strong> Attempting to sign in before confirmation will display{' '}
            <em>&ldquo;Pending Admin Payment Verification&rdquo;</em>. As soon as an administrator clicks <strong>Verify Payment</strong> in the Super Admin portal, your parent account and{' '}
            {isMultiChild ? 'all linked child portals' : 'your child’s portal'} will unlock automatically.
          </div>

          <div className="mt-8 flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              to="/login"
              className="px-6 py-3 rounded-xl bg-[#40ffa7] hover:bg-[#2be08d] text-[#001f3f] font-bold text-sm transition-all shadow-md shadow-[#40ffa7]/30"
            >
              Go to Login Page
            </Link>
            <Link
              to="/"
              style={{ backgroundColor: '#001f3f', color: '#ffffff' }}
              className="px-6 py-3 rounded-xl bg-[#001f3f] hover:bg-[#050167] text-white font-bold text-sm transition-all shadow-md"
            >
              Return to Home Page
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-12">
      <SEO
        title="Register with Us | Student & Parent Portal | Beacon Bridge Academics"
        description="Family registration for 1 or more children across KS2, KS3, GCSE, UK A-Level, Canada Grade 11–12, US AP, Coding (Frontend & Backend), and Graphics Design."
        canonicalPath="/register"
      />

      {/* Master Registration Container Header */}
      <div className="bg-white rounded-3xl border border-[#050167]/15 shadow-xl shadow-[#050167]/5 overflow-hidden mb-10">
        <div className="w-full bg-gradient-to-b from-[#f0faff] to-slate-50 border-b border-[#050167]/10 px-6 py-6 sm:py-7 flex items-center justify-center rounded-t-3xl">
          <Link to="/" className="inline-block group">
            <img
              src="/logo.png?v=20261205"
              alt="Beacon Bridge Academics"
              className="h-16 sm:h-20 w-auto max-w-[280px] sm:max-w-xs object-contain transition-transform group-hover:scale-105"
            />
          </Link>
        </div>
        <div className="p-6 sm:p-8 text-center max-w-2xl mx-auto">
          <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-[#050167]/10 text-[#050167] text-xs font-bold mb-3 border border-[#050167]/20">
            <GraduationCap className="w-4 h-4 text-[#050167]" />
            <span>Unified Family &amp; Multi-Child Registration</span>
          </div>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#001f3f] tracking-tight">
            Join Beacon Bridge Academics
          </h1>
          <p className="mt-2 text-[#001f3f]/75 text-xs sm:text-sm">
            Register one child or enrol multiple siblings under one linked Parent Account. Each child gets their own student login and programme, with your exact combined monthly tuition calculated automatically below.
          </p>

          {preselectedNotice && (
            <div className="mt-4 inline-flex flex-wrap items-center justify-center gap-2 px-4 py-2 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                Pre-selected from Tuition Planner: <strong>{preselectedNotice.title}</strong> (£{preselectedNotice.fee}/month) — customise or add more children below.
              </span>
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="mb-8 p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-start space-x-3 text-rose-800 text-sm max-w-3xl mx-auto">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold">Registration Issue:</span>
            <p className="mt-0.5">{error}</p>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-10">
        {/* SECTION 1: Parent / Guardian Account (Entered Once) */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#050167]/15 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-6 border-b border-[#050167]/10">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-[#050167] text-[#40ffa7] flex items-center justify-center font-bold shrink-0">
                1
              </div>
              <div>
                <h3 className="text-lg font-bold text-[#001f3f]">Parent / Guardian Account Information</h3>
                <p className="text-xs text-[#001f3f]/65">
                  Enter your details once. Every child you add below will be automatically linked to your single Parent Dashboard.
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#f0faff] border border-[#050167]/15 text-[11px] font-bold text-[#050167] self-start sm:self-auto">
              <Users className="w-3.5 h-3.5" />
              Linked to {children.length} {children.length === 1 ? 'Child' : 'Children'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-bold text-[#001f3f] mb-1.5">Parent Full Name *</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#050167]/50">
                  <User className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  name="full_name"
                  required
                  value={parentData.full_name}
                  onChange={handleParentChange}
                  placeholder="e.g. David Morgan"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#050167]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#40ffa7] focus:border-[#050167] bg-[#f0faff]/30"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#001f3f] mb-1.5">
                Parent Gmail Address * (Used for Parent Portal login &amp; alerts)
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#050167]/50">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  type="email"
                  name="email"
                  required
                  value={parentData.email}
                  onChange={handleParentChange}
                  placeholder="david.morgan@gmail.com"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#050167]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#40ffa7] focus:border-[#050167] bg-[#f0faff]/30"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#001f3f] mb-1.5">Parent Password *</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#050167]/50">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type={showParentPass ? 'text' : 'password'}
                  name="password"
                  required
                  value={parentData.password}
                  onChange={handleParentChange}
                  placeholder="At least 6 characters"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-[#050167]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#40ffa7] focus:border-[#050167] bg-[#f0faff]/30"
                />
                <button
                  type="button"
                  onClick={() => setShowParentPass(!showParentPass)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-[#050167]/60 hover:text-[#050167]"
                >
                  {showParentPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#001f3f] mb-1.5">Confirm Parent Password *</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#050167]/50">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type={showParentPass ? 'text' : 'password'}
                  name="confirm_password"
                  required
                  value={parentData.confirm_password}
                  onChange={handleParentChange}
                  placeholder="Re-enter parent password"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#050167]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#40ffa7] focus:border-[#050167] bg-[#f0faff]/30"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#001f3f] mb-1.5">Relationship to Student(s)</label>
              <select
                name="relationship"
                value={parentData.relationship}
                onChange={handleParentChange}
                className="w-full px-4 py-2.5 rounded-xl border border-[#050167]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#40ffa7] focus:border-[#050167] bg-[#f0faff]/30"
              >
                <option value="Father">Father</option>
                <option value="Mother">Mother</option>
                <option value="Legal Guardian">Legal Guardian</option>
                <option value="Sponsor">Sponsor</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#001f3f] mb-1.5">Parent Contact Phone / WhatsApp</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#050167]/50">
                  <Phone className="w-4 h-4" />
                </div>
                <input
                  type="tel"
                  name="phone"
                  value={parentData.phone}
                  onChange={handleParentChange}
                  placeholder="+44 7400 000000"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#050167]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#40ffa7] focus:border-[#050167] bg-[#f0faff]/30"
                />
              </div>
            </div>
          </div>
        </div>

        {/* SECTION 2: Children & Programme Selection (1 to 5 Children) */}
        <div className="space-y-6">
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#050167]/15 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#050167]/10">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-[#050167] text-[#40ffa7] flex items-center justify-center font-bold shrink-0">
                  2
                </div>
                <div>
                  <h3 className="text-lg font-bold text-[#001f3f]">
                    Student Accounts &amp; Programme Selection ({children.length} of {MAX_CHILDREN_PER_FAMILY})
                  </h3>
                  <p className="text-xs text-[#001f3f]/65">
                    Enrolling more than one child? Add up to {MAX_CHILDREN_PER_FAMILY} siblings below — each child uses their own unique @gmail.com login and course selection.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleAddChild}
                disabled={children.length >= MAX_CHILDREN_PER_FAMILY}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#050167] hover:bg-[#001f3f] disabled:opacity-45 text-[#40ffa7] font-extrabold text-xs shadow-md transition-all cursor-pointer shrink-0"
              >
                <UserPlus className="w-4 h-4" />
                <span>
                  {children.length >= MAX_CHILDREN_PER_FAMILY
                    ? `Max ${MAX_CHILDREN_PER_FAMILY} Children Reached`
                    : '+ Add Another Child'}
                </span>
              </button>
            </div>

            {/* Dedicated IELTS Candidate Registration Redirect Banner */}
            <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-[#050167] via-[#001f3f] to-[#050167] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-[#40ffa7]/40 shadow-md">
              <div className="flex items-start sm:items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-[#40ffa7]/20 border border-[#40ffa7]/40 text-[#40ffa7] flex items-center justify-center shrink-0">
                  <Globe2 className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-0.5">
                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#40ffa7] text-[#001f3f]">
                      Separate Candidate Portal
                    </span>
                    <span className="text-xs font-extrabold line-through decoration-rose-400 decoration-2 text-rose-300">
                      Was £150/month
                    </span>
                    <span className="text-[11px] font-black text-[#40ffa7]">£100/month</span>
                  </div>
                  <h4 className="text-sm font-extrabold text-white">
                    Applying for IELTS Academic or UKVI Exam Preparation?
                  </h4>
                  <p className="text-xs text-[#f0faff]/80">
                    IELTS candidates use a dedicated registration form and get their own Student Virtual Classroom Dashboard without parent credentials.
                  </p>
                </div>
              </div>
              <Link
                to="/ielts-registration"
                className="px-4 py-2.5 rounded-xl bg-[#40ffa7] hover:bg-[#2be08d] text-[#001f3f] font-black text-xs whitespace-nowrap inline-flex items-center justify-center gap-1.5 shadow-lg transition-all shrink-0"
              >
                <span>Go to IELTS Registration</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {/* Individual Child Cards */}
            <div className="space-y-6">
              {children.map((child, idx) => {
                const currentCourse = courses.find((c) => c.id === child.course_id) || courses[0];
                const kind = classifyCourse(currentCourse);
                const childFee = resolveChildMonthlyFee(currentCourse, child.software_track);
                const isExpanded = child.expanded !== false;

                return (
                  <div
                    key={child.clientKey}
                    className="rounded-3xl border-2 border-[#050167]/20 bg-white shadow-sm overflow-hidden"
                  >
                    {/* Child Card Header */}
                    <div className="px-5 py-4 bg-gradient-to-r from-[#f0faff] to-white border-b border-[#050167]/10 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-[#050167] text-[#40ffa7] font-black text-sm flex items-center justify-center shrink-0">
                          {idx + 1}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="text-sm sm:text-base font-extrabold text-[#001f3f] truncate">
                              {child.full_name.trim() ? `Child ${idx + 1}: ${child.full_name.trim()}` : `Child ${idx + 1} Profile & Programme`}
                            </h4>
                            <span className="px-2.5 py-0.5 rounded-full bg-[#050167] text-[#40ffa7] font-black text-[11px] whitespace-nowrap">
                              £{childFee}/month
                            </span>
                          </div>
                          <p className="text-[11px] text-[#001f3f]/65 truncate">
                            {currentCourse?.title || 'Selected Programme'}
                            {kind.isSoftware ? ` (${child.software_track})` : ''}
                            {child.email.trim() ? ` · ${child.email.trim()}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {children.length > 1 && (
                          <>
                            <button
                              type="button"
                              onClick={() => updateChild(idx, { expanded: !isExpanded })}
                              className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#f0faff] border border-[#050167]/20 text-[#050167] font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                            >
                              {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                              <span>{isExpanded ? 'Collapse' : 'Edit Child'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveChild(idx)}
                              className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                              title={`Remove Child ${idx + 1}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Remove</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="p-5 sm:p-6 space-y-6">
                        {/* Child Account Inputs */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-xs font-bold text-[#001f3f] mb-1.5">
                              {children.length > 1 ? `Child ${idx + 1} Full Name *` : 'Student Full Name *'}
                            </label>
                            <div className="relative">
                              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#050167]/50">
                                <User className="w-4 h-4" />
                              </div>
                              <input
                                type="text"
                                required
                                value={child.full_name}
                                onChange={(e) => updateChild(idx, { full_name: e.target.value })}
                                placeholder={idx === 0 ? 'e.g. Alex Morgan' : 'e.g. Sophie Morgan'}
                                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#050167]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#40ffa7] focus:border-[#050167] bg-[#f0faff]/30"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-[#001f3f] mb-1.5">
                              {children.length > 1 ? `Child ${idx + 1} Unique Gmail Address *` : 'Student Gmail Address *'}
                            </label>
                            <div className="relative">
                              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#050167]/50">
                                <Mail className="w-4 h-4" />
                              </div>
                              <input
                                type="email"
                                required
                                value={child.email}
                                onChange={(e) => updateChild(idx, { email: e.target.value })}
                                placeholder={idx === 0 ? 'alex.morgan@gmail.com' : `child${idx + 1}.morgan@gmail.com`}
                                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#050167]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#40ffa7] focus:border-[#050167] bg-[#f0faff]/30"
                              />
                            </div>
                            <span className="text-[10px] text-[#001f3f]/55 mt-1 block">
                              Each child needs their own @gmail.com address (separate from parent &amp; siblings).
                            </span>
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-[#001f3f] mb-1.5">
                              {children.length > 1 ? `Child ${idx + 1} Password *` : 'Student Password *'}
                            </label>
                            <div className="relative">
                              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#050167]/50">
                                <Lock className="w-4 h-4" />
                              </div>
                              <input
                                type={child.show_password ? 'text' : 'password'}
                                required
                                value={child.password}
                                onChange={(e) => updateChild(idx, { password: e.target.value })}
                                placeholder="At least 6 characters"
                                className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-[#050167]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#40ffa7] focus:border-[#050167] bg-[#f0faff]/30"
                              />
                              <button
                                type="button"
                                onClick={() => updateChild(idx, { show_password: !child.show_password })}
                                className="absolute inset-y-0 right-0 pr-3 flex items-center text-[#050167]/60 hover:text-[#050167]"
                              >
                                {child.show_password ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                              </button>
                            </div>
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-[#001f3f] mb-1.5">
                              {children.length > 1 ? `Confirm Child ${idx + 1} Password *` : 'Confirm Student Password *'}
                            </label>
                            <div className="relative">
                              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#050167]/50">
                                <Lock className="w-4 h-4" />
                              </div>
                              <input
                                type={child.show_password ? 'text' : 'password'}
                                required
                                value={child.confirm_password}
                                onChange={(e) => updateChild(idx, { confirm_password: e.target.value })}
                                placeholder="Re-enter student password"
                                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#050167]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#40ffa7] focus:border-[#050167] bg-[#f0faff]/30"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-[#001f3f] mb-1.5">Year / Grade Level</label>
                            <select
                              value={child.grade}
                              onChange={(e) => updateChild(idx, { grade: e.target.value })}
                              className="w-full px-4 py-2.5 rounded-xl border border-[#050167]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#40ffa7] focus:border-[#050167] bg-[#f0faff]/30"
                            >
                              <option value="KS2 (Year 3–6)">Primary / KS2 (Year 3–6)</option>
                              <option value="Year 8 (KS3)">Key Stage 3 (Year 7–9)</option>
                              <option value="Year 11 (GCSE)">GCSE / IGCSE (Year 10–11)</option>
                              <option value="Year 12 (A-Level)">UK A-Level / Sixth Form (Year 12–13)</option>
                              <option value="Canada Grade 11–12">Canada High School (Grade 11–12)</option>
                              <option value="US High School / AP">US High School / AP</option>
                              <option value="Tech & Coding Track">Coding (Software Development)</option>
                              <option value="Creative / Digital Arts">Graphics Design</option>
                            </select>
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-[#001f3f] mb-1.5">Student Phone (Optional)</label>
                            <div className="relative">
                              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#050167]/50">
                                <Phone className="w-4 h-4" />
                              </div>
                              <input
                                type="tel"
                                value={child.phone}
                                onChange={(e) => updateChild(idx, { phone: e.target.value })}
                                placeholder="Optional contact number"
                                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#050167]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#40ffa7] focus:border-[#050167] bg-[#f0faff]/30"
                              />
                            </div>
                          </div>
                        </div>

                        {/* Programme / Course Selector Grid for this child */}
                        <div className="pt-4 border-t border-[#050167]/10">
                          <label className="block text-xs font-bold text-[#001f3f] mb-2.5 flex flex-wrap items-center justify-between gap-2">
                            <span>
                              Select Programme for {child.full_name.trim() || `Child ${idx + 1}`} *
                            </span>
                            <span className="text-xs font-semibold text-[#050167]">
                              Tuition in British Pounds (£ GBP / month)
                            </span>
                          </label>

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                            {courses.map((c) => {
                              const isSelected = child.course_id === c.id;
                              const cardKind = classifyCourse(c);
                              const cardFee = cardKind.isSoftware
                                ? (isSelected ? resolveChildMonthlyFee(c, child.software_track) : 300)
                                : Number(c.price || 249);
                              const discountFromNum = cardKind.isSoftware
                                ? (cardFee === 340 ? 420 : 360)
                                : Number(c.discount_from || Math.round(cardFee * 1.25));
                              const savings = Math.max(0, Math.round(discountFromNum - cardFee));

                              return (
                                <button
                                  key={c.id}
                                  type="button"
                                  onClick={() => handleChildCourseChange(idx, c.id)}
                                  className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer relative flex flex-col justify-between ${
                                    isSelected
                                      ? 'bg-[#f0faff] border-[#050167] ring-2 ring-[#40ffa7] shadow-md'
                                      : 'bg-white border-[#050167]/15 hover:border-[#050167]/40 hover:bg-[#f0faff]/30'
                                  }`}
                                >
                                  <div>
                                    <div className="flex items-center justify-between gap-1.5 pb-2 mb-2 border-b border-[#050167]/10">
                                      <span className="text-[11px] font-extrabold line-through decoration-rose-600 decoration-2 text-rose-700">
                                        Was £{discountFromNum.toFixed(0)}/mo
                                      </span>
                                      {savings > 0 && (
                                        <span className="px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-[9px] font-black uppercase tracking-wider">
                                          Save £{savings}
                                        </span>
                                      )}
                                    </div>

                                    <div className="flex items-start justify-between gap-1.5 mb-1">
                                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#050167]">
                                        {c.level || 'All Levels'}
                                      </span>
                                      <span className="font-black text-[#001f3f] text-xs whitespace-nowrap">
                                        {cardKind.isSoftware && !isSelected ? '£300–£340/mo' : `£${cardFee.toFixed(0)}/mo`}
                                      </span>
                                    </div>

                                    <h5 className="font-bold text-xs text-[#001f3f] leading-snug line-clamp-2 mb-1">
                                      {c.title}
                                    </h5>
                                    <p className="text-[10px] text-[#001f3f]/70 line-clamp-2">
                                      {cardKind.isSoftware ? 'Frontend £300/mo · Backend £340/mo' : c.description}
                                    </p>
                                  </div>
                                  {isSelected && (
                                    <span className="mt-2 inline-flex items-center gap-1 text-[10px] font-black text-emerald-700">
                                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                      Selected
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Interactive Subject / Track Picker for this Child */}
                        <div className="p-4 sm:p-5 rounded-2xl bg-[#f0faff] border border-[#050167]/15 space-y-4">
                          {/* GCSE Core Bundle */}
                          {kind.isGcse && (
                            <div>
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#050167]/10 mb-3">
                                <div>
                                  <h5 className="text-sm font-bold text-[#001f3f] flex items-center gap-2">
                                    <BookOpen className="w-4 h-4 text-[#050167]" />
                                    GCSE Core Subjects (5 Core Combination)
                                  </h5>
                                  <p className="text-xs text-[#001f3f]/70 mt-0.5">
                                    All 5 core subjects are included by default. Uncheck any subject to opt out.
                                  </p>
                                </div>
                                <span
                                  className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap self-start sm:self-auto ${
                                    child.selected_subjects.length === 5
                                      ? 'bg-[#40ffa7]/25 text-[#001f3f] border border-[#40ffa7]/50'
                                      : 'bg-amber-100 text-amber-900 border border-amber-300'
                                  }`}
                                >
                                  {child.selected_subjects.length === 5
                                    ? '✓ Full 5-Subject Bundle'
                                    : `Custom (${child.selected_subjects.length} of 5 selected)`}
                                </span>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                {GCSE_CORE_SUBJECTS.map((sub) => {
                                  const isChecked = child.selected_subjects.includes(sub);
                                  return (
                                    <button
                                      key={sub}
                                      type="button"
                                      onClick={() => toggleChildSubject(idx, sub, false)}
                                      className={`p-2.5 rounded-xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                                        isChecked
                                          ? 'bg-white border-[#050167] text-[#001f3f] font-bold shadow-sm'
                                          : 'bg-slate-50/60 border-slate-200 text-slate-400 line-through opacity-70'
                                      }`}
                                    >
                                      <span className="text-xs">{sub}</span>
                                      {isChecked ? (
                                        <CheckCircle2 className="w-4 h-4 text-[#050167] shrink-0" />
                                      ) : (
                                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-600 font-normal no-underline">
                                          Opted Out
                                        </span>
                                      )}
                                    </button>
                                  );
                                })}
                              </div>

                              <div className="mt-3 pt-3 border-t border-[#050167]/10">
                                <button
                                  type="button"
                                  onClick={() => updateChild(idx, { has_exception: !child.has_exception })}
                                  className="text-xs font-bold text-[#050167] hover:underline flex items-center gap-1.5 cursor-pointer"
                                >
                                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#050167]" />
                                  <span>
                                    {child.has_exception
                                      ? '− Close Subject Exception Note'
                                      : '+ Add a specific subject focus or exception note'}
                                  </span>
                                </button>
                                {child.has_exception && (
                                  <input
                                    type="text"
                                    value={child.custom_exception_note}
                                    onChange={(e) => updateChild(idx, { custom_exception_note: e.target.value })}
                                    placeholder="e.g. Focus extra revision on Higher Tier Maths & Physics..."
                                    className="mt-2 w-full px-3.5 py-2 rounded-xl border border-[#050167]/20 text-xs bg-white text-[#001f3f] focus:outline-none focus:ring-2 focus:ring-[#40ffa7]"
                                  />
                                )}
                              </div>
                            </div>
                          )}

                          {/* UK A-Level (Pick 3) */}
                          {kind.isAlevel && (
                            <div>
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#050167]/10 mb-3">
                                <div>
                                  <h5 className="text-sm font-bold text-[#001f3f] flex items-center gap-2">
                                    <GraduationCap className="w-4 h-4 text-[#050167]" />
                                    UK A-Level Subjects (Pick Exactly 3)
                                  </h5>
                                  <p className="text-xs text-[#001f3f]/70 mt-0.5">
                                    Choose 3 A-Level subjects (£299/month fixed package).
                                  </p>
                                </div>
                                <span
                                  className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap self-start sm:self-auto ${
                                    child.selected_subjects.length === 3
                                      ? 'bg-[#40ffa7] text-[#001f3f]'
                                      : 'bg-amber-100 text-amber-900 border border-amber-300'
                                  }`}
                                >
                                  {child.selected_subjects.length === 3
                                    ? '✓ 3 of 3 Selected'
                                    : `${child.selected_subjects.length} of 3 Selected`}
                                </span>
                              </div>
                              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                                {UK_ALEVEL_SUBJECTS.map((sub) => {
                                  const isSelected = child.selected_subjects.includes(sub);
                                  return (
                                    <button
                                      key={sub}
                                      type="button"
                                      onClick={() => toggleChildSubject(idx, sub, true)}
                                      className={`p-2.5 rounded-xl border text-left text-xs font-bold transition-all cursor-pointer flex items-center justify-between ${
                                        isSelected
                                          ? 'bg-white border-[#050167] text-[#050167] shadow-sm ring-1 ring-[#050167]'
                                          : 'bg-white/60 border-slate-200 text-slate-600 hover:border-[#050167]/40'
                                      }`}
                                    >
                                      <span className="truncate pr-1">{sub}</span>
                                      {isSelected && <Check className="w-3.5 h-3.5 text-[#050167] shrink-0" />}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* Canada Senior Secondary (Pick 3) */}
                          {kind.isCanada && (
                            <div>
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#050167]/10 mb-3">
                                <div>
                                  <h5 className="text-sm font-bold text-[#001f3f] flex items-center gap-2">
                                    <Globe className="w-4 h-4 text-[#050167]" />
                                    Canada Senior Secondary &amp; AP (Pick Exactly 3)
                                  </h5>
                                  <p className="text-xs text-[#001f3f]/70 mt-0.5">
                                    Ontario (OSSD) and provincial curriculum codes (£300/month).
                                  </p>
                                </div>
                                <span
                                  className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap self-start sm:self-auto ${
                                    child.selected_subjects.length === 3
                                      ? 'bg-[#40ffa7] text-[#001f3f]'
                                      : 'bg-amber-100 text-amber-900 border border-amber-300'
                                  }`}
                                >
                                  {child.selected_subjects.length === 3
                                    ? '✓ 3 of 3 Selected'
                                    : `${child.selected_subjects.length} of 3 Selected`}
                                </span>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                {CANADA_SUBJECTS.map((sub) => {
                                  const isSelected = child.selected_subjects.includes(sub);
                                  return (
                                    <button
                                      key={sub}
                                      type="button"
                                      onClick={() => toggleChildSubject(idx, sub, true)}
                                      className={`p-2.5 rounded-xl border text-left text-xs font-bold transition-all cursor-pointer flex items-center justify-between ${
                                        isSelected
                                          ? 'bg-white border-[#050167] text-[#050167] shadow-sm ring-1 ring-[#050167]'
                                          : 'bg-white/60 border-slate-200 text-slate-600 hover:border-[#050167]/40'
                                      }`}
                                    >
                                      <span className="truncate pr-1">{sub}</span>
                                      {isSelected && <Check className="w-3.5 h-3.5 text-[#050167] shrink-0" />}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* US AP Mastery (Pick 3) */}
                          {kind.isUs && (
                            <div>
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#050167]/10 mb-3">
                                <div>
                                  <h5 className="text-sm font-bold text-[#001f3f] flex items-center gap-2">
                                    <Award className="w-4 h-4 text-[#050167]" />
                                    US Advanced Placement (AP) Subjects (Pick Exactly 3)
                                  </h5>
                                  <p className="text-xs text-[#001f3f]/70 mt-0.5">
                                    College Board AP coaching (£300/month).
                                  </p>
                                </div>
                                <span
                                  className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap self-start sm:self-auto ${
                                    child.selected_subjects.length === 3
                                      ? 'bg-[#40ffa7] text-[#001f3f]'
                                      : 'bg-amber-100 text-amber-900 border border-amber-300'
                                  }`}
                                >
                                  {child.selected_subjects.length === 3
                                    ? '✓ 3 of 3 APs Selected'
                                    : `${child.selected_subjects.length} of 3 Selected`}
                                </span>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                {US_AP_SUBJECTS.map((sub) => {
                                  const isSelected = child.selected_subjects.includes(sub);
                                  return (
                                    <button
                                      key={sub}
                                      type="button"
                                      onClick={() => toggleChildSubject(idx, sub, true)}
                                      className={`p-2.5 rounded-xl border text-left text-xs font-bold transition-all cursor-pointer flex items-center justify-between ${
                                        isSelected
                                          ? 'bg-white border-[#050167] text-[#050167] shadow-sm ring-1 ring-[#050167]'
                                          : 'bg-white/60 border-slate-200 text-slate-600 hover:border-[#050167]/40'
                                      }`}
                                    >
                                      <span className="truncate pr-1">{sub}</span>
                                      {isSelected && <Check className="w-3.5 h-3.5 text-[#050167] shrink-0" />}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* KS2 */}
                          {kind.isKs2 && (
                            <div>
                              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#050167]/10 mb-3">
                                <h5 className="text-sm font-bold text-[#001f3f] flex items-center gap-2">
                                  <Sparkles className="w-4 h-4 text-[#050167]" />
                                  Key Stage 2 (Year 3–6) Primary Foundation Bundle
                                </h5>
                                <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#050167] text-[#40ffa7]">
                                  £149.00/month
                                </span>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {KS2_SUBJECTS.map((sub) => (
                                  <div
                                    key={sub}
                                    className="p-2.5 rounded-xl bg-white border border-[#050167]/15 flex items-center justify-between text-xs font-bold text-[#001f3f]"
                                  >
                                    <span>{sub}</span>
                                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* KS3 */}
                          {kind.isKs3 && (
                            <div>
                              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#050167]/10 mb-3">
                                <h5 className="text-sm font-bold text-[#001f3f] flex items-center gap-2">
                                  <BookOpen className="w-4 h-4 text-[#050167]" />
                                  Key Stage 3 (Year 7–9) Core Bridge Subjects
                                </h5>
                                <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#050167] text-[#40ffa7]">
                                  £210.00/month
                                </span>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                {KS3_SUBJECTS.map((sub) => (
                                  <div
                                    key={sub}
                                    className="p-2.5 rounded-xl bg-white border border-[#050167]/15 flex items-center justify-between text-xs font-bold text-[#001f3f]"
                                  >
                                    <span>{sub}</span>
                                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Coding (Software Development) — Frontend £300/mo vs Backend £340/mo, £40/hr */}
                          {kind.isSoftware && (
                            <div>
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#050167]/10 mb-4">
                                <div>
                                  <h5 className="text-sm font-bold text-[#001f3f] flex items-center gap-2">
                                    <Sparkles className="w-4 h-4 text-[#050167]" />
                                    Coding (Software Development) Track Selection
                                  </h5>
                                  <p className="text-xs text-[#001f3f]/70 mt-0.5">
                                    Select <strong>Frontend Coding (£300/month)</strong> or <strong>Backend Coding (£340/month)</strong>. Flexible 1-on-1 coding coaching is <strong>£40/hour</strong>.
                                  </p>
                                </div>
                                <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-[#050167] text-[#40ffa7] border border-[#40ffa7]/30 whitespace-nowrap self-start sm:self-auto">
                                  {child.software_track} • £{childFee}/month
                                </span>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mb-4">
                                <button
                                  type="button"
                                  onClick={() => handleChildSoftwareTrackChange(idx, 'Frontend Coding')}
                                  className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                                    child.software_track.toLowerCase().includes('frontend')
                                      ? 'bg-white border-[#050167] ring-2 ring-[#40ffa7] shadow-md'
                                      : 'bg-white/60 border-slate-200 hover:border-[#050167]/30'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2 mb-1.5">
                                    <span className="text-[11px] font-black uppercase text-[#050167] tracking-wider">
                                      Track 1: Frontend Coding
                                    </span>
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-[11px] font-extrabold line-through decoration-rose-600 decoration-2 text-rose-700">
                                        £360
                                      </span>
                                      <span className="px-2.5 py-0.5 rounded-full bg-[#40ffa7]/25 text-[#001f3f] font-black text-xs">
                                        £300/mo
                                      </span>
                                    </div>
                                  </div>
                                  <h6 className="font-bold text-sm text-[#001f3f] mb-1">Frontend Coding</h6>
                                  <p className="text-xs text-[#001f3f]/70 leading-relaxed mb-2.5">
                                    HTML5, CSS3, modern JavaScript (ES6+), React.js, Tailwind CSS &amp; REST API web interfaces.
                                  </p>
                                  <div className="text-[11px] font-bold">
                                    {child.software_track.toLowerCase().includes('frontend') ? (
                                      <span className="flex items-center gap-1 text-emerald-700">
                                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                        Selected (£300/month)
                                      </span>
                                    ) : (
                                      <span className="text-[#050167]">Click to Select Frontend (£300/mo)</span>
                                    )}
                                  </div>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleChildSoftwareTrackChange(idx, 'Backend Coding')}
                                  className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                                    child.software_track.toLowerCase().includes('backend')
                                      ? 'bg-white border-[#050167] ring-2 ring-[#40ffa7] shadow-md'
                                      : 'bg-white/60 border-slate-200 hover:border-[#050167]/30'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2 mb-1.5">
                                    <span className="text-[11px] font-black uppercase text-[#050167] tracking-wider">
                                      Track 2: Backend Coding
                                    </span>
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-[11px] font-extrabold line-through decoration-rose-600 decoration-2 text-rose-700">
                                        £420
                                      </span>
                                      <span className="px-2.5 py-0.5 rounded-full bg-[#050167] text-[#40ffa7] font-black text-xs">
                                        £340/mo
                                      </span>
                                    </div>
                                  </div>
                                  <h6 className="font-bold text-sm text-[#001f3f] mb-1">Backend Coding</h6>
                                  <p className="text-xs text-[#001f3f]/70 leading-relaxed mb-2.5">
                                    Node.js, Express APIs, PostgreSQL relational databases, MongoDB &amp; secure server engineering.
                                  </p>
                                  <div className="text-[11px] font-bold">
                                    {child.software_track.toLowerCase().includes('backend') ? (
                                      <span className="flex items-center gap-1 text-emerald-700">
                                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                        Selected (£340/month)
                                      </span>
                                    ) : (
                                      <span className="text-[#050167]">Click to Select Backend (£340/mo)</span>
                                    )}
                                  </div>
                                </button>
                              </div>

                              <div className="p-3.5 rounded-xl bg-white border border-[#050167]/15">
                                <span className="text-xs font-bold text-[#001f3f] block mb-2">
                                  Included Modules for {child.software_track}:
                                </span>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-[#001f3f]">
                                  {child.selected_subjects.map((sub) => (
                                    <div key={sub} className="flex items-center gap-2 p-1.5 rounded-lg bg-[#f0faff]/60">
                                      <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                      <span className="font-medium">{sub}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                          )}

                          {/* Graphics Design (£200/month — untouched) */}
                          {kind.isGraphics && (
                            <div>
                              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#050167]/10 mb-3">
                                <h5 className="text-sm font-bold text-[#001f3f] flex items-center gap-2">
                                  <Sparkles className="w-4 h-4 text-[#050167]" />
                                  Graphics Design Professional Program
                                </h5>
                                <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#050167] text-[#40ffa7]">
                                  Full Studio Course • £200.00/month
                                </span>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#001f3f]">
                                {GRAPHICS_DESIGN_SUBJECTS.map((sub) => (
                                  <div
                                    key={sub}
                                    className="flex items-center gap-2 p-2 rounded-lg bg-white border border-[#050167]/15"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                    <span className="font-medium">{sub}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Custom Admin Course */}
                          {kind.isCustom && currentCourse && (
                            <div className="space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#050167]/10">
                                <h5 className="text-sm font-bold text-[#001f3f] flex items-center gap-2">
                                  <BookOpen className="w-4 h-4 text-[#050167]" />
                                  {currentCourse.title}
                                </h5>
                                <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#050167] text-[#40ffa7]">
                                  £{childFee}/month
                                </span>
                              </div>
                              <p className="text-xs text-[#001f3f]/75 leading-relaxed">
                                {currentCourse.description || 'Specialist curriculum curated by Beacon Bridge educators.'}
                              </p>
                              <input
                                type="text"
                                value={child.custom_exception_note}
                                onChange={(e) => updateChild(idx, { custom_exception_note: e.target.value })}
                                placeholder="Optional module focus or learning goals..."
                                className="w-full px-3.5 py-2 rounded-xl border border-[#050167]/20 text-xs bg-white text-[#001f3f] focus:outline-none focus:ring-2 focus:ring-[#40ffa7]"
                              />
                            </div>
                          )}

                          {/* Target Exam Board for this child */}
                          <div className="pt-3 border-t border-[#050167]/10">
                            <label className="block text-xs font-bold text-[#001f3f] mb-1.5">
                              Target Exam Board / Curriculum Specification *
                            </label>
                            <select
                              value={child.exam_board}
                              onChange={(e) => updateChild(idx, { exam_board: e.target.value })}
                              className="w-full px-3.5 py-2.5 rounded-xl border border-[#050167]/20 text-xs font-bold text-[#050167] bg-white focus:outline-none focus:ring-2 focus:ring-[#40ffa7]"
                            >
                              {EXAM_BOARDS.map((b) => (
                                <option key={b.id} value={b.id}>
                                  {b.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Convenient Bottom CTA to Add Another Sibling */}
            {children.length < MAX_CHILDREN_PER_FAMILY && (
              <button
                type="button"
                onClick={handleAddChild}
                className="w-full p-4 rounded-2xl border-2 border-dashed border-[#050167]/30 hover:border-[#050167] bg-[#f0faff]/60 hover:bg-[#f0faff] text-[#050167] transition-all flex items-center justify-center gap-2.5 font-extrabold text-sm cursor-pointer"
              >
                <UserPlus className="w-5 h-5" />
                <span>
                  Enrolling another child? Add Child {children.length + 1} to this Family Account
                </span>
              </button>
            )}

            {/* Separate Pay-As-You-Go Hourly Note */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-[#050167]/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="space-y-0.5">
                <span className="font-extrabold text-[#050167] block">
                  Prefer Pay-As-You-Go Hourly Lessons Instead of a Monthly Bundle?
                </span>
                <span className="text-[#001f3f]/75 block leading-relaxed">
                  Flexible 1-on-1 hourly rates are billed separately per lesson: <strong>£40/hr</strong> (KS3 &amp; GCSE) &bull;{' '}
                  <strong>£45/hr</strong> (UK A-Level / Canada Gr. 11–12 / US AP) &bull;{' '}
                  <strong>£40/hr</strong> (Coding) &bull; <strong>£20/hr</strong> (Graphics Design).
                </span>
              </div>
              <a
                href="https://wa.me/447414663733"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center px-3.5 py-2 rounded-xl bg-white hover:bg-[#f0faff] text-[#050167] border border-[#050167]/25 font-bold whitespace-nowrap shrink-0 transition-colors"
              >
                Arrange Hourly via WhatsApp
              </a>
            </div>
          </div>
        </div>

        {/* SECTION 3: Automatic Itemised Family Tuition Summary & Payment Proof Upload */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border-2 border-[#050167]/20 shadow-lg shadow-[#050167]/5 space-y-6">
          <div className="flex items-center space-x-3 pb-4 border-b border-[#050167]/10">
            <div className="w-10 h-10 rounded-xl bg-[#050167] text-[#40ffa7] flex items-center justify-center font-bold shrink-0">
              3
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#001f3f]">
                Automatic Family Tuition Breakdown &amp; Payment Proof
              </h3>
              <p className="text-xs text-[#001f3f]/65">
                Your combined monthly fee is calculated automatically as the exact sum of each child&apos;s selected programme. Upload one transfer slip for your entire family.
              </p>
            </div>
          </div>

          {/* Live Itemised Family Tuition Table */}
          <div className="rounded-2xl border border-[#050167]/15 overflow-hidden bg-[#f0faff]/50">
            <div className="px-5 py-3.5 bg-[#050167] text-white flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider">
                <CreditCard className="w-4 h-4 text-[#40ffa7]" />
                <span>Itemised Monthly Tuition Summary ({familySummary.rows.length} {familySummary.rows.length === 1 ? 'Child' : 'Children'})</span>
              </div>
              <span className="text-[11px] font-bold text-[#40ffa7]">Currency: £ GBP</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#f0faff] border-b border-[#050167]/10 text-[11px] font-bold text-[#050167] uppercase">
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">Student Email</th>
                    <th className="py-3 px-4">Selected Programme / Track</th>
                    <th className="py-3 px-4 text-right">Monthly Fee</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#050167]/10 bg-white">
                  {familySummary.rows.map((row) => (
                    <tr key={row.clientKey}>
                      <td className="py-3 px-4 font-bold text-[#001f3f]">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-5 h-5 rounded-md bg-[#050167]/10 text-[#050167] font-black text-[10px] inline-flex items-center justify-center">
                            {row.index + 1}
                          </span>
                          <span>{row.full_name}</span>
                        </span>
                      </td>
                      <td className="py-3 px-4 text-[#001f3f]/75">
                        {row.email || <span className="italic text-slate-400">Enter student Gmail above</span>}
                      </td>
                      <td className="py-3 px-4 font-semibold text-[#050167]">{row.displayProgram}</td>
                      <td className="py-3 px-4 text-right font-black text-[#001f3f] whitespace-nowrap">
                        £{row.monthlyFee.toFixed(2)}/mo
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-[#f0faff] border-t-2 border-[#050167]/20">
                    <td colSpan={3} className="py-4 px-4">
                      <div className="font-extrabold text-sm text-[#001f3f]">
                        Total Combined Monthly Tuition Due ({familySummary.rows.length}{' '}
                        {familySummary.rows.length === 1 ? 'Child' : 'Children'})
                      </div>
                      <div className="text-[11px] text-[#001f3f]/65">
                        Need bank transfer instructions? Email{' '}
                        <a
                          href="mailto:info@beaconbridgeacademics.co.uk"
                          className="font-semibold text-[#050167] underline"
                        >
                          info@beaconbridgeacademics.co.uk
                        </a>{' '}
                        or WhatsApp +44 7414 663733.
                      </div>
                    </td>
                    <td className="py-4 px-4 text-right whitespace-nowrap">
                      <div className="text-2xl font-black text-[#050167]">
                        £{familySummary.totalMonthly.toFixed(2)}
                      </div>
                      <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider">
                        GBP / month total
                      </span>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Single Bank Transfer Proof Submission */}
          <div className="p-6 rounded-2xl bg-[#f0faff] border border-[#050167]/20">
            <h4 className="text-sm font-bold text-[#050167] mb-1 flex items-center gap-2">
              <FileCheck className="w-4 h-4 text-[#050167]" />
              Proof of Payment Submission
            </h4>
            <p className="text-xs text-[#001f3f]/70 mb-5">
              Transfer the combined monthly tuition of <strong>£{familySummary.totalMonthly.toFixed(2)} GBP</strong>, then enter your wire reference and upload your receipt slip below.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-bold text-[#001f3f] mb-1.5">
                  Bank Reference Number / Wire Transaction ID *
                </label>
                <input
                  type="text"
                  required
                  value={bankReference}
                  onChange={(e) => setBankReference(e.target.value)}
                  placeholder="e.g. WIRE-892301 or REF-448291"
                  className="w-full px-4 py-2.5 rounded-xl border border-[#050167]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#40ffa7] focus:border-[#050167] bg-white"
                />
                <span className="text-[11px] text-[#001f3f]/60 mt-1 block">
                  Found on your online banking transfer confirmation or bank deposit receipt.
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#001f3f] mb-1.5">
                  Payment Receipt Slip / Bank Transfer Confirmation *
                </label>
                <input
                  type="file"
                  ref={proofFileInputRef}
                  onChange={handleProofFileUpload}
                  accept=".pdf,.png,.jpg,.jpeg,.webp"
                  className="hidden"
                />
                <div
                  onClick={() => proofFileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-2xl p-4 text-center cursor-pointer transition-all flex flex-col items-center justify-center space-y-1.5 ${
                    paymentProofUrl
                      ? 'border-[#050167] bg-[#40ffa7]/10'
                      : 'border-[#050167]/30 hover:border-[#050167] bg-white hover:bg-[#f0faff]'
                  }`}
                >
                  <div className="w-9 h-9 rounded-xl bg-[#050167]/10 text-[#050167] flex items-center justify-center">
                    {uploadingProof ? (
                      <Upload className="w-5 h-5 animate-spin" />
                    ) : paymentProofUrl ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    ) : (
                      <FileUp className="w-5 h-5 text-[#050167]" />
                    )}
                  </div>
                  <div>
                    <span className="text-xs font-bold text-[#001f3f] block">
                      {uploadingProof
                        ? 'Uploading receipt slip to server...'
                        : proofFileName
                          ? `Attached: ${proofFileName}`
                          : paymentProofUrl
                            ? 'Receipt Slip Attached'
                            : 'Click to select slip from your system'}
                    </span>
                    <span className="text-[10px] text-[#001f3f]/60 block mt-0.5">
                      Upload bank transfer screenshot, receipt, or PDF slip (Max 30MB)
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4 p-3.5 rounded-xl bg-[#050167]/10 border border-[#050167]/20 text-xs text-[#001f3f] flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#050167] shrink-0 mt-0.5" />
              <span>
                <strong>Strict Verification Lockout Policy:</strong> Once you submit this form, your parent account and{' '}
                {children.length > 1 ? `all ${children.length} linked student accounts` : 'student account'} will be created in{' '}
                <span className="underline font-semibold">Pending Verification status</span>. All accounts unlock automatically together once an administrator verifies your payment receipt.
              </span>
            </div>
          </div>
        </div>

        {/* Submit Button */}
        <div className="text-center pt-4">
          <button
            type="submit"
            disabled={loading}
            className="w-full sm:w-auto px-10 py-4 rounded-2xl bg-[#40ffa7] hover:bg-[#2be08d] text-[#001f3f] font-black text-base shadow-xl shadow-[#40ffa7]/30 transition-all hover:shadow-[#40ffa7]/40 hover:-translate-y-0.5 disabled:opacity-50 inline-flex items-center justify-center space-x-3 cursor-pointer"
          >
            {loading ? (
              <span>Submitting Family Registration...</span>
            ) : (
              <>
                <span>
                  {children.length > 1
                    ? `Complete Family Registration (${children.length} Children · £${familySummary.totalMonthly.toFixed(0)}/mo)`
                    : `Complete Registration & Submit Payment Proof (£${familySummary.totalMonthly.toFixed(0)}/mo)`}
                </span>
                <ArrowRight className="w-5 h-5 text-[#001f3f]" />
              </>
            )}
          </button>

          <p className="mt-4 text-xs text-[#001f3f]/70">
            Already registered and verified?{' '}
            <Link to="/login" className="font-bold text-[#050167] hover:underline">
              Sign In to Your Dashboard
            </Link>
          </p>
        </div>
      </form>
    </div>
  );
};
