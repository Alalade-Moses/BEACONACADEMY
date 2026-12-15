import express from 'express';
import {
  testSmtpSettings,
  sendTutorAcademicEmail,
  submitContactInquiry,
  getOfficialEmailStatus,
  getOfficialEmailHistory,
  previewOfficialEmail,
  sendOfficialCorrespondence,
  deleteOfficialEmailRecord
} from '../controllers/emailController.js';
import { authenticate, requireRole } from '../middleware/authMiddleware.js';
import { publicFormRateLimiter } from '../middleware/securityMiddleware.js';

const router = express.Router();

// Public Contact Us academic enquiry (rate-limited) -> direct to info@beaconbridgeacademics.co.uk
router.post('/contact-inquiry', publicFormRateLimiter, submitContactInquiry);

router.use(authenticate);

// Superadmin SMTP Diagnostic test
router.post('/test', requireRole(['superadmin']), testSmtpSettings);

// Superadmin Official Institutional Email Desk (always dispatches from admin@beaconbridgeacademics.co.uk)
router.get('/official/status', requireRole(['superadmin']), getOfficialEmailStatus);
router.get('/official/history', requireRole(['superadmin']), getOfficialEmailHistory);
router.post('/official/preview', requireRole(['superadmin']), previewOfficialEmail);
router.post('/official/send', requireRole(['superadmin']), sendOfficialCorrespondence);
router.delete('/official/:id', requireRole(['superadmin']), deleteOfficialEmailRecord);

// Tutor direct academic email to student/parent
router.post('/tutor-message', requireRole(['tutor', 'superadmin']), sendTutorAcademicEmail);

export default router;
