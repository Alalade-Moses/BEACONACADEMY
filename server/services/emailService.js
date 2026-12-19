import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { escapeHtml, stripHeaderBreaks, isSafeUrl } from '../utils/validators.js';
dotenv.config();

const __emailFilename = fileURLToPath(import.meta.url);
const __emailDirname = path.dirname(__emailFilename);
const EMAIL_UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(__emailDirname, '../uploads');

// Global domain & default addresses
const EMAIL_DOMAIN = process.env.EMAIL_DOMAIN || 'beaconbridgeacademics.co.uk';
const DEFAULT_INFO_EMAIL = process.env.SUPPORT_EMAIL || `info@${EMAIL_DOMAIN}`;
const DEFAULT_ADMIN_EMAIL = process.env.ADMIN_EMAIL || `admin@${EMAIL_DOMAIN}`;
const DEFAULT_ADMISSIONS_EMAIL = process.env.ADMISSIONS_EMAIL || `admissions@${EMAIL_DOMAIN}`;
const OFFICIAL_ADMIN_EMAIL = `admin@${EMAIL_DOMAIN}`;

let cachedSmtpConfig = null;

// Configure Hostinger SMTP Transporter
// Hostinger supports:
// 1. Port 587 (STARTTLS) - Best for cloud environments like Railway
// 2. Port 465 (SSL)
// 3. smtp.titan.email (for Hostinger Business Email plans)
// 4. Port 2525 (Alternative submission port)
export const createTransporter = (forcedConfig = null) => {
  const cfg = forcedConfig || cachedSmtpConfig;
  const host = cfg ? cfg.host : (process.env.SMTP_HOST || 'smtp.hostinger.com').trim();
  const port = cfg ? cfg.port : (parseInt(process.env.SMTP_PORT, 10) || 587); // Default to 587 (STARTTLS) to prevent 465 timeouts on cloud servers
  const user = (process.env.SMTP_USER || DEFAULT_INFO_EMAIL).trim();
  const pass = process.env.SMTP_PASS ? process.env.SMTP_PASS.trim() : null;

  if (!pass) {
    // Development / safe preview mode when SMTP password is not yet configured
    console.warn('[EmailService] SMTP_PASS not set. Emails logged in console preview mode.');
    return null;
  }

  const isSecure = cfg ? cfg.secure : port === 465;

  return nodemailer.createTransport({
    host,
    port,
    secure: isSecure,
    auth: {
      user,
      pass
    },
    connectionTimeout: 6000,
    greetingTimeout: 6000,
    socketTimeout: 10000,
    tls: {
      rejectUnauthorized: false
    }
  });
};

/**
 * Diagnostic helper to test Hostinger SMTP authentication directly across all standard ports & hosts,
 * or verify Resend / Brevo HTTPS API connections.
 */
export const testSmtpConnection = async () => {
  const resendKey = process.env.RESEND_API_KEY ? process.env.RESEND_API_KEY.trim() : null;
  const brevoKey = process.env.BREVO_API_KEY ? process.env.BREVO_API_KEY.trim() : null;

  // 1. Test Resend HTTPS API if configured
  if (resendKey) {
    try {
      const chk = await fetch('https://api.resend.com/api-keys', {
        headers: { 'Authorization': `Bearer ${resendKey}` }
      });
      if (chk.ok) {
        return {
          connected: true,
          provider: 'resend',
          protocol: 'HTTPS (Port 443 - Cloud Firewall Proof)',
          message: 'Resend API key verified successfully! Outbound emails are 100% active.'
        };
      } else {
        const errData = await chk.json();
        return {
          connected: false,
          provider: 'resend',
          message: 'Resend API key check failed.',
          error: errData.message || errData
        };
      }
    } catch (e) {
      return { connected: false, provider: 'resend', error: e.message };
    }
  }

  // 2. Test Brevo HTTPS API if configured
  if (brevoKey) {
    try {
      const chk = await fetch('https://api.brevo.com/v3/account', {
        headers: { 'api-key': brevoKey }
      });
      if (chk.ok) {
        return {
          connected: true,
          provider: 'brevo',
          protocol: 'HTTPS (Port 443 - Cloud Firewall Proof)',
          message: 'Brevo API key verified successfully! Outbound emails are 100% active.'
        };
      }
    } catch (e) {
      return { connected: false, provider: 'brevo', error: e.message };
    }
  }

  const pass = process.env.SMTP_PASS ? process.env.SMTP_PASS.trim() : null;
  const user = (process.env.SMTP_USER || DEFAULT_INFO_EMAIL).trim();

  if (!pass) {
    return {
      connected: false,
      message: 'Neither RESEND_API_KEY nor SMTP_PASS is set in Railway environment variables.'
    };
  }

  const candidates = [
    { host: 'smtp.hostinger.com', port: 587, secure: false, label: 'Hostinger 587 (STARTTLS)' },
    { host: 'smtp.titan.email', port: 587, secure: false, label: 'Hostinger Titan 587 (STARTTLS)' },
    { host: 'smtp.hostinger.com', port: 465, secure: true, label: 'Hostinger 465 (SSL)' },
    { host: 'smtp.titan.email', port: 465, secure: true, label: 'Hostinger Titan 465 (SSL)' },
    { host: 'smtp.hostinger.com', port: 2525, secure: false, label: 'Hostinger 2525 (Alternative)' }
  ];

  const tested = [];
  let workingCandidate = null;

  for (const c of candidates) {
    try {
      const tp = nodemailer.createTransport({
        host: c.host,
        port: c.port,
        secure: c.secure,
        auth: { user, pass },
        connectionTimeout: 4500,
        greetingTimeout: 4500,
        socketTimeout: 6000,
        tls: { rejectUnauthorized: false }
      });
      await tp.verify();
      workingCandidate = c;
      cachedSmtpConfig = c;
      tested.push({ label: c.label, status: 'CONNECTED_SUCCESS' });
      break;
    } catch (err) {
      tested.push({ label: c.label, status: 'FAILED', error: err.message, code: err.code || null });
    }
  }

  if (workingCandidate) {
    return {
      connected: true,
      workingConfig: workingCandidate,
      message: `Successfully connected using ${workingCandidate.label} for ${user}!`,
      tested
    };
  }

  return {
    connected: false,
    message: 'All direct SMTP ports timed out. Railway blocks outbound SMTP (ports 25, 465, 587) on standard containers to prevent spam. Use RESEND_API_KEY via HTTPS (Port 443) or request SMTP unblock from Railway Support.',
    tested
  };
};

/**
 * Format dynamic sender identity based on sender role and tutor identity.
 * Rule:
 *  - For Hostinger SMTP compliance, the From address in <...> MUST match the authenticated mailbox (SMTP_USER).
 *  - The Display Name customizes the role (Admissions, Administration, Faculty Tutor).
 */
export const resolveSenderIdentity = (senderType = 'admin', tutor = null) => {
  const domain = EMAIL_DOMAIN;
  const primaryAuthUser = (process.env.SMTP_USER || `info@${domain}`).trim();

  if (senderType === 'tutor' && tutor) {
    const displayName = `${tutor.full_name || 'Tutor'} | Beacon Bridge Academics`;
    return {
      address: primaryAuthUser,
      displayName,
      fromHeader: `"${displayName}" <${primaryAuthUser}>`,
      replyTo: tutor.email || primaryAuthUser
    };
  }

  if (senderType === 'admin') {
    const displayName = 'Beacon Bridge Administration';
    return {
      address: primaryAuthUser,
      displayName,
      fromHeader: `"${displayName}" <${primaryAuthUser}>`,
      replyTo: primaryAuthUser
    };
  }

  if (senderType === 'admissions') {
    const displayName = 'Beacon Bridge Admissions & Student Services';
    return {
      address: primaryAuthUser,
      displayName,
      fromHeader: `"${displayName}" <${primaryAuthUser}>`,
      replyTo: primaryAuthUser
    };
  }

  // Default: Info / Support
  const displayName = 'Beacon Bridge Academics';
  return {
    address: primaryAuthUser,
    displayName,
    fromHeader: `"${displayName}" <${primaryAuthUser}>`,
    replyTo: primaryAuthUser
  };
};

const normalizeAddressList = (value) => {
  if (!value) return [];
  const rawList = Array.isArray(value) ? value : String(value).split(/[;,]+/);
  return rawList
    .map((item) => stripHeaderBreaks(String(item || '').trim()))
    .filter(Boolean);
};

const parseFromHeader = (headerValue, fallbackName = 'Beacon Bridge Academics', fallbackEmail = DEFAULT_INFO_EMAIL) => {
  const clean = stripHeaderBreaks(headerValue || '');
  const match = clean.match(/^(?:"?([^"<]+?)"?\s*)?<([^>]+)>$/);
  if (match) {
    return {
      name: (match[1] || fallbackName).trim(),
      email: match[2].trim()
    };
  }
  if (clean.includes('@')) {
    return { name: fallbackName, email: clean };
  }
  return { name: fallbackName, email: fallbackEmail };
};

export const getOfficialEmailDeliveryStatus = () => {
  const resendKey = process.env.RESEND_API_KEY ? process.env.RESEND_API_KEY.trim() : null;
  const brevoKey = process.env.BREVO_API_KEY ? process.env.BREVO_API_KEY.trim() : null;
  const adminSmtpPass = process.env.ADMIN_SMTP_PASS ? process.env.ADMIN_SMTP_PASS.trim() : null;
  const smtpPass = process.env.SMTP_PASS ? process.env.SMTP_PASS.trim() : null;

  let provider = 'preview';
  let liveDeliveryReady = false;
  let note = 'No outbound email provider configured (preview mode). Configure RESEND_API_KEY or SMTP credentials.';

  if (resendKey) {
    provider = 'resend';
    liveDeliveryReady = true;
    note = `Active via Resend HTTPS API — sends directly from ${OFFICIAL_ADMIN_EMAIL} with full file attachments & inline images.`;
  } else if (brevoKey) {
    provider = 'brevo';
    liveDeliveryReady = true;
    note = `Active via Brevo HTTPS API — sends from ${OFFICIAL_ADMIN_EMAIL} with file attachments.`;
  } else if (adminSmtpPass || smtpPass) {
    provider = 'smtp';
    liveDeliveryReady = true;
    note = `Active via Hostinger SMTP — sends from ${OFFICIAL_ADMIN_EMAIL} with full file attachments & inline images.`;
  }

  return {
    official_from_address: OFFICIAL_ADMIN_EMAIL,
    domain: EMAIL_DOMAIN,
    provider,
    live_delivery_ready: liveDeliveryReady,
    supports_attachments: true,
    supports_inline_images: provider !== 'brevo',
    note
  };
};

/**
 * Send an email with dynamic sender identity, optional CC/BCC, file attachments, and inline CID images.
 */
export const sendEmail = async ({
  to,
  cc = null,
  bcc = null,
  subject,
  html,
  text,
  senderType = 'admin',
  tutor = null,
  customFrom = null,
  replyTo = null,
  attachments = null,
  strictCustomFrom = false
}) => {
  try {
    const sender = resolveSenderIdentity(senderType, tutor);
    const from = stripHeaderBreaks(customFrom || sender.fromHeader);
    const resolvedReplyTo = stripHeaderBreaks(replyTo || sender.replyTo);
    const safeSubject = stripHeaderBreaks(subject || 'Beacon Bridge Academics Notification');
    const toList = normalizeAddressList(to);
    const ccList = normalizeAddressList(cc);
    const bccList = normalizeAddressList(bcc);
    const safeTo = toList.length === 1 ? toList[0] : toList;
    const validAttachments = Array.isArray(attachments)
      ? attachments.filter((a) => a && a.filename && a.content)
      : [];

    let lastProviderError = null;

    // 1. Resend HTTPS REST API (Port 443 - Immune to cloud SMTP port blocking)
    const resendKey = process.env.RESEND_API_KEY ? process.env.RESEND_API_KEY.trim() : null;
    if (resendKey) {
      try {
        const defaultResendFrom = process.env.RESEND_FROM || `Beacon Bridge Academics <${process.env.SMTP_USER || 'info@beaconbridgeacademics.co.uk'}>`;
        const fromAddress = customFrom ? from : defaultResendFrom;

        const resendPayload = {
          from: fromAddress,
          to: toList,
          reply_to: resolvedReplyTo,
          subject: safeSubject,
          html,
          text: text || ''
        };
        if (ccList.length > 0) resendPayload.cc = ccList;
        if (bccList.length > 0) resendPayload.bcc = bccList;
        if (validAttachments.length > 0) {
          resendPayload.attachments = validAttachments.map((att) => {
            const base64Content = Buffer.isBuffer(att.content)
              ? att.content.toString('base64')
              : String(att.content);
            const item = {
              filename: stripHeaderBreaks(att.filename),
              content: base64Content
            };
            if (att.cid) {
              item.content_id = stripHeaderBreaks(att.cid);
            }
            return item;
          });
        }

        const resendRes = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${resendKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(resendPayload)
        });
        const resData = await resendRes.json().catch(() => ({}));
        if (resendRes.ok) {
          console.log(`[Resend HTTP API Email Sent] ID: ${resData.id} | From: ${fromAddress} | To: ${toList.join(', ')}`);
          return { success: true, messageId: resData.id, provider: 'resend', fromUsed: fromAddress };
        } else {
          lastProviderError = resData?.message || resData?.error || `Resend returned HTTP ${resendRes.status}`;
          console.warn('[Resend API Warning]:', resData);
          if (strictCustomFrom) {
            return {
              success: false,
              provider: 'resend',
              error: `Email delivery from ${fromAddress} failed: ${lastProviderError}`
            };
          }
        }
      } catch (httpErr) {
        lastProviderError = httpErr.message;
        console.warn('[Resend HTTP Dispatch Error]:', httpErr.message);
      }
    }

    // 2. Brevo HTTPS REST API (Port 443)
    const brevoKey = process.env.BREVO_API_KEY ? process.env.BREVO_API_KEY.trim() : null;
    if (brevoKey) {
      try {
        const parsedSender = customFrom
          ? parseFromHeader(from, sender.displayName, OFFICIAL_ADMIN_EMAIL)
          : {
              name: sender.displayName || 'Beacon Bridge Academics',
              email: process.env.SMTP_USER || 'info@beaconbridgeacademics.co.uk'
            };
        const brevoPayload = {
          sender: parsedSender,
          to: toList.map((email) => ({ email })),
          replyTo: { email: resolvedReplyTo },
          subject: safeSubject,
          htmlContent: html,
          textContent: text || ''
        };
        if (ccList.length > 0) brevoPayload.cc = ccList.map((email) => ({ email }));
        if (bccList.length > 0) brevoPayload.bcc = bccList.map((email) => ({ email }));
        const nonInlineAttachments = validAttachments.filter((a) => !a.cid);
        if (nonInlineAttachments.length > 0) {
          brevoPayload.attachment = nonInlineAttachments.map((att) => ({
            name: stripHeaderBreaks(att.filename),
            content: Buffer.isBuffer(att.content) ? att.content.toString('base64') : String(att.content)
          }));
        }

        const brevoRes = await fetch('https://api.brevo.com/v3/smtp/email', {
          method: 'POST',
          headers: {
            'api-key': brevoKey,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(brevoPayload)
        });
        const brevoData = await brevoRes.json().catch(() => ({}));
        if (brevoRes.ok) {
          console.log(`[Brevo HTTP API Email Sent] ID: ${brevoData.messageId} | To: ${toList.join(', ')}`);
          return { success: true, messageId: brevoData.messageId, provider: 'brevo', fromUsed: `${parsedSender.name} <${parsedSender.email}>` };
        } else {
          lastProviderError = brevoData?.message || `Brevo returned HTTP ${brevoRes.status}`;
          console.warn('[Brevo API Warning]:', brevoData);
        }
      } catch (httpErr) {
        lastProviderError = httpErr.message;
        console.warn('[Brevo HTTP Dispatch Error]:', httpErr.message);
      }
    }

    // 3. Fallback to direct SMTP Transporter (supports optional dedicated ADMIN_SMTP_USER/ADMIN_SMTP_PASS)
    let transporter = null;
    if (customFrom && process.env.ADMIN_SMTP_PASS && process.env.ADMIN_SMTP_PASS.trim()) {
      const adminPort = parseInt(process.env.ADMIN_SMTP_PORT || process.env.SMTP_PORT, 10) || 587;
      transporter = nodemailer.createTransport({
        host: (process.env.ADMIN_SMTP_HOST || process.env.SMTP_HOST || 'smtp.hostinger.com').trim(),
        port: adminPort,
        secure: adminPort === 465,
        auth: {
          user: (process.env.ADMIN_SMTP_USER || OFFICIAL_ADMIN_EMAIL).trim(),
          pass: process.env.ADMIN_SMTP_PASS.trim()
        },
        connectionTimeout: 6000,
        greetingTimeout: 6000,
        socketTimeout: 10000,
        tls: { rejectUnauthorized: false }
      });
    } else {
      transporter = createTransporter();
    }

    if (!transporter) {
      if (strictCustomFrom && lastProviderError) {
        return { success: false, error: lastProviderError };
      }
      console.log('\n=================== [EMAIL SERVICE: PREVIEW DISPATCH] ===================');
      console.log(`[FROM]:    ${from}`);
      console.log(`[REPLY-TO]: ${resolvedReplyTo}`);
      console.log(`[TO]:      ${toList.join(', ')}`);
      if (ccList.length) console.log(`[CC]:      ${ccList.join(', ')}`);
      console.log(`[SUBJECT]: ${subject}`);
      console.log(`[ATTACHMENTS]: ${validAttachments.length}`);
      console.log('--------------------------- HTML PREVIEW ---------------------------');
      console.log(text || html?.substring(0, 300) + '...');
      console.log('=========================================================================\n');
      return {
        success: true,
        mocked: true,
        provider: 'preview',
        fromUsed: from,
        message: 'Email previewed in server console (no live SMTP/Resend credentials configured).'
      };
    }

    const mailOptions = {
      from,
      to: safeTo,
      replyTo: resolvedReplyTo,
      subject: safeSubject,
      text: text || '',
      html
    };
    if (ccList.length > 0) mailOptions.cc = ccList;
    if (bccList.length > 0) mailOptions.bcc = bccList;
    if (validAttachments.length > 0) {
      mailOptions.attachments = validAttachments.map((att) => ({
        filename: stripHeaderBreaks(att.filename),
        content: Buffer.isBuffer(att.content) ? att.content : Buffer.from(String(att.content), 'base64'),
        ...(att.contentType ? { contentType: att.contentType } : {}),
        ...(att.cid ? { cid: stripHeaderBreaks(att.cid), contentDisposition: 'inline' } : {})
      }));
    }

    const info = await transporter.sendMail(mailOptions);

    console.log(`[Email Sent] MessageId: ${info.messageId} | To: ${toList.join(', ')} | From: ${from}`);
    return { success: true, messageId: info.messageId, provider: 'smtp', fromUsed: from };
  } catch (err) {
    console.error('[Email Error] Failed to send email:', err.message);
    return { success: false, error: err.message };
  }
};

/**
 * Shared HTML email layout wrapper with Beacon Bridge Academics branding.
 */
const buildEmailTemplate = ({ headerTitle, contentHtml, callToAction }) => {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${headerTitle}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f1f5f9; margin: 0; padding: 20px; color: #1e293b; }
    .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.06); }
    .header { background: linear-gradient(135deg, #064e3b 0%, #022c22 100%); padding: 32px 28px; text-align: center; color: #ffffff; }
    .header h1 { margin: 0; font-size: 24px; font-weight: 800; letter-spacing: -0.5px; }
    .header p { margin: 6px 0 0 0; color: #a7f3d0; font-size: 13px; font-weight: 600; text-transform: uppercase; letter-spacing: 1px; }
    .content { padding: 32px 28px; font-size: 14px; line-height: 1.6; color: #334155; }
    .card { background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px; margin: 20px 0; }
    .button { display: inline-block; background-color: #059669; color: #ffffff !important; text-decoration: none; padding: 12px 28px; border-radius: 10px; font-weight: 700; font-size: 14px; margin-top: 16px; text-align: center; }
    .footer { background-color: #f8fafc; border-top: 1px solid #e2e8f0; padding: 20px 28px; text-align: center; font-size: 11px; color: #64748b; line-height: 1.5; }
    .badge { display: inline-block; padding: 4px 10px; border-radius: 9999px; font-size: 11px; font-weight: 700; text-transform: uppercase; }
    .badge-gold { background: #fef3c7; color: #b45309; }
    .badge-green { background: #d1fae5; color: #065f46; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div style="margin-bottom: 16px;">
        <div style="display: inline-block; background: #ffffff; padding: 10px 18px; border-radius: 12px; box-shadow: 0 2px 10px rgba(0,0,0,0.12);">
          <img src="https://www.beaconbridgeacademics.co.uk/logo.png?v=20261205" alt="Beacon Bridge Academics" style="height: 44px; width: auto; display: block;" />
        </div>
      </div>
      <h1>${headerTitle}</h1>
    </div>
    <div class="content">
      ${contentHtml}
      ${callToAction ? `<div style="text-align: center; margin: 24px 0;"><a href="${callToAction.url}" class="button">${callToAction.label}</a></div>` : ''}
    </div>
    <div class="footer">
      <p><strong>Beacon Bridge Academics Ltd</strong> &bull; 41 Great Oaks Avenue, Warren Wood, Gainsborough, DN21 1AE, United Kingdom</p>
      <p>Official Platform Communications &bull; <a href="https://beaconbridgeacademics.co.uk" style="color: #059669; text-decoration: none;">beaconbridgeacademics.co.uk</a></p>
      <p style="margin-top: 8px; color: #94a3b8;">This communication is subject to UK GDPR and our Educational Safeguarding Policy. If you received this email in error, please contact info@beaconbridgeacademics.co.uk.</p>
    </div>
  </div>
</body>
</html>
  `;
};

// 1. Student & Parent Registration Welcome Email (supports 1 or multiple linked children)
export const sendRegistrationWelcome = async ({ student, students = [], items = [], parent, course, track, amount }) => {
  const courseTitle = escapeHtml(course?.title || 'Academic Program');
  const trackLabel = track ? `(${escapeHtml(track)})` : '';
  const monthlyFee = escapeHtml(String(amount || '249.00'));
  const isMultiChild = Array.isArray(items) && items.length > 1;
  const safeParentName = escapeHtml(parent?.full_name || 'Parent/Guardian');
  const safeStudentNames = isMultiChild
    ? items.map((it) => escapeHtml(it.full_name)).join(', ')
    : escapeHtml(student?.full_name || 'Student');

  const childrenBlockHtml = isMultiChild
    ? `
      <p style="margin: 4px 0 10px 0;"><strong>Enrolled Children (${items.length}):</strong></p>
      <table style="width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 10px;">
        ${items
          .map(
            (it, idx) => `
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="padding: 6px 0;"><strong>Child ${idx + 1}: ${escapeHtml(it.full_name)}</strong><br/><span style="color: #475569; font-size: 12px;">${escapeHtml(it.course_title)} &bull; Login: ${escapeHtml(it.email)}</span></td>
            <td style="padding: 6px 0; text-align: right; font-weight: 700; color: #050167;">£${Number(it.amount || 0).toFixed(2)}/mo</td>
          </tr>`
          )
          .join('')}
      </table>
      <p style="margin: 6px 0;"><strong>Combined Monthly Tuition Due:</strong> <span class="badge badge-gold">£${monthlyFee} GBP / month</span></p>
      <p style="margin: 4px 0;"><strong>Parent Oversight Portal:</strong> ${escapeHtml(parent?.email || '')}</p>
    `
    : `
      <p style="margin: 4px 0;"><strong>Course:</strong> ${courseTitle} ${trackLabel}</p>
      <p style="margin: 4px 0;"><strong>Monthly Tuition Due:</strong> <span class="badge badge-gold">£${monthlyFee} GBP / month</span></p>
      <p style="margin: 4px 0;"><strong>Student Login:</strong> ${escapeHtml(student?.email || '')}</p>
      <p style="margin: 4px 0;"><strong>Parent Oversight Portal:</strong> ${escapeHtml(parent?.email || '')}</p>
    `;

  const html = buildEmailTemplate({
    headerTitle: 'Welcome to Beacon Bridge Academics',
    contentHtml: `
      <p>Dear <strong>${safeParentName}</strong> &amp; <strong>${safeStudentNames}</strong>,</p>
      <p>Thank you for enrolling in <strong>Beacon Bridge Academics</strong>. Your linked parent and student academic account${isMultiChild ? 's have' : 's have'} been registered successfully.</p>
      
      <div class="card">
        <h3 style="margin: 0 0 12px 0; color: #065f46; font-size: 16px;">${isMultiChild ? 'Family Enrollment Summary' : 'Program Enrollment Summary'}</h3>
        ${childrenBlockHtml}
      </div>

      <p>Your registration and tuition proof are currently being reviewed by our admissions and finance team. Your parent portal and all linked student portals will be unlocked automatically as soon as your payment is confirmed.</p>
      
      <div class="card" style="background: #ecfdf5; border-color: #a7f3d0;">
        <h4 style="margin: 0 0 8px 0; color: #065f46;">Next Steps:</h4>
        <p style="margin: 2px 0;"><strong>Payment Reference:</strong> ${escapeHtml((parent?.full_name || student?.full_name || 'TUITION').toUpperCase().replace(/\s+/g, '-'))}</p>
        <p style="margin: 6px 0 0 0; font-size: 12px; color: #475569;">If you need payment guidance or have not yet uploaded your transfer receipt, please email <a href="mailto:info@beaconbridgeacademics.co.uk" style="color: #059669;">info@beaconbridgeacademics.co.uk</a> or use the button below.</p>
      </div>
    `,
    callToAction: {
      label: 'Submit or Update Payment Proof',
      url: `${process.env.CLIENT_URL || 'https://beaconbridgeacademics.co.uk'}/payment-proof`
    }
  });

  // Send to parent from admin@beaconbridgeacademics.co.uk
  return await sendEmail({
    to: parent?.email,
    subject: isMultiChild
      ? `Welcome to Beacon Bridge Academics — Family Registration Confirmation (${items.length} Children)`
      : `Welcome to Beacon Bridge Academics — ${course?.title || 'Academic Program'} Registration Confirmation`,
    html,
    senderType: 'admin'
  });
};

// 1b. IELTS Candidate Registration Confirmation Email
export const sendIeltsRegistrationWelcome = async ({ student, track, targetBand, examDate, focusModules, amount, bankReference }) => {
  if (!student?.email) return { success: false, error: 'Missing candidate email' };

  const trackLabel = track || 'IELTS Academic';
  const monthlyFee = Number(amount || 100).toFixed(2);
  const modulesDisplay = Array.isArray(focusModules) && focusModules.length > 0
    ? focusModules.join(', ')
    : 'Speaking, Writing Task 1 & 2, Reading, and Listening';
  const loginUrl = `${process.env.CLIENT_URL || 'https://beaconbridgeacademics.co.uk'}/login`;

  const html = buildEmailTemplate({
    headerTitle: 'IELTS Registration Received',
    contentHtml: `
      <p>Dear <strong>${student?.full_name || 'IELTS Candidate'}</strong>,</p>
      <p>Thank you for registering for <strong>IELTS Academic &amp; UKVI Exam Preparation</strong> at <strong>Beacon Bridge Academics</strong>. We have received your candidate registration and monthly tuition proof.</p>
      
      <div class="card" style="border-left: 4px solid #050167;">
        <h3 style="margin: 0 0 12px 0; color: #050167; font-size: 16px;">IELTS Enrollment Summary</h3>
        <p style="margin: 4px 0;"><strong>Candidate Name:</strong> ${student?.full_name || 'Candidate'}</p>
        <p style="margin: 4px 0;"><strong>IELTS Portal Login Email:</strong> <span style="font-family: monospace;">${student.email}</span></p>
        <p style="margin: 4px 0;"><strong>Selected Track:</strong> ${trackLabel}</p>
        <p style="margin: 4px 0;"><strong>Target Overall Band:</strong> Band ${targetBand || '7.5'}</p>
        ${examDate ? `<p style="margin: 4px 0;"><strong>Target Exam Date:</strong> ${examDate}</p>` : ''}
        <p style="margin: 4px 0;"><strong>Focus Modules:</strong> ${modulesDisplay}</p>
        <p style="margin: 4px 0;"><strong>Monthly Tuition:</strong> <span class="badge badge-gold">£${monthlyFee} GBP / month</span></p>
        ${bankReference ? `<p style="margin: 4px 0;"><strong>Payment Reference:</strong> <code>${bankReference}</code></p>` : ''}
        <p style="margin: 4px 0;"><strong>Account Status:</strong> <span class="badge badge-gold">Pending Payment Verification</span></p>
      </div>

      <div class="card" style="background: #ecfdf5; border-color: #a7f3d0;">
        <h4 style="margin: 0 0 8px 0; color: #065f46;">What Happens Next:</h4>
        <ul style="margin: 0; padding-left: 18px; font-size: 13px; color: #334155;">
          <li>Our admissions and bursar team is reviewing your payment receipt.</li>
          <li>As soon as your payment is confirmed, you will receive an activation email with your official invoice.</li>
          <li>Your dedicated <strong>IELTS Student Dashboard</strong>, live 1-on-1 tutor classroom, speaking mock sessions, and essay review tools will unlock automatically.</li>
        </ul>
      </div>

      <p>If you have any questions or need assistance, simply reply to this email or contact <a href="mailto:info@beaconbridgeacademics.co.uk" style="color: #059669;">info@beaconbridgeacademics.co.uk</a>.</p>
    `,
    callToAction: {
      label: 'Go to Student Portal Login',
      url: loginUrl
    }
  });

  return await sendEmail({
    to: student.email,
    subject: `IELTS Registration Confirmation (${trackLabel}) — Beacon Bridge Academics`,
    html,
    senderType: 'admissions',
    replyTo: DEFAULT_INFO_EMAIL
  });
};

// 2. Payment Proof Received Confirmation (Parent)
export const sendPaymentProofSubmitted = async ({ parent, student, payment }) => {
  const html = buildEmailTemplate({
    headerTitle: 'Payment Proof Received',
    contentHtml: `
      <p>Dear <strong>${parent?.full_name || 'Parent/Guardian'}</strong>,</p>
      <p>We have successfully received your proof of payment for <strong>${payment?.course_display_name || 'Tuition'}</strong>.</p>
      
      <div class="card">
        <h3 style="margin: 0 0 10px 0; color: #065f46; font-size: 15px;">Submission Details</h3>
        <p style="margin: 4px 0;"><strong>Enrolled Program:</strong> ${payment?.course_display_name || 'Coding (Software Development)'}</p>
        <p style="margin: 4px 0;"><strong>Monthly Tuition:</strong> £${payment?.amount || '249.00'} GBP / month</p>
        <p style="margin: 4px 0;"><strong>Transaction Reference:</strong> ${payment?.bank_reference || 'Submitted'}</p>
        <p style="margin: 4px 0;"><strong>Status:</strong> <span class="badge badge-gold">Under Review by Finance</span></p>
      </div>

      <p>Our admissions and finance team verifies all UK bank receipts within 2 to 4 business hours. You will receive an official digital receipt and confirmation as soon as it is approved.</p>
    `,
    callToAction: {
      label: 'View Payment Status',
      url: `${process.env.CLIENT_URL || 'https://beaconbridgeacademics.co.uk'}/parent/payments`
    }
  });

  return await sendEmail({
    to: parent?.email,
    subject: `Payment Proof Received — Beacon Bridge Academics (${payment?.course_display_name || 'Monthly Tuition'})`,
    html,
    senderType: 'admin'
  });
};

// 3. Admin Notification: New Payment Proof Needs Review
export const sendPaymentProofAdminAlert = async ({ payment, student, parent }) => {
  const adminEmail = DEFAULT_ADMIN_EMAIL;
  const html = buildEmailTemplate({
    headerTitle: 'New Payment Proof Submitted',
    contentHtml: `
      <p>A new payment receipt has been submitted and is awaiting finance verification:</p>
      <div class="card">
        <p style="margin: 4px 0;"><strong>Student:</strong> ${student?.full_name || payment?.student_name} (${student?.email || 'N/A'})</p>
        <p style="margin: 4px 0;"><strong>Parent:</strong> ${parent?.full_name || payment?.parent_name} (${parent?.email || 'N/A'})</p>
        <p style="margin: 4px 0;"><strong>Course & Track:</strong> ${payment?.course_display_name || payment?.course_track || 'Academic Program'}</p>
        <p style="margin: 4px 0;"><strong>Monthly Tuition:</strong> £${payment?.amount || '249.00'} GBP / month</p>
        <p style="margin: 4px 0;"><strong>Bank Reference:</strong> ${payment?.bank_reference || 'N/A'}</p>
        <p style="margin: 4px 0;"><strong>Submitted At:</strong> ${new Date().toLocaleString('en-GB')}</p>
      </div>
    `,
    callToAction: {
      label: 'Verify Receipt in Superadmin Portal',
      url: `${process.env.CLIENT_URL || 'https://beaconbridgeacademics.co.uk'}/admin/payments`
    }
  });

  return await sendEmail({
    to: adminEmail,
    subject: `[ACTION REQUIRED] New Payment Proof: £${payment?.amount} for ${payment?.course_display_name || 'Tuition'}`,
    html,
    senderType: 'admin'
  });
};

// 4. Payment Verified & Full Enrollment Invoice with Parent & Student Login Credentials
export const sendPaymentVerifiedReceipt = async ({ payment, student, parent }) => {
  const loginUrl = `${process.env.CLIENT_URL || 'https://beaconbridgeacademics.co.uk'}/login`;
  const invoiceNum = `INV-BBA-${new Date().getFullYear()}-${payment?.id ? payment.id.slice(-6).toUpperCase() : Math.floor(100000 + Math.random() * 900000)}`;
  const issueDate = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const isSelfRegistered = Boolean(
    !parent ||
    (student?.id && parent?.id === student.id) ||
    (student?.email && parent?.email === student.email)
  );
  const recipientName = parent?.full_name || student?.full_name || 'Parent/Guardian';

  const html = buildEmailTemplate({
    headerTitle: 'Official Payment Invoice & Portal Credentials',
    contentHtml: `
      <p>Dear <strong>${recipientName}</strong>,</p>
      <p>Thank you for your payment. We are pleased to confirm that your tuition payment of <strong>£${payment?.amount || '249.00'} GBP</strong> has been <span class="badge badge-green">Verified & Confirmed</span> by Beacon Bridge Academics administration.</p>
      
      <!-- Official Invoice Card -->
      <div class="card" style="border-left: 4px solid #050167; background: #ffffff; box-shadow: 0 2px 8px rgba(0,0,0,0.05);">
        <div style="border-bottom: 2px solid #f1f5f9; padding-bottom: 10px; margin-bottom: 12px; display: flex; justify-content: space-between;">
          <h3 style="margin: 0; color: #050167; font-size: 16px;">Institutional Tuition Invoice</h3>
          <span style="font-weight: bold; color: #059669; font-size: 13px;">STATUS: PAID IN FULL</span>
        </div>
        
        <table style="width: 100%; font-size: 13px; color: #334155; border-collapse: collapse;">
          <tr>
            <td style="padding: 4px 0;"><strong>Invoice Reference:</strong></td>
            <td style="padding: 4px 0; text-align: right; font-family: monospace; font-weight: bold;">${invoiceNum}</td>
          </tr>
          <tr>
            <td style="padding: 4px 0;"><strong>Date of Issue:</strong></td>
            <td style="padding: 4px 0; text-align: right;">${issueDate}</td>
          </tr>
          <tr>
            <td style="padding: 4px 0;"><strong>Tuition Program:</strong></td>
            <td style="padding: 4px 0; text-align: right; font-weight: bold;">${payment?.course_display_name || payment?.course_name || 'Enrolled Academic Course'}</td>
          </tr>
          <tr>
            <td style="padding: 4px 0;"><strong>${isSelfRegistered ? 'Candidate Enrolled:' : 'Student Enrolled:'}</strong></td>
            <td style="padding: 4px 0; text-align: right;">${student?.full_name || 'Enrolled Student'}</td>
          </tr>
          ${!isSelfRegistered ? `<tr>
            <td style="padding: 4px 0;"><strong>Parent / Guardian:</strong></td>
            <td style="padding: 4px 0; text-align: right;">${parent?.full_name || 'Parent'}</td>
          </tr>` : ''}
          <tr>
            <td style="padding: 4px 0;"><strong>Payment Method:</strong></td>
            <td style="padding: 4px 0; text-align: right;">Barclays Bank Wire Transfer (Verified)</td>
          </tr>
          <tr style="border-top: 1px solid #cbd5e1;">
            <td style="padding: 8px 0; font-size: 15px;"><strong>Total Paid:</strong></td>
            <td style="padding: 8px 0; text-align: right; font-size: 16px; font-weight: bold; color: #050167;">£${payment?.amount || '249.00'} GBP</td>
          </tr>
        </table>
      </div>

      <!-- Credentials Box -->
      <div class="card" style="border-left: 4px solid #40ffa7; background: #f0faff; margin-top: 16px;">
        <h3 style="margin: 0 0 10px 0; color: #001f3f; font-size: 15px;">🔑 Official Portal Access & Login Details</h3>
        <p style="margin: 0 0 12px 0; font-size: 13px; color: #475569;">
          ${isSelfRegistered
            ? 'Your student portal account is now fully active. Use the credentials below to sign in:'
            : 'Both parent and student accounts are fully active. Use the credentials below to sign in:'}
        </p>

        <!-- Student Login -->
        <div style="background: #ffffff; border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px; ${isSelfRegistered ? '' : 'margin-bottom: 10px;'}">
          <span style="display: block; font-size: 11px; font-weight: bold; color: #050167; text-transform: uppercase; letter-spacing: 0.5px;">Student Portal Credentials</span>
          <p style="margin: 4px 0; font-size: 13px;"><strong>Login Email:</strong> <span style="font-family: monospace; font-size: 13px; color: #001f3f;">${student?.email || parent?.email || 'N/A'}</span></p>
          <p style="margin: 4px 0; font-size: 13px;"><strong>Role:</strong> Student (Live Classroom, Whiteboard & Assignments)</p>
          <p style="margin: 4px 0; font-size: 13px;"><strong>Portal Link:</strong> <a href="${loginUrl}" style="color: #0284c7; font-weight: bold;">${loginUrl}</a></p>
        </div>

        ${!isSelfRegistered ? `<!-- Parent Login -->
        <div style="background: #ffffff; border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px;">
          <span style="display: block; font-size: 11px; font-weight: bold; color: #050167; text-transform: uppercase; letter-spacing: 0.5px;">Parent / Guardian Portal Credentials</span>
          <p style="margin: 4px 0; font-size: 13px;"><strong>Login Email:</strong> <span style="font-family: monospace; font-size: 13px; color: #001f3f;">${parent?.email || 'N/A'}</span></p>
          <p style="margin: 4px 0; font-size: 13px;"><strong>Role:</strong> Parent / Guardian (Attendance, Timetable & Watched Classes)</p>
          <p style="margin: 4px 0; font-size: 13px;"><strong>Portal Link:</strong> <a href="${loginUrl}" style="color: #0284c7; font-weight: bold;">${loginUrl}</a></p>
        </div>` : ''}

        <p style="margin: 12px 0 0 0; font-size: 12px; color: #64748b; line-height: 1.5;">
          <strong>Security Note:</strong> Please use the password chosen during your initial registration. If you ever need to reset your password, simply click <em>"Forgot password?"</em> on the sign-in page to receive a secure 1-click password reset link.
        </p>
      </div>

      <p style="margin-top: 16px;">${isSelfRegistered
        ? 'Your dedicated IELTS Student Dashboard, class schedule, and live virtual classroom access are now fully active.'
        : "The student's full timetable, homework calendar, and live virtual classroom access are now fully active."}</p>
    `,
    callToAction: {
      label: 'Sign In to Portal Now',
      url: loginUrl
    }
  });

  return await sendEmail({
    to: parent?.email || student?.email,
    subject: `Official Invoice [${invoiceNum}] & Portal Login Credentials — Beacon Bridge Academics`,
    html,
    senderType: 'admin'
  });
};

export const sendPaymentInvoiceAndCredentials = sendPaymentVerifiedReceipt;

// 4b. Automated 1-Hour Class Reminder Email (Sent to BOTH Student and Linked Parent)
export const sendClassUpcomingReminderEmail = async ({ recipient, recipientRole, student, parent, tutor, classInfo, roomUrl }) => {
  const targetEmail = recipient?.email || student?.email || parent?.email;
  if (!targetEmail) return;

  const isParent = recipientRole === 'parent' || (parent?.email && targetEmail.toLowerCase() === parent.email.toLowerCase() && student?.email && targetEmail.toLowerCase() !== student.email.toLowerCase());
  const recipientName = recipient?.full_name || (isParent ? parent?.full_name : student?.full_name) || 'Student';
  const studentName = student?.full_name || 'your child';
  const tutorName = tutor?.full_name || classInfo?.tutor?.full_name || 'Your Assigned Tutor';
  const classTitle = classInfo?.title || 'Scheduled Live Lecture';
  const schedObj = new Date(classInfo?.scheduled_at || Date.now() + 3600000);
  const scheduledTime = schedObj.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' });
  const scheduledDate = schedObj.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/London' });
  const roomCode = classInfo?.meeting_room_id || classInfo?.id || 'ROOM-LIVE';
  const clientUrl = process.env.CLIENT_URL || 'https://beaconbridgeacademics.co.uk';
  const directRoomUrl = roomUrl || (isParent ? `${clientUrl}/parent/dashboard` : `${clientUrl}/classroom/${roomCode}?as=student`);

  const introText = isParent
    ? `This is an automated reminder that <strong>${studentName}</strong>'s scheduled live interactive class starts in <strong>approximately 1 hour</strong>:`
    : `This is an automated reminder that your scheduled live interactive class begins in <strong>approximately 1 hour</strong>:`;

  const html = buildEmailTemplate({
    headerTitle: 'Live Class Starting in 1 Hour',
    contentHtml: `
      <p>Dear <strong>${recipientName}</strong>,</p>
      <p>${introText}</p>
      
      <div class="card" style="border-left: 4px solid #40ffa7; background: #f8fafc;">
        <h3 style="margin: 0 0 8px 0; color: #001f3f; font-size: 16px;">${classTitle}</h3>
        ${isParent ? `<p style="margin: 4px 0;"><strong>Student:</strong> ${studentName}</p>` : ''}
        <p style="margin: 4px 0;"><strong>Course:</strong> ${classInfo?.course?.title || 'Enrolled Course'}</p>
        <p style="margin: 4px 0;"><strong>Assigned Tutor:</strong> ${tutorName}</p>
        <p style="margin: 4px 0;"><strong>Date:</strong> ${scheduledDate}</p>
        <p style="margin: 4px 0;"><strong>Start Time:</strong> ${scheduledTime} UK Time (approx. 60 minutes from now)</p>
        <p style="margin: 4px 0;"><strong>Duration:</strong> ${classInfo?.duration_minutes || 60} Minutes</p>
      </div>

      <div style="margin: 16px 0; padding: 12px; background: #ecfdf5; border-radius: 8px; border: 1px solid #a7f3d0; font-size: 13px; color: #065f46;">
        <strong>Quick Checklist before joining:</strong>
        <ul style="margin: 6px 0 0 16px; padding: 0;">
          <li>Ensure camera and microphone permissions are allowed in the browser.</li>
          <li>Have a notebook ready for the live interactive whiteboard session.</li>
          <li>Log in 3–5 minutes early to confirm audio and video are ready.</li>
        </ul>
      </div>

      <p>${isParent ? 'You can monitor live class attendance directly from your Parent Portal:' : 'Click the button below to enter your private virtual classroom room:'}</p>
    `,
    callToAction: {
      label: isParent ? 'Open Parent Portal' : 'Enter Virtual Classroom Now',
      url: directRoomUrl
    }
  });

  return await sendEmail({
    to: targetEmail,
    subject: `⏰ 1-Hour Reminder: "${classTitle}" (${scheduledTime} UK) — Beacon Bridge Academics`,
    html,
    senderType: 'admin'
  });
};

// 4c. Automatic Email When a Tutor Schedules a Live Class (Sent to BOTH Student and Linked Parent)
export const sendClassScheduledEmail = async ({ recipient, recipientRole = 'student', student, tutor, classInfo }) => {
  const targetEmail = recipient?.email;
  if (!targetEmail) return;

  const isParent = recipientRole === 'parent';
  const recipientName = recipient?.full_name || (isParent ? 'Parent / Guardian' : 'Student');
  const studentName = student?.full_name || 'Student';
  const tutorName = tutor?.full_name || classInfo?.tutor?.full_name || 'Your Assigned Tutor';
  const classTitle = classInfo?.title || 'Scheduled Live Class';
  const courseTitle = classInfo?.course?.title || 'Enrolled Course';
  const schedObj = new Date(classInfo?.scheduled_at || Date.now());
  const scheduledDate = schedObj.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/London' });
  const scheduledTime = schedObj.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' });
  const clientUrl = process.env.CLIENT_URL || 'https://beaconbridgeacademics.co.uk';
  const ctaUrl = isParent ? `${clientUrl}/parent/dashboard` : `${clientUrl}/student/classes`;

  const introLine = isParent
    ? `Your child's assigned tutor, <strong>${tutorName}</strong>, has scheduled a new live class for <strong>${studentName}</strong>:`
    : `Your assigned tutor, <strong>${tutorName}</strong>, has scheduled a new live class for you:`;

  const html = buildEmailTemplate({
    headerTitle: 'New Live Class Scheduled',
    contentHtml: `
      <p>Dear <strong>${recipientName}</strong>,</p>
      <p>${introLine}</p>

      <div class="card" style="border-left: 4px solid #050167; background: #f8fafc;">
        <h3 style="margin: 0 0 8px 0; color: #050167; font-size: 16px;">${classTitle}</h3>
        ${isParent ? `<p style="margin: 4px 0;"><strong>Student:</strong> ${studentName}</p>` : ''}
        <p style="margin: 4px 0;"><strong>Course:</strong> ${courseTitle}</p>
        <p style="margin: 4px 0;"><strong>Tutor:</strong> ${tutorName}</p>
        <p style="margin: 4px 0;"><strong>Date:</strong> ${scheduledDate}</p>
        <p style="margin: 4px 0;"><strong>Time:</strong> ${scheduledTime} (UK Time)</p>
        <p style="margin: 4px 0;"><strong>Duration:</strong> ${classInfo?.duration_minutes || 60} Minutes</p>
      </div>

      <p style="font-size: 13px; color: #475569;">
        An automatic reminder email will also be sent <strong>1 hour before the class starts</strong>. When ${tutorName} starts the classroom, the live join button will unlock automatically in the portal.
      </p>
    `,
    callToAction: {
      label: isParent ? 'View Schedule in Parent Portal' : 'View My Live Class Schedule',
      url: ctaUrl
    }
  });

  return await sendEmail({
    to: targetEmail,
    subject: `📅 Live Class Scheduled: "${classTitle}" on ${scheduledDate} at ${scheduledTime} UK — Beacon Bridge Academics`,
    html,
    senderType: 'admin'
  });
};

// 4d. Automatic Email When a Tutor Starts a Live Class Immediately (Sent to BOTH Student and Linked Parent)
export const sendClassLiveNowEmail = async ({ recipient, recipientRole = 'student', student, tutor, classInfo }) => {
  const targetEmail = recipient?.email;
  if (!targetEmail) return;

  const isParent = recipientRole === 'parent';
  const recipientName = recipient?.full_name || (isParent ? 'Parent / Guardian' : 'Student');
  const studentName = student?.full_name || 'Student';
  const tutorName = tutor?.full_name || classInfo?.tutor?.full_name || 'Your Assigned Tutor';
  const classTitle = classInfo?.title || 'Live Class Session';
  const courseTitle = classInfo?.course?.title || 'Enrolled Course';
  const clientUrl = process.env.CLIENT_URL || 'https://beaconbridgeacademics.co.uk';
  const roomUrl = isParent
    ? `${clientUrl}/parent/dashboard`
    : `${clientUrl}/classroom/${classInfo?.meeting_room_id}?as=student`;

  const introLine = isParent
    ? `<strong>${tutorName}</strong> has just started a <strong>LIVE classroom session</strong> with <strong>${studentName}</strong>:`
    : `Your assigned tutor, <strong>${tutorName}</strong>, has just started your <strong>LIVE classroom session</strong>. Please join now:`;

  const html = buildEmailTemplate({
    headerTitle: '🔴 Live Class Started Now',
    contentHtml: `
      <p>Dear <strong>${recipientName}</strong>,</p>
      <p>${introLine}</p>

      <div class="card" style="border-left: 4px solid #e11d48; background: #fff1f2;">
        <h3 style="margin: 0 0 8px 0; color: #9f1239; font-size: 16px;">${classTitle}</h3>
        ${isParent ? `<p style="margin: 4px 0;"><strong>Student:</strong> ${studentName}</p>` : ''}
        <p style="margin: 4px 0;"><strong>Course:</strong> ${courseTitle}</p>
        <p style="margin: 4px 0;"><strong>Tutor:</strong> ${tutorName}</p>
        <p style="margin: 4px 0;"><strong>Status:</strong> <strong style="color: #e11d48;">LIVE NOW</strong></p>
      </div>
    `,
    callToAction: {
      label: isParent ? 'Open Parent Portal' : 'Join Live Classroom Now',
      url: roomUrl
    }
  });

  return await sendEmail({
    to: targetEmail,
    subject: `🔴 LIVE NOW: "${classTitle}" with ${tutorName} — Beacon Bridge Academics`,
    html,
    senderType: 'admin'
  });
};

// 5. Tutor Application Received Confirmation (Applicant)
export const sendTutorApplicationReceived = async ({ applicant }) => {
  const subjectsList = Array.isArray(applicant?.selected_subjects) && applicant.selected_subjects.length > 0
    ? applicant.selected_subjects.join(', ')
    : (Array.isArray(applicant?.subjects) ? applicant.subjects.join(', ') : applicant?.subjects || 'Academic Subjects');

  const html = buildEmailTemplate({
    headerTitle: 'Teacher Application Received',
    contentHtml: `
      <p>Dear <strong>${applicant?.full_name}</strong>,</p>
      <p>Thank you for submitting your application to join the instructional faculty at <strong>Beacon Bridge Academics</strong>.</p>
      
      <div class="card">
        <h3 style="margin: 0 0 10px 0; color: #065f46; font-size: 15px;">Application Overview</h3>
        <p style="margin: 4px 0;"><strong>Subjects Applied:</strong> ${subjectsList}</p>
        <p style="margin: 4px 0;"><strong>Safeguarding Policy:</strong> <span class="badge badge-green">Read & Acknowledged</span></p>
        <p style="margin: 4px 0;"><strong>3-Minute Video Submission:</strong> Received & Queued for Evaluation</p>
      </div>

      <p>Our academic superadmin team will review your qualifications, references, and introductory video. We will contact you within 2 business days regarding the next steps.</p>
    `,
    callToAction: {
      label: 'Beacon Bridge Faculty Portal',
      url: `${process.env.CLIENT_URL || 'https://beaconbridgeacademics.co.uk'}/apply-to-teach`
    }
  });

  return await sendEmail({
    to: applicant?.email,
    subject: `Teacher Application Acknowledgment — Beacon Bridge Academics`,
    html,
    senderType: 'admissions'
  });
};

// 5a. Admin Notification: New Tutor Application Submitted
export const sendTutorApplicationAdminAlert = async ({ applicant }) => {
  const subjectsList = Array.isArray(applicant?.selected_subjects) && applicant.selected_subjects.length > 0
    ? applicant.selected_subjects.join(', ')
    : (Array.isArray(applicant?.subjects) ? applicant.subjects.join(', ') : 'GCSE / Curriculum Subjects');
  const reviewUrl = `${process.env.CLIENT_URL || 'https://beaconbridgeacademics.co.uk'}/admin/tutor-applications`;

  const html = buildEmailTemplate({
    headerTitle: 'New Tutor Application Submitted',
    contentHtml: `
      <p>A new GCSE educator has submitted an application via <strong>Teach With Us</strong> and is awaiting Superadmin review:</p>
      
      <div class="card" style="border-left: 4px solid #050167;">
        <h3 style="margin: 0 0 10px 0; color: #050167; font-size: 16px;">Applicant Profile</h3>
        <p style="margin: 4px 0;"><strong>Full Name:</strong> ${applicant?.full_name || 'N/A'}</p>
        <p style="margin: 4px 0;"><strong>Email:</strong> <a href="mailto:${applicant?.email}">${applicant?.email || 'N/A'}</a></p>
        <p style="margin: 4px 0;"><strong>Phone / WhatsApp:</strong> ${applicant?.phone || 'N/A'}</p>
        <p style="margin: 4px 0;"><strong>Location:</strong> ${applicant?.location || 'N/A'}</p>
        <p style="margin: 4px 0;"><strong>Qualification:</strong> ${applicant?.highest_qualification || 'N/A'}</p>
        <p style="margin: 4px 0;"><strong>Experience:</strong> ${applicant?.years_experience || 'N/A'}</p>
        <p style="margin: 4px 0;"><strong>GCSE Subjects Applied:</strong> <span class="badge badge-green">${subjectsList}</span></p>
        <p style="margin: 4px 0;"><strong>DBS Status:</strong> ${applicant?.dbs_status || 'Declared'}</p>
        <p style="margin: 4px 0;"><strong>Safeguarding Signed:</strong> ${applicant?.safeguarding_signature || 'Yes'}</p>
        ${applicant?.video_url ? `<p style="margin: 6px 0 0 0;"><strong>3-Min Intro Video:</strong> <a href="${applicant.video_url}" style="color: #0284c7;">Watch Video Submission</a></p>` : ''}
        ${applicant?.cv_url ? `<p style="margin: 4px 0 0 0;"><strong>CV Document:</strong> <a href="${applicant.cv_url}" style="color: #0284c7;">Open Uploaded CV</a></p>` : ''}
      </div>

      ${applicant?.bio ? `<div class="card"><h4 style="margin: 0 0 6px 0; color: #001f3f;">Applicant Bio</h4><p style="margin: 0; font-size: 13px; color: #475569;">${applicant.bio}</p></div>` : ''}

      <p>Review the applicant's video, documents, and safeguarding compliance in the Admin Portal to approve or reject this application.</p>
    `,
    callToAction: {
      label: 'Review Application in Admin Portal',
      url: reviewUrl
    }
  });

  const recipients = [...new Set([DEFAULT_ADMIN_EMAIL, DEFAULT_INFO_EMAIL].filter(Boolean))];
  const results = [];
  for (const recipient of recipients) {
    const res = await sendEmail({
      to: recipient,
      subject: `[NEW TUTOR APPLICATION] ${applicant?.full_name || 'Applicant'} — ${subjectsList}`,
      html,
      senderType: 'admissions',
      replyTo: applicant?.email || undefined
    });
    results.push(res);
  }
  return results[0] || { success: true };
};

// 5b. Tutor Application Approved & Account Provisioned Notification
export const sendTutorApprovalEmail = async ({ applicant, tempPassword }) => {
  const loginUrl = `${process.env.CLIENT_URL || 'https://beaconbridgeacademics.co.uk'}/login`;
  const subjectsDisplay = Array.isArray(applicant?.selected_subjects) 
    ? applicant.selected_subjects.join(', ') 
    : (Array.isArray(applicant?.subjects) ? applicant.subjects.join(', ') : 'Assigned Academic Curricula');

  const html = buildEmailTemplate({
    headerTitle: 'Welcome to the Beacon Bridge Teaching Faculty',
    contentHtml: `
      <p>Dear <strong>${applicant?.full_name}</strong>,</p>
      <p>We are thrilled to inform you that your application to join the instructional faculty at <strong>Beacon Bridge Academics</strong> has been reviewed and <strong style="color: #059669;">officially approved</strong>!</p>
      
      <div class="card" style="border-left: 4px solid #10b981; background: #ecfdf5;">
        <h3 style="margin: 0 0 10px 0; color: #065f46; font-size: 16px;">Your Faculty Portal Credentials</h3>
        <p style="margin: 4px 0;"><strong>Faculty Role:</strong> Curriculum-Trained Educator & GCSE Specialist</p>
        <p style="margin: 4px 0;"><strong>Assigned Subject(s):</strong> ${subjectsDisplay}</p>
        <p style="margin: 4px 0;"><strong>Portal Login Email:</strong> <span style="font-family: monospace; font-weight: bold;">${applicant?.email}</span></p>
        <p style="margin: 4px 0;"><strong>Temporary Password:</strong> <span style="font-family: monospace; font-weight: bold; background: #fef08a; padding: 2px 8px; border-radius: 4px; font-size: 15px;">${tempPassword}</span></p>
        <p style="margin: 8px 0 0 0; font-size: 12px; color: #64748b;"><em>For security, please change your password upon your first login via Platform Settings.</em></p>
      </div>

      <div class="card">
        <h3 style="margin: 0 0 10px 0; color: #1e3a8a; font-size: 15px;">Next Faculty Steps</h3>
        <ul style="margin: 0; padding-left: 20px; line-height: 1.6; color: #334155;">
          <li>Log into your <strong>Tutor Portal</strong> to review your course schedules and assigned student lecture halls.</li>
          <li>Familiarize yourself with the <strong>Live Virtual Classroom</strong> and interactive whiteboard tools.</li>
          <li>Review student cohort diagnostic profiles and curriculum roadmaps.</li>
        </ul>
      </div>

      <p>If you have any questions before conducting your first session, please reach out to our Faculty Administration at <a href="mailto:admin@beaconbridgeacademics.co.uk" style="color: #059669;">admin@beaconbridgeacademics.co.uk</a>.</p>
    `,
    callToAction: {
      label: 'Log In to Tutor Portal',
      url: loginUrl
    }
  });

  return await sendEmail({
    to: applicant?.email,
    subject: `Congratulations! Your Faculty Application Has Been Approved — Beacon Bridge Academics`,
    html,
    senderType: 'admin'
  });
};

// 5c. Tutor Waiting List Confirmation Email (Applicant)
export const sendTutorWaitlistReceived = async ({ entry }) => {
  const safeName = escapeHtml(entry?.full_name || 'Educator');
  const safeRef = escapeHtml(entry?.id || '');
  const subjectsList = Array.isArray(entry?.selected_subjects) && entry.selected_subjects.length > 0
    ? entry.selected_subjects.map((s) => escapeHtml(s)).join(', ')
    : 'GCSE Subjects';

  const html = buildEmailTemplate({
    headerTitle: "You're on the GCSE Tutor Waiting List",
    contentHtml: `
      <p>Dear <strong>${safeName}</strong>,</p>
      <p>Thank you for registering your interest in teaching GCSE with <strong>Beacon Bridge Academics</strong>. We've received your details and added you to our priority <strong>GCSE Tutor Waiting List</strong>.</p>

      <div class="card" style="border-left: 4px solid #10b981;">
        <h3 style="margin: 0 0 10px 0; color: #065f46; font-size: 15px;">Waitlist Registration Summary</h3>
        <p style="margin: 4px 0;"><strong>Reference ID:</strong> <span style="font-family: monospace;">${safeRef}</span></p>
        <p style="margin: 4px 0;"><strong>GCSE Subject Specialisms:</strong> ${subjectsList}</p>
        <p style="margin: 4px 0;"><strong>3-Minute Video Intro:</strong> <span class="badge badge-green">Received for Panel Review</span></p>
        <p style="margin: 4px 0;"><strong>Safeguarding Policy (v2.4):</strong> <span class="badge badge-green">Acknowledged & Signed</span></p>
      </div>

      <p><strong>What happens next?</strong></p>
      <p>We are launching soon and will review your profile and 3-minute introductory video as onboarding opens. You will be among the first educators we contact when positions open up.</p>
      <p style="font-size: 12px; color: #64748b;"><em>Please note: joining the tutor waiting list does not guarantee a position or constitute an offer of employment. Full Enhanced DBS vetting and verification are completed if you are invited to onboard.</em></p>
      <p>We're excited to have you with us!</p>
    `
  });

  return await sendEmail({
    to: entry?.email,
    subject: `You're on the GCSE Tutor Waiting List — Beacon Bridge Academics`,
    html,
    senderType: 'admissions'
  });
};

// 5d. Admin Notification: New Tutor Joined the Waiting List
export const sendTutorWaitlistAdminAlert = async ({ entry }) => {
  const safeName = escapeHtml(entry?.full_name || 'N/A');
  const safeEmail = escapeHtml(entry?.email || 'N/A');
  const safePhone = escapeHtml(entry?.phone || 'N/A');
  const safeLocation = escapeHtml(entry?.location || 'N/A');
  const safeQual = escapeHtml(entry?.highest_qualification || 'N/A');
  const safeRole = escapeHtml(entry?.current_role || entry?.current_position || 'N/A');
  const safeExp = escapeHtml(entry?.years_experience || 'N/A');
  const safeDbs = escapeHtml(entry?.dbs_status || 'Declared');
  const safeDbsCert = entry?.dbs_certificate_number ? escapeHtml(entry.dbs_certificate_number) : '';
  const safeSig = escapeHtml(entry?.safeguarding_signature || 'Signed');
  const safeApproach = entry?.teaching_approach ? escapeHtml(entry.teaching_approach) : '';
  const subjectsList = Array.isArray(entry?.selected_subjects) && entry.selected_subjects.length > 0
    ? entry.selected_subjects.map((s) => escapeHtml(s)).join(', ')
    : 'GCSE Subjects';

  const baseApiUrl = process.env.SERVER_PUBLIC_URL || 'https://beaconbridge-server-production.up.railway.app';
  const resolveDocUrl = (u) => (!u ? '' : u.startsWith('http') ? u : `${baseApiUrl}${u}`);
  const reviewUrl = `${process.env.CLIENT_URL || 'https://beaconbridgeacademics.co.uk'}/admin/tutor-waitlist`;

  const html = buildEmailTemplate({
    headerTitle: 'New GCSE Tutor Waitlist Registration',
    contentHtml: `
      <p>A new GCSE educator has joined the <strong>Tutor Waiting List</strong> via <strong>tutors.beaconbridgeacademics.co.uk</strong>:</p>

      <div class="card" style="border-left: 4px solid #050167;">
        <h3 style="margin: 0 0 10px 0; color: #050167; font-size: 16px;">Waitlisted Educator Profile</h3>
        <p style="margin: 4px 0;"><strong>Full Legal Name:</strong> ${safeName}</p>
        <p style="margin: 4px 0;"><strong>Email:</strong> <a href="mailto:${safeEmail}">${safeEmail}</a></p>
        <p style="margin: 4px 0;"><strong>Phone / WhatsApp:</strong> ${safePhone}</p>
        <p style="margin: 4px 0;"><strong>Location:</strong> ${safeLocation}</p>
        <p style="margin: 4px 0;"><strong>Qualification:</strong> ${safeQual}</p>
        <p style="margin: 4px 0;"><strong>Current Role & Experience:</strong> ${safeRole} (${safeExp})</p>
        <p style="margin: 4px 0;"><strong>GCSE Subjects:</strong> <span class="badge badge-green">${subjectsList}</span></p>
        <p style="margin: 4px 0;"><strong>DBS Status:</strong> ${safeDbs}${safeDbsCert ? ` (Cert: ${safeDbsCert})` : ''}</p>
        <p style="margin: 4px 0;"><strong>Safeguarding v2.4 Signed:</strong> ${safeSig}</p>
        ${entry?.video_url ? `<p style="margin: 8px 0 0 0;"><strong>3-Min Intro Video:</strong> <a href="${escapeHtml(entry.video_url)}" style="color: #0284c7;">Watch Video Submission</a></p>` : ''}
        ${entry?.cv_url ? `<p style="margin: 4px 0 0 0;"><strong>CV / Resume:</strong> <a href="${escapeHtml(resolveDocUrl(entry.cv_url))}" style="color: #0284c7;">Open Uploaded CV</a></p>` : ''}
        ${entry?.degree_certificate_url ? `<p style="margin: 4px 0 0 0;"><strong>Degree Certificate:</strong> <a href="${escapeHtml(resolveDocUrl(entry.degree_certificate_url))}" style="color: #0284c7;">Open Degree Certificate</a></p>` : ''}
        ${entry?.teaching_licence_url ? `<p style="margin: 4px 0 0 0;"><strong>Teaching Licence / QTS:</strong> <a href="${escapeHtml(resolveDocUrl(entry.teaching_licence_url))}" style="color: #0284c7;">Open Licence</a></p>` : ''}
      </div>

      ${safeApproach ? `<div class="card"><h4 style="margin: 0 0 6px 0; color: #001f3f;">Pedagogical Statement</h4><p style="margin: 0; font-size: 13px; color: #475569;">${safeApproach}</p></div>` : ''}

      <p>Open the <strong>Tutor Waitlist</strong> section in the Superadmin Portal to review their 3-minute video, shortlist, or invite them when onboarding opens.</p>
    `,
    callToAction: {
      label: 'View in Tutor Waitlist Portal',
      url: reviewUrl
    }
  });

  const recipients = [...new Set([DEFAULT_ADMIN_EMAIL, DEFAULT_INFO_EMAIL].filter(Boolean))];
  const results = [];
  for (const recipient of recipients) {
    const res = await sendEmail({
      to: recipient,
      subject: `[TUTOR WAITLIST] ${entry?.full_name || 'New Tutor'} — ${Array.isArray(entry?.selected_subjects) ? entry.selected_subjects.slice(0, 3).join(', ') : 'GCSE'}`,
      html,
      senderType: 'admissions',
      replyTo: entry?.email || undefined
    });
    results.push(res);
  }
  return results[0] || { success: true };
};

// 5e. Tutor Waitlist Onboarding Invitation Email (Sent when Admin invites a waitlisted tutor)
export const sendTutorWaitlistInviteEmail = async ({ entry, customMessage = '' }) => {
  const safeName = escapeHtml(entry?.full_name || 'Educator');
  const safeCustom = customMessage ? escapeHtml(customMessage) : '';
  const subjectsList = Array.isArray(entry?.selected_subjects) && entry.selected_subjects.length > 0
    ? entry.selected_subjects.map((s) => escapeHtml(s)).join(', ')
    : 'GCSE Subjects';
  const applyUrl = `${process.env.CLIENT_URL || 'https://beaconbridgeacademics.co.uk'}/apply-to-teach`;

  const html = buildEmailTemplate({
    headerTitle: 'You Are Invited to Onboard — Beacon Bridge Academics',
    contentHtml: `
      <p>Dear <strong>${safeName}</strong>,</p>
      <p>Great news! Tutor onboarding is now open at <strong>Beacon Bridge Academics</strong>, and following our review of your waiting list profile and 3-minute video introduction, we would love to invite you to the next stage of onboarding for <strong>${subjectsList}</strong>.</p>

      ${safeCustom ? `<div class="card" style="border-left: 4px solid #050167;"><h4 style="margin: 0 0 6px 0; color: #050167;">Message from Our Admissions Team</h4><p style="margin: 0; font-size: 13px; color: #334155;">${safeCustom}</p></div>` : ''}

      <div class="card" style="border-left: 4px solid #10b981; background: #ecfdf5;">
        <h3 style="margin: 0 0 8px 0; color: #065f46; font-size: 15px;">Next Onboarding Steps</h3>
        <ul style="margin: 0; padding-left: 20px; line-height: 1.6; color: #334155;">
          <li>Reply directly to this email with your availability for a short onboarding & vetting check.</li>
          <li>Have your Enhanced DBS details (or Update Service number) and proof of ID ready for statutory verification.</li>
          <li>Once vetting is complete, your official Beacon Bridge Tutor Portal credentials will be issued.</li>
        </ul>
      </div>

      <p>If you have any questions, reply to this email or contact us at <a href="mailto:${DEFAULT_INFO_EMAIL}" style="color: #059669;">${DEFAULT_INFO_EMAIL}</a>.</p>
    `,
    callToAction: {
      label: 'Visit Beacon Bridge Academics',
      url: applyUrl
    }
  });

  return await sendEmail({
    to: entry?.email,
    subject: `Onboarding Invitation — Beacon Bridge Academics Tutor Faculty`,
    html,
    senderType: 'admissions',
    replyTo: DEFAULT_INFO_EMAIL
  });
};

// 6. Direct Tutor Message to Student / Parent (Dynamic tutor.{name}@beaconbridgeacademics.co.uk)
export const sendTutorMessage = async ({ tutor, student, parent, subject, messageBody, classInfo }) => {
  const recipientEmail = student?.email || parent?.email;
  const tutorName = tutor?.full_name || 'Your Assigned Tutor';

  const html = buildEmailTemplate({
    headerTitle: `Message from ${tutorName}`,
    contentHtml: `
      <p>Dear <strong>${student?.full_name || 'Student'}</strong>,</p>
      <p>Your tutor, <strong>${tutorName}</strong>, has sent you an academic update regarding <em>${classInfo?.title || 'your coursework'}</em>:</p>
      
      <div class="card" style="border-left: 4px solid #059669; font-style: italic;">
        "${messageBody}"
      </div>

      <p>You can reply directly to this email to contact ${tutorName}, or log in to your live classroom workspace.</p>
    `,
    callToAction: {
      label: 'Open Virtual Classroom',
      url: `${process.env.CLIENT_URL || 'https://beaconbridgeacademics.co.uk'}/student/dashboard`
    }
  });

  return await sendEmail({
    to: recipientEmail,
    subject: `[Tutor Note] ${subject || 'Academic Feedback'} — ${tutorName}`,
    html,
    text: messageBody,
    senderType: 'tutor',
    tutor
  });
};

// 7. Academic Consultation Booking Notification (Dispatched to info@beaconbridgeacademics.co.uk & Parent)
export const sendConsultationBookingNotifications = async (consultation) => {
  const infoEmail = process.env.SUPPORT_EMAIL || 'info@beaconbridgeacademics.co.uk';

  // 1. Email to Platform Operations & Info Inbox (info@beaconbridgeacademics.co.uk)
  const staffHtml = buildEmailTemplate({
    headerTitle: 'New 1-on-1 Academic Consultation Booked',
    contentHtml: `
      <p>A new UK 1-on-1 academic consultation has been scheduled through the Beacon Bridge Academics portal.</p>
      
      <div class="card" style="border-left: 4px solid #059669;">
        <h3 style="margin: 0 0 10px 0; color: #065f46; font-size: 16px;">Consultation Appointment Details</h3>
        <p style="margin: 4px 0;"><strong>Advisor:</strong> ${consultation.consultant_name || 'Mr. Gideon Babs'}</p>
        <p style="margin: 4px 0;"><strong>Scheduled Slot:</strong> <span class="badge badge-gold">${consultation.consultation_day} &bull; ${consultation.consultation_time}</span></p>
        <p style="margin: 4px 0;"><strong>Specific Date:</strong> ${consultation.consultation_date || 'Upcoming'}</p>
        <p style="margin: 4px 0;"><strong>Format / Mode:</strong> ${consultation.mode || 'Live Interactive Video'}</p>
      </div>

      <div class="card">
        <h3 style="margin: 0 0 10px 0; color: #1e3a8a; font-size: 15px;">Parent & Student Information</h3>
        <p style="margin: 4px 0;"><strong>Parent / Guardian:</strong> ${consultation.parent_name}</p>
        <p style="margin: 4px 0;"><strong>Student Name:</strong> ${consultation.student_name}</p>
        <p style="margin: 4px 0;"><strong>Email:</strong> <a href="mailto:${consultation.email}">${consultation.email}</a></p>
        <p style="margin: 4px 0;"><strong>UK Phone / WhatsApp:</strong> <a href="tel:${consultation.phone}">${consultation.phone}</a></p>
        <p style="margin: 4px 0;"><strong>Curriculum & Level:</strong> ${consultation.curriculum}</p>
        <p style="margin: 4px 0;"><strong>Subject(s):</strong> ${consultation.subjects || 'General Academic Assessment'}</p>
        <p style="margin: 4px 0;"><strong>Exam Board:</strong> ${consultation.exam_board || 'AQA / Edexcel'}</p>
        <p style="margin: 4px 0;"><strong>Current Grade:</strong> ${consultation.current_grade || 'N/A'} &rarr; <strong>Target Grade:</strong> ${consultation.target_grade || 'N/A'}</p>
        ${consultation.notes ? `<p style="margin: 8px 0 0 0; padding-top: 8px; border-top: 1px dashed #cbd5e1;"><strong>Specific Learning Notes / Goals:</strong><br/><em>"${consultation.notes}"</em></p>` : ''}
      </div>
    `,
    callToAction: {
      label: 'Open Admin Portal',
      url: `${process.env.CLIENT_URL || 'https://beaconbridgeacademics.co.uk'}/admin/dashboard`
    }
  });

  // 2. Email Confirmation to Parent / Student
  const parentHtml = buildEmailTemplate({
    headerTitle: 'Academic Consultation Confirmed',
    contentHtml: `
      <p>Dear <strong>${consultation.parent_name}</strong>,</p>
      <p>Thank you for scheduling a private academic consultation for <strong>${consultation.student_name}</strong> with <strong>Beacon Bridge Academics</strong>.</p>
      
      <div class="card" style="background: #ecfdf5; border-color: #a7f3d0;">
        <h3 style="margin: 0 0 10px 0; color: #065f46; font-size: 16px;">Confirmed Appointment Details</h3>
        <p style="margin: 4px 0;"><strong>Academic Advisor:</strong> ${consultation.consultant_name || 'Mr. Gideon Babs (Head of Academic Advisory)'}</p>
        <p style="margin: 4px 0;"><strong>Day & Time:</strong> <span class="badge badge-green">${consultation.consultation_day} &bull; ${consultation.consultation_time}</span></p>
        <p style="margin: 4px 0;"><strong>Curriculum / Target:</strong> ${consultation.curriculum} &bull; ${consultation.subjects || 'All Core Subjects'}</p>
        <p style="margin: 4px 0;"><strong>Exam Board:</strong> ${consultation.exam_board || 'AQA / Edexcel'}</p>
        <p style="margin: 4px 0;"><strong>Format:</strong> ${consultation.mode || 'Live Interactive Video'}</p>
        <p style="margin: 4px 0;"><strong>Booking Reference:</strong> <code style="font-weight: 800; color: #065f46;">BBA-CNS-${consultation.id?.substring(0, 8)?.toUpperCase()}</code></p>
      </div>

      <div class="card">
        <h4 style="margin: 0 0 8px 0; color: #1e3a8a;">What to expect during the consultation:</h4>
        <ul style="margin: 0; padding-left: 20px; line-height: 1.6;">
          <li>A comprehensive review of ${consultation.student_name}'s current academic performance and exam board requirements.</li>
          <li>Identification of syllabus knowledge gaps, exam technique hurdles, and revision timelines.</li>
          <li>A tailored tuition plan and matching with an Oxford/Cambridge or Russell Group subject specialist tutor.</li>
        </ul>
      </div>

      <p>Our advisor will send a direct meeting link 24 hours prior to the session. If you have any questions or need to reschedule, please email <a href="mailto:info@beaconbridgeacademics.co.uk" style="color: #059669;">info@beaconbridgeacademics.co.uk</a>.</p>
    `,
    callToAction: {
      label: 'Visit Beacon Bridge Academics',
      url: `${process.env.CLIENT_URL || 'https://beaconbridgeacademics.co.uk'}`
    }
  });

  // Dispatch staff notification to info@beaconbridgeacademics.co.uk
  const staffNotice = await sendEmail({
    to: infoEmail,
    subject: `[New Consultation Booked] ${consultation.student_name} (${consultation.curriculum}) — ${consultation.consultation_day} ${consultation.consultation_time}`,
    html: staffHtml,
    senderType: 'admissions',
    replyTo: consultation.email
  });

  // Dispatch confirmation to parent
  let parentNotice = { success: true };
  if (consultation.email) {
    parentNotice = await sendEmail({
      to: consultation.email,
      subject: `Consultation Confirmed: ${consultation.student_name} with Beacon Bridge Academics`,
      html: parentHtml,
      senderType: 'admissions'
    });
  }

  return { staffNotice, parentNotice };
};

// 8. Public Contact Us Academic Enquiry -> Direct to info@beaconbridgeacademics.co.uk
export const sendContactInquiryEmail = async ({ name, email, phone, curriculum, subject, message }) => {
  const infoEmail = DEFAULT_INFO_EMAIL;
  const safeName = escapeHtml((name || 'Website Visitor').trim());
  const safeEmail = escapeHtml((email || '').trim());
  const rawEmail = stripHeaderBreaks(email || '');
  const safePhone = escapeHtml((phone || 'Not provided').trim());
  const safeCurriculum = escapeHtml((curriculum || 'General').trim());
  const safeSubject = escapeHtml((subject || 'General Academic Enquiry').trim());
  const safeMessage = escapeHtml((message || '').trim()).replace(/\n/g, '<br/>');

  const staffHtml = buildEmailTemplate({
    headerTitle: 'New Website Contact Enquiry',
    contentHtml: `
      <p>A new enquiry has been submitted through the <strong>Contact Us</strong> page on Beacon Bridge Academics:</p>
      <div class="card" style="border-left: 4px solid #050167;">
        <h3 style="margin: 0 0 10px 0; color: #050167; font-size: 16px;">Sender &amp; Academic Details</h3>
        <p style="margin: 4px 0;"><strong>Full Name:</strong> ${safeName}</p>
        <p style="margin: 4px 0;"><strong>Email Address:</strong> <a href="mailto:${safeEmail}" style="color: #0284c7;">${safeEmail}</a></p>
        <p style="margin: 4px 0;"><strong>Phone / WhatsApp:</strong> ${safePhone}</p>
        <p style="margin: 4px 0;"><strong>Target Level:</strong> <span class="badge badge-green">${safeCurriculum}</span></p>
        <p style="margin: 4px 0;"><strong>Subject(s) Needed:</strong> ${safeSubject}</p>
        <p style="margin: 4px 0;"><strong>Submitted At:</strong> ${new Date().toLocaleString('en-GB')}</p>
      </div>
      <div class="card" style="background: #ffffff; border-left: 4px solid #059669;">
        <h4 style="margin: 0 0 8px 0; color: #065f46;">Enquiry Message</h4>
        <p style="margin: 0; color: #1e293b; line-height: 1.65;">${safeMessage}</p>
      </div>
      <p style="font-size: 12px; color: #64748b;">Tip: Click <strong>Reply</strong> in your inbox to respond directly to <strong>${safeEmail}</strong>.</p>
    `
  });

  const staffNotice = await sendEmail({
    to: infoEmail,
    subject: `[Contact Enquiry] ${stripHeaderBreaks(name || 'Visitor')} — ${stripHeaderBreaks(curriculum || 'General')} (${stripHeaderBreaks(subject || 'Enquiry')})`,
    html: staffHtml,
    text: `New Contact Enquiry\nName: ${name || ''}\nEmail: ${rawEmail}\nPhone: ${phone || 'Not provided'}\nLevel: ${curriculum || 'General'}\nSubject(s): ${subject || 'General'}\n\nMessage:\n${message || ''}`,
    senderType: 'info',
    replyTo: rawEmail || infoEmail
  });

  // Send acknowledgement to sender so they know info@ received it
  let senderAck = { success: true };
  if (rawEmail) {
    const ackHtml = buildEmailTemplate({
      headerTitle: 'We Have Received Your Enquiry',
      contentHtml: `
        <p>Dear <strong>${safeName}</strong>,</p>
        <p>Thank you for contacting <strong>Beacon Bridge Academics</strong>. Your academic enquiry has been delivered directly to our team at <a href="mailto:${infoEmail}" style="color: #059669;">${infoEmail}</a>.</p>
        <div class="card">
          <p style="margin: 4px 0;"><strong>Target Level:</strong> ${safeCurriculum}</p>
          <p style="margin: 4px 0;"><strong>Subject(s):</strong> ${safeSubject}</p>
          <p style="margin: 8px 0 0 0; color: #475569;"><strong>Your Message:</strong><br/>${safeMessage}</p>
        </div>
        <p>An academic coordinator will review your enquiry and reply within one business day. For urgent enquiries, you can also reach us on WhatsApp at <strong>+44 7414 663733</strong>.</p>
      `,
      callToAction: {
        label: 'Book a Free 20-Min Consultation',
        url: `${process.env.CLIENT_URL || 'https://beaconbridgeacademics.co.uk'}/book-consultation`
      }
    });

    senderAck = await sendEmail({
      to: rawEmail,
      subject: 'Thank You for Contacting Beacon Bridge Academics',
      html: ackHtml,
      senderType: 'info',
      replyTo: infoEmail
    });
  }

  return { staffNotice, senderAck };
};

// ---------------------------------------------------------------------------
// 13. Official Institutional Correspondence Composer (Admin -> Government / Partners)
//     Always dispatches from admin@beaconbridgeacademics.co.uk with letterhead,
//     headline banner, inline images anywhere in body, file attachments, and
//     institutional "Who We Are" footer.
// ---------------------------------------------------------------------------

const MIME_BY_EXT = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.csv': 'text/csv',
  '.txt': 'text/plain'
};

const resolveSafeUploadDiskPath = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  let relPath = rawUrl.trim();
  // Accept absolute URL pointing to our own /uploads/... endpoint as well
  try {
    if (/^https?:\/\//i.test(relPath)) {
      const parsed = new URL(relPath);
      if (parsed.pathname.startsWith('/uploads/')) {
        relPath = parsed.pathname;
      } else {
        return null;
      }
    }
  } catch {
    return null;
  }

  if (!relPath.startsWith('/uploads/')) return null;
  const filename = path.basename(decodeURIComponent(relPath.slice('/uploads/'.length)));
  if (!filename || filename.includes('..') || filename.includes('/') || filename.includes('\\')) return null;

  const resolved = path.resolve(EMAIL_UPLOAD_DIR, filename);
  const rootDir = path.resolve(EMAIL_UPLOAD_DIR);
  if (!resolved.startsWith(rootDir)) return null;
  if (!fs.existsSync(resolved)) return null;
  const stat = fs.statSync(resolved);
  if (!stat.isFile()) return null;

  const ext = path.extname(filename).toLowerCase();
  return {
    fullPath: resolved,
    filename,
    size: stat.size,
    contentType: MIME_BY_EXT[ext] || 'application/octet-stream'
  };
};

const formatInlineMarkdownForEmail = (rawLine) => {
  // Escape HTML first so zero untrusted tags can ever enter email HTML
  let safe = escapeHtml(rawLine || '');

  // Safe markdown links: [label](https://... or mailto:...)
  safe = safe.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, rawHref) => {
    const unescapedHref = rawHref.replace(/&amp;/g, '&').trim();
    const isMailto = /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(unescapedHref);
    if (isMailto || isSafeUrl(unescapedHref, { allowRelative: false, allowEmpty: false })) {
      return `<a href="${escapeHtml(unescapedHref)}" style="color: #050167; font-weight: 600; text-decoration: underline;">${label}</a>`;
    }
    return label;
  });

  // Bold **text** and Italic *text*
  safe = safe.replace(/\*\*([^*]+)\*\*/g, '<strong style="color: #0f172a;">$1</strong>');
  safe = safe.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, '$1<em>$2</em>');
  return safe;
};

const IMAGE_WIDTH_MAP = {
  full: '100%',
  medium: '460px',
  compact: '280px'
};

/**
 * Compiles structured markdown-style official email body (with inline images placed anywhere)
 * into clean, Outlook/Gmail/Exchange-compatible inline-styled HTML and extracts CID inline attachments.
 */
export const compileOfficialEmailBody = (rawBody = '', { embedLocalImages = false, publicApiOrigin = '' } = {}) => {
  const lines = String(rawBody || '').replace(/\r\n/g, '\n').split('\n');
  const htmlBlocks = [];
  const inlineAttachments = [];
  const plainLines = [];
  let inlineCounter = 0;

  let i = 0;
  while (i < lines.length) {
    const trimmed = lines[i].trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Horizontal divider
    if (/^[-*_]{3,}$/.test(trimmed)) {
      htmlBlocks.push('<hr style="border: none; border-top: 1px solid #cbd5e1; margin: 22px 0;" />');
      plainLines.push('----------------------------------------');
      i += 1;
      continue;
    }

    // Standalone Inline Image anywhere in body: ![Caption](url) or ![Caption](url|medium)
    const imgMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (imgMatch) {
      const rawCaption = imgMatch[1].trim();
      const rawTarget = imgMatch[2].trim();
      const [rawSrcPart, rawSizeKey] = rawTarget.split('|').map((s) => s.trim());
      const sizeKey = IMAGE_WIDTH_MAP[rawSizeKey] ? rawSizeKey : 'full';
      const maxWidthCss = IMAGE_WIDTH_MAP[sizeKey];

      let finalImgSrc = null;
      const diskFile = resolveSafeUploadDiskPath(rawSrcPart);
      if (diskFile && embedLocalImages) {
        inlineCounter += 1;
        const cid = `official-img-${inlineCounter}-${Date.now()}@${EMAIL_DOMAIN}`;
        const buf = fs.readFileSync(diskFile.fullPath);
        inlineAttachments.push({
          filename: diskFile.filename,
          content: buf,
          contentType: diskFile.contentType,
          cid,
          size: buf.length
        });
        finalImgSrc = `cid:${cid}`;
      } else if (diskFile && publicApiOrigin) {
        finalImgSrc = `${publicApiOrigin.replace(/\/$/, '')}/uploads/${encodeURIComponent(diskFile.filename)}`;
      } else if (isSafeUrl(rawSrcPart, { allowRelative: true, allowEmpty: false })) {
        if (rawSrcPart.startsWith('/uploads/') && publicApiOrigin) {
          finalImgSrc = `${publicApiOrigin.replace(/\/$/, '')}${rawSrcPart}`;
        } else {
          finalImgSrc = rawSrcPart;
        }
      }

      if (finalImgSrc) {
        const safeAlt = escapeHtml(rawCaption || 'Embedded illustration');
        const captionHtml = rawCaption
          ? `<div style="margin-top: 8px; font-size: 12px; color: #64748b; font-style: italic; text-align: center;">${escapeHtml(rawCaption)}</div>`
          : '';
        htmlBlocks.push(`
          <div style="margin: 22px 0; text-align: center;">
            <img src="${escapeHtml(finalImgSrc)}" alt="${safeAlt}" style="max-width: ${maxWidthCss}; width: 100%; height: auto; border-radius: 10px; border: 1px solid #e2e8f0; display: block; margin: 0 auto;" />
            ${captionHtml}
          </div>
        `);
        plainLines.push(rawCaption ? `[Image: ${rawCaption}]` : '[Image]');
      }
      i += 1;
      continue;
    }

    // Section Headings (## and ###)
    if (trimmed.startsWith('## ')) {
      const headingText = trimmed.slice(3).trim();
      htmlBlocks.push(
        `<h2 style="margin: 24px 0 10px 0; padding-bottom: 6px; border-bottom: 2px solid #e2e8f0; font-size: 18px; font-weight: 800; color: #050167; line-height: 1.35;">${formatInlineMarkdownForEmail(headingText)}</h2>`
      );
      plainLines.push(`\n${headingText.toUpperCase()}`);
      i += 1;
      continue;
    }
    if (trimmed.startsWith('### ')) {
      const headingText = trimmed.slice(4).trim();
      htmlBlocks.push(
        `<h3 style="margin: 18px 0 8px 0; font-size: 15px; font-weight: 700; color: #001f3f; line-height: 1.4;">${formatInlineMarkdownForEmail(headingText)}</h3>`
      );
      plainLines.push(`\n${headingText}`);
      i += 1;
      continue;
    }

    // Callout / Highlight Quote block (> ...)
    if (trimmed.startsWith('> ')) {
      const quoteLines = [];
      while (i < lines.length && lines[i].trim().startsWith('> ')) {
        quoteLines.push(lines[i].trim().slice(2).trim());
        i += 1;
      }
      htmlBlocks.push(
        `<div style="margin: 18px 0; padding: 14px 18px; background-color: #f0faff; border-left: 4px solid #050167; border-radius: 0 10px 10px 0; color: #0f172a; font-size: 14px; line-height: 1.65;">${quoteLines.map((l) => formatInlineMarkdownForEmail(l)).join('<br/>')}</div>`
      );
      plainLines.push(`> ${quoteLines.join('\n> ')}`);
      continue;
    }

    // Unordered bullet list (- or *)
    if (/^[-*•]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
        i += 1;
      }
      htmlBlocks.push(
        `<ul style="margin: 12px 0 16px 0; padding-left: 22px; color: #334155; font-size: 14.5px; line-height: 1.65;">${items
          .map((item) => `<li style="margin: 6px 0;">${formatInlineMarkdownForEmail(item)}</li>`)
          .join('')}</ul>`
      );
      items.forEach((item) => plainLines.push(`- ${item}`));
      continue;
    }

    // Ordered numbered list (1. ...)
    if (/^\d+\.\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i += 1;
      }
      htmlBlocks.push(
        `<ol style="margin: 12px 0 16px 0; padding-left: 22px; color: #334155; font-size: 14.5px; line-height: 1.65;">${items
          .map((item) => `<li style="margin: 6px 0;">${formatInlineMarkdownForEmail(item)}</li>`)
          .join('')}</ol>`
      );
      items.forEach((item, idx) => plainLines.push(`${idx + 1}. ${item}`));
      continue;
    }

    // Normal paragraph (gather consecutive text lines until blank line or block starter)
    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(##\s|###\s|>\s|[-*•]\s+|\d+\.\s+|[-*_]{3,}$|!\[[^\]]*\]\([^)]+\)$)/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    htmlBlocks.push(
      `<p style="margin: 0 0 15px 0; font-size: 14.5px; line-height: 1.72; color: #1e293b;">${paraLines
        .map((l) => formatInlineMarkdownForEmail(l))
        .join('<br/>')}</p>`
    );
    plainLines.push(paraLines.join('\n'));
  }

  return {
    bodyHtml: htmlBlocks.join('\n'),
    plainBody: plainLines.join('\n\n'),
    inlineAttachments
  };
};

export const DEFAULT_OFFICIAL_FOOTER = {
  signOff: 'Yours faithfully,',
  signatoryName: 'Beacon Bridge Administration',
  signatoryTitle: 'Office of the Director & Academic Partnerships',
  organizationName: 'Beacon Bridge Academics Ltd',
  aboutUs:
    'Beacon Bridge Academics Ltd is a UK-based online academic institution providing live, curriculum-aligned tuition across Key Stage 2, Key Stage 3, GCSE, UK A-Level, IELTS, and international qualifications. Every educator undergoes Enhanced DBS vetting and delivers tuition in strict compliance with UK Department for Education Keeping Children Safe in Education (KCSIE) safeguarding standards.',
  address: '41 Great Oaks Avenue, Warren Wood, Gainsborough, DN21 1AE, United Kingdom',
  phone: '+44 7414 663733',
  website: 'https://www.beaconbridgeacademics.co.uk',
  email: OFFICIAL_ADMIN_EMAIL,
  legalNotice:
    'CONFIDENTIALITY & UK GDPR NOTICE: This official email and any attached documents are intended solely for the named recipient organisation or individual. All communications are handled in accordance with UK GDPR, the Data Protection Act 2018, and our Child Safeguarding Policy.'
};

/**
 * Builds the complete formal institutional HTML letterhead email for UK government,
 * local authority, school, and external partner correspondence.
 */
export const buildOfficialCorrespondenceEmail = (
  {
    kicker = 'OFFICIAL INSTITUTIONAL CORRESPONDENCE',
    headline = '',
    subheadline = '',
    referenceNumber = '',
    recipientOrganisation = '',
    body = '',
    ctaLabel = '',
    ctaUrl = '',
    attachmentNames = [],
    footer = {}
  },
  { embedLocalImages = false, publicApiOrigin = '' } = {}
) => {
  const mergedFooter = {
    ...DEFAULT_OFFICIAL_FOOTER,
    ...(footer && typeof footer === 'object' ? footer : {})
  };

  const { bodyHtml, plainBody, inlineAttachments } = compileOfficialEmailBody(body, {
    embedLocalImages,
    publicApiOrigin
  });

  const formalDate = new Date().toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  const safeKicker = escapeHtml(kicker || 'OFFICIAL INSTITUTIONAL CORRESPONDENCE');
  const safeHeadline = escapeHtml(headline || 'Official Communication from Beacon Bridge Academics');
  const safeSubheadline = escapeHtml(subheadline || '');
  const safeRef = escapeHtml(referenceNumber || '');
  const safeRecipientOrg = escapeHtml(recipientOrganisation || '');

  const hasSafeCta = Boolean(ctaLabel && ctaUrl && isSafeUrl(ctaUrl, { allowRelative: false, allowEmpty: false }));
  const ctaHtml = hasSafeCta
    ? `<div style="margin: 26px 0; text-align: center;">
         <a href="${escapeHtml(ctaUrl)}" style="display: inline-block; background-color: #050167; color: #ffffff !important; text-decoration: none; padding: 13px 28px; border-radius: 10px; font-weight: 700; font-size: 14px; border: 2px solid #40ffa7;">${escapeHtml(ctaLabel)}</a>
       </div>`
    : '';

  const enclosuresHtml = Array.isArray(attachmentNames) && attachmentNames.length > 0
    ? `<div style="margin: 22px 0 6px 0; padding: 14px 18px; background-color: #f8fafc; border: 1px solid #cbd5e1; border-radius: 10px;">
         <div style="font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: #050167; margin-bottom: 6px;">Enclosed Official Document${attachmentNames.length > 1 ? 's' : ''} (${attachmentNames.length})</div>
         <ul style="margin: 0; padding-left: 18px; font-size: 13px; color: #334155; line-height: 1.6;">
           ${attachmentNames.map((n) => `<li><strong>${escapeHtml(n)}</strong></li>`).join('')}
         </ul>
       </div>`
    : '';

  const safeWebsiteUrl = isSafeUrl(mergedFooter.website, { allowRelative: false, allowEmpty: false })
    ? mergedFooter.website
    : DEFAULT_OFFICIAL_FOOTER.website;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${safeHeadline}</title>
</head>
<body style="margin: 0; padding: 24px 12px; background-color: #eef2f7; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1e293b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width: 680px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #cbd5e1; box-shadow: 0 8px 30px rgba(5,1,103,0.08);">
    <!-- Accent Top Bar -->
    <tr>
      <td style="height: 6px; background-color: #40ffa7; font-size: 0; line-height: 0;">&nbsp;</td>
    </tr>

    <!-- Institutional Letterhead & Headline Space -->
    <tr>
      <td style="background: linear-gradient(135deg, #001f3f 0%, #050167 100%); background-color: #050167; padding: 34px 36px 32px 36px; text-align: left; color: #ffffff;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
          <tr>
            <td style="padding-bottom: 18px;">
              <div style="display: inline-block; background-color: #ffffff; padding: 9px 16px; border-radius: 10px;">
                <img src="https://www.beaconbridgeacademics.co.uk/logo.png?v=20261205" alt="Beacon Bridge Academics" style="height: 40px; width: auto; display: block;" />
              </div>
            </td>
          </tr>
          <tr>
            <td>
              <div style="font-size: 11px; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: #40ffa7; margin-bottom: 8px;">${safeKicker}</div>
              <h1 style="margin: 0; font-size: 25px; line-height: 1.28; font-weight: 800; color: #ffffff; letter-spacing: -0.02em;">${safeHeadline}</h1>
              ${safeSubheadline ? `<p style="margin: 10px 0 0 0; font-size: 14px; line-height: 1.55; color: #dbeafe; font-weight: 400;">${safeSubheadline}</p>` : ''}
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <!-- Formal Date & Reference Metadata Bar -->
    <tr>
      <td style="background-color: #f8fafc; border-bottom: 1px solid #e2e8f0; padding: 14px 36px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="font-size: 12px; color: #475569;">
          <tr>
            <td style="vertical-align: top;">
              <strong>Date:</strong> ${escapeHtml(formalDate)}
              ${safeRef ? `&nbsp;&nbsp;|&nbsp;&nbsp;<strong>Ref:</strong> ${safeRef}` : ''}
            </td>
            <td style="text-align: right; vertical-align: top; color: #050167; font-weight: 700;">
              ${escapeHtml(OFFICIAL_ADMIN_EMAIL)}
            </td>
          </tr>
          ${safeRecipientOrg ? `<tr><td colspan="2" style="padding-top: 6px; color: #0f172a;"><strong>For the attention of:</strong> ${safeRecipientOrg}</td></tr>` : ''}
        </table>
      </td>
    </tr>

    <!-- Main Correspondence Body (Supports Inline Images Anywhere) -->
    <tr>
      <td style="padding: 34px 36px 26px 36px; background-color: #ffffff;">
        ${bodyHtml || '<p style="color: #64748b; font-style: italic;">(No email body text provided yet.)</p>'}
        ${ctaHtml}
        ${enclosuresHtml}

        <!-- Formal Sign-off & Signatory Block -->
        <div style="margin-top: 28px; padding-top: 20px; border-top: 1px solid #e2e8f0;">
          <p style="margin: 0 0 12px 0; font-size: 14.5px; color: #1e293b;">${escapeHtml(mergedFooter.signOff)}</p>
          <p style="margin: 0; font-size: 15px; font-weight: 800; color: #050167;">${escapeHtml(mergedFooter.signatoryName)}</p>
          <p style="margin: 2px 0 0 0; font-size: 13px; font-weight: 600; color: #334155;">${escapeHtml(mergedFooter.signatoryTitle)}</p>
          <p style="margin: 2px 0 0 0; font-size: 13px; font-weight: 700; color: #001f3f;">${escapeHtml(mergedFooter.organizationName)}</p>
          <p style="margin: 8px 0 0 0; font-size: 12.5px; color: #475569;">
            Email: <a href="mailto:${escapeHtml(OFFICIAL_ADMIN_EMAIL)}" style="color: #050167; font-weight: 600; text-decoration: none;">${escapeHtml(OFFICIAL_ADMIN_EMAIL)}</a>
            ${mergedFooter.phone ? ` &bull; Tel: <strong>${escapeHtml(mergedFooter.phone)}</strong>` : ''}
            &bull; Web: <a href="${escapeHtml(safeWebsiteUrl)}" style="color: #050167; font-weight: 600; text-decoration: none;">${escapeHtml(safeWebsiteUrl.replace(/^https?:\/\//i, ''))}</a>
          </p>
        </div>
      </td>
    </tr>

    <!-- Official Institutional "Who We Are" Footer -->
    <tr>
      <td style="background-color: #0f172a; padding: 26px 36px; color: #cbd5e1;">
        <div style="font-size: 11px; font-weight: 800; letter-spacing: 0.1em; text-transform: uppercase; color: #40ffa7; margin-bottom: 8px;">
          About ${escapeHtml(mergedFooter.organizationName)}
        </div>
        <p style="margin: 0 0 14px 0; font-size: 12.5px; line-height: 1.65; color: #e2e8f0;">
          ${escapeHtml(mergedFooter.aboutUs)}
        </p>
        <div style="padding-top: 14px; border-top: 1px solid #334155; font-size: 11.5px; line-height: 1.6; color: #94a3b8;">
          <div><strong style="color: #ffffff;">${escapeHtml(mergedFooter.organizationName)}</strong> &bull; ${escapeHtml(mergedFooter.address)}</div>
          <div style="margin-top: 4px;">
            Official Enquiries: <a href="mailto:${escapeHtml(OFFICIAL_ADMIN_EMAIL)}" style="color: #40ffa7; text-decoration: none;">${escapeHtml(OFFICIAL_ADMIN_EMAIL)}</a>
            ${mergedFooter.phone ? ` &bull; ${escapeHtml(mergedFooter.phone)}` : ''}
            &bull; <a href="${escapeHtml(safeWebsiteUrl)}" style="color: #40ffa7; text-decoration: none;">${escapeHtml(safeWebsiteUrl.replace(/^https?:\/\//i, ''))}</a>
          </div>
          <p style="margin: 12px 0 0 0; font-size: 10.5px; line-height: 1.55; color: #64748b;">
            ${escapeHtml(mergedFooter.legalNotice)}
          </p>
        </div>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const plainText = [
    kicker || 'OFFICIAL INSTITUTIONAL CORRESPONDENCE',
    headline || '',
    subheadline || '',
    `Date: ${formalDate}${referenceNumber ? ` | Ref: ${referenceNumber}` : ''}`,
    recipientOrganisation ? `For the attention of: ${recipientOrganisation}` : '',
    '',
    plainBody,
    hasSafeCta ? `\n${ctaLabel}: ${ctaUrl}` : '',
    attachmentNames.length > 0 ? `\nEnclosed Documents: ${attachmentNames.join(', ')}` : '',
    '',
    mergedFooter.signOff,
    mergedFooter.signatoryName,
    mergedFooter.signatoryTitle,
    mergedFooter.organizationName,
    `Email: ${OFFICIAL_ADMIN_EMAIL} | Tel: ${mergedFooter.phone} | Web: ${mergedFooter.website}`,
    '',
    `About ${mergedFooter.organizationName}: ${mergedFooter.aboutUs}`,
    mergedFooter.address,
    mergedFooter.legalNotice
  ]
    .filter((line) => line !== null && line !== undefined)
    .join('\n');

  return { html, plainText, inlineAttachments };
};

/**
 * Dispatches an official institutional email strictly from admin@beaconbridgeacademics.co.uk
 * with embedded inline images and attached files.
 */
export const sendOfficialAdminEmail = async ({
  to,
  cc = [],
  bcc = [],
  senderDisplayName = 'Beacon Bridge Academics Administration',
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
  footer = {},
  publicApiOrigin = ''
}) => {
  const MAX_TOTAL_ATTACHMENT_BYTES = 20 * 1024 * 1024; // 20 MB raw (~26.7 MB base64, safely inside Gmail/Exchange/Resend limits)

  // Read and validate attached files from safe uploadDir
  const loadedFileAttachments = [];
  let totalBytes = 0;

  for (const att of Array.isArray(attachments) ? attachments : []) {
    const rawTarget = att?.url || (att?.filename ? `/uploads/${path.basename(att.filename)}` : '');
    const resolvedDisk = resolveSafeUploadDiskPath(rawTarget);
    if (!resolvedDisk) {
      return {
        success: false,
        error: `Attached file "${att?.originalName || att?.filename || 'unknown'}" could not be found on server storage. Please re-upload it and try again.`
      };
    }
    totalBytes += resolvedDisk.size;
    if (totalBytes > MAX_TOTAL_ATTACHMENT_BYTES) {
      return {
        success: false,
        error: 'Total size of attached files and inline images exceeds the 20 MB email limit. Please remove a large file or compress it.'
      };
    }
    loadedFileAttachments.push({
      filename: stripHeaderBreaks(att?.originalName || resolvedDisk.filename),
      content: fs.readFileSync(resolvedDisk.fullPath),
      contentType: att?.mimetype || resolvedDisk.contentType,
      size: resolvedDisk.size
    });
  }

  const deliveryStatus = getOfficialEmailDeliveryStatus();
  const embedInline = deliveryStatus.provider !== 'brevo';

  const { html, plainText, inlineAttachments } = buildOfficialCorrespondenceEmail(
    {
      kicker,
      headline,
      subheadline,
      referenceNumber,
      recipientOrganisation,
      body,
      ctaLabel,
      ctaUrl,
      attachmentNames: loadedFileAttachments.map((a) => a.filename),
      footer
    },
    { embedLocalImages: embedInline, publicApiOrigin }
  );

  for (const imgAtt of inlineAttachments) {
    totalBytes += imgAtt.size || 0;
  }
  if (totalBytes > MAX_TOTAL_ATTACHMENT_BYTES) {
    return {
      success: false,
      error: 'Combined size of inline images and attached files exceeds 20 MB. Please resize large images or reduce attachments.'
    };
  }

  const cleanDisplayName = stripHeaderBreaks(senderDisplayName || 'Beacon Bridge Academics Administration').replace(/["<>]/g, '');
  const formattedName = /[,;]/.test(cleanDisplayName) ? `"${cleanDisplayName}"` : cleanDisplayName;
  const officialFromHeader = `${formattedName} <${OFFICIAL_ADMIN_EMAIL}>`;

  const allAttachments = [...inlineAttachments, ...loadedFileAttachments];

  const dispatchResult = await sendEmail({
    to,
    cc,
    bcc,
    subject,
    html,
    text: plainText,
    senderType: 'admin',
    customFrom: officialFromHeader,
    replyTo: OFFICIAL_ADMIN_EMAIL,
    attachments: allAttachments,
    strictCustomFrom: true
  });

  // Also generate preview-safe HTML (with upload URLs intact) for sent history viewing
  const previewBuilt = buildOfficialCorrespondenceEmail(
    {
      kicker,
      headline,
      subheadline,
      referenceNumber,
      recipientOrganisation,
      body,
      ctaLabel,
      ctaUrl,
      attachmentNames: loadedFileAttachments.map((a) => a.filename),
      footer
    },
    { embedLocalImages: false, publicApiOrigin }
  );

  return {
    ...dispatchResult,
    fromHeader: officialFromHeader,
    fromAddress: OFFICIAL_ADMIN_EMAIL,
    previewHtml: previewBuilt.html,
    inlineImageCount: inlineAttachments.length,
    attachmentCount: loadedFileAttachments.length,
    totalBytes
  };
};

export default {
  sendEmail,
  resolveSenderIdentity,
  getOfficialEmailDeliveryStatus,
  compileOfficialEmailBody,
  buildOfficialCorrespondenceEmail,
  sendOfficialAdminEmail,
  DEFAULT_OFFICIAL_FOOTER,
  sendRegistrationWelcome,
  sendIeltsRegistrationWelcome,
  sendPaymentProofSubmitted,
  sendPaymentProofAdminAlert,
  sendPaymentVerifiedReceipt,
  sendTutorApplicationReceived,
  sendTutorApplicationAdminAlert,
  sendTutorApprovalEmail,
  sendTutorMessage,
  sendConsultationBookingNotifications,
  sendContactInquiryEmail
};
