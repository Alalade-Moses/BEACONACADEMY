import { store } from '../database/store.js';
import {
  sendEmail,
  sendTutorMessage,
  sendContactInquiryEmail,
  resolveSenderIdentity,
  getOfficialEmailDeliveryStatus,
  buildOfficialCorrespondenceEmail,
  sendOfficialAdminEmail,
  DEFAULT_OFFICIAL_FOOTER
} from '../services/emailService.js';
import {
  isValidEmail,
  isAllowedGmail,
  GMAIL_ONLY_MESSAGE,
  normalizeEmail,
  clampText,
  isUuid,
  isSafeUrl
} from '../utils/validators.js';
import { getClientIp } from '../middleware/securityMiddleware.js';
import nodemailer from 'nodemailer';

/**
 * Public endpoint (rate-limited): Sends Contact Us page enquiries directly to info@beaconbridgeacademics.co.uk
 */
export const submitContactInquiry = async (req, res, next) => {
  try {
    const { name, email, phone, curriculum, subject, message } = req.body || {};

    const cleanName = clampText(name || '', 120);
    const cleanEmail = normalizeEmail(email || '');
    const cleanMessage = clampText(message || '', 4000);

    if (!cleanName || !cleanEmail || !cleanMessage) {
      return res.status(400).json({
        success: false,
        message: 'Please provide your full name, email address, and enquiry message.'
      });
    }

    if (!isAllowedGmail(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: GMAIL_ONLY_MESSAGE
      });
    }

    const result = await sendContactInquiryEmail({
      name: cleanName,
      email: cleanEmail,
      phone: clampText(phone || '', 40),
      curriculum: clampText(curriculum || 'General', 100),
      subject: clampText(subject || 'General Academic Enquiry', 200),
      message: cleanMessage
    });

    if (result?.staffNotice && result.staffNotice.success === false) {
      return res.status(502).json({
        success: false,
        message: 'We could not deliver your enquiry at this moment. Please email info@beaconbridgeacademics.co.uk directly or message us on WhatsApp (+44 7414 663733).'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Thank you! Your enquiry has been sent directly to info@beaconbridgeacademics.co.uk. An academic coordinator will respond within one business day.'
    });
  } catch (err) {
    next(err);
  }
};

export const testSmtpSettings = async (req, res) => {
  try {
    const rawTarget = req.body?.targetEmail;
    const recipient = rawTarget && isValidEmail(rawTarget)
      ? normalizeEmail(rawTarget)
      : (req.user.email || 'info@beaconbridgeacademics.co.uk');

    const host = process.env.SMTP_HOST || 'smtp.hostinger.com';
    const port = parseInt(process.env.SMTP_PORT, 10) || 465;
    const user = process.env.SMTP_USER || process.env.SUPPORT_EMAIL || 'info@beaconbridgeacademics.co.uk';
    const pass = process.env.SMTP_PASS;

    if (!pass) {
      return res.status(200).json({
        success: true,
        configured: false,
        message: 'SMTP Password (SMTP_PASS) is not yet set. Emails operate via HTTPS provider or console preview.'
      });
    }

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
      tls: { rejectUnauthorized: false }
    });

    await transporter.verify();

    const testResult = await sendEmail({
      to: recipient,
      subject: 'SMTP Verification — Beacon Bridge Academics',
      html: `<div style="font-family: sans-serif; padding: 20px; color: #1e293b;"><h2>SMTP Live Connection Verified</h2><p>Verified at ${new Date().toISOString()}.</p></div>`,
      senderType: 'admin'
    });

    res.status(200).json({
      success: true,
      configured: true,
      message: `SMTP connection verified and test email sent to ${recipient}.`,
      details: { messageId: testResult.messageId }
    });
  } catch (err) {
    console.error('SMTP test error:', err.message);
    res.status(500).json({
      success: false,
      configured: true,
      message: 'Failed to connect to SMTP server. Check your email configuration.'
    });
  }
};

export const sendTutorAcademicEmail = async (req, res, next) => {
  try {
    const { student_id, subject, message, class_id } = req.body || {};

    if (!student_id || !isUuid(student_id) || !message) {
      return res.status(400).json({ success: false, message: 'Valid student ID and message text are required.' });
    }

    const student = await store.getProfileById(student_id);
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found.' });
    }

    const links = await store.getParentStudentLinks();
    const link = links.find((l) => l.student_id === student_id);
    const parent = link ? await store.getProfileById(link.parent_id) : null;
    const classInfo = class_id ? await store.getClassById(class_id) : null;

    const tutor = req.user;
    const emailResult = await sendTutorMessage({
      tutor,
      student,
      parent,
      subject: clampText(subject || 'Academic Feedback', 200),
      messageBody: clampText(message, 4000),
      classInfo
    });

    const sender = resolveSenderIdentity('tutor', tutor);

    res.status(200).json({
      success: true,
      message: `Academic email dispatched to ${student.full_name} (${student.email})`,
      sender: sender.fromHeader,
      replyTo: sender.replyTo,
      emailResult
    });
  } catch (err) {
    next(err);
  }
};

// ---------------------------------------------------------------------------
// OFFICIAL ADMIN EMAIL DESK (Superadmin -> UK Government, Councils, Partners)
// Always sends from admin@beaconbridgeacademics.co.uk
// ---------------------------------------------------------------------------

const parseValidatedEmailRecipients = (rawInput, maxCount = 25) => {
  if (!rawInput) return { valid: [], invalid: [] };
  const items = Array.isArray(rawInput)
    ? rawInput
    : String(rawInput).split(/[;,\n]+/);

  const seen = new Set();
  const valid = [];
  const invalid = [];

  for (const raw of items) {
    const cleaned = normalizeEmail(String(raw || ''));
    if (!cleaned) continue;
    if (!isValidEmail(cleaned)) {
      invalid.push(String(raw).trim().slice(0, 120));
      continue;
    }
    if (!seen.has(cleaned)) {
      seen.add(cleaned);
      valid.push(cleaned);
    }
    if (valid.length >= maxCount) break;
  }

  return { valid, invalid };
};

const getPublicApiOriginFromReq = (req) => {
  if (process.env.PUBLIC_SERVER_URL) {
    return process.env.PUBLIC_SERVER_URL.trim().replace(/\/$/, '');
  }
  const proto = (req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
  const host = (req.headers['x-forwarded-host'] || req.get('host') || '').split(',')[0].trim();
  return host ? `${proto}://${host}` : '';
};

const sanitizeOfficialFooter = (footerInput = {}) => {
  const f = footerInput && typeof footerInput === 'object' ? footerInput : {};
  const websiteRaw = clampText(f.website || DEFAULT_OFFICIAL_FOOTER.website, 200);
  return {
    signOff: clampText(f.signOff || DEFAULT_OFFICIAL_FOOTER.signOff, 100),
    signatoryName: clampText(f.signatoryName || DEFAULT_OFFICIAL_FOOTER.signatoryName, 140),
    signatoryTitle: clampText(f.signatoryTitle || DEFAULT_OFFICIAL_FOOTER.signatoryTitle, 180),
    organizationName: clampText(f.organizationName || DEFAULT_OFFICIAL_FOOTER.organizationName, 180),
    aboutUs: clampText(f.aboutUs || DEFAULT_OFFICIAL_FOOTER.aboutUs, 1500),
    address: clampText(f.address || DEFAULT_OFFICIAL_FOOTER.address, 280),
    phone: clampText(f.phone || DEFAULT_OFFICIAL_FOOTER.phone, 60),
    website: isSafeUrl(websiteRaw, { allowRelative: false, allowEmpty: false })
      ? websiteRaw
      : DEFAULT_OFFICIAL_FOOTER.website,
    legalNotice: clampText(f.legalNotice || DEFAULT_OFFICIAL_FOOTER.legalNotice, 800)
  };
};

export const getOfficialEmailStatus = async (req, res, next) => {
  try {
    const status = getOfficialEmailDeliveryStatus();
    res.status(200).json({
      success: true,
      status,
      defaultFooter: DEFAULT_OFFICIAL_FOOTER
    });
  } catch (err) {
    next(err);
  }
};

export const getOfficialEmailHistory = async (req, res, next) => {
  try {
    const limit = parseInt(req.query?.limit, 10) || 50;
    const emails = await store.getOfficialEmails(limit);
    res.status(200).json({
      success: true,
      emails
    });
  } catch (err) {
    next(err);
  }
};

export const previewOfficialEmail = async (req, res, next) => {
  try {
    const {
      kicker,
      headline,
      subheadline,
      referenceNumber,
      recipientOrganisation,
      body,
      ctaLabel,
      ctaUrl,
      attachments = [],
      footer = {}
    } = req.body || {};

    const attachmentNames = Array.isArray(attachments)
      ? attachments.map((a) => clampText(a?.originalName || a?.filename || 'Document', 180)).filter(Boolean)
      : [];

    const built = buildOfficialCorrespondenceEmail(
      {
        kicker: clampText(kicker || 'OFFICIAL INSTITUTIONAL CORRESPONDENCE', 160),
        headline: clampText(headline || 'Official Communication from Beacon Bridge Academics', 260),
        subheadline: clampText(subheadline || '', 400),
        referenceNumber: clampText(referenceNumber || '', 100),
        recipientOrganisation: clampText(recipientOrganisation || '', 220),
        body: clampText(body || '', 30000),
        ctaLabel: clampText(ctaLabel || '', 120),
        ctaUrl: clampText(ctaUrl || '', 500),
        attachmentNames,
        footer: sanitizeOfficialFooter(footer)
      },
      {
        embedLocalImages: false,
        publicApiOrigin: getPublicApiOriginFromReq(req)
      }
    );

    res.status(200).json({
      success: true,
      html: built.html,
      plainText: built.plainText
    });
  } catch (err) {
    next(err);
  }
};

export const sendOfficialCorrespondence = async (req, res, next) => {
  try {
    const {
      to,
      cc,
      bcc,
      senderDisplayName,
      subject,
      kicker,
      headline,
      subheadline,
      referenceNumber,
      recipientOrganisation,
      body,
      ctaLabel,
      ctaUrl,
      attachments = [],
      footer = {}
    } = req.body || {};

    const toParsed = parseValidatedEmailRecipients(to, 25);
    if (toParsed.invalid.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Invalid recipient email address(es): ${toParsed.invalid.join(', ')}`
      });
    }
    if (toParsed.valid.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please enter at least one valid recipient email address (e.g. name@council.gov.uk).'
      });
    }

    const ccParsed = parseValidatedEmailRecipients(cc, 15);
    if (ccParsed.invalid.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Invalid CC email address(es): ${ccParsed.invalid.join(', ')}`
      });
    }

    const bccParsed = parseValidatedEmailRecipients(bcc, 15);
    if (bccParsed.invalid.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Invalid BCC email address(es): ${bccParsed.invalid.join(', ')}`
      });
    }

    const cleanSubject = clampText(subject || '', 260);
    if (!cleanSubject) {
      return res.status(400).json({ success: false, message: 'Email subject line is required.' });
    }

    const cleanHeadline = clampText(headline || cleanSubject, 260);
    const cleanBody = clampText(body || '', 30000);
    if (!cleanBody) {
      return res.status(400).json({ success: false, message: 'Please write the email body before sending.' });
    }

    const cleanCtaUrl = clampText(ctaUrl || '', 500);
    if (cleanCtaUrl && !isSafeUrl(cleanCtaUrl, { allowRelative: false, allowEmpty: true })) {
      return res.status(400).json({
        success: false,
        message: 'Action button link must be a valid https:// or http:// URL.'
      });
    }

    const cleanAttachments = (Array.isArray(attachments) ? attachments : [])
      .slice(0, 10)
      .map((a) => ({
        url: clampText(a?.url || '', 400),
        filename: clampText(a?.filename || '', 200),
        originalName: clampText(a?.originalName || a?.filename || 'attachment', 200),
        mimetype: clampText(a?.mimetype || '', 120),
        size: Number(a?.size) || 0
      }))
      .filter((a) => a.url || a.filename);

    const cleanFooter = sanitizeOfficialFooter(footer);
    const cleanKicker = clampText(kicker || 'OFFICIAL INSTITUTIONAL CORRESPONDENCE', 160);
    const cleanSubheadline = clampText(subheadline || '', 400);
    const cleanRef = clampText(referenceNumber || '', 100);
    const cleanOrg = clampText(recipientOrganisation || '', 220);
    const cleanSenderName = clampText(senderDisplayName || 'Beacon Bridge Academics Administration', 120);
    const cleanCtaLabel = clampText(ctaLabel || '', 120);

    const dispatch = await sendOfficialAdminEmail({
      to: toParsed.valid,
      cc: ccParsed.valid,
      bcc: bccParsed.valid,
      senderDisplayName: cleanSenderName,
      subject: cleanSubject,
      kicker: cleanKicker,
      headline: cleanHeadline,
      subheadline: cleanSubheadline,
      referenceNumber: cleanRef,
      recipientOrganisation: cleanOrg,
      body: cleanBody,
      ctaLabel: cleanCtaLabel,
      ctaUrl: cleanCtaUrl,
      attachments: cleanAttachments,
      footer: cleanFooter,
      publicApiOrigin: getPublicApiOriginFromReq(req)
    });

    if (!dispatch.success) {
      return res.status(502).json({
        success: false,
        message: dispatch.error || 'Failed to deliver official email from admin@beaconbridgeacademics.co.uk.'
      });
    }

    const saved = await store.createOfficialEmail({
      sent_by: req.user?.id || null,
      sent_by_name: req.user?.full_name || 'Super Administrator',
      from_header: dispatch.fromHeader,
      from_address: dispatch.fromAddress,
      to_emails: toParsed.valid,
      cc_emails: ccParsed.valid,
      bcc_emails: bccParsed.valid,
      recipient_organisation: cleanOrg,
      reference_number: cleanRef,
      subject: cleanSubject,
      kicker: cleanKicker,
      headline: cleanHeadline,
      subheadline: cleanSubheadline,
      body: cleanBody,
      cta_label: cleanCtaLabel,
      cta_url: cleanCtaUrl,
      footer: cleanFooter,
      attachments: cleanAttachments,
      inline_image_count: dispatch.inlineImageCount || 0,
      preview_html: dispatch.previewHtml,
      provider: dispatch.provider || 'unknown',
      provider_message_id: dispatch.messageId || null,
      status: dispatch.mocked ? 'preview_only' : 'sent'
    });

    await store.logAudit({
      user_id: req.user?.id,
      action: 'OFFICIAL_EMAIL_SENT',
      entity_type: 'OFFICIAL_EMAIL',
      entity_id: saved.id,
      ip_address: getClientIp(req),
      details: {
        from: dispatch.fromHeader,
        to: toParsed.valid,
        cc: ccParsed.valid,
        subject: cleanSubject,
        referenceNumber: cleanRef || null,
        attachmentCount: dispatch.attachmentCount || 0,
        inlineImageCount: dispatch.inlineImageCount || 0,
        provider: dispatch.provider
      }
    });

    res.status(200).json({
      success: true,
      message: dispatch.mocked
        ? `Email logged in preview mode (configure RESEND_API_KEY or SMTP for live delivery) from ${dispatch.fromAddress}.`
        : `Official email sent successfully from ${dispatch.fromAddress} to ${toParsed.valid.join(', ')}.`,
      email: saved,
      dispatch: {
        provider: dispatch.provider,
        messageId: dispatch.messageId || null,
        fromHeader: dispatch.fromHeader,
        fromAddress: dispatch.fromAddress,
        mocked: Boolean(dispatch.mocked),
        attachmentCount: dispatch.attachmentCount || 0,
        inlineImageCount: dispatch.inlineImageCount || 0
      }
    });
  } catch (err) {
    next(err);
  }
};

export const deleteOfficialEmailRecord = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isUuid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid official email ID.' });
    }
    await store.deleteOfficialEmail(id);
    res.status(200).json({ success: true, message: 'Official email history record deleted.' });
  } catch (err) {
    next(err);
  }
};
