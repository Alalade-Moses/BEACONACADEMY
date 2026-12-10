import express from 'express';
import { getAttendanceRecords, recordAttendance } from '../controllers/attendanceController.js';
import { authenticate, requireRole } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(authenticate);
router.use(requireRole(['superadmin', 'admin', 'tutor', 'student', 'parent']));

router.get('/', getAttendanceRecords);
router.post('/', recordAttendance);

export default router;
