import React, { useState, useEffect, useRef, useCallback } from 'react';
import api from '../../api/axios';
import { showSuccess, showError, showConfirm } from '../../utils/swal';
import {
  Mail,
  Send,
  Eye,
  Edit3,
  Image as ImageIcon,
  Paperclip,
  UploadCloud,
  Trash2,
  FileText,
  FileSpreadsheet,
  FileCheck,
  ShieldCheck,
  Building2,
  Bold,
  Italic,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  Link2,
  Minus,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Clock,
  RefreshCw,
  Copy,
  X,
  ChevronDown,
  ChevronUp,
  RotateCcw
} from 'lucide-react';

const MAX_ATTACHMENT_MB = 20;
const MAX_ATTACHMENT_BYTES = MAX_ATTACHMENT_MB * 1024 * 1024;

const DEFAULT_FOOTER = {
  signOff: 'Yours faithfully,',
  signatoryName: 'Beacon Bridge Administration',
  signatoryTitle: 'Office of the Director & Academic Partnerships',
  organizationName: 'Beacon Bridge Academics Ltd',
  aboutUs:
    'Beacon Bridge Academics Ltd is a UK-based online academic institution providing live, curriculum-aligned tuition across Key Stage 2, Key Stage 3, GCSE, UK A-Level, IELTS, and international qualifications. Every educator undergoes Enhanced DBS vetting and delivers tuition in strict compliance with UK Department for Education Keeping Children Safe in Education (KCSIE) safeguarding standards.',
  address: '41 Great Oaks Avenue, Warren Wood, Gainsborough, DN21 1AE, United Kingdom',
  phone: '+44 7414 663733',
  website: 'https://www.beaconbridgeacademics.co.uk',
  legalNotice:
    'CONFIDENTIALITY & UK GDPR NOTICE: This official email and any attached documents are intended solely for the named recipient organisation or individual. All communications are handled in accordance with UK GDPR, the Data Protection Act 2018, and our Child Safeguarding Policy.'
};

const OFFICIAL_TEMPLATES = [
  {
    id: 'uk-council',
    label: 'UK Local Authority / Council Referral',
    kicker: 'UK LOCAL AUTHORITY & EDUCATION PARTNERSHIPS',
    subject: 'Partnership Proposal: Curriculum-Aligned Online Tuition & Safeguarding Provision — Beacon Bridge Academics',
    headline: 'Structured Online Tuition Provision for Local Authority Referred Learners',
    subheadline: 'Enhanced DBS-checked UK educators, live interactive virtual classrooms, and transparent attendance & progress reporting.',
    body: `Dear Admissions & Commissioning Team,

We write to formally introduce **Beacon Bridge Academics Ltd** as a dedicated UK online tuition provider supporting Local Authorities, Virtual Schools, and Alternative Provision teams with structured academic support for pupils across Key Stage 2, Key Stage 3, GCSE, and A-Level.

## Our Academic & Safeguarding Provision
- **Full UK Exam Board Alignment:** Lessons tailored directly to AQA, Pearson Edexcel, OCR, and WJEC/Eduqas specifications.
- **KCSIE & Enhanced DBS Compliance:** Every tutor completes Enhanced DBS checks, Barred List verification, identity validation, and ongoing lesson quality monitoring.
- **Verified Attendance & 0–100% Progress Tracking:** Dedicated oversight portal providing real-time session attendance (Present/Absent), completed live hours, and structured academic reporting for parents, carers, and caseworkers.
- **Flexible Provision:** Both structured monthly bundles and targeted 1-on-1 pay-as-you-go hourly tuition available.

> We would welcome the opportunity to join your approved tuition provider framework or arrange a brief 15-minute introductory call with your commissioning lead.

Please find our institutional overview and compliance documentation enclosed for your review.`
  },
  {
    id: 'virtual-school',
    label: 'Virtual School / Looked-After Children',
    kicker: 'VIRTUAL SCHOOL & PEP TUITION SUPPORT',
    subject: 'Online 1-to-1 Tuition Support for Personal Education Plans (PEP) — Beacon Bridge Academics',
    headline: 'Personalised Online Tuition Aligned with Virtual School PEP Targets',
    subheadline: 'Consistent, trauma-informed academic continuity with weekly attendance verification and recorded revision access.',
    body: `Dear Virtual School Head & Education Advisors,

**Beacon Bridge Academics Ltd** provides structured, safeguarding-first online tutoring designed to help Looked-After Children and young people in transition maintain uninterrupted academic progress across UK National Curriculum milestones.

## How We Support Virtual School Teams
1. **Individualised Diagnostic Onboarding:** Every learner begins with a supportive curriculum assessment to identify priority gaps in Maths, English, and Sciences.
2. **Dedicated Tutor Continuity:** Learners work with a consistent, Enhanced DBS-checked specialist tutor inside our secure browser-based virtual classroom.
3. **Clear PEP Evidence & Attendance Logs:** Real-time class-by-class attendance records, completed tuition hours, and measurable 0–100% attendance-scaled progress tracking ready for PEP review meetings.

We would be pleased to discuss referral pathways and Pupil Premium Plus invoicing arrangements at your convenience.`
  },
  {
    id: 'safeguarding-confirmation',
    label: 'Safeguarding & Compliance Pack',
    kicker: 'SAFEGUARDING, DBS & COMPLIANCE CONFIRMATION',
    subject: 'Official Safeguarding, Enhanced DBS & UK GDPR Compliance Documentation — Beacon Bridge Academics',
    headline: 'Institutional Safeguarding & Compliance Confirmation',
    subheadline: 'Submitted in support of pupil referral onboarding and statutory due diligence.',
    body: `Dear Safeguarding & Compliance Officer,

Further to our correspondence, please find enclosed the requested safeguarding, Enhanced DBS vetting, and UK GDPR compliance documentation for **Beacon Bridge Academics Ltd**.

## Key Compliance Assurances
- **UK DfE KCSIE Alignment:** All teaching staff undergo Enhanced DBS vetting, identity checks, reference verification, and annual safeguarding training.
- **Secure Virtual Classroom Controls:** All live lessons occur inside authenticated, encrypted classrooms with full session audit logging.
- **Data Protection:** All pupil and guardian records are processed strictly under UK GDPR and the Data Protection Act 2018.

Should your compliance team require any additional declarations, policy documents, or verification details, please reply directly to **admin@beaconbridgeacademics.co.uk**.`
  },
  {
    id: 'blank',
    label: 'Blank Official Letterhead',
    kicker: 'OFFICIAL INSTITUTIONAL CORRESPONDENCE',
    subject: '',
    headline: '',
    subheadline: '',
    body: `Dear Sir / Madam,

`
  }
];

const getApiOrigin = () => {
  const base = api.defaults.baseURL || '';
  if (/^https?:\/\//i.test(base)) {
    return base.replace(/\/api\/?$/, '');
  }
  return '';
};

const resolvePreviewSrc = (url) => {
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  if (url.startsWith('/uploads/')) {
    const origin = getApiOrigin();
    return origin ? `${origin}${url}` : url;
  }
  return url;
};

const formatFileSize = (bytes = 0) => {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
};

const generateOfficialRef = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.floor(100 + Math.random() * 900);
  return `BBA/OFF/${y}${m}${d}-${rand}`;
};

export const AdminOfficialEmail = () => {
  const bodyRef = useRef(null);
  const attachmentInputRef = useRef(null);
  const inlineImageInputRef = useRef(null);
  const inlineCursorRef = useRef({ start: 0, end: 0 });

  const [activeTab, setActiveTab] = useState('compose'); // 'compose' | 'history'
  const [composeView, setComposeView] = useState('split'); // 'write' | 'preview' | 'split'

  const [deliveryStatus, setDeliveryStatus] = useState(null);
  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Composer State
  const [senderDisplayName, setSenderDisplayName] = useState('Beacon Bridge Academics Administration');
  const [recipientList, setRecipientList] = useState([]);
  const [recipientInput, setRecipientInput] = useState('');
  const [ccEmails, setCcEmails] = useState('');
  const [bccEmails, setBccEmails] = useState('');
  const [showCcBcc, setShowCcBcc] = useState(false);
  const [recipientOrganisation, setRecipientOrganisation] = useState('');
  const [referenceNumber, setReferenceNumber] = useState(() => generateOfficialRef());
  const [subject, setSubject] = useState('');
  const [kicker, setKicker] = useState('OFFICIAL INSTITUTIONAL CORRESPONDENCE');
  const [headline, setHeadline] = useState('');
  const [subheadline, setSubheadline] = useState('');
  const [body, setBody] = useState('');
  const [ctaLabel, setCtaLabel] = useState('');
  const [ctaUrl, setCtaUrl] = useState('');
  const [showCtaSection, setShowCtaSection] = useState(false);

  // Footer ("Who We Are") & Signatory State
  const [footer, setFooter] = useState(DEFAULT_FOOTER);
  const [footerExpanded, setFooterExpanded] = useState(true);

  // Attachments State
  const [attachments, setAttachments] = useState([]);
  const [uploadingFiles, setUploadingFiles] = useState(false);

  // Inline Image Inserter Modal State (Insert Image Anywhere)
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [inlineImgUrl, setInlineImgUrl] = useState('');
  const [inlineImgCaption, setInlineImgCaption] = useState('');
  const [inlineImgSize, setInlineImgSize] = useState('full'); // 'full' | 'medium' | 'compact'
  const [uploadingInlineImg, setUploadingInlineImg] = useState(false);

  // Live Preview State
  const [previewHtml, setPreviewHtml] = useState('');
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [sending, setSending] = useState(false);

  // Sent Email Inspection Modal
  const [viewingEmail, setViewingEmail] = useState(null);

  const loadStatusAndHistory = useCallback(async () => {
    try {
      setLoadingHistory(true);
      const [statusRes, histRes] = await Promise.all([
        api.get('/emails/official/status'),
        api.get('/emails/official/history')
      ]);
      if (statusRes.data?.success) {
        setDeliveryStatus(statusRes.data.status);
        if (statusRes.data.defaultFooter) {
          setFooter((prev) => ({ ...statusRes.data.defaultFooter, ...prev }));
        }
      }
      if (histRes.data?.success) {
        setHistory(histRes.data.emails || []);
      }
    } catch (err) {
      console.error('Failed to load official email desk data:', err);
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    loadStatusAndHistory();
  }, [loadStatusAndHistory]);

  // Debounced live exact HTML email preview from backend compiler
  const refreshPreview = useCallback(async () => {
    try {
      setLoadingPreview(true);
      const res = await api.post('/emails/official/preview', {
        kicker,
        headline: headline || subject || 'Official Communication from Beacon Bridge Academics',
        subheadline,
        referenceNumber,
        recipientOrganisation,
        body,
        ctaLabel: showCtaSection ? ctaLabel : '',
        ctaUrl: showCtaSection ? ctaUrl : '',
        attachments,
        footer
      });
      if (res.data?.success) {
        setPreviewHtml(res.data.html || '');
      }
    } catch (err) {
      console.warn('Preview render warning:', err.message);
    } finally {
      setLoadingPreview(false);
    }
  }, [
    kicker,
    headline,
    subject,
    subheadline,
    referenceNumber,
    recipientOrganisation,
    body,
    showCtaSection,
    ctaLabel,
    ctaUrl,
    attachments,
    footer
  ]);

  useEffect(() => {
    if (activeTab !== 'compose') return;
    const timer = setTimeout(() => {
      refreshPreview();
    }, 350);
    return () => clearTimeout(timer);
  }, [activeTab, refreshPreview]);

  // Apply official letterhead preset
  const applyTemplate = (tpl) => {
    setKicker(tpl.kicker);
    setSubject(tpl.subject);
    setHeadline(tpl.headline);
    setSubheadline(tpl.subheadline);
    setBody(tpl.body);
  };

  // Cursor-aware text insertion helper
  const insertAtCursor = (prefix, suffix = '', placeholder = '') => {
    const el = bodyRef.current;
    if (!el) {
      setBody((prev) => `${prev}${prefix}${placeholder}${suffix}`);
      return;
    }
    const start = el.selectionStart ?? body.length;
    const end = el.selectionEnd ?? body.length;
    const selected = body.slice(start, end) || placeholder;
    const next = `${body.slice(0, start)}${prefix}${selected}${suffix}${body.slice(end)}`;
    setBody(next);
    requestAnimationFrame(() => {
      el.focus();
      const cursorPos = start + prefix.length + selected.length + suffix.length;
      el.setSelectionRange(cursorPos, cursorPos);
    });
  };

  const openInsertImageModal = () => {
    const el = bodyRef.current;
    inlineCursorRef.current = {
      start: el ? el.selectionStart ?? body.length : body.length,
      end: el ? el.selectionEnd ?? body.length : body.length
    };
    setInlineImgUrl('');
    setInlineImgCaption('');
    setInlineImgSize('full');
    setImageModalOpen(true);
  };

  // Combine added recipient chips + any email currently typed in the To input box
  const getCombinedRecipients = useCallback(() => {
    const typed = recipientInput
      .split(/[;,\s]+/)
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const merged = [...recipientList];
    for (const addr of typed) {
      if (!merged.includes(addr)) merged.push(addr);
    }
    return merged;
  }, [recipientList, recipientInput]);

  const handleAddRecipient = (rawOverride = null) => {
    const source = rawOverride !== null ? rawOverride : recipientInput;
    const parts = String(source || '')
      .split(/[;,\s]+/)
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    if (parts.length === 0) return;

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const invalid = parts.filter((p) => !emailPattern.test(p));
    if (invalid.length > 0) {
      showError('Invalid Email Address', `Please enter a valid email address: ${invalid.join(', ')}`);
      return;
    }

    setRecipientList((prev) => {
      const next = [...prev];
      for (const addr of parts) {
        if (!next.includes(addr)) next.push(addr);
      }
      return next;
    });
    setRecipientInput('');
  };

  const removeRecipient = (addrToRemove) => {
    setRecipientList((prev) => prev.filter((a) => a !== addrToRemove));
  };

  const handleUploadInlineImage = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showError('Image Required', 'Please select a valid image file (PNG, JPG, WEBP, or GIF).');
      return;
    }
    try {
      setUploadingInlineImg(true);
      const fd = new FormData();
      fd.append('file', file);
      const res = await api.post('/upload?purpose=attachment', fd);
      if (res.data?.success && res.data.url) {
        setInlineImgUrl(res.data.url);
        if (!inlineImgCaption) {
          setInlineImgCaption(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
        }
      } else {
        showError('Upload Failed', res.data?.message || 'Could not upload image.');
      }
    } catch (err) {
      showError('Upload Failed', err.response?.data?.message || err.message || 'Image upload failed.');
    } finally {
      setUploadingInlineImg(false);
      if (inlineImageInputRef.current) inlineImageInputRef.current.value = '';
    }
  };

  const confirmInsertInlineImage = () => {
    const cleanUrl = inlineImgUrl.trim();
    if (!cleanUrl) {
      showError('No Image Selected', 'Upload an image or paste a valid https:// image URL first.');
      return;
    }
    const cleanCaption = inlineImgCaption.trim().replace(/[\[\]]/g, '');
    const sizeSuffix = inlineImgSize && inlineImgSize !== 'full' ? `|${inlineImgSize}` : '';
    const token = `\n\n![${cleanCaption}](${cleanUrl}${sizeSuffix})\n\n`;

    const { start, end } = inlineCursorRef.current;
    setBody((prev) => {
      const safeStart = Math.min(start, prev.length);
      const safeEnd = Math.min(end, prev.length);
      return `${prev.slice(0, safeStart)}${token}${prev.slice(safeEnd)}`;
    });

    setImageModalOpen(false);
    setInlineImgUrl('');
    setInlineImgCaption('');
  };

  // Multi-file Attachment Upload
  const handleAttachFiles = async (e) => {
    const picked = Array.from(e.target.files || []);
    if (picked.length === 0) return;

    if (attachments.length + picked.length > 10) {
      showError('Attachment Limit', 'You can attach up to 10 files per official email.');
      return;
    }

    const currentTotal = attachments.reduce((s, a) => s + (Number(a.size) || 0), 0);
    const incomingTotal = picked.reduce((s, f) => s + (Number(f.size) || 0), 0);
    if (currentTotal + incomingTotal > MAX_ATTACHMENT_BYTES) {
      showError(
        '20 MB Limit Exceeded',
        `Total attachments cannot exceed ${MAX_ATTACHMENT_MB} MB so UK government & corporate mail servers accept the message cleanly.`
      );
      return;
    }

    try {
      setUploadingFiles(true);
      const uploadedList = [];
      for (const file of picked) {
        const fd = new FormData();
        fd.append('file', file);
        const res = await api.post('/upload?purpose=attachment', fd);
        if (res.data?.success && res.data.url) {
          uploadedList.push({
            url: res.data.url,
            filename: res.data.filename,
            originalName: res.data.originalName || file.name,
            mimetype: res.data.mimetype || file.type,
            size: res.data.size || file.size
          });
        }
      }
      setAttachments((prev) => [...prev, ...uploadedList]);
    } catch (err) {
      showError('File Upload Error', err.response?.data?.message || err.message || 'Could not upload file.');
    } finally {
      setUploadingFiles(false);
      if (attachmentInputRef.current) attachmentInputRef.current.value = '';
    }
  };

  const removeAttachment = (idx) => {
    setAttachments((prev) => prev.filter((_, i) => i !== idx));
  };

  const totalAttachmentBytes = attachments.reduce((s, a) => s + (Number(a.size) || 0), 0);
  const attachmentUsagePct = Math.min(100, Math.round((totalAttachmentBytes / MAX_ATTACHMENT_BYTES) * 100));

  const handleSendOfficialEmail = async (e) => {
    e.preventDefault();

    const finalRecipients = getCombinedRecipients();
    if (finalRecipients.length === 0) {
      showError('Recipient Required', 'Please add at least one recipient email address (e.g. admissions@council.gov.uk).');
      return;
    }
    if (!subject.trim()) {
      showError('Subject Required', 'Please enter a clear email subject line.');
      return;
    }
    if (!body.trim()) {
      showError('Body Required', 'Please write your official correspondence before sending.');
      return;
    }

    const fromAddr = deliveryStatus?.official_from_address || 'admin@beaconbridgeacademics.co.uk';
    const confirmed = await showConfirm(
      'Dispatch Official Institutional Email?',
      `From: ${senderDisplayName} <${fromAddr}>\nTo: ${finalRecipients.join(', ')}${ccEmails.trim() ? `\nCC: ${ccEmails.trim()}` : ''}\nSubject: ${subject.trim()}\nAttachments: ${attachments.length} file(s)`,
      'Yes, Send Official Email'
    );
    if (!confirmed) return;

    try {
      setSending(true);
      const res = await api.post('/emails/official/send', {
        to: finalRecipients,
        cc: showCcBcc ? ccEmails : '',
        bcc: showCcBcc ? bccEmails : '',
        senderDisplayName,
        subject,
        kicker,
        headline: headline || subject,
        subheadline,
        referenceNumber,
        recipientOrganisation,
        body,
        ctaLabel: showCtaSection ? ctaLabel : '',
        ctaUrl: showCtaSection ? ctaUrl : '',
        attachments,
        footer
      });

      if (res.data?.success) {
        await showSuccess('Official Email Dispatched', res.data.message);
        if (res.data.email) {
          setHistory((prev) => [res.data.email, ...prev]);
        } else {
          loadStatusAndHistory();
        }
        // Reset recipient/content cleanly while preserving signatory & institutional footer
        setRecipientList([]);
        setRecipientInput('');
        setCcEmails('');
        setBccEmails('');
        setRecipientOrganisation('');
        setReferenceNumber(generateOfficialRef());
        setSubject('');
        setHeadline('');
        setSubheadline('');
        setBody('');
        setAttachments([]);
        setCtaLabel('');
        setCtaUrl('');
        setShowCtaSection(false);
      } else {
        showError('Delivery Failed', res.data?.message || 'Could not send official email.');
      }
    } catch (err) {
      showError(
        'Official Email Error',
        err.response?.data?.message || err.message || 'Failed to dispatch email.'
      );
    } finally {
      setSending(false);
    }
  };

  const reuseSentEmailAsTemplate = (record) => {
    setKicker(record.kicker || 'OFFICIAL INSTITUTIONAL CORRESPONDENCE');
    setSubject(record.subject || '');
    setHeadline(record.headline || '');
    setSubheadline(record.subheadline || '');
    setBody(record.body || '');
    setCtaLabel(record.cta_label || '');
    setCtaUrl(record.cta_url || '');
    setShowCtaSection(Boolean(record.cta_label && record.cta_url));
    if (record.footer && typeof record.footer === 'object') {
      setFooter({ ...DEFAULT_FOOTER, ...record.footer });
    }
    setReferenceNumber(generateOfficialRef());
    setAttachments([]);
    setViewingEmail(null);
    setActiveTab('compose');
  };

  const handleDeleteHistory = async (id) => {
    const ok = await showConfirm(
      'Delete Sent Record?',
      'This removes the record from the admin history log only (it cannot unsend an already delivered email).',
      'Delete Record'
    );
    if (!ok) return;
    try {
      await api.delete(`/emails/official/${id}`);
      setHistory((prev) => prev.filter((item) => item.id !== id));
      if (viewingEmail?.id === id) setViewingEmail(null);
    } catch (err) {
      showError('Delete Failed', err.response?.data?.message || 'Could not delete record.');
    }
  };

  const officialFromAddress = deliveryStatus?.official_from_address || 'admin@beaconbridgeacademics.co.uk';

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="p-6 sm:p-7 rounded-3xl bg-gradient-to-r from-[#001f3f] via-[#050167] to-slate-900 text-white shadow-xl border border-indigo-900/40">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#40ffa7]/15 border border-[#40ffa7]/35 text-[#40ffa7] text-xs font-bold">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Official UK Institutional Mailroom</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Official Email Desk
            </h1>
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
              Send formal letterhead emails to UK Government departments (<code>.gov.uk</code>), Local Authorities, Virtual Schools, and official partners — with headlines, inline images placed anywhere, file attachments, and your institutional &ldquo;Who We Are&rdquo; footer, dispatched directly from{' '}
              <strong className="text-[#40ffa7]">{officialFromAddress}</strong>.
            </p>
          </div>

          <div className="flex flex-col items-start lg:items-end gap-2.5 shrink-0">
            <div
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border ${
                deliveryStatus?.live_delivery_ready
                  ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                  : 'bg-amber-500/20 border-amber-400/40 text-amber-200'
              }`}
            >
              {deliveryStatus?.live_delivery_ready ? (
                <CheckCircle2 className="w-4 h-4 text-[#40ffa7] shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-300 shrink-0" />
              )}
              <span>
                {deliveryStatus?.live_delivery_ready
                  ? `Live Sender Ready (${deliveryStatus.provider.toUpperCase()})`
                  : 'Preview Mode (Configure Email Provider)'}
              </span>
            </div>

            <div className="flex items-center gap-2 bg-white/10 p-1 rounded-xl border border-white/15">
              <button
                type="button"
                onClick={() => setActiveTab('compose')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeTab === 'compose'
                    ? 'bg-[#40ffa7] text-[#001f3f] shadow-sm'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Compose Email</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('history');
                  loadStatusAndHistory();
                }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeTab === 'history'
                    ? 'bg-[#40ffa7] text-[#001f3f] shadow-sm'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Sent History ({history.length})</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* TAB 1: COMPOSE OFFICIAL EMAIL                                     */}
      {/* ================================================================= */}
      {activeTab === 'compose' && (
        <div className="space-y-5">
          {/* Quick Official Templates & View Switcher */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5 mr-1">
                <Sparkles className="w-3.5 h-3.5 text-[#050167]" />
                Official Presets:
              </span>
              {OFFICIAL_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => applyTemplate(tpl)}
                  className="px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-[#f0faff] hover:border-[#050167]/40 hover:text-[#050167] border border-slate-200 text-xs font-semibold text-slate-700 transition-all cursor-pointer"
                >
                  {tpl.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl self-start xl:self-auto shrink-0">
              {[
                { key: 'write', label: 'Editor Only', icon: Edit3 },
                { key: 'split', label: 'Split View', icon: Mail },
                { key: 'preview', label: 'Full Preview', icon: Eye }
              ].map((mode) => {
                const Icon = mode.icon;
                return (
                  <button
                    key={mode.key}
                    type="button"
                    onClick={() => setComposeView(mode.key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                      composeView === mode.key
                        ? 'bg-[#050167] text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{mode.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Main Workspace Grid */}
          <div
            className={`grid gap-6 ${
              composeView === 'split' ? 'grid-cols-1 xl:grid-cols-12' : 'grid-cols-1'
            }`}
          >
            {/* LEFT: COMPOSER FORM */}
            {composeView !== 'preview' && (
              <form
                onSubmit={handleSendOfficialEmail}
                className={`${composeView === 'split' ? 'xl:col-span-7' : ''} space-y-5`}
              >
                {/* Card 1: Official Sender & Recipients */}
                <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 shadow-sm space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                      <Mail className="w-4 h-4 text-[#050167]" />
                      <span>1. Official Sender &amp; Recipients</span>
                    </h2>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                      From: {officialFromAddress}
                    </span>
                  </div>

                  {/* Locked Official From Identity */}
                  <div className="p-3.5 rounded-2xl bg-[#f0faff] border border-[#050167]/15 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-[#050167] uppercase tracking-wider mb-1">
                        Sender Display Name
                      </label>
                      <input
                        type="text"
                        value={senderDisplayName}
                        onChange={(e) => setSenderDisplayName(e.target.value)}
                        placeholder="Beacon Bridge Academics Administration"
                        className="w-full px-3 py-2 rounded-xl border border-[#050167]/20 bg-white text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-[#050167]/30 outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#050167] uppercase tracking-wider mb-1">
                        Verified Sending &amp; Reply-To Address
                      </label>
                      <input
                        type="text"
                        readOnly
                        value={officialFromAddress}
                        className="w-full px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50/70 text-xs font-extrabold text-emerald-900 cursor-not-allowed"
                      />
                    </div>
                  </div>

                  {/* To Recipients — Clear Interactive Add-Email Box */}
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-extrabold text-slate-900">
                        Send To (Recipient Email Address) *
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowCcBcc((v) => !v)}
                        className="text-[11px] font-bold text-[#050167] hover:underline cursor-pointer"
                      >
                        {showCcBcc ? 'Hide CC / BCC' : '+ Add CC / BCC'}
                      </button>
                    </div>

                    {recipientList.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {recipientList.map((addr) => (
                          <span
                            key={addr}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#050167] text-white text-xs font-bold shadow-xs"
                          >
                            <span>{addr}</span>
                            <button
                              type="button"
                              onClick={() => removeRecipient(addr)}
                              title={`Remove ${addr}`}
                              className="p-0.5 rounded-full hover:bg-white/20 text-[#40ffa7] cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        inputMode="email"
                        value={recipientInput}
                        onChange={(e) => setRecipientInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ',') {
                            e.preventDefault();
                            handleAddRecipient();
                          }
                        }}
                        placeholder="Type recipient email (e.g. commissioning@council.gov.uk)"
                        className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-medium focus:ring-2 focus:ring-[#050167]/30 focus:border-[#050167] outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddRecipient()}
                        className="px-4 py-2.5 rounded-xl bg-[#050167] hover:bg-[#001f3f] text-white text-xs font-bold whitespace-nowrap shadow-sm cursor-pointer transition-colors"
                      >
                        + Add Recipient
                      </button>
                    </div>

                    <p className="text-[11px] text-slate-500">
                      Type an email address and click <strong>+ Add Recipient</strong> (or press Enter) to add one or multiple recipients. Supports all official domains: <code>.gov.uk</code>, <code>.sch.uk</code>, <code>.ac.uk</code>, <code>.org.uk</code>, <code>.co.uk</code>, <code>.com</code>.
                    </p>
                  </div>

                  {showCcBcc && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">CC (Optional)</label>
                        <input
                          type="text"
                          value={ccEmails}
                          onChange={(e) => setCcEmails(e.target.value)}
                          placeholder="e.g. headteacher@school.sch.uk"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-[#050167]/30 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">BCC (Optional)</label>
                        <input
                          type="text"
                          value={bccEmails}
                          onChange={(e) => setBccEmails(e.target.value)}
                          placeholder="e.g. director@beaconbridgeacademics.co.uk"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-[#050167]/30 outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {/* Recipient Organisation & Ref */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Recipient Department / Organisation (Optional)
                      </label>
                      <input
                        type="text"
                        value={recipientOrganisation}
                        onChange={(e) => setRecipientOrganisation(e.target.value)}
                        placeholder="e.g. Department for Education / County Virtual School"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-[#050167]/30 outline-none"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-bold text-slate-700">Official Reference No.</label>
                        <button
                          type="button"
                          onClick={() => setReferenceNumber(generateOfficialRef())}
                          className="text-[10px] font-bold text-[#050167] hover:underline cursor-pointer"
                        >
                          Generate Ref
                        </button>
                      </div>
                      <input
                        type="text"
                        value={referenceNumber}
                        onChange={(e) => setReferenceNumber(e.target.value)}
                        placeholder="e.g. BBA/GOV/2026/001"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono focus:ring-2 focus:ring-[#050167]/30 outline-none"
                      />
                    </div>
                  </div>

                  {/* Subject Line */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Email Subject Line *</label>
                    <input
                      type="text"
                      required
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="Clear formal email subject shown in the recipient's inbox"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-900 focus:ring-2 focus:ring-[#050167]/30 focus:border-[#050167] outline-none"
                    />
                  </div>
                </div>

                {/* Card 2: Official Letterhead & Headline Space */}
                <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 shadow-sm space-y-4">
                  <div className="pb-3 border-b border-slate-100">
                    <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-[#050167]" />
                      <span>2. Official Letterhead &amp; Headline Space</span>
                    </h2>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Appears prominently at the top of the official Beacon Bridge Academics letterhead banner.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Top Department Label / Kicker
                    </label>
                    <input
                      type="text"
                      value={kicker}
                      onChange={(e) => setKicker(e.target.value)}
                      placeholder="OFFICIAL INSTITUTIONAL CORRESPONDENCE"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-bold uppercase tracking-wider text-[#050167] focus:ring-2 focus:ring-[#050167]/30 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Main Headline / Banner Title *
                    </label>
                    <input
                      type="text"
                      value={headline}
                      onChange={(e) => setHeadline(e.target.value)}
                      placeholder="e.g. Official Tuition Partnership Proposal for Local Authority Learners"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-extrabold text-slate-900 focus:ring-2 focus:ring-[#050167]/30 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Subheadline / Key Summary Line (Optional)
                    </label>
                    <input
                      type="text"
                      value={subheadline}
                      onChange={(e) => setSubheadline(e.target.value)}
                      placeholder="Short one-line context shown directly underneath the headline"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs text-slate-700 focus:ring-2 focus:ring-[#050167]/30 outline-none"
                    />
                  </div>
                </div>

                {/* Card 3: Email Body & Insert Image Anywhere */}
                <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 shadow-sm space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <div>
                      <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                        <FileText className="w-4 h-4 text-[#050167]" />
                        <span>3. Official Letter Body &amp; Inline Images</span>
                      </h2>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Place your cursor anywhere in the message and click <strong>Insert Image Here</strong> to embed images directly inside the email body.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={openInsertImageModal}
                      className="px-3.5 py-2 rounded-xl bg-[#050167] hover:bg-[#001f3f] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all self-start sm:self-auto cursor-pointer"
                    >
                      <ImageIcon className="w-3.5 h-3.5 text-[#40ffa7]" />
                      <span>Insert Image Here</span>
                    </button>
                  </div>

                  {/* Formatting Toolbar */}
                  <div className="flex flex-wrap items-center gap-1.5 p-2 rounded-2xl bg-slate-50 border border-slate-200/80">
                    {[
                      { icon: Heading2, title: 'Section Heading (H2)', action: () => insertAtCursor('\n## ', '\n', 'Section Heading') },
                      { icon: Heading3, title: 'Subheading (H3)', action: () => insertAtCursor('\n### ', '\n', 'Subheading') },
                      { icon: Bold, title: 'Bold Text', action: () => insertAtCursor('**', '**', 'bold text') },
                      { icon: Italic, title: 'Italic Text', action: () => insertAtCursor('*', '*', 'italic text') },
                      { icon: List, title: 'Bullet List Item', action: () => insertAtCursor('\n- ', '', 'Key point') },
                      { icon: ListOrdered, title: 'Numbered List Item', action: () => insertAtCursor('\n1. ', '', 'Step item') },
                      { icon: Quote, title: 'Highlighted Official Callout Box', action: () => insertAtCursor('\n> ', '\n', 'Important highlight or summary statement') },
                      { icon: Link2, title: 'Insert Website Link', action: () => insertAtCursor('[', '](https://www.beaconbridgeacademics.co.uk)', 'Visit Our Portal') },
                      { icon: Minus, title: 'Horizontal Divider Line', action: () => insertAtCursor('\n---\n', '') }
                    ].map((tool, i) => {
                      const Icon = tool.icon;
                      return (
                        <button
                          key={i}
                          type="button"
                          title={tool.title}
                          onClick={tool.action}
                          className="p-2 rounded-lg text-slate-600 hover:text-[#050167] hover:bg-white border border-transparent hover:border-slate-200 transition-all cursor-pointer"
                        >
                          <Icon className="w-4 h-4" />
                        </button>
                      );
                    })}
                    <div className="h-5 w-px bg-slate-300 mx-1" />
                    <button
                      type="button"
                      onClick={openInsertImageModal}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <ImageIcon className="w-3.5 h-3.5 text-emerald-700" />
                      <span>Add Image at Cursor</span>
                    </button>
                  </div>

                  <textarea
                    ref={bodyRef}
                    rows={14}
                    required
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    placeholder={`Dear Sir / Madam,\n\nWrite your official message here...\n\nClick "Insert Image Here" at any line to place an embedded photo, flyer, accreditation badge, or diagram directly in the email body.`}
                    className="w-full px-4 py-3.5 rounded-2xl border border-slate-300 text-xs sm:text-sm leading-relaxed text-slate-800 font-normal focus:ring-2 focus:ring-[#050167]/30 focus:border-[#050167] outline-none resize-y"
                  />

                  {/* Optional Action Button */}
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setShowCtaSection((v) => !v)}
                      className="text-xs font-bold text-[#050167] hover:underline flex items-center gap-1.5 cursor-pointer"
                    >
                      {showCtaSection ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      <span>{showCtaSection ? 'Remove Optional Action Button' : '+ Add Optional Call-to-Action Button (e.g. Book Meeting / View Policy)'}</span>
                    </button>

                    {showCtaSection && (
                      <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">Button Label</label>
                          <input
                            type="text"
                            value={ctaLabel}
                            onChange={(e) => setCtaLabel(e.target.value)}
                            placeholder="e.g. View Safeguarding & KCSIE Policy"
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">Button Link (https://...)</label>
                          <input
                            type="url"
                            value={ctaUrl}
                            onChange={(e) => setCtaUrl(e.target.value)}
                            placeholder="https://www.beaconbridgeacademics.co.uk/security"
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs outline-none"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Card 4: Official File Attachments */}
                <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 shadow-sm space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <div>
                      <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                        <Paperclip className="w-4 h-4 text-[#050167]" />
                        <span>4. Attach Official Files &amp; Documents</span>
                      </h2>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Attach PDFs, Word docs, Excel sheets, PowerPoint decks, certificates, or images (up to 10 files / {MAX_ATTACHMENT_MB} MB total).
                      </p>
                    </div>
                    <span className="text-[11px] font-bold text-slate-500 shrink-0">
                      {formatFileSize(totalAttachmentBytes)} / {MAX_ATTACHMENT_MB} MB
                    </span>
                  </div>

                  <input
                    ref={attachmentInputRef}
                    type="file"
                    multiple
                    accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt,.png,.jpg,.jpeg,.webp,.gif"
                    onChange={handleAttachFiles}
                    className="hidden"
                  />

                  <div
                    onClick={() => !uploadingFiles && attachmentInputRef.current?.click()}
                    className="border-2 border-dashed border-[#050167]/25 hover:border-[#050167] bg-[#f0faff]/40 hover:bg-[#f0faff] rounded-2xl p-5 text-center cursor-pointer transition-all"
                  >
                    <UploadCloud className={`w-7 h-7 mx-auto mb-2 ${uploadingFiles ? 'text-[#050167] animate-bounce' : 'text-[#050167]/70'}`} />
                    <p className="text-xs font-bold text-slate-800">
                      {uploadingFiles ? 'Uploading official attachment(s)...' : 'Click to attach PDF, Word, Excel, PowerPoint, or image files'}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Attached files are delivered as real email attachments and listed under &ldquo;Enclosed Official Documents&rdquo;
                    </p>
                  </div>

                  {attachments.length > 0 && (
                    <div className="space-y-2">
                      <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${attachmentUsagePct > 85 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                          style={{ width: `${attachmentUsagePct}%` }}
                        />
                      </div>
                      <div className="space-y-2">
                        {attachments.map((att, idx) => (
                          <div
                            key={`${att.filename}-${idx}`}
                            className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/80"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-8 h-8 rounded-lg bg-[#050167]/10 text-[#050167] flex items-center justify-center shrink-0">
                                {/sheet|excel|csv/i.test(att.mimetype || att.originalName) ? (
                                  <FileSpreadsheet className="w-4 h-4" />
                                ) : (
                                  <FileCheck className="w-4 h-4" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-slate-800 truncate">{att.originalName}</p>
                                <p className="text-[10px] text-slate-500">{formatFileSize(att.size)}</p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeAttachment(idx)}
                              title="Remove attachment"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Card 5: Official Institutional Footer ("Who We Are") & Signatory */}
                <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 shadow-sm space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <div>
                      <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-[#050167]" />
                        <span>5. Official Signature &amp; Institutional Footer (&ldquo;Who We Are&rdquo;)</span>
                      </h2>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Introduces Beacon Bridge Academics, UK registered office, safeguarding credentials, and legal notice at the bottom of every email.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setFooter(DEFAULT_FOOTER)}
                        title="Reset footer to institutional default"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-[#050167] hover:bg-slate-100 cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setFooterExpanded((v) => !v)}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 flex items-center gap-1 cursor-pointer"
                      >
                        {footerExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        <span>{footerExpanded ? 'Collapse' : 'Edit Footer'}</span>
                      </button>
                    </div>
                  </div>

                  {footerExpanded && (
                    <div className="space-y-3.5">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">Formal Sign-Off</label>
                          <input
                            type="text"
                            value={footer.signOff}
                            onChange={(e) => setFooter((p) => ({ ...p, signOff: e.target.value }))}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">Signatory Name</label>
                          <input
                            type="text"
                            value={footer.signatoryName}
                            onChange={(e) => setFooter((p) => ({ ...p, signatoryName: e.target.value }))}
                            placeholder="e.g. Mr. Gideon Babs"
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">Role / Job Title</label>
                          <input
                            type="text"
                            value={footer.signatoryTitle}
                            onChange={(e) => setFooter((p) => ({ ...p, signatoryTitle: e.target.value }))}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Organisation Name
                        </label>
                        <input
                          type="text"
                          value={footer.organizationName}
                          onChange={(e) => setFooter((p) => ({ ...p, organizationName: e.target.value }))}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Who We Are (Institutional Profile in Footer)
                        </label>
                        <textarea
                          rows={3}
                          value={footer.aboutUs}
                          onChange={(e) => setFooter((p) => ({ ...p, aboutUs: e.target.value }))}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs leading-relaxed outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">Registered UK Address</label>
                          <input
                            type="text"
                            value={footer.address}
                            onChange={(e) => setFooter((p) => ({ ...p, address: e.target.value }))}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">Official Telephone</label>
                          <input
                            type="text"
                            value={footer.phone}
                            onChange={(e) => setFooter((p) => ({ ...p, phone: e.target.value }))}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Confidentiality &amp; UK GDPR Legal Notice
                        </label>
                        <textarea
                          rows={2}
                          value={footer.legalNotice}
                          onChange={(e) => setFooter((p) => ({ ...p, legalNotice: e.target.value }))}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-[11px] text-slate-600 leading-relaxed outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Submit Bar */}
                <div className="bg-white rounded-3xl border-2 border-[#050167]/20 p-5 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="text-xs text-slate-600 space-y-0.5">
                    <div className="font-bold text-slate-900">
                      Dispatching from: <span className="text-[#050167]">{officialFromAddress}</span>
                    </div>
                    <div>
                      {attachments.length} attachment{attachments.length === 1 ? '' : 's'} &bull; Official letterhead &amp; footer automatically applied
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={sending || uploadingFiles}
                    className="px-6 py-3.5 rounded-2xl bg-[#050167] hover:bg-[#001f3f] disabled:opacity-50 text-white font-extrabold text-xs sm:text-sm shadow-lg shadow-[#050167]/25 flex items-center justify-center gap-2 transition-all cursor-pointer shrink-0"
                  >
                    <Send className="w-4 h-4 text-[#40ffa7]" />
                    <span>{sending ? 'Sending Official Email...' : `Send from ${officialFromAddress}`}</span>
                  </button>
                </div>
              </form>
            )}

            {/* RIGHT: LIVE EXACT INBOX PREVIEW */}
            {composeView !== 'write' && (
              <div className={`${composeView === 'split' ? 'xl:col-span-5' : ''} flex flex-col`}>
                <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden flex flex-col sticky top-4">
                  <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Eye className="w-4 h-4 text-[#050167]" />
                      <div>
                        <h3 className="text-xs font-extrabold text-slate-900">Live Official Email Preview</h3>
                        <p className="text-[10px] text-slate-500">Exact layout seen in Outlook, Gmail &amp; .gov.uk inboxes</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={refreshPreview}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-[#050167] hover:bg-slate-200/70 transition-colors cursor-pointer"
                      title="Refresh preview"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingPreview ? 'animate-spin' : ''}`} />
                    </button>
                  </div>

                  {/* Simulated Inbox Header Envelope */}
                  <div className="px-5 py-3 bg-white border-b border-slate-100 text-[11px] space-y-1 text-slate-600">
                    <div className="truncate">
                      <span className="font-bold text-slate-400 mr-1.5">From:</span>
                      <span className="font-bold text-[#050167]">{senderDisplayName} &lt;{officialFromAddress}&gt;</span>
                    </div>
                    <div className="truncate">
                      <span className="font-bold text-slate-400 mr-1.5">To:</span>
                      <span className="font-semibold text-slate-800">
                        {getCombinedRecipients().length > 0 ? getCombinedRecipients().join(', ') : '(Add recipient email address)'}
                      </span>
                    </div>
                    {showCcBcc && ccEmails && (
                      <div className="truncate">
                        <span className="font-bold text-slate-400 mr-1.5">CC:</span>
                        <span>{ccEmails}</span>
                      </div>
                    )}
                    <div className="truncate">
                      <span className="font-bold text-slate-400 mr-1.5">Subject:</span>
                      <span className="font-bold text-slate-900">{subject || '(No subject yet)'}</span>
                    </div>
                  </div>

                  {/* Sandboxed exact HTML rendering */}
                  <div className="bg-[#eef2f7] flex-1">
                    <iframe
                      title="Official Email Live Preview"
                      srcDoc={previewHtml}
                      sandbox="allow-same-origin"
                      className="w-full border-0"
                      style={{ minHeight: composeView === 'preview' ? '820px' : '740px' }}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: SENT OFFICIAL CORRESPONDENCE HISTORY                       */}
      {/* ================================================================= */}
      {activeTab === 'history' && (
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">Sent Official Correspondence Log</h2>
              <p className="text-xs text-slate-500">Permanent audit trail of official emails dispatched from {officialFromAddress}</p>
            </div>
            <button
              type="button"
              onClick={loadStatusAndHistory}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingHistory ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          {loadingHistory ? (
            <div className="p-12 text-center text-xs text-slate-400">Loading sent correspondence history...</div>
          ) : history.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <Mail className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="text-sm font-bold text-slate-800">No Official Emails Sent Yet</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Every formal email you send from the Official Email Desk is logged here with full preview, recipient list, and attachment records.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {history.map((item) => {
                const toArr = Array.isArray(item.to_emails) ? item.to_emails : [];
                const attArr = Array.isArray(item.attachments) ? item.attachments : [];
                return (
                  <div
                    key={item.id}
                    className="p-5 hover:bg-slate-50/70 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                            item.status === 'sent'
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                              : 'bg-amber-100 text-amber-800 border border-amber-200'
                          }`}
                        >
                          {item.status === 'sent' ? 'Sent' : 'Preview Mode'}
                        </span>
                        {item.reference_number && (
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-mono text-[10px] font-bold">
                            Ref: {item.reference_number}
                          </span>
                        )}
                        <span className="text-[11px] text-slate-400">
                          {new Date(item.created_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}
                        </span>
                      </div>

                      <h4 className="text-sm font-extrabold text-slate-900 truncate">{item.subject}</h4>
                      <p className="text-xs text-slate-600 truncate">
                        <strong>To:</strong> {toArr.join(', ')}
                        {item.recipient_organisation ? ` • ${item.recipient_organisation}` : ''}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 pt-0.5">
                        <span>From: <strong className="text-[#050167]">{item.from_address}</strong></span>
                        {attArr.length > 0 && (
                          <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                            <Paperclip className="w-3 h-3" /> {attArr.length} file{attArr.length === 1 ? '' : 's'}
                          </span>
                        )}
                        {item.inline_image_count > 0 && (
                          <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                            <ImageIcon className="w-3 h-3" /> {item.inline_image_count} inline image{item.inline_image_count === 1 ? '' : 's'}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setViewingEmail(item)}
                        className="px-3 py-1.5 rounded-xl bg-[#050167] hover:bg-[#001f3f] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#40ffa7]" />
                        <span>View Letter</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => reuseSentEmailAsTemplate(item)}
                        className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        title="Reuse this email content as a template"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Reuse</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteHistory(item.id)}
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Delete from history"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAL: INSERT IMAGE ANYWHERE IN EMAIL BODY                        */}
      {/* ================================================================= */}
      {imageModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-[#050167] text-[#40ffa7] flex items-center justify-center">
                  <ImageIcon className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">Insert Image into Email Body</h3>
                  <p className="text-[11px] text-slate-500">Placed at your exact cursor position &amp; embedded inline</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setImageModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <input
              ref={inlineImageInputRef}
              type="file"
              accept=".png,.jpg,.jpeg,.webp,.gif"
              onChange={handleUploadInlineImage}
              className="hidden"
            />

            <div
              onClick={() => !uploadingInlineImg && inlineImageInputRef.current?.click()}
              className="border-2 border-dashed border-[#050167]/25 hover:border-[#050167] bg-[#f0faff]/50 hover:bg-[#f0faff] rounded-2xl p-5 text-center cursor-pointer transition-all"
            >
              <UploadCloud className={`w-7 h-7 mx-auto mb-1.5 text-[#050167] ${uploadingInlineImg ? 'animate-bounce' : ''}`} />
              <p className="text-xs font-bold text-slate-800">
                {uploadingInlineImg ? 'Uploading image...' : 'Click to upload an image from your device (PNG, JPG, WEBP)'}
              </p>
              <p className="text-[10px] text-slate-500 mt-0.5">
                Embedded directly in the email so UK government &amp; corporate inboxes display it reliably
              </p>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Or Paste Direct Image URL (https://...)
              </label>
              <input
                type="text"
                value={inlineImgUrl}
                onChange={(e) => setInlineImgUrl(e.target.value)}
                placeholder="https://... or uploaded /uploads/..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none focus:ring-2 focus:ring-[#050167]/30"
              />
            </div>

            {inlineImgUrl && (
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-center">
                <img
                  src={resolvePreviewSrc(inlineImgUrl)}
                  alt={inlineImgCaption || 'Preview'}
                  className="max-h-40 mx-auto rounded-lg object-contain border border-slate-200"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Image Caption / Alt Text (Optional)
                </label>
                <input
                  type="text"
                  value={inlineImgCaption}
                  onChange={(e) => setInlineImgCaption(e.target.value)}
                  placeholder="e.g. Live Interactive Virtual Classroom"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Display Width Inside Email
                </label>
                <select
                  value={inlineImgSize}
                  onChange={(e) => setInlineImgSize(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold outline-none bg-white"
                >
                  <option value="full">Full Letter Width (100%)</option>
                  <option value="medium">Medium Centered (460px)</option>
                  <option value="compact">Compact Badge / Graphic (280px)</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setImageModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmInsertInlineImage}
                disabled={!inlineImgUrl.trim() || uploadingInlineImg}
                className="px-5 py-2 rounded-xl bg-[#050167] hover:bg-[#001f3f] disabled:opacity-50 text-white text-xs font-bold shadow-md cursor-pointer"
              >
                Place Image at Cursor
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAL: VIEW SENT OFFICIAL LETTER                                  */}
      {/* ================================================================= */}
      {viewingEmail && (
        <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-slate-900 truncate">{viewingEmail.subject}</h3>
                <p className="text-[11px] text-slate-500 truncate">
                  From: {viewingEmail.from_header} &bull; To: {(viewingEmail.to_emails || []).join(', ')}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => reuseSentEmailAsTemplate(viewingEmail)}
                  className="px-3 py-1.5 rounded-xl bg-[#050167] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-[#40ffa7]" />
                  <span>Reuse Template</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewingEmail(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto bg-[#eef2f7]">
              <iframe
                title="Sent Official Email Record"
                srcDoc={viewingEmail.preview_html || ''}
                sandbox="allow-same-origin"
                className="w-full h-[72vh] border-0"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
