import bcrypt from 'bcryptjs';
import { store } from '../database/store.js';
import { buildStudentAttendanceAndProgress } from '../services/attendanceProgressService.js';
import { isValidEmail, normalizeEmail, clampText } from '../utils/validators.js';

export const getMyChildren = async (req, res, next) => {
  try {
    const parentId = req.user.id;
    const allLinks = await store.getParentStudentLinks();
    const myLinks = allLinks.filter((l) => l.parent_id === parentId && l.status === 'active');

    const [allEnrollments, allClasses, allAttendance, allRecordings] = await Promise.all([
      store.getEnrollments(),
      store.getClasses(),
      store.getAttendance(),
      store.getRecordings()
    ]);

    const childrenDetails = await Promise.all(
      myLinks.map(async (link) => {
        const student = link.student;
        if (!student) return null;

        const computed = await buildStudentAttendanceAndProgress(student.id, {
          allEnrollments,
          allClasses,
          allAttendance,
          allRecordings
        });

        const summary = computed.progress_summary;

        return {
          link_id: link.id,
          relationship: link.relationship,
          student,
          enrollments: computed.enrollments,
          upcomingClasses: computed.upcoming_classes,
          // Full class-by-class attendance sheet (Present, Absent, Live, Upcoming) matching student view 1:1
          attendance: computed.attendance_sheet,
          // Held classes breakdown (Present = 100%, Absent = 0%) for Parent Progress monitoring
          watchedClasses: computed.held_classes,
          progress_summary: summary,
          watch_stats: {
            total_held: summary.total_held,
            total_watched: summary.present_count,
            total_absent: summary.absent_count,
            overall_rate: summary.overall_rate,
            progress_pct: summary.progress_pct,
            attended_hours: summary.attended_hours,
            this_month: summary.this_month
          }
        };
      })
    );

    res.status(200).json({
      success: true,
      children: childrenDetails.filter(Boolean)
    });
  } catch (err) {
    next(err);
  }
};

export const linkChild = async (req, res, next) => {
  try {
    const { student_email, student_password, relationship = 'Parent' } = req.body || {};
    if (!student_email || !isValidEmail(student_email)) {
      return res.status(400).json({ success: false, message: 'A valid student email address is required to link an account.' });
    }

    const isSuperadmin = req.user.role === 'superadmin';
    if (!isSuperadmin && (!student_password || typeof student_password !== 'string')) {
      return res.status(400).json({
        success: false,
        message: 'For student privacy & security, please enter your child\'s student account password to confirm account ownership.'
      });
    }

    const cleanEmail = normalizeEmail(student_email);
    const student = await store.getProfileByEmail(cleanEmail);
    if (!student || student.role !== 'student') {
      return res.status(401).json({
        success: false,
        message: isSuperadmin
          ? 'No student account found with this email address.'
          : 'Invalid student email or student password. Please verify your child\'s credentials or contact admissions.'
      });
    }

    if (!isSuperadmin) {
      const passwordMatch = student.password_hash
        ? await bcrypt.compare(student_password, student.password_hash)
        : false;
      if (!passwordMatch) {
        return res.status(401).json({
          success: false,
          message: 'Invalid student email or student password. Please verify your child\'s credentials or contact admissions.'
        });
      }
    }

    const allLinks = await store.getParentStudentLinks();
    const existing = allLinks.find((l) => l.parent_id === req.user.id && l.student_id === student.id);
    if (existing) {
      return res.status(409).json({ success: false, message: 'This student is already linked to your account.' });
    }

    const cleanRelationship = clampText(relationship || 'Parent', 60);
    const link = await store.createParentStudentLink({
      parent_id: req.user.id,
      student_id: student.id,
      relationship: cleanRelationship
    });

    await store.createNotification({
      user_id: student.id,
      title: 'Parent Linked Account',
      message: `${req.user.full_name} (${cleanRelationship}) has linked to your educational profile.`,
      type: 'system',
      link: '/student/dashboard'
    });

    res.status(201).json({ success: true, message: 'Student linked successfully.', link });
  } catch (err) {
    next(err);
  }
};
