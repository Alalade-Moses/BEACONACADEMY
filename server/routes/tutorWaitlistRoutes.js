import express from 'express';
import {
  getWaitlistWindowStatus,
  updateWaitlistDeadline,
  submitWaitlistEntry,
  getAllWaitlistEntries,
  getWaitlistEntryById,
  updateWaitlistEntryStatus,
  deleteWaitlistEntry
} from '../controllers/tutorWaitlistController.js';
import { authenticate, authorize } from '../middleware/authMiddleware.js';
import { publicFormRateLimiter } from '../middleware/securityMiddleware.js';

const router = express.Router();

// Public: Read current Tutor Waiting List deadline & open/closed status
router.get('/status', getWaitlistWindowStatus);

// Public (rate-limited): Join the Beacon Bridge Academics Tutor Waiting List
router.post('/', publicFormRateLimiter, submitWaitlistEntry);

// Superadmin & Admin: Configure Tutor Waiting List deadline & closed message
router.put('/deadline', authenticate, authorize('superadmin', 'admin'), updateWaitlistDeadline);

// Superadmin & Admin: List, inspect, update status / invite, and delete waitlist entries
router.get('/', authenticate, authorize('superadmin', 'admin'), getAllWaitlistEntries);
router.get('/:id', authenticate, authorize('superadmin', 'admin'), getWaitlistEntryById);
router.put('/:id/status', authenticate, authorize('superadmin', 'admin'), updateWaitlistEntryStatus);
router.delete('/:id', authenticate, authorize('superadmin', 'admin'), deleteWaitlistEntry);

export default router;
