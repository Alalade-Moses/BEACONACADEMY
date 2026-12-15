import { store } from '../database/store.js';
import { isUuid } from '../utils/validators.js';
import {
  buildStudentAttendanceAndProgress,
  buildTutorAttendanceSheet,
  syncStudentAttendanceProgress
} from '../services/attendanceProgressService.js';

const VALID_ATTENDANCE_STATUSES = new Set(['present', 'late', 'absent']);

export const getAttendanceRecords = async (req, res, next) => {
  try {
    const { class_id, user_id } = req.query;

    // 1. Student view: full class-based Present / Absent attendance ledger & 0-100% progress summary
    if (req.user.role === 'student') {
      const computed = await buildStudentAttendanceAndProgress(req.user.id);
      let records = computed.attendance_sheet;
      if (class_id) {
        records = records.filter((r) => r.class_id === class_id);
      }
      return res.status(200).json({
        success: true,
        count: records.length,
        records,
        summary: computed.progress_summary
      });
    }

    // 2. Parent view: exact same class-based Present / Absent sheet for linked children
    if (req.user.role === 'parent') {
      const [links, allEnrollments, allClasses, allAttendance, allRecordings] = await Promise.all([
        store.getParentStudentLinks(),
        store.getEnrollments(),
        store.getClasses(),
        store.getAttendance(),
        store.getRecordings()
      ]);
      const myLinks = links.filter((l) => l.parent_id === req.user.id && l.status === 'active');
      const scopedLinks = user_id ? myLinks.filter((l) => l.student_id === user_id) : myLinks;

      let records = [];
      for (const link of scopedLinks) {
        const computed = await buildStudentAttendanceAndProgress(link.student_id, {
          allEnrollments,
          allClasses,
          allAttendance,
          allRecordings
        });
        const studentRecords = computed.attendance_sheet.map((r) => ({
          ...r,
          user: link.student || null
        }));
        records = records.concat(studentRecords);
      }
      if (class_id) {
        records = records.filter((r) => r.class_id === class_id);
      }
      records.sort((a, b) => new Date(b.scheduled_at || 0) - new Date(a.scheduled_at || 0));
      return res.status(200).json({ success: true, count: records.length, records });
    }

    // 3. Tutor / Superadmin view: class-based roster showing both Present and Absent assigned students
    const tutorScope = req.user.role === 'tutor' ? req.user.id : null;
    let records = await buildTutorAttendanceSheet(tutorScope);
    if (class_id) {
      records = records.filter((r) => r.class_id === class_id);
    }
    if (user_id) {
      records = records.filter((r) => r.user_id === user_id);
    }

    res.status(200).json({ success: true, count: records.length, records });
  } catch (err) {
    next(err);
  }
};

export const recordAttendance = async (req, res, next) => {
  try {
    const { class_id, duration_minutes = 60, status = 'present' } = req.body || {};

    if (!class_id || !isUuid(class_id)) {
      return res.status(400).json({ success: false, message: 'Valid Class ID is required.' });
    }
    if (!VALID_ATTENDANCE_STATUSES.has(status)) {
      return res.status(400).json({ success: false, message: 'Invalid attendance status.' });
    }

    // Only tutors and superadmins may record attendance for another user
    const isElevated = req.user.role === 'superadmin' || req.user.role === 'tutor';
    const user_id = isElevated && isUuid(req.body.user_id) ? req.body.user_id : req.user.id;
    const role = isElevated && req.body.role ? req.body.role : req.user.role;
    const dur = Math.min(480, Math.max(0, parseInt(duration_minutes, 10) || 0));

    const log = await store.logAttendance({
      class_id,
      user_id,
      role,
      duration_minutes: dur,
      status,
      forceStatus: isElevated
    });

    if (role === 'student') {
      await syncStudentAttendanceProgress(user_id, req.app.get('io'));
    }

    res.status(201).json({ success: true, message: 'Attendance logged successfully.', record: log });
  } catch (err) {
    next(err);
  }
};
