import { store } from '../database/store.js';

const MONTHS_SHORT = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const getMonthKey = (dateInput) => {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
};

const getCurrentMonthMeta = (now = new Date()) => ({
  key: `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`,
  label: `${MONTHS_SHORT[now.getUTCMonth()]} ${now.getUTCFullYear()}`
});

const summarizeEntries = (entries = []) => {
  const held = entries.filter((e) => e.counts_toward_progress);
  const presentEntries = held.filter((e) => e.status === 'present' || e.status === 'late');
  const absentEntries = held.filter((e) => e.status === 'absent');
  const upcomingEntries = entries.filter((e) => e.status === 'upcoming' || e.status === 'live');

  const totalHeld = held.length;
  const presentCount = presentEntries.length;
  const absentCount = absentEntries.length;
  const progressPct = totalHeld > 0 ? Math.round((presentCount / totalHeld) * 100) : 0;

  const totalAttendedMinutes = presentEntries.reduce(
    (sum, e) => sum + (Number(e.effective_duration_minutes) || 0),
    0
  );
  const totalScheduledHeldMinutes = held.reduce(
    (sum, e) => sum + (Number(e.scheduled_duration_minutes) || 0),
    0
  );

  return {
    total_classes: entries.length,
    total_held: totalHeld,
    present_count: presentCount,
    absent_count: absentCount,
    upcoming_count: upcomingEntries.length,
    progress_pct: Math.max(0, Math.min(100, progressPct)),
    overall_rate: totalHeld > 0 ? Math.max(0, Math.min(100, progressPct)) : null,
    attended_minutes: totalAttendedMinutes,
    attended_hours: Number((totalAttendedMinutes / 60).toFixed(1)),
    scheduled_held_hours: Number((totalScheduledHeldMinutes / 60).toFixed(1))
  };
};

/**
 * Build the authoritative, class-driven attendance & 0-100% progress ledger for a single student.
 * Guarantees Student Attendance, Parent Attendance, Student Progress, and Parent Progress
 * always match 100% with zero discrepancies.
 */
export const buildStudentAttendanceAndProgress = async (
  studentId,
  preloaded = {}
) => {
  const [allEnrollments, allClasses, allAttendance, allRecordings, assignedTutorIdsList] =
    await Promise.all([
      preloaded.allEnrollments ? Promise.resolve(preloaded.allEnrollments) : store.getEnrollments(),
      preloaded.allClasses ? Promise.resolve(preloaded.allClasses) : store.getClasses(),
      preloaded.allAttendance ? Promise.resolve(preloaded.allAttendance) : store.getAttendance(),
      preloaded.allRecordings ? Promise.resolve(preloaded.allRecordings) : store.getRecordings(),
      preloaded.assignedTutorIds
        ? Promise.resolve(preloaded.assignedTutorIds)
        : store.getAssignedTutorIdsForStudent(studentId)
    ]);

  const studentEnrollments = allEnrollments.filter((e) => e.student_id === studentId);
  const enrolledCourseIds = new Set(studentEnrollments.map((e) => e.course_id).filter(Boolean));
  const enrollmentByCourseId = new Map();
  let earliestEnrolledMs = Infinity;

  for (const enr of studentEnrollments) {
    if (enr.course_id) enrollmentByCourseId.set(enr.course_id, enr);
    const ms = new Date(enr.enrolled_at || enr.created_at || 0).getTime();
    if (Number.isFinite(ms) && ms > 0 && ms < earliestEnrolledMs) {
      earliestEnrolledMs = ms;
    }
  }

  const assignedTutorIds = new Set(assignedTutorIdsList || []);
  const studentAttendanceRows = allAttendance.filter((a) => a.user_id === studentId);

  // Group raw attendance rows by class_id (deduplicating any historical multi-join rows cleanly)
  const attendanceByClassId = new Map();
  for (const row of studentAttendanceRows) {
    if (!row.class_id) continue;
    if (!attendanceByClassId.has(row.class_id)) {
      attendanceByClassId.set(row.class_id, []);
    }
    attendanceByClassId.get(row.class_id).push(row);
  }

  const recordingByClassId = new Map();
  for (const rec of allRecordings) {
    if (rec.class_id && !recordingByClassId.has(rec.class_id)) {
      recordingByClassId.set(rec.class_id, rec);
    }
  }

  // Only real tutor-hosted non-cancelled classes scoped to this student's assigned tutor(s) & enrolled course(s)
  const realTutorClasses = allClasses.filter(
    (c) => c.tutor?.role === 'tutor' && c.status !== 'cancelled'
  );

  // 12-hour grace window before enrollment so newly scheduled classes created just prior to assignment still appear,
  // while historical classes from months before the student ever enrolled don't unfairly mark them absent.
  const ENROLLMENT_GRACE_MS = 12 * 60 * 60 * 1000;

  const relevantClasses = realTutorClasses.filter((cls) => {
    const hasAttendanceLog = attendanceByClassId.has(cls.id);
    if (hasAttendanceLog) return true;

    if (!assignedTutorIds.has(cls.tutor_id)) return false;
    if (cls.course_id && !enrolledCourseIds.has(cls.course_id)) return false;

    const matchingEnr = cls.course_id ? enrollmentByCourseId.get(cls.course_id) : null;
    const refEnrolledMs = matchingEnr
      ? new Date(matchingEnr.enrolled_at || matchingEnr.created_at || 0).getTime()
      : earliestEnrolledMs;

    if (Number.isFinite(refEnrolledMs) && refEnrolledMs > 0) {
      const classTimeMs = Math.max(
        new Date(cls.scheduled_at || 0).getTime() || 0,
        new Date(cls.created_at || 0).getTime() || 0
      );
      if (classTimeMs > 0 && classTimeMs < refEnrolledMs - ENROLLMENT_GRACE_MS) {
        return false;
      }
    }

    return true;
  });

  // Build unified class-by-class attendance records (newest first)
  const sortedClasses = [...relevantClasses].sort(
    (a, b) => new Date(b.scheduled_at || b.created_at) - new Date(a.scheduled_at || a.created_at)
  );

  const attendanceSheet = sortedClasses.map((cls) => {
    const rows = attendanceByClassId.get(cls.id) || [];
    const presentRows = rows.filter((r) => r.status === 'present' || r.status === 'late');
    const explicitAbsentRow = rows.find((r) => r.status === 'absent');
    const recording = recordingByClassId.get(cls.id) || null;
    const scheduledDuration = Number(cls.duration_minutes) || 60;

    let status = 'upcoming';
    let countsTowardProgress = false;
    let joinedAt = null;
    let loggedMinutes = 0;
    let effectiveMinutes = 0;
    let attendanceId = `cls-${cls.id}-${studentId}`;

    if (presentRows.length > 0) {
      // Earliest join timestamp & highest recorded duration across any reconnects
      const sortedPresent = [...presentRows].sort(
        (a, b) => new Date(a.joined_at || 0) - new Date(b.joined_at || 0)
      );
      const firstRow = sortedPresent[0];
      attendanceId = firstRow.id || attendanceId;
      status = presentRows.some((r) => r.status === 'present') ? 'present' : 'late';
      countsTowardProgress = true;
      joinedAt = firstRow.joined_at || cls.scheduled_at;
      loggedMinutes = Math.max(...presentRows.map((r) => Number(r.duration_minutes) || 0), 0);
      // If student joined a completed session whose legacy log stored 0 mins, credit the session duration cleanly
      effectiveMinutes =
        loggedMinutes > 0
          ? loggedMinutes
          : cls.status === 'completed'
            ? scheduledDuration
            : 0;
    } else if (explicitAbsentRow) {
      attendanceId = explicitAbsentRow.id || attendanceId;
      status = 'absent';
      countsTowardProgress = true;
    } else if (cls.status === 'completed') {
      status = 'absent';
      countsTowardProgress = true;
    } else if (cls.status === 'live') {
      status = 'live';
      countsTowardProgress = false;
    } else {
      status = 'upcoming';
      countsTowardProgress = false;
    }

    const isPresent = status === 'present' || status === 'late';

    return {
      id: attendanceId,
      class_id: cls.id,
      user_id: studentId,
      role: 'student',
      status,
      counts_toward_progress: countsTowardProgress,
      attended_live: isPresent,
      joined_at: joinedAt,
      duration_minutes: effectiveMinutes,
      logged_duration_minutes: loggedMinutes,
      effective_duration_minutes: effectiveMinutes,
      scheduled_duration_minutes: scheduledDuration,
      scheduled_at: cls.scheduled_at,
      class_status: cls.status,
      meeting_room_id: cls.meeting_room_id,
      course_id: cls.course_id || null,
      course_title: cls.course?.title || 'Enrolled Course',
      course_level: cls.course?.level || '',
      tutor_id: cls.tutor_id,
      tutor_name: cls.tutor?.full_name || 'Assigned Tutor',
      title: cls.title,
      description: cls.description || '',
      recording_url: recording?.recording_url || null,
      watch_status: isPresent ? 'live_attended' : status === 'absent' ? 'absent' : status,
      watch_percentage: isPresent ? 100 : 0,
      status_label:
        status === 'present'
          ? 'Present'
          : status === 'late'
            ? 'Present (Late)'
            : status === 'absent'
              ? 'Absent'
              : status === 'live'
                ? 'Live Now — Not Joined Yet'
                : 'Upcoming Scheduled Class',
      // Maintain nested class object shape for full backward compatibility
      class: {
        id: cls.id,
        title: cls.title,
        description: cls.description || '',
        scheduled_at: cls.scheduled_at,
        duration_minutes: scheduledDuration,
        status: cls.status,
        meeting_room_id: cls.meeting_room_id,
        course_id: cls.course_id || null,
        course_title: cls.course?.title || 'Enrolled Course',
        tutor_id: cls.tutor_id,
        tutor_name: cls.tutor?.full_name || 'Assigned Tutor'
      }
    };
  });

  const currentMonth = getCurrentMonthMeta();
  const thisMonthEntries = attendanceSheet.filter(
    (entry) => getMonthKey(entry.scheduled_at) === currentMonth.key
  );

  const overallSummary = summarizeEntries(attendanceSheet);
  const monthlySummary = {
    month_key: currentMonth.key,
    month_label: currentMonth.label,
    ...summarizeEntries(thisMonthEntries)
  };

  // Enrich each course enrollment with real 0-100% attendance-driven progress + monthly/hourly metrics
  const enrichedEnrollments = studentEnrollments.map((enr) => {
    const courseEntries = attendanceSheet.filter((entry) => {
      if (entry.course_id) return entry.course_id === enr.course_id;
      // General tutor class with no specific course_id applies when tutor matches or student has 1 enrollment
      return studentEnrollments.length === 1 || (enr.tutor_id && entry.tutor_id === enr.tutor_id);
    });
    const courseMonthEntries = courseEntries.filter(
      (entry) => getMonthKey(entry.scheduled_at) === currentMonth.key
    );
    const courseStats = summarizeEntries(courseEntries);
    const courseMonthStats = summarizeEntries(courseMonthEntries);

    return {
      ...enr,
      progress_pct: courseStats.progress_pct,
      progress_meta: {
        total_held: courseStats.total_held,
        present_count: courseStats.present_count,
        absent_count: courseStats.absent_count,
        upcoming_count: courseStats.upcoming_count,
        attended_hours: courseStats.attended_hours,
        scheduled_held_hours: courseStats.scheduled_held_hours,
        this_month: {
          month_label: currentMonth.label,
          total_held: courseMonthStats.total_held,
          present_count: courseMonthStats.present_count,
          absent_count: courseMonthStats.absent_count,
          progress_pct: courseMonthStats.progress_pct,
          attended_hours: courseMonthStats.attended_hours
        }
      }
    };
  });

  const heldClassesOnly = attendanceSheet.filter((e) => e.counts_toward_progress);
  const upcomingClasses = relevantClasses
    .filter((c) => c.status === 'scheduled' || c.status === 'live')
    .sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at));

  return {
    enrollments: enrichedEnrollments,
    attendance_sheet: attendanceSheet,
    held_classes: heldClassesOnly,
    upcoming_classes: upcomingClasses,
    progress_summary: {
      ...overallSummary,
      this_month: monthlySummary
    }
  };
};

/**
 * Recompute & persist attendance-driven 0-100% progress_pct into course_enrollments
 * and broadcast a real-time `attendance_updated` event to the student and linked parent(s).
 */
export const syncStudentAttendanceProgress = async (studentId, io = null) => {
  try {
    const computed = await buildStudentAttendanceAndProgress(studentId);
    for (const enr of computed.enrollments) {
      await store.updateEnrollmentProgress(studentId, enr.course_id, enr.progress_pct);
    }

    if (io) {
      io.to(`user:${studentId}`).emit('attendance_updated', {
        student_id: studentId,
        progress_summary: computed.progress_summary
      });

      const allLinks = await store.getParentStudentLinks();
      const linkedParents = allLinks.filter((l) => l.student_id === studentId && l.status === 'active');
      for (const link of linkedParents) {
        io.to(`user:${link.parent_id}`).emit('attendance_updated', {
          student_id: studentId,
          progress_summary: computed.progress_summary
        });
      }
    }

    return computed;
  } catch (err) {
    console.warn('[AttendanceProgressService] Sync warning:', err.message);
    return null;
  }
};

/**
 * Build full class-by-class attendance roster for a Tutor (or Superadmin):
 * shows BOTH students who joined (Present) AND assigned students who missed completed classes (Absent).
 */
export const buildTutorAttendanceSheet = async (tutorId = null, preloaded = {}) => {
  const [allClasses, allAttendance, allEnrollments, allLinks, allProfiles] = await Promise.all([
    preloaded.allClasses ? Promise.resolve(preloaded.allClasses) : store.getClasses(),
    preloaded.allAttendance ? Promise.resolve(preloaded.allAttendance) : store.getAttendance(),
    preloaded.allEnrollments ? Promise.resolve(preloaded.allEnrollments) : store.getEnrollments(),
    preloaded.allLinks ? Promise.resolve(preloaded.allLinks) : store.getTutorStudentLinks(),
    preloaded.allProfiles ? Promise.resolve(preloaded.allProfiles) : store.getProfiles()
  ]);

  const profileById = new Map(allProfiles.map((p) => [p.id, p]));
  const scopedClasses = allClasses
    .filter((c) => c.tutor?.role === 'tutor' && c.status !== 'cancelled')
    .filter((c) => !tutorId || c.tutor_id === tutorId)
    .sort((a, b) => new Date(b.scheduled_at || b.created_at) - new Date(a.scheduled_at || a.created_at));

  const ENROLLMENT_GRACE_MS = 12 * 60 * 60 * 1000;
  const records = [];

  for (const cls of scopedClasses) {
    // Identify every student assigned to this tutor for this class/course
    const assignedStudentIds = new Set();

    for (const link of allLinks) {
      if (link.tutor_id !== cls.tutor_id || link.status !== 'active') continue;
      if (!cls.course_id || !link.course_id || link.course_id === cls.course_id) {
        assignedStudentIds.add(link.student_id);
      }
    }
    for (const enr of allEnrollments) {
      if (enr.tutor_id === cls.tutor_id && (!cls.course_id || enr.course_id === cls.course_id)) {
        assignedStudentIds.add(enr.student_id);
      }
    }

    // If class has a course_id, restrict assigned students to those enrolled in that course
    const classStudentIds = new Set();
    for (const sid of assignedStudentIds) {
      if (cls.course_id) {
        const enr = allEnrollments.find((e) => e.student_id === sid && e.course_id === cls.course_id);
        if (!enr) continue;
        const enrolledMs = new Date(enr.enrolled_at || enr.created_at || 0).getTime();
        const classMs = Math.max(new Date(cls.scheduled_at || 0).getTime() || 0, new Date(cls.created_at || 0).getTime() || 0);
        if (Number.isFinite(enrolledMs) && enrolledMs > 0 && classMs > 0 && classMs < enrolledMs - ENROLLMENT_GRACE_MS) {
          continue;
        }
      }
      classStudentIds.add(sid);
    }

    // Also include any student who actually has an attendance log on this class
    const classLogs = allAttendance.filter((a) => a.class_id === cls.id && a.role === 'student');
    for (const log of classLogs) {
      classStudentIds.add(log.user_id);
    }

    const scheduledDuration = Number(cls.duration_minutes) || 60;

    for (const sid of classStudentIds) {
      const student = profileById.get(sid);
      if (!student || student.role !== 'student') continue;

      const rows = classLogs.filter((a) => a.user_id === sid);
      const presentRows = rows.filter((r) => r.status === 'present' || r.status === 'late');
      const explicitAbsentRow = rows.find((r) => r.status === 'absent');

      let status = 'upcoming';
      let joinedAt = null;
      let durationMinutes = 0;
      let rowId = `tutor-att-${cls.id}-${sid}`;

      if (presentRows.length > 0) {
        const sortedPresent = [...presentRows].sort(
          (a, b) => new Date(a.joined_at || 0) - new Date(b.joined_at || 0)
        );
        rowId = sortedPresent[0].id || rowId;
        status = presentRows.some((r) => r.status === 'present') ? 'present' : 'late';
        joinedAt = sortedPresent[0].joined_at;
        const maxDur = Math.max(...presentRows.map((r) => Number(r.duration_minutes) || 0), 0);
        durationMinutes = maxDur > 0 ? maxDur : cls.status === 'completed' ? scheduledDuration : 0;
      } else if (explicitAbsentRow) {
        rowId = explicitAbsentRow.id || rowId;
        status = 'absent';
      } else if (cls.status === 'completed') {
        status = 'absent';
      } else if (cls.status === 'live') {
        status = 'live';
      } else {
        status = 'upcoming';
      }

      records.push({
        id: rowId,
        class_id: cls.id,
        user_id: sid,
        role: 'student',
        status,
        joined_at: joinedAt,
        duration_minutes: durationMinutes,
        scheduled_at: cls.scheduled_at,
        class_status: cls.status,
        user: {
          id: student.id,
          full_name: student.full_name,
          email: student.email,
          avatar_url: student.avatar_url,
          role: student.role
        },
        class: {
          id: cls.id,
          title: cls.title,
          scheduled_at: cls.scheduled_at,
          duration_minutes: scheduledDuration,
          status: cls.status,
          meeting_room_id: cls.meeting_room_id,
          course_id: cls.course_id || null,
          course_title: cls.course?.title || 'Enrolled Course',
          tutor_id: cls.tutor_id,
          tutor_name: cls.tutor?.full_name || 'Assigned Tutor'
        }
      });
    }
  }

  return records;
};
