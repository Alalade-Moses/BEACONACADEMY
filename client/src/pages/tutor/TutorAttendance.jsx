import React, { useState, useEffect, useCallback } from 'react';
import api from '../../api/axios';
import { useSocket } from '../../context/SocketContext';
import { UserAvatar } from '../../components/common/UserAvatar';
import {
  CheckCircle2,
  XCircle,
  Clock,
  Radio,
  RefreshCw
} from 'lucide-react';

const renderTutorAttendanceBadge = (status) => {
  if (status === 'present' || status === 'late') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
        <CheckCircle2 className="w-3 h-3 text-emerald-500" />
        <span className="capitalize">{status}</span>
      </span>
    );
  }
  if (status === 'absent') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
        <XCircle className="w-3 h-3 text-rose-500" />
        <span>Absent</span>
      </span>
    );
  }
  if (status === 'live') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
        <Radio className="w-3 h-3 text-rose-500 animate-pulse" />
        <span>Live (Not Joined)</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
      <Clock className="w-3 h-3 text-sky-500" />
      <span>Upcoming</span>
    </span>
  );
};

export const TutorAttendance = () => {
  const socket = useSocket();
  const [attendance, setAttendance] = useState([]);
  const [classes, setClasses] = useState([]);
  const [selectedClass, setSelectedClass] = useState('all');
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [attRes, clsRes] = await Promise.all([
        api.get('/attendance'),
        api.get('/classes')
      ]);

      if (attRes.data.success) setAttendance(attRes.data.records || []);
      if (clsRes.data.success) setClasses(clsRes.data.classes || []);
    } catch (err) {
      console.error('Failed to load attendance', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (!socket) return;
    socket.on('live_class_ended', fetchData);
    return () => {
      socket.off('live_class_ended', fetchData);
    };
  }, [socket, fetchData]);

  const filtered = selectedClass === 'all'
    ? attendance
    : attendance.filter((a) => a.class_id === selectedClass);

  const presentCount = filtered.filter((r) => r.status === 'present' || r.status === 'late').length;
  const absentCount = filtered.filter((r) => r.status === 'absent').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Class Attendance &amp; Participation</h1>
          <p className="text-xs text-slate-500 mt-1">
            Automatic Present / Absent roll call for every assigned student across your classes
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
            Present: {presentCount}
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
            Absent: {absentCount}
          </span>
          <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white focus:ring-2 focus:ring-emerald-500 outline-none"
          >
            <option value="all">All Lecture Sessions</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>{c.title}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={fetchData}
            className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600"
            title="Refresh Attendance"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase font-bold border-b border-slate-100">
              <tr>
                <th className="py-3.5 px-6">Assigned Student</th>
                <th className="py-3.5 px-6">Lecture Session</th>
                <th className="py-3.5 px-6">Scheduled / Joined</th>
                <th className="py-3.5 px-6">Duration Active</th>
                <th className="py-3.5 px-6 text-right">Attendance Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={5} className="text-center py-12 text-slate-400">Loading attendance sheets...</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-12 text-slate-400">No attendance records logged for this session yet.</td>
                </tr>
              ) : (
                filtered.map((record) => (
                  <tr key={record.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-6 flex items-center space-x-3">
                      <UserAvatar
                        name={record.user?.full_name || 'Student'}
                        avatarUrl={record.user?.avatar_url}
                        role="student"
                        className="w-8 h-8 rounded-full text-xs"
                      />
                      <div>
                        <span className="font-bold text-slate-900 block">{record.user?.full_name || 'Student Attendee'}</span>
                        <span className="text-[11px] text-slate-400">{record.user?.email}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-6">
                      <span className="font-semibold text-slate-800 block">{record.class?.title || 'Live Virtual Classroom'}</span>
                      <span className="text-[10px] text-emerald-700 font-semibold">{record.class?.course_title || ''}</span>
                    </td>
                    <td className="py-3.5 px-6 text-slate-500 whitespace-nowrap">
                      {record.joined_at ? (
                        <span>Joined {new Date(record.joined_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</span>
                      ) : record.scheduled_at ? (
                        <span>{new Date(record.scheduled_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</span>
                      ) : '—'}
                    </td>
                    <td className="py-3.5 px-6 text-slate-600">
                      {record.status === 'present' || record.status === 'late'
                        ? `${Number(record.duration_minutes) || 0} mins`
                        : record.status === 'absent'
                          ? <span className="text-rose-500">0 mins</span>
                          : '—'}
                    </td>
                    <td className="py-3.5 px-6 text-right">
                      {renderTutorAttendanceBadge(record.status)}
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
