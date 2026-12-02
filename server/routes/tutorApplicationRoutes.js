import express from 'express';
import {
  getApplicationWindowStatus,
  updateApplicationDeadline,
  submitApplication,
  getAllApplications,
  getApplicationById,
  updateApplicationStatus,
  deleteApplication
} from '../controllers/tutorApplicationController.js';
import { authenticate, authorize } from '../middleware/authMiddleware.js';
import { publicFormRateLimiter } from '../middleware/securityMiddleware.js';

const router = express.Router();

// Public: Read current Teach With Us application deadline & open/closed status
router.get('/status', getApplicationWindowStatus);

// Public (rate-limited): Submit a new teacher application with 3-minute video and safeguarding agreement
router.post('/', publicFormRateLimiter, submitApplication);

// Superadmin & Admin: Configure Teach With Us application deadline & closed message
router.put('/deadline', authenticate, authorize('superadmin', 'admin'), updateApplicationDeadline);

// Superadmin & Admin: List, inspect, evaluate, and delete teacher applications
router.get('/', authenticate, authorize('superadmin', 'admin'), getAllApplications);
router.get('/:id', authenticate, authorize('superadmin', 'admin'), getApplicationById);
router.put('/:id/status', authenticate, authorize('superadmin', 'admin'), updateApplicationStatus);
router.delete('/:id', authenticate, authorize('superadmin', 'admin'), deleteApplication);

export default router;
