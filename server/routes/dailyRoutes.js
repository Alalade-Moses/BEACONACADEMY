import express from 'express';
import { getRoomAccess, getDailyStatus, getIceServers } from '../controllers/dailyController.js';
import { authenticate, requireRole } from '../middleware/authMiddleware.js';

const router = express.Router();

// Strictly authenticated LMS users only (excludes blog_manager)
router.use(authenticate, requireRole(['superadmin', 'admin', 'tutor', 'student', 'parent']));

router.post('/room-access', getRoomAccess);

// Dynamic STUN/TURN ICE servers for reliable cross-continent (UK <-> International) WebRTC fallback
router.get('/ice-servers', getIceServers);

// Check integration status
router.get('/status', getDailyStatus);

export default router;
