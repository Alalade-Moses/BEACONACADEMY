import React, { useState, useEffect, useCallback } from 'react';
import api from '../../api/axios';
import { useSocket } from '../../context/SocketContext';
import { UserAvatar } from '../../components/common/UserAvatar';
import {
  TrendingUp,
  BookOpen,
  CheckCircle2,
  XCircle,
  Video,
  Clock,
  Calendar,
  RefreshCw
} from 'lucide-react';

export const ParentProgress = () => {
  const socket = useSocket();
  const [children, setChildren] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchChildren = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get('/parent/children');
      if (res.data.success) {
        setChildren(res.data.children || []);
      }
    } catch (err) {
      console.error('Failed to load parent progress', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchChildren();
  }, [fetchChildren]);

  useEffect(() => {
    if (!socket) return;
    socket.on('attendance_updated', fetchChildren);
    socket.on('live_class_started', fetchChildren);
    socket.on('live_class_ended', fetchChildren);
    socket.on('class_scheduled', fetchChildren);
    return () => {
      socket.off('attendance_updated', fetchChildren);
      socket.off('live_class_started', fetchChildren);
      socket.off('live_class_ended', fetchChildren);
      socket.off('class_scheduled', fetchChildren);
    };
  }, [socket, fetchChildren]);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Academic Progress &amp; Attendance Monitoring</h1>
          <p className="text-xs text-slate-500 mt-1">
            Real-time 0–100% progress scaled by verified live class attendance — built for monthly &amp; hourly tuition oversight
          </p>
        </div>
        <button
          type="button"
          onClick={fetchChildren}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Progress</span>
        </button>
      </div>

      <div className="space-y-6">
        {loading ? (
          <div className="bg-white rounded-2xl p-12 text-center text-slate-400 text-xs">Loading progress data...</div>
        ) : children.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 text-center text-slate-400 text-xs">No student accounts linked yet.</div>
        ) : (
          children.map((child) => {
            const summary = child.progress_summary || {};
            const totalHeld = summary.total_held ?? child.watch_stats?.total_held ?? 0;
            const presentCount = summary.present_count ?? child.watch_stats?.total_watched ?? 0;
            const absentCount = summary.absent_count ?? child.watch_stats?.total_absent ?? 0;
            const overallPct = summary.progress_pct ?? (totalHeld > 0 ? Math.round((presentCount / totalHeld) * 100) : 0);
            const attendedHours = summary.attended_hours ?? 0;
            const thisMonth = summary.this_month || null;

            return (
              <div key={child.student.id} className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-sm space-y-8">
                {/* Student Header & Overall 100% Scale Meter */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between pb-6 border-b border-slate-100 gap-4">
                  <div className="flex items-center space-x-3.5">
                    <UserAvatar
                      name={child.student.full_name}
                      avatarUrl={child.student.avatar_url}
                      role="student"
                      className="w-14 h-14 rounded-2xl text-lg border-2 border-[#050167] shadow-sm"
                    />
                    <div>
                      <h3 className="text-lg font-bold text-slate-900">{child.student.full_name}</h3>
                      <span className="text-xs text-slate-500">{child.relationship} &bull; {child.student.email}</span>
                    </div>
                  </div>

                  {/* Overall 0-100% Progress Badge */}
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="px-4 py-3 rounded-2xl bg-emerald-50 border border-emerald-200">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 block">
                        Overall Attendance Progress (100% Scale)
                      </span>
                      <div className="flex items-baseline gap-2 mt-0.5">
                        <span className="text-2xl font-black text-emerald-800">{overallPct}%</span>
                        <span className="text-xs font-semibold text-emerald-700">
                          ({presentCount}/{totalHeld} classes)
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Monthly & Hourly Tuition Oversight Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      <span>{thisMonth?.month_label || 'This Month'} (Monthly)</span>
                      <Calendar className="w-3.5 h-3.5 text-[#050167]" />
                    </div>
                    <div className="text-xl font-black text-[#050167]">
                      {thisMonth && thisMonth.total_held > 0 ? `${thisMonth.progress_pct}%` : '0%'}
                    </div>
                    <p className="text-[11px] text-slate-500">
                      {thisMonth
                        ? `${thisMonth.present_count} Present / ${thisMonth.total_held} Held · ${thisMonth.attended_hours} hrs`
                        : 'No held sessions this month'}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      <span>Completed Hours (Hourly)</span>
                      <Clock className="w-3.5 h-3.5 text-emerald-600" />
                    </div>
                    <div className="text-xl font-black text-slate-900">{attendedHours} hrs</div>
                    <p className="text-[11px] text-slate-500">
                      Verified live tuition time attended
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-bold text-emerald-700 uppercase tracking-wider">
                      <span>Classes Present</span>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    </div>
                    <div className="text-xl font-black text-emerald-800">{presentCount}</div>
                    <p className="text-[11px] text-emerald-700/80">Joined tutor live classroom</p>
                  </div>

                  <div className="p-4 rounded-2xl bg-rose-50/70 border border-rose-200/80 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-bold text-rose-700 uppercase tracking-wider">
                      <span>Classes Absent</span>
                      <XCircle className="w-3.5 h-3.5 text-rose-600" />
                    </div>
                    <div className="text-xl font-black text-rose-700">{absentCount}</div>
                    <p className="text-[11px] text-rose-700/80">Missed completed tutor classes</p>
                  </div>
                </div>

                {/* 1. Per-Course 0-100% Attendance Progress Bars */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-[#050167]" />
                      <span>Course Progress by Class Attendance (0–100% Scale)</span>
                    </h4>
                    <span className="text-xs text-slate-400">{child.enrollments?.length || 0} enrolled courses</span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {child.enrollments?.map((enr) => {
                      const pct = Number(enr.progress_pct) || 0;
                      const meta = enr.progress_meta || {};
                      const cMonth = meta.this_month;
                      const barColor =
                        pct >= 80 ? 'bg-emerald-500' : pct >= 50 ? 'bg-amber-500' : 'bg-rose-500';

                      return (
                        <div key={enr.id} className="p-4 rounded-2xl border border-slate-200/80 bg-slate-50/50 space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="text-[10px] font-bold text-[#050167] uppercase tracking-wider">
                                {enr.course?.level || 'Programme'}
                              </span>
                              <h5 className="text-sm font-bold text-slate-900 mt-0.5">{enr.course?.title}</h5>
                            </div>
                            <span className="text-xs font-black text-[#050167] bg-white px-2.5 py-1 rounded-lg border border-slate-200 shrink-0">
                              {pct}%
                            </span>
                          </div>

                          <div className="w-full bg-slate-200 rounded-full h-2.5 overflow-hidden">
                            <div
                              className={`${barColor} h-full rounded-full transition-all duration-500`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-2 text-[11px] bg-white rounded-xl p-2.5 border border-slate-100">
                            <div>
                              <span className="text-slate-400 block">Overall Attendance</span>
                              <span className="font-bold text-slate-800">
                                {meta.present_count || 0} / {meta.total_held || 0} classes ({meta.attended_hours || 0} hrs)
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-400 block">{cMonth?.month_label || 'This Month'}</span>
                              <span className="font-bold text-[#050167]">
                                {cMonth ? `${cMonth.present_count}/${cMonth.total_held} (${cMonth.progress_pct}%)` : '—'}
                              </span>
                            </div>
                          </div>

                          <div className="text-[11px] text-slate-500 flex items-center justify-between pt-1">
                            <span>
                              {enr.assigned_tutor ? (
                                <strong className="text-emerald-700">Tutor: {enr.assigned_tutor.full_name}</strong>
                              ) : (
                                <strong className="text-amber-700">Tutor will be assigned soon.</strong>
                              )}
                            </span>
                            <span>Enrolled: {new Date(enr.enrolled_at).toLocaleDateString()}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Class-by-Class Attendance & Completion Ledger */}
                <div className="space-y-4 pt-4 border-t border-slate-100">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <Video className="w-4 h-4 text-emerald-600" />
                        <span>Class-by-Class Attendance Breakdown</span>
                      </h4>
                      <p className="text-xs text-slate-500">
                        Each held class contributes to the 100% attendance progress scale (Present = 100%, Absent = 0%)
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800">
                        {presentCount} / {totalHeld} Present
                      </span>
                    </div>
                  </div>

                  {(!child.watchedClasses || child.watchedClasses.length === 0) ? (
                    <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
                      No completed or attended class sessions yet for {child.student.full_name}. Progress updates automatically as your tutor conducts classes.
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-2xl border border-slate-200">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200">
                          <tr>
                            <th className="py-3 px-4">Class Details &amp; Course</th>
                            <th className="py-3 px-4">Tutor</th>
                            <th className="py-3 px-4">Date &amp; Duration</th>
                            <th className="py-3 px-4">Attendance</th>
                            <th className="py-3 px-4 text-right">Session Score</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 font-medium text-slate-700 bg-white">
                          {child.watchedClasses.map((cls) => (
                            <tr key={cls.id} className="hover:bg-slate-50/70 transition-colors">
                              <td className="py-3.5 px-4 font-bold text-slate-900">
                                <span>{cls.title}</span>
                                <span className="block text-[10px] font-medium text-slate-400">{cls.course_title}</span>
                              </td>
                              <td className="py-3.5 px-4 text-slate-600">
                                {cls.tutor_name}
                              </td>
                              <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                                <div>{new Date(cls.scheduled_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</div>
                                <div className="text-[10px] text-slate-400">
                                  {cls.attended_live
                                    ? `${cls.duration_minutes || cls.scheduled_duration_minutes || 60} mins attended`
                                    : `${cls.scheduled_duration_minutes || 60} mins scheduled`}
                                </div>
                              </td>
                              <td className="py-3.5 px-4">
                                {cls.attended_live ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                    <span>Present</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                    <XCircle className="w-3.5 h-3.5 text-rose-500" />
                                    <span>Absent</span>
                                  </span>
                                )}
                              </td>
                              <td className="py-3.5 px-4 text-right">
                                <span className={`font-extrabold ${cls.attended_live ? 'text-emerald-700' : 'text-rose-600'}`}>
                                  {cls.watch_percentage}%
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
