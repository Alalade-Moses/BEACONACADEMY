import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarX2,
  Clock,
  Mail,
  Home,
  ExternalLink,
  X,
  CheckCircle2,
  GraduationCap,
  AlertTriangle,
  Sparkles
} from 'lucide-react';

export const formatUkDeadline = (isoDate) => {
  if (!isoDate) return '';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return new Intl.DateTimeFormat('en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZoneName: 'short'
    }).format(date);
  } catch {
    return date.toLocaleString('en-GB');
  }
};

export const formatRemainingWindow = (isoDate, nowMs = Date.now()) => {
  if (!isoDate) return '';
  const target = new Date(isoDate).getTime();
  if (Number.isNaN(target)) return '';
  const diff = target - nowMs;
  if (diff <= 0) return 'Deadline passed';

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

  if (days > 0) return `${days} day${days === 1 ? '' : 's'}, ${hours} hr${hours === 1 ? '' : 's'} remaining`;
  if (hours > 0) return `${hours} hr${hours === 1 ? '' : 's'}, ${mins} min${mins === 1 ? '' : 's'} remaining`;
  return `${Math.max(1, mins)} minute${mins === 1 ? '' : 's'} remaining`;
};

export const RecruitmentClosedModal = ({
  isOpen,
  onClose,
  channel = 'application', // 'application' | 'waitlist'
  deadline = null,
  closedMessage = '',
  isSubdomain = false,
  isPreview = false
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKey = (e) => {
      if (e.key === 'Escape' && onClose) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isWaitlist = channel === 'waitlist';
  const formattedDeadline = formatUkDeadline(deadline);

  const badgeLabel = isWaitlist ? 'Tutor Waiting List Closed' : 'Applications Closed';
  const headline = isWaitlist
    ? 'GCSE Tutor Waiting List Is Currently Closed'
    : 'GCSE Tutor Applications Are Currently Closed';

  const defaultBody = isWaitlist
    ? 'Thank you for your interest in teaching GCSE with Beacon Bridge Academics. Our current GCSE tutor waiting list window has closed while our academic panel reviews submitted profiles. Please check back when the next intake opens.'
    : 'Thank you for your interest in joining the Beacon Bridge Academics GCSE teaching faculty. The submission deadline for this hiring cycle has passed and we are no longer accepting new applications at this time.';

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-slate-950/75 backdrop-blur-md animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="recruitment-closed-title"
    >
      <div className="relative w-full max-w-lg rounded-3xl bg-white shadow-2xl border border-slate-200/80 overflow-hidden animate-in zoom-in-95 duration-200 max-h-[92vh] flex flex-col">
        {/* Top Navy Institutional Header */}
        <div className="relative px-6 pt-7 pb-6 bg-gradient-to-br from-[#001f3f] via-[#050167] to-[#0b1335] text-white overflow-hidden shrink-0">
          {/* Subtle Decorative Glows */}
          <div className="pointer-events-none absolute -top-16 -right-16 w-48 h-48 rounded-full bg-[#40ffa7]/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-16 -left-16 w-48 h-48 rounded-full bg-rose-500/20 blur-3xl" />

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notice"
              className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white/80 hover:text-white flex items-center justify-center transition-colors border border-white/15"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          {isPreview && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-200 border border-amber-300/40 text-[10px] font-extrabold uppercase tracking-wider mb-3">
              <Sparkles className="w-3 h-3" />
              <span>Admin Live Preview</span>
            </div>
          )}

          <div className="relative z-10 flex flex-col items-center text-center">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-rose-500/25 to-amber-500/20 border border-rose-300/35 shadow-lg shadow-black/25 flex items-center justify-center mb-4">
              <CalendarX2 className="w-8 h-8 text-rose-200" />
            </div>

            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/20 border border-rose-300/35 text-rose-100 text-[11px] font-extrabold uppercase tracking-wider">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
              {badgeLabel}
            </span>

            <h2
              id="recruitment-closed-title"
              className="mt-3 text-xl sm:text-2xl font-black tracking-tight text-white leading-snug"
            >
              {headline}
            </h2>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 sm:p-7 space-y-5 overflow-y-auto text-left">
          {/* Deadline Pill Card */}
          {formattedDeadline && (
            <div className="p-3.5 rounded-2xl bg-rose-50/80 border border-rose-200/80 flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <span className="block text-[10px] font-extrabold uppercase tracking-wider text-rose-600">
                  Submission Deadline Passed
                </span>
                <p className="text-xs sm:text-sm font-bold text-slate-900 mt-0.5 leading-snug">
                  {formattedDeadline}
                </p>
              </div>
            </div>
          )}

          {/* Message Body */}
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            {closedMessage || defaultBody}
          </p>

          {/* Helpful Next Steps Card */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2.5">
            <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-[#001f3f] flex items-center gap-1.5">
              <GraduationCap className="w-4 h-4 text-[#050167]" />
              <span>What You Can Do Next</span>
            </h3>
            <ul className="space-y-1.5 text-xs text-slate-600">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <span>Already submitted before the deadline? Our academic panel will contact you by email with updates.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <span>Prepare your GCSE teaching credentials, Enhanced DBS details, and 3-minute intro video for our next intake.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  Questions? Reach our admissions team at{' '}
                  <a
                    href="mailto:info@beaconbridgeacademics.co.uk"
                    className="font-bold text-[#050167] hover:underline"
                  >
                    info@beaconbridgeacademics.co.uk
                  </a>
                  .
                </span>
              </li>
            </ul>
          </div>

          {/* Action Buttons */}
          <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            {isPreview ? (
              <button
                type="button"
                onClick={onClose}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#001f3f] hover:bg-[#050167] text-white text-xs sm:text-sm font-bold shadow-md transition-all active:scale-[0.98]"
              >
                <span>Close Preview</span>
              </button>
            ) : isSubdomain ? (
              <a
                href="https://www.beaconbridgeacademics.co.uk"
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#001f3f] hover:bg-[#050167] text-white text-xs sm:text-sm font-bold shadow-md transition-all active:scale-[0.98]"
              >
                <span>Visit Beacon Bridge Academics</span>
                <ExternalLink className="w-4 h-4 text-[#40ffa7]" />
              </a>
            ) : (
              <Link
                to="/"
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#001f3f] hover:bg-[#050167] text-white text-xs sm:text-sm font-bold shadow-md transition-all active:scale-[0.98]"
              >
                <Home className="w-4 h-4 text-[#40ffa7]" />
                <span>Return to Homepage</span>
              </Link>
            )}

            {!isPreview && (
              <a
                href="mailto:info@beaconbridgeacademics.co.uk?subject=GCSE%20Tutor%20Recruitment%20Enquiry"
                className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-bold border border-slate-200 transition-colors"
              >
                <Mail className="w-4 h-4 text-slate-600" />
                <span>Contact Admissions</span>
              </a>
            )}
          </div>

          {!isPreview && onClose && (
            <div className="text-center">
              <button
                type="button"
                onClick={onClose}
                className="text-[11px] font-semibold text-slate-400 hover:text-slate-600 transition-colors underline underline-offset-2"
              >
                Dismiss notice and view page details (submissions remain closed)
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const RecruitmentDeadlineBanner = ({
  windowStatus,
  nowMs = Date.now(),
  channel = 'application',
  onOpenClosedModal
}) => {
  if (!windowStatus || !windowStatus.deadline) return null;

  const formatted = formatUkDeadline(windowStatus.deadline);
  const isWaitlist = channel === 'waitlist';

  if (windowStatus.is_closed) {
    return (
      <div className="mb-6 p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-rose-50 via-white to-amber-50/60 border-2 border-rose-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0 border border-rose-200">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-rose-700 bg-rose-100 px-2 py-0.5 rounded-full">
              {isWaitlist ? 'Waiting List Closed' : 'Applications Closed'}
            </span>
            <h3 className="text-sm font-extrabold text-slate-900 mt-1">
              Submission deadline passed on {formatted}
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              {windowStatus.closed_message || 'New submissions are currently paused until the next GCSE recruitment window opens.'}
            </p>
          </div>
        </div>
        {onOpenClosedModal && (
          <button
            type="button"
            onClick={onOpenClosedModal}
            className="shrink-0 px-4 py-2.5 rounded-xl bg-[#001f3f] hover:bg-[#050167] text-white text-xs font-bold shadow-sm transition-all active:scale-95"
          >
            View Closure Notice
          </button>
        )}
      </div>
    );
  }

  const remaining = formatRemainingWindow(windowStatus.deadline, nowMs);

  return (
    <div className="mb-6 p-4 rounded-2xl bg-gradient-to-r from-[#001f3f] via-[#050167] to-[#0b1335] text-white border border-indigo-900/40 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-xl bg-[#40ffa7]/15 text-[#40ffa7] border border-[#40ffa7]/30 flex items-center justify-center shrink-0">
          <Clock className="w-4 h-4" />
        </div>
        <div>
          <span className="block text-[10px] font-extrabold uppercase tracking-wider text-[#40ffa7]">
            {isWaitlist ? 'Waiting List Closing Date' : 'Application Deadline'}
          </span>
          <p className="text-xs sm:text-sm font-bold text-white mt-0.5">
            Closes {formatted}
          </p>
        </div>
      </div>
      <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 border border-white/15 text-xs font-extrabold text-[#40ffa7] self-start sm:self-center shrink-0">
        <span className="w-2 h-2 rounded-full bg-[#40ffa7] animate-pulse" />
        <span>{remaining}</span>
      </div>
    </div>
  );
};
