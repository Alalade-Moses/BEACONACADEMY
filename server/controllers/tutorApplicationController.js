import { store } from '../database/store.js';
import { getClientIp } from '../middleware/securityMiddleware.js';
import { isAllowedGmail, GMAIL_ONLY_MESSAGE, normalizeEmail, isSafeUrl, clampText } from '../utils/validators.js';
import { sendTutorApplicationReceived, sendTutorApplicationAdminAlert, sendTutorApprovalEmail } from '../services/emailService.js';
import { safeDeleteUploadedFile } from '../services/fileCleanup.js';

export const VALID_GCSE_SUBJECTS = [
  'GCSE Mathematics',
  'GCSE English Language',
  'GCSE English Literature',
  'GCSE Biology',
  'GCSE Chemistry',
  'GCSE Physics',
  'GCSE Combined Science (Trilogy)',
  'GCSE Computer Science',
  'GCSE History',
  'GCSE Geography',
  'GCSE Business Studies',
  'GCSE Economics'
];

export const VALID_ALEVEL_SUBJECTS = VALID_GCSE_SUBJECTS;

export const getApplicationWindowStatus = async (req, res, next) => {
  try {
    const windowStatus = await store.getRecruitmentWindowStatus('application');
    return res.status(200).json({
      success: true,
      status: windowStatus
    });
  } catch (err) {
    next(err);
  }
};

export const updateApplicationDeadline = async (req, res, next) => {
  try {
    const { deadline, closed_message } = req.body || {};
    const trimmed = deadline === null || deadline === undefined ? '' : String(deadline).trim();

    if (trimmed) {
      const normalizedInput = /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? `${trimmed}T23:59:59.999Z` : trimmed;
      const parsed = new Date(normalizedInput);
      if (Number.isNaN(parsed.getTime())) {
        return res.status(400).json({
          success: false,
          message: 'Please provide a valid deadline date/time (ISO format or YYYY-MM-DD), or leave empty to keep open.'
        });
      }
    }

    const updatedStatus = await store.updateRecruitmentDeadline('application', {
      deadline: trimmed,
      closed_message: closed_message !== undefined ? clampText(String(closed_message), 500) : undefined
    });

    await store.logAudit({
      user_id: req.user?.id,
      action: 'TUTOR_APPLICATION_DEADLINE_UPDATED',
      entity_type: 'PLATFORM_SETTINGS',
      entity_id: null,
      ip_address: getClientIp(req),
      details: {
        channel: 'application',
        deadline: updatedStatus.deadline,
        is_closed: updatedStatus.is_closed
      }
    });

    return res.status(200).json({
      success: true,
      message: updatedStatus.deadline
        ? updatedStatus.is_closed
          ? 'Teach With Us applications are now closed based on the selected deadline.'
          : 'Teach With Us application deadline updated successfully.'
        : 'Teach With Us application deadline cleared — applications are now open indefinitely.',
      status: updatedStatus
    });
  } catch (err) {
    next(err);
  }
};

export const submitApplication = async (req, res, next) => {
  try {
    // Enforce Admin-configured Teach With Us deadline
    const windowStatus = await store.getRecruitmentWindowStatus('application');
    if (windowStatus.is_closed) {
      return res.status(403).json({
        success: false,
        code: 'APPLICATIONS_CLOSED',
        deadline: windowStatus.deadline,
        closed_message: windowStatus.closed_message,
        message: windowStatus.closed_message || 'GCSE tutor applications are currently closed because the submission deadline has passed.'
      });
    }

    const {
      full_name,
      email,
      phone,
      location,
      highest_qualification,
      years_experience,
      current_role,
      selected_subjects,
      bio,
      teaching_approach,
      video_url,
      video_duration,
      video_filename,
      cv_url,
      degree_certificate_url,
      teaching_licence_url,
      safeguarding_acknowledged,
      safeguarding_signature,
      dbs_status,
      dbs_certificate_number
    } = req.body || {};

    if (!full_name || !email || !phone) {
      return res.status(400).json({
        success: false,
        message: 'Full name, email address, and phone number are required.'
      });
    }

    if (!isAllowedGmail(email)) {
      return res.status(400).json({ success: false, message: GMAIL_ONLY_MESSAGE });
    }

    if (!selected_subjects || !Array.isArray(selected_subjects) || selected_subjects.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please select at least one subject you are qualified to teach.'
      });
    }

    if (!video_url || !isSafeUrl(video_url, { allowRelative: true, allowEmpty: false })) {
      return res.status(400).json({
        success: false,
        message: 'A valid 3-minute introductory video link or uploaded video is mandatory for all teacher applicants.'
      });
    }

    for (const [label, urlVal] of [
      ['CV link', cv_url],
      ['Degree certificate link', degree_certificate_url],
      ['Teaching licence link', teaching_licence_url]
    ]) {
      if (urlVal && !isSafeUrl(urlVal, { allowRelative: true, allowEmpty: true })) {
        return res.status(400).json({ success: false, message: `Invalid ${label}.` });
      }
    }

    if (!safeguarding_acknowledged) {
      return res.status(400).json({
        success: false,
        message: 'You must read and formally acknowledge the Beacon Bridge Academics Safeguarding & Child Protection Policy before submitting your application.'
      });
    }

    if (!safeguarding_signature) {
      return res.status(400).json({
        success: false,
        message: 'Please enter your full legal name as a digital signature for safeguarding compliance.'
      });
    }

    const cleanSubjects = selected_subjects
      .slice(0, 15)
      .map((s) => clampText(String(s), 100))
      .filter(Boolean);

    const application = await store.createTutorApplication({
      full_name: clampText(full_name, 120),
      email: normalizeEmail(email),
      phone: clampText(phone, 40),
      location: clampText(location || 'United Kingdom', 120),
      highest_qualification: clampText(highest_qualification || '', 250),
      years_experience: clampText(years_experience || '1-3 years', 50),
      current_role: clampText(current_role || '', 150),
      selected_subjects: cleanSubjects,
      bio: clampText(bio || '', 2500),
      teaching_approach: clampText(teaching_approach || '', 2500),
      video_url: String(video_url).trim(),
      video_duration: clampText(video_duration || 'Approx. 3 minutes', 50),
      video_filename: clampText(video_filename || '', 200),
      cv_url: cv_url ? String(cv_url).trim() : null,
      degree_certificate_url: degree_certificate_url ? String(degree_certificate_url).trim() : null,
      teaching_licence_url: teaching_licence_url ? String(teaching_licence_url).trim() : null,
      safeguarding_acknowledged: true,
      safeguarding_signature: clampText(safeguarding_signature, 120),
      dbs_status: clampText(dbs_status || 'Willing to undergo Enhanced DBS check', 150),
      dbs_certificate_number: clampText(dbs_certificate_number || '', 80)
    });

    (async () => {
      try {
        await sendTutorApplicationReceived({ applicant: application });
      } catch (e) {
        console.warn('[Tutor Application Applicant Email Warning]', e.message);
      }
      try {
        await sendTutorApplicationAdminAlert({ applicant: application });
      } catch (e) {
        console.warn('[Tutor Application Admin Email Warning]', e.message);
      }
    })();

    res.status(201).json({
      success: true,
      message: 'Your teacher application has been submitted successfully! Our Superadmin team will review your qualifications, 3-minute video, and safeguarding compliance within 48 hours.',
      application
    });
  } catch (err) {
    next(err);
  }
};

export const getAllApplications = async (req, res, next) => {
  try {
    const { status, subject } = req.query;
    const applications = await store.getTutorApplications({ status, subject });

    res.status(200).json({
      success: true,
      count: applications.length,
      applications
    });
  } catch (err) {
    next(err);
  }
};

export const getApplicationById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const application = await store.getTutorApplicationById(id);

    if (!application) {
      return res.status(404).json({ success: false, message: 'Teacher application not found.' });
    }

    res.status(200).json({ success: true, application });
  } catch (err) {
    next(err);
  }
};

export const updateApplicationStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, admin_notes } = req.body || {};

    if (!['pending', 'under_review', 'approved', 'rejected'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status. Must be pending, under_review, approved, or rejected.'
      });
    }

    const reviewed_by = req.user?.full_name || 'Super Administrator';
    const tempPassword = req.body.tempPassword || `BBA-Tutor${Math.floor(1000 + Math.random() * 9000)}!`;

    const updated = await store.updateTutorApplicationStatus(id, {
      status,
      admin_notes: admin_notes !== undefined ? clampText(admin_notes, 1500) : undefined,
      reviewed_by,
      reviewed_by_id: req.user?.id,
      tempPassword
    });

    if (!updated) {
      return res.status(404).json({ success: false, message: 'Teacher application not found.' });
    }

    const credentials = updated.provisioned_credentials || {
      email: updated.email,
      tempPassword
    };

    if (status === 'approved') {
      try {
        await sendTutorApprovalEmail({
          applicant: updated,
          tempPassword: credentials.tempPassword
        });
      } catch (emailErr) {
        console.warn('⚠️ [Tutor Approval Email Notice]:', emailErr.message);
      }
    }

    await store.logAudit({
      user_id: req.user?.id,
      action: `TUTOR_APPLICATION_${status.toUpperCase()}`,
      entity_type: 'TUTOR_APPLICATION',
      entity_id: id,
      ip_address: getClientIp(req),
      details: {
        applicant: updated.full_name,
        subjects: updated.selected_subjects,
        status
      }
    });

    res.status(200).json({
      success: true,
      message: `Teacher application marked as ${status}. ${status === 'approved' ? 'Tutor faculty profile provisioned and onboarding email dispatched.' : ''}`,
      application: updated,
      credentials: status === 'approved' ? credentials : null
    });
  } catch (err) {
    next(err);
  }
};

export const deleteApplication = async (req, res, next) => {
  try {
    const { id } = req.params;
    const app = await store.getTutorApplicationById(id);
    if (!app) {
      return res.status(404).json({ success: false, message: 'Teacher application not found.' });
    }

    if (app.video_url) safeDeleteUploadedFile(app.video_url);
    if (app.cv_url) safeDeleteUploadedFile(app.cv_url);
    if (app.degree_certificate_url) safeDeleteUploadedFile(app.degree_certificate_url);
    if (app.teaching_licence_url) safeDeleteUploadedFile(app.teaching_licence_url);

    await store.deleteTutorApplication(id);

    await store.logAudit({
      user_id: req.user?.id,
      action: 'TUTOR_APPLICATION_DELETED',
      entity_type: 'TUTOR_APPLICATION',
      entity_id: id,
      ip_address: getClientIp(req),
      details: { applicant: app.full_name, email: app.email }
    });

    res.status(200).json({
      success: true,
      message: 'Application and associated video/document files permanently deleted.'
    });
  } catch (err) {
    next(err);
  }
};
