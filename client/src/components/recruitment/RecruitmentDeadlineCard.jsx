import React, { useState, useEffect, useCallback } from 'react';
import api from '../../api/axios';
import { showSuccess, showError } from '../../utils/swal';
import {
  RecruitmentClosedModal,
  formatUkDeadline,
  formatRemainingWindow
} from './RecruitmentClosedModal';
import {
  CalendarClock,
  CheckCircle2,
  XCircle,
  Save,
  RotateCcw,
  Eye,
  Lock,
  Clock
} from 'lucide-react';

const isoToLocalDatetimeInput = (isoString) => {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const addDaysToLocalInput = (days) => {
  const d = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  d.setHours(23, 59, 0, 0);
  return isoToLocalDatetimeInput(d.toISOString());
};

export const RecruitmentDeadlineCard = ({
  channel = 'application', // 'application' | 'waitlist'
  title = 'Application Deadline & Portal Access',
  subtitle = 'Set a closing date and time. Once passed, applicants automatically see the Applications Closed modal.'
}) => {
  const isWaitlist = channel === 'waitlist';
  const statusEndpoint = isWaitlist ? '/tutor-waitlist/status' : '/tutor-applications/status';
  const updateEndpoint = isWaitlist ? '/tutor-waitlist/deadline' : '/tutor-applications/deadline';

  const [windowStatus, setWindowStatus] = useState(null);
  const [deadlineInput, setDeadlineInput] = useState('');
  const [closedMessage, setClosedMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(statusEndpoint);
      if (res.data?.success && res.data.status) {
        setWindowStatus(res.data.status);
        setDeadlineInput(isoToLocalDatetimeInput(res.data.status.deadline));
        setClosedMessage(res.data.status.closed_message || '');
      }
    } catch (err) {
      console.error('Failed to load recruitment deadline status:', err);
    } finally {
      setLoading(false);
    }
  }, [statusEndpoint]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const handleSave = async (overrideDeadlineIso = undefined) => {
    setSaving(true);
    try {
      let deadlinePayload = '';
      if (overrideDeadlineIso !== undefined) {
        deadlinePayload = overrideDeadlineIso;
      } else if (deadlineInput.trim()) {
        const parsed = new Date(deadlineInput);
        if (Number.isNaN(parsed.getTime())) {
          showError('Invalid Date', 'Please pick a valid closing date and time.');
          setSaving(false);
          return;
        }
        deadlinePayload = parsed.toISOString();
      }

      const res = await api.put(updateEndpoint, {
        deadline: deadlinePayload,
        closed_message: closedMessage.trim()
      });

      if (res.data?.success) {
        const nextStatus = res.data.status;
        setWindowStatus(nextStatus);
        setDeadlineInput(isoToLocalDatetimeInput(nextStatus.deadline));
        setClosedMessage(nextStatus.closed_message || '');
        showSuccess('Deadline Updated', res.data.message);
      }
    } catch (err) {
      showError(
        'Update Failed',
        err.response?.data?.message || 'Unable to save deadline settings.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCloseNow = () => {
    const pastIso = new Date(Date.now() - 60 * 1000).toISOString();
    handleSave(pastIso);
  };

  const handleClearDeadline = () => {
    setDeadlineInput('');
    handleSave('');
  };

  const isClosed = Boolean(windowStatus?.is_closed);
  const hasDeadline = Boolean(windowStatus?.deadline);

  return (
    <>
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
        {/* Card Header Bar */}
        <div className="px-5 sm:px-6 py-4 bg-slate-50/80 border-b border-slate-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
              isClosed
                ? 'bg-rose-50 text-rose-600 border-rose-200'
                : 'bg-emerald-50 text-emerald-600 border-emerald-200'
            }`}>
              <CalendarClock className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                  {title}
                </h2>
                {!loading && (
                  isClosed ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-rose-100 text-rose-700 border border-rose-200">
                      <XCircle className="w-3 h-3" />
                      CLOSED
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-100 text-emerald-700 border border-emerald-200">
                      <CheckCircle2 className="w-3 h-3" />
                      OPEN
                    </span>
                  )
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowPreviewModal(true)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold shadow-xs transition-colors shrink-0 self-start sm:self-center"
          >
            <Eye className="w-3.5 h-3.5 text-brand-600" />
            <span>Preview Closed Modal</span>
          </button>
        </div>

        {/* Body Controls */}
        <div className="p-5 sm:p-6 space-y-4">
          {/* Active Deadline Status Strip */}
          {!loading && (
            <div className={`p-3.5 rounded-2xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
              isClosed
                ? 'bg-rose-50/70 border-rose-200 text-rose-900'
                : hasDeadline
                ? 'bg-indigo-50/60 border-indigo-200 text-indigo-950'
                : 'bg-emerald-50/60 border-emerald-200 text-emerald-900'
            }`}>
              <div className="flex items-center gap-2 font-semibold">
                <Clock className="w-4 h-4 shrink-0" />
                {isClosed ? (
                  <span>
                    Submissions closed on <strong>{formatUkDeadline(windowStatus.deadline)}</strong>. Visitors currently see the Closed Modal.
                  </span>
                ) : hasDeadline ? (
                  <span>
                    Accepting submissions until <strong>{formatUkDeadline(windowStatus.deadline)}</strong>
                  </span>
                ) : (
                  <span>
                    No deadline set — currently <strong>open indefinitely</strong> for GCSE tutor submissions.
                  </span>
                )}
              </div>
              {hasDeadline && !isClosed && (
                <span className="text-[11px] font-extrabold px-2.5 py-1 rounded-lg bg-white border border-indigo-200 text-indigo-700 shrink-0 self-start sm:self-center">
                  {formatRemainingWindow(windowStatus.deadline)}
                </span>
              )}
            </div>
          )}

          {/* Inputs Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700">
                Closing Date &amp; Time
              </label>
              <input
                type="datetime-local"
                value={deadlineInput}
                onChange={(e) => setDeadlineInput(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs bg-slate-50 rounded-xl border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500 font-semibold text-slate-800"
              />
              {/* Quick Presets */}
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1">Quick set:</span>
                <button
                  type="button"
                  onClick={() => setDeadlineInput(addDaysToLocalInput(7))}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold transition-colors"
                >
                  +7 Days
                </button>
                <button
                  type="button"
                  onClick={() => setDeadlineInput(addDaysToLocalInput(14))}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold transition-colors"
                >
                  +14 Days
                </button>
                <button
                  type="button"
                  onClick={() => setDeadlineInput(addDaysToLocalInput(30))}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold transition-colors"
                >
                  +30 Days
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700">
                Custom Closed Modal Message <span className="text-slate-400 font-normal">(Optional)</span>
              </label>
              <textarea
                rows={3}
                maxLength={500}
                value={closedMessage}
                onChange={(e) => setClosedMessage(e.target.value)}
                placeholder={
                  isWaitlist
                    ? 'e.g. Our January GCSE Tutor Waiting List is now closed. Please check back in February when our next cohort opens.'
                    : 'e.g. GCSE tutor applications for this term are now closed. Our next hiring cycle opens next month.'
                }
                className="w-full p-3 text-xs bg-slate-50 rounded-xl border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500 font-medium leading-relaxed"
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleSave()}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#001f3f] hover:bg-[#050167] text-white text-xs font-bold shadow-sm transition-all active:scale-95 disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5 text-[#40ffa7]" />
                <span>{saving ? 'Saving...' : 'Save Deadline'}</span>
              </button>

              <button
                type="button"
                onClick={handleClearDeadline}
                disabled={saving || !hasDeadline}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold transition-colors disabled:opacity-40"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Clear Deadline (Keep Open)</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleCloseNow}
              disabled={saving || isClosed}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-colors disabled:opacity-40"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Close Immediately</span>
            </button>
          </div>
        </div>
      </div>

      {/* Live Preview of Frontend Closed Modal */}
      <RecruitmentClosedModal
        isOpen={showPreviewModal}
        onClose={() => setShowPreviewModal(false)}
        channel={channel}
        deadline={
          deadlineInput
            ? new Date(deadlineInput).toISOString()
            : windowStatus?.deadline || new Date().toISOString()
        }
        closedMessage={closedMessage}
        isPreview={true}
      />
    </>
  );
};
