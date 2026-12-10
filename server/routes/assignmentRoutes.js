import express from 'express';
import {
  getAssignments,
  getAssignmentById,
  createAssignment,
  getSubmissions,
  submitAssignment,
  gradeSubmission,
  checkDeadlines
} from '../controllers/assignmentController.js';
import { authenticate, authorize } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(authenticate, authorize('superadmin', 'admin', 'tutor', 'student', 'parent'));

router.get('/', getAssignments);
router.get('/submissions/all', getSubmissions);
router.post('/check-deadlines', authorize('superadmin', 'tutor'), checkDeadlines);
router.get('/:id', getAssignmentById);
router.post('/', authorize('tutor', 'superadmin'), createAssignment);
router.post('/:id/submit', authorize('student'), submitAssignment);
router.put('/submissions/:id/grade', authorize('tutor', 'superadmin'), gradeSubmission);

export default router;
