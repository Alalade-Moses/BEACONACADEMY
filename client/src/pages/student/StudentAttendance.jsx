import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import { useSocket } from '../../context/SocketContext';
import {
  CheckCircle2,
  XCircle,
  Clock,
  Radio,
  Calendar,
  TrendingUp,
  RefreshCw
} from 'lucide-react';

const renderStatusBadge = (record) => {
  const status = record.status;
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
      <Link
        to={`/classroom/${record.meeting_room_id}?as=student`}
        state={{ from: 'student' }}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 transition-colors"
      >
        <Radio className="w-3.5 h-3.5 text-rose-500 animate-pulse" />
        <span>Live Now · Join</span>
      </Link>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
      <Clock className="w-3.5 h-3.5 text-sky-500" />
      <span>Upcoming</span>
    </span>
  );
};

export const StudentAttendance = () => {
  const socket = useSocket();
  const [attendance, setAttendance] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchAttendance = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get('/attendance');
      if (res.data.success) {
        setAttendance(res.data.records || []);
        setSummary(res.data.summary || null);
      }
    } catch (err) {
      console.error('Failed to load attendance', err);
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

  const presentCount = summary?.present_count ?? attendance.filter((r) => r.status === 'present' || r.status === 'late').length;
  const absentCount = summary?.absent_count ?? attendance.filter((r) => r.status === 'absent').length;
  const totalHeld = summary?.total_held ?? (presentCount + absentCount);
  const progressPct = summary?.progress_pct ?? (totalHeld > 0 ? Math.round((presentCount / totalHeld) * 100) : 0);
  const totalHours = summary?.attended_hours ?? Number((attendance.reduce((acc, r) => acc + (Number(r.duration_minutes) || 0), 0) / 60).toFixed(1));
  const thisMonth = summary?.this_month;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">My Attendance &amp; Class History</h1>
          <p className="text-xs text-slate-500 mt-1">
            Automatic Present / Absent record for every class created by your assigned tutor — synced in real time with your parent portal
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

      {/* Real Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Attendance Progress</p>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <h3 className="text-2xl font-black text-emerald-600">
            {totalHeld > 0 ? `${progressPct}%` : '0%'}
          </h3>
          <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
            <div
              className="bg-emerald-500 h-full rounded-full transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-400">
            {totalHeld > 0 ? `${presentCount} of ${totalHeld} held classes attended` : 'No held classes yet'}
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Present / Absent</p>
          <div className="flex items-baseline gap-3 mt-1.5">
            <span className="text-2xl font-black text-emerald-600">{presentCount}</span>
            <span className="text-xs font-bold text-slate-400">Present</span>
            <span className="text-slate-300">|</span>
            <span className="text-2xl font-black text-rose-600">{absentCount}</span>
            <span className="text-xs font-bold text-slate-400">Absent</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-2">
            Every class created by your tutor is tracked
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
            {thisMonth?.month_label || 'This Month'}
          </p>
          <h3 className="text-2xl font-black text-[#050167] mt-1.5">
            {thisMonth && thisMonth.total_held > 0 ? `${thisMonth.progress_pct}%` : '—'}
          </h3>
          <p className="text-[11px] text-slate-500 mt-2">
            {thisMonth && thisMonth.total_held > 0
              ? `${thisMonth.present_count} / ${thisMonth.total_held} classes · ${thisMonth.attended_hours} hrs`
              : 'No held sessions this month yet'}
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Completed Live Hours</p>
          <h3 className="text-2xl font-black text-slate-900 mt-1.5">{totalHours} hrs</h3>
          <p className="text-[11px] text-slate-400 mt-2">
            Verified classroom time logged
          </p>
        </div>
      </div>

      {/* Class-by-Class Attendance Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase font-bold border-b border-slate-100">
              <tr>
                <th className="py-3.5 px-5">Class Details &amp; Course</th>
                <th className="py-3.5 px-5">Tutor</th>
                <th className="py-3.5 px-5">Scheduled Date &amp; Time</th>
                <th className="py-3.5 px-5">Joined / Duration</th>
                <th className="py-3.5 px-5 text-right">Attendance Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={5} className="text-center py-12 text-slate-400">Loading attendance ledger...</td>
                </tr>
              ) : attendance.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-12 text-slate-400">
                    No classes have been scheduled by your assigned tutor yet.
                  </td>
                </tr>
              ) : (
                attendance.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-5">
                      <span className="font-bold text-slate-900 block">{r.title || r.class?.title || 'Live Class Session'}</span>
                      <span className="text-[11px] text-brand-700 font-semibold block mt-0.5">
                        {r.course_title || r.class?.course_title || 'Enrolled Course'}
                      </span>
                      {r.meeting_room_id && (
                        <span className="text-[10px] font-mono text-slate-400">{r.meeting_room_id}</span>
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-slate-700 font-semibold">
                      {r.tutor_name || r.class?.tutor_name || 'Assigned Tutor'}
                    </td>
                    <td className="py-3.5 px-5 text-slate-600 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>
                          {r.scheduled_at
                            ? new Date(r.scheduled_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
                            : '—'}
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-400 block mt-0.5">
                        Scheduled: {Number(r.scheduled_duration_minutes || r.class?.duration_minutes) || 60} mins
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-slate-600 whitespace-nowrap">
                      {r.joined_at ? (
                        <div>
                          <span className="font-semibold text-slate-800 block">
                            Joined {new Date(r.joined_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                          <span className="text-[10px] text-emerald-700 font-semibold">
                            {Number(r.duration_minutes) || 0} mins attended
                          </span>
                        </div>
                      ) : r.status === 'absent' ? (
                        <span className="text-rose-500 text-[11px] font-semibold">Did not join</span>
                      ) : (
                        <span className="text-slate-400 text-[11px]">Not started yet</span>
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      {renderStatusBadge(r)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
