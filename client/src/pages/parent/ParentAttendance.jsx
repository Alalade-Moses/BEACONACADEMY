import React, { useState, useEffect, useCallback } from 'react';
import api from '../../api/axios';
import { useSocket } from '../../context/SocketContext';
import { UserAvatar } from '../../components/common/UserAvatar';
import {
  CheckCircle2,
  XCircle,
  Calendar,
  Clock,
  Radio,
  RefreshCw
} from 'lucide-react';

const renderParentAttendanceBadge = (status) => {
  if (status === 'present' || status === 'late') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
        <span>{status === 'late' ? 'Present (Late)' : 'Present'}</span>
      </span>
    );
  }
  if (status === 'absent') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
        <XCircle className="w-3.5 h-3.5 text-rose-500" />
        <span>Absent</span>
      </span>
    );
  }
  if (status === 'live') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
        <Radio className="w-3.5 h-3.5 text-rose-500 animate-pulse" />
        <span>Live Now (Not Joined)</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
      <Clock className="w-3.5 h-3.5 text-sky-500" />
      <span>Upcoming</span>
    </span>
  );
};

export const ParentAttendance = () => {
  const socket = useSocket();
  const [children, setChildren] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchAttendance = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get('/parent/children');
      if (res.data.success) {
        setChildren(res.data.children || []);
      }
    } catch (err) {
      console.error('Failed to load parent attendance', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAttendance();
  }, [fetchAttendance]);

  useEffect(() => {
    if (!socket) return;
    socket.on('attendance_updated', fetchAttendance);
    socket.on('live_class_started', fetchAttendance);
    socket.on('live_class_ended', fetchAttendance);
    socket.on('class_scheduled', fetchAttendance);
    return () => {
      socket.off('attendance_updated', fetchAttendance);
      socket.off('live_class_started', fetchAttendance);
      socket.off('live_class_ended', fetchAttendance);
      socket.off('class_scheduled', fetchAttendance);
    };
  }, [socket, fetchAttendance]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Child Attendance History</h1>
          <p className="text-xs text-slate-500 mt-1">
            Official verified Present / Absent record for every class created by your child&apos;s assigned tutor
          </p>
        </div>
        <button
          type="button"
          onClick={fetchAttendance}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="space-y-6">
        {loading ? (
          <div className="bg-white rounded-2xl p-12 text-center text-slate-400 text-xs">Loading attendance records...</div>
        ) : children.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 text-center text-slate-400 text-xs">No linked children found.</div>
        ) : (
          children.map((child) => {
            const summary = child.progress_summary || {};
            const presentCount = summary.present_count ?? child.watch_stats?.total_watched ?? 0;
            const absentCount = summary.absent_count ?? child.watch_stats?.total_absent ?? 0;
            const totalHeld = summary.total_held ?? child.watch_stats?.total_held ?? 0;
            const progressPct = summary.progress_pct ?? (totalHeld > 0 ? Math.round((presentCount / totalHeld) * 100) : 0);
            const attendedHours = summary.attended_hours ?? 0;
            const thisMonth = summary.this_month;

            return (
              <div key={child.student.id} className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-5">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                  <div className="flex items-center space-x-3">
                    <UserAvatar
                      name={child.student.full_name}
                      avatarUrl={child.student.avatar_url}
                      role="student"
                      className="w-11 h-11 rounded-full text-xs border border-amber-400"
                    />
                    <div>
                      <h3 className="text-base font-bold text-slate-900">{child.student.full_name}</h3>
                      <span className="text-xs text-slate-400">{child.student.email} &bull; {child.relationship}</span>
                    </div>
                  </div>

                  {/* Quick Summary Pills */}
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">
                      Present: {presentCount}
                    </span>
                    <span className="px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-bold">
                      Absent: {absentCount}
                    </span>
                    <span className="px-3 py-1.5 rounded-xl bg-indigo-50 border border-indigo-200 text-[#050167] font-extrabold">
                      Progress: {totalHeld > 0 ? `${progressPct}%` : '0%'} ({attendedHours} hrs)
                    </span>
                    {thisMonth && (
                      <span className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-bold">
                        {thisMonth.month_label}: {thisMonth.present_count}/{thisMonth.total_held} ({thisMonth.progress_pct}%)
                      </span>
                    )}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-100">
                      <tr>
                        <th className="py-2.5 px-4">Class Details &amp; Course</th>
                        <th className="py-2.5 px-4">Tutor</th>
                        <th className="py-2.5 px-4">Scheduled Date &amp; Time</th>
                        <th className="py-2.5 px-4">Joined &amp; Duration</th>
                        <th className="py-2.5 px-4 text-right">Attendance Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                      {(!child.attendance || child.attendance.length === 0) ? (
                        <tr>
                          <td colSpan={5} className="text-center py-8 text-slate-400">
                            No tutor classes have been created for {child.student.full_name} yet.
                          </td>
                        </tr>
                      ) : (
                        child.attendance.map((att) => (
                          <tr key={att.id} className="hover:bg-slate-50/70">
                            <td className="py-3 px-4">
                              <span className="font-bold text-slate-900 block">
                                {att.title || att.class?.title || 'Live Class Session'}
                              </span>
                              <span className="text-[11px] text-amber-700 font-semibold block">
                                {att.course_title || att.class?.course_title || 'Enrolled Course'}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-slate-700 font-semibold">
                              {att.tutor_name || att.class?.tutor_name || 'Assigned Tutor'}
                            </td>
                            <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                <span>
                                  {att.scheduled_at
                                    ? new Date(att.scheduled_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
                                    : att.joined_at
                                      ? new Date(att.joined_at).toLocaleDateString()
                                      : '—'}
                                </span>
                              </div>
                              <span className="text-[10px] text-slate-400 block mt-0.5">
                                Scheduled: {Number(att.scheduled_duration_minutes || att.class?.duration_minutes) || 60} mins
                              </span>
                            </td>
                            <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                              {att.joined_at ? (
                                <div>
                                  <span className="font-semibold text-slate-800 block">
                                    Joined {new Date(att.joined_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                  </span>
                                  <span className="text-[10px] text-emerald-700 font-semibold">
                                    {Number(att.duration_minutes) || 0} mins active
                                  </span>
                                </div>
                              ) : att.status === 'absent' ? (
                                <span className="text-rose-500 text-[11px] font-semibold">Student did not join</span>
                              ) : (
                                <span className="text-slate-400 text-[11px]">Awaiting class</span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              {renderParentAttendanceBadge(att.status)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
