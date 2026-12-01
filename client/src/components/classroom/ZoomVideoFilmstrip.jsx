import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Video as VideoIcon,
  VideoOff,
  Crown,
  Hand,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Users,
  LayoutGrid,
  PanelRight,
  PanelTop,
  EyeOff,
  Radio
} from 'lucide-react';
import { DailyVideoTile } from './DailyVideoTile';
import { getTwoInitials } from '../common/UserAvatar';

/**
 * Lightweight WebRTC video element helper (muted — audio always plays via ClassroomPage's
 * always-mounted global audio mixer so switching layouts/pages never drops or doubles audio).
 */
const WebRTCStreamVideo = ({ stream, mirror = false, className = '' }) => {
  const ref = useRef(null);
  const videoTrack = stream ? stream.getVideoTracks().find((t) => t.readyState === 'live') || stream.getVideoTracks()[0] : null;
  const videoTrackId = videoTrack?.id || '';

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (stream && videoTrack) {
      const existing = el.srcObject ? el.srcObject.getVideoTracks() : [];
      if (existing.length === 0 || existing[0]?.id !== videoTrack.id) {
        el.srcObject = new MediaStream([videoTrack]);
      }
      el.play().catch(() => {});

      const handleUnmute = () => {
        if (ref.current && videoTrack.readyState !== 'ended') {
          ref.current.srcObject = new MediaStream([videoTrack]);
          ref.current.play().catch(() => {});
        }
      };
      videoTrack.addEventListener?.('unmute', handleUnmute);
      return () => {
        videoTrack.removeEventListener?.('unmute', handleUnmute);
      };
    } else {
      el.srcObject = null;
    }
  }, [stream, videoTrack, videoTrackId]);

  return (
    <video
      ref={ref}
      autoPlay
      muted
      playsInline
      className={`${className} ${mirror ? 'scale-x-[-1]' : ''}`}
    />
  );
};

/**
 * Unified WebRTC tile matching DailyVideoTile's crisp Zoom aesthetic.
 */
export const WebRTCVideoTile = ({
  stream = null,
  userName = 'Participant',
  isLocal = false,
  isTutor = false,
  isVideoActive = false,
  isMicActive = false,
  isHandRaised = false,
  isConnecting = false,
  cameraError = null,
  onEnableCamera = null,
  className = ''
}) => {
  // ONLY render <video> when a real live enabled video track actually exists (never render a black empty box!)
  const hasRealVideoTrack = Boolean(
    stream &&
      stream.getVideoTracks().some((t) => t.readyState === 'live' && t.enabled)
  );
  const showConnectingHint = Boolean(isConnecting || (!isLocal && isVideoActive && !hasRealVideoTrack));
  const initials = getTwoInitials(userName, isTutor ? 'TU' : 'ST');

  return (
    <div
      className={`relative rounded-xl overflow-hidden bg-slate-900 border transition-all ${
        isHandRaised
          ? 'ring-2 ring-amber-400 border-amber-400'
          : isTutor
            ? 'border-emerald-500/70'
            : 'border-slate-800'
      } ${className}`}
    >
      {stream && hasRealVideoTrack ? (
        <WebRTCStreamVideo
          stream={stream}
          mirror={isLocal}
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 p-2 text-center select-none">
          <div
            className={`w-9 h-9 sm:w-11 sm:h-11 rounded-full flex items-center justify-center font-extrabold tracking-tight text-xs sm:text-sm shadow-lg mb-1 border-2 ${
              isTutor
                ? 'bg-emerald-600/90 border-emerald-400 text-white'
                : 'bg-indigo-600/90 border-indigo-400 text-white'
            }`}
          >
            {initials}
          </div>
          <span className="text-[10px] font-bold text-slate-200 truncate max-w-full px-1">
            {userName}
          </span>
          {showConnectingHint ? (
            <span className="text-[9px] text-amber-300 font-semibold mt-0.5 flex items-center gap-1">
              <Radio className="w-2.5 h-2.5 animate-pulse" /> Connecting video...
            </span>
          ) : isLocal && cameraError ? (
            <button
              type="button"
              onClick={onEnableCamera}
              className="mt-1 px-2 py-0.5 rounded bg-brand-600 hover:bg-brand-500 text-white text-[9px] font-bold"
            >
              Retry Camera
            </button>
          ) : isLocal && onEnableCamera ? (
            <button
              type="button"
              onClick={onEnableCamera}
              className="mt-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[9px] font-semibold border border-slate-700 flex items-center gap-1"
            >
              <VideoIcon className="w-2.5 h-2.5" /> Turn on
            </button>
          ) : (
            <span className="text-[9px] text-slate-400 flex items-center gap-1 mt-0.5">
              <VideoOff className="w-2.5 h-2.5 text-slate-500" />
              <span>Camera off</span>
            </span>
          )}
        </div>
      )}

      {isHandRaised && (
        <div
          className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-amber-500 text-slate-950 text-[9px] font-extrabold flex items-center gap-0.5 shadow"
          title="Hand Raised"
        >
          <Hand className="w-2.5 h-2.5" />
          <span>Raised</span>
        </div>
      )}

      {/* Name & Mic Badge */}
      <div className="absolute bottom-1.5 left-1.5 right-1.5 flex items-center justify-between pointer-events-none gap-1">
        <div className="px-2 py-0.5 rounded-lg bg-black/75 backdrop-blur-xs text-[10px] font-bold text-white flex items-center space-x-1 truncate max-w-[80%]">
          {isTutor && <Crown className="w-3 h-3 text-amber-400 shrink-0" />}
          <span className="truncate">
            {userName} {isLocal ? '(You)' : ''}
          </span>
        </div>

        {isMicActive ? (
          <div className="p-1 rounded-md bg-emerald-500/90 text-white shadow-xs shrink-0" title="Microphone Live">
            <Mic className="w-2.5 h-2.5" />
          </div>
        ) : (
          <div className="p-1 rounded-md bg-rose-500/90 text-white shadow-xs shrink-0" title="Microphone Muted">
            <MicOff className="w-2.5 h-2.5" />
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * ZoomVideoFilmstrip
 * Standard Zoom-style docked video filmstrip (Side-by-Side or Top Ribbon).
 * Sits cleanly OUTSIDE the slide/whiteboard canvas so cameras NEVER block lesson content.
 * Supports 1 teacher + 1 to 100+ students via host pinning, active-speaker/hand-raise sorting,
 * and smooth pagination across both Daily.co SFU and WebRTC fallback engines.
 */
export const ZoomVideoFilmstrip = ({
  placement = 'side', // 'side' | 'top'
  onChangePlacement,
  onOpenGallery,
  // Daily.co props
  isDailyActive = false,
  dailyParticipants = {},
  dailyLocalParticipant = null,
  dailyActiveSpeakerId = null,
  // WebRTC fallback props
  localStream = null,
  remoteStreams = new Map(),
  localUser = null,
  isTutor = false,
  videoActive = false,
  micActive = false,
  cameraError = null,
  onEnableCamera = null,
  // Classroom metadata & hand raises
  tutorName = 'Course Tutor',
  participantsRoster = []
}) => {
  const [page, setPage] = useState(0);

  // Build lookup of raised hands by user id or name
  const raisedHandLookup = useMemo(() => {
    const byId = new Set();
    const byName = new Set();
    (participantsRoster || []).forEach((p) => {
      if (p?.isHandRaised) {
        if (p.user?.id) byId.add(String(p.user.id));
        if (p.user?.full_name) byName.add(p.user.full_name.trim().toLowerCase());
      }
    });
    return { byId, byName };
  }, [participantsRoster]);

  // Build normalized ordered list: pinned host first, then active speaker / raised hand / remaining students
  const { hostTile, otherTiles, totalCount } = useMemo(() => {
    const items = [];

    if (isDailyActive) {
      if (dailyLocalParticipant) {
        items.push({
          key: dailyLocalParticipant.session_id || 'local-daily',
          engine: 'daily',
          participant: dailyLocalParticipant,
          isLocal: true,
          isTutor: Boolean(isTutor || dailyLocalParticipant.owner),
          isActiveSpeaker: dailyActiveSpeakerId === dailyLocalParticipant.session_id,
          isHandRaised: raisedHandLookup.byId.has(String(localUser?.id || '')),
          userName: dailyLocalParticipant.user_name || localUser?.full_name || 'You'
        });
      }

      Object.values(dailyParticipants || {})
        .filter((p) => p && !p.local)
        .forEach((p) => {
          const nameKey = String(p.user_name || '').trim().toLowerCase();
          items.push({
            key: p.session_id || p.user_id,
            engine: 'daily',
            participant: p,
            isLocal: false,
            isTutor: Boolean(p.owner),
            isActiveSpeaker: dailyActiveSpeakerId === p.session_id,
            isHandRaised:
              raisedHandLookup.byId.has(String(p.user_id || '')) ||
              raisedHandLookup.byName.has(nameKey),
            userName: p.user_name || (p.owner ? tutorName : 'Student')
          });
        });
    } else {
      // WebRTC fallback mode
      items.push({
        key: 'local-webrtc',
        engine: 'webrtc',
        stream: localStream,
        isLocal: true,
        isTutor,
        isVideoActive: videoActive,
        isMicActive: micActive,
        isActiveSpeaker: false,
        isHandRaised: raisedHandLookup.byId.has(String(localUser?.id || '')),
        userName: localUser?.full_name || (isTutor ? tutorName : 'You')
      });

      Array.from(remoteStreams?.values?.() || []).forEach((peer) => {
        const nameKey = String(peer.user?.full_name || '').trim().toLowerCase();
        items.push({
          key: peer.socketId,
          engine: 'webrtc',
          stream: peer.stream,
          isLocal: false,
          isTutor: peer.user?.role === 'tutor' || peer.user?.role === 'superadmin',
          isVideoActive: Boolean(peer.isVideoActive),
          isMicActive: Boolean(peer.isMicActive),
          isActiveSpeaker: false,
          isHandRaised:
            raisedHandLookup.byId.has(String(peer.user?.id || '')) ||
            raisedHandLookup.byName.has(nameKey),
          userName: peer.user?.full_name || 'Participant'
        });
      });
    }

    // Pin Tutor / Host at the very top (or placeholder if student joined before tutor stream arrives)
    let pinnedHost = items.find((t) => t.isTutor) || null;
    const rest = items.filter((t) => t !== pinnedHost);

    if (!pinnedHost && !isTutor) {
      pinnedHost = {
        key: 'tutor-placeholder',
        engine: 'webrtc',
        stream: null,
        isLocal: false,
        isTutor: true,
        isVideoActive: false,
        isMicActive: false,
        isConnecting: true,
        userName: tutorName
      };
    }

    // Sort remaining tiles: Active Speaker -> Hand Raised -> Self (if student) -> Alphabetical
    rest.sort((a, b) => {
      if (a.isActiveSpeaker !== b.isActiveSpeaker) return a.isActiveSpeaker ? -1 : 1;
      if (a.isHandRaised !== b.isHandRaised) return a.isHandRaised ? -1 : 1;
      if (a.isLocal !== b.isLocal) return a.isLocal ? -1 : 1;
      return String(a.userName || '').localeCompare(String(b.userName || ''));
    });

    return {
      hostTile: pinnedHost,
      otherTiles: rest,
      totalCount: items.length
    };
  }, [
    isDailyActive,
    dailyParticipants,
    dailyLocalParticipant,
    dailyActiveSpeakerId,
    localStream,
    remoteStreams,
    localUser,
    isTutor,
    videoActive,
    micActive,
    tutorName,
    raisedHandLookup
  ]);

  // Pagination: Zoom shows Host pinned + 4 students/page in side strip (or 5 in top strip)
  const pageSize = placement === 'top' ? 5 : 4;
  const totalPages = Math.max(1, Math.ceil(otherTiles.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);

  useEffect(() => {
    if (page !== safePage) setPage(safePage);
  }, [page, safePage]);

  const visibleOthers = otherTiles.slice(safePage * pageSize, safePage * pageSize + pageSize);

  const renderTile = (tile, extraClass = '') => {
    if (!tile) return null;
    if (tile.engine === 'daily') {
      return (
        <div key={tile.key} className={`relative shrink-0 ${extraClass}`}>
          <DailyVideoTile
            participant={tile.participant}
            isLocal={tile.isLocal}
            isTutor={tile.isTutor}
            isActiveSpeaker={tile.isActiveSpeaker}
            className="w-full h-full"
            showAudio={false}
          />
          {tile.isHandRaised && (
            <div className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-amber-500 text-slate-950 text-[9px] font-extrabold flex items-center gap-0.5 shadow pointer-events-none">
              <Hand className="w-2.5 h-2.5" />
              <span>Raised</span>
            </div>
          )}
        </div>
      );
    }

    return (
      <WebRTCVideoTile
        key={tile.key}
        stream={tile.stream}
        userName={tile.userName}
        isLocal={tile.isLocal}
        isTutor={tile.isTutor}
        isVideoActive={tile.isVideoActive}
        isMicActive={tile.isMicActive}
        isHandRaised={tile.isHandRaised}
        isConnecting={tile.isConnecting}
        cameraError={tile.isLocal ? cameraError : null}
        onEnableCamera={tile.isLocal ? onEnableCamera : null}
        className={`shrink-0 ${extraClass}`}
      />
    );
  };

  // TOP RIBBON MODE (Standard Zoom Top Strip — also great on narrow screens / tablets)
  if (placement === 'top') {
    return (
      <div className="w-full bg-slate-950/95 border-b border-slate-800/90 px-2.5 py-1.5 flex items-center gap-2 shrink-0 z-20">
        {/* Left: Compact Layout Controls */}
        <div className="flex flex-col items-center justify-center gap-1 pr-2 border-r border-slate-800 shrink-0">
          <span className="text-[10px] font-bold text-slate-300 flex items-center gap-1">
            <Users className="w-3 h-3 text-emerald-400" />
            {totalCount}
          </span>
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => onChangePlacement?.('side')}
              title="Dock Cameras to Right Side (Zoom Side-by-Side)"
              className="hidden md:inline-flex p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
            >
              <PanelRight className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={onOpenGallery}
              title="Zoom Gallery View (All Students)"
              className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
            >
              <LayoutGrid className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => onChangePlacement?.('hidden')}
              title="Hide Video Strip (Focus Mode)"
              className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
            >
              <EyeOff className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Pinned Tutor Tile */}
        {hostTile && renderTile(hostTile, 'w-32 sm:w-40 h-20 sm:h-24')}

        {/* Previous Page */}
        {totalPages > 1 && (
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            disabled={safePage === 0}
            title="Previous Students"
            className="h-16 px-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 disabled:opacity-30 shrink-0"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        )}

        {/* Paginated Student Ribbon */}
        <div className="flex-1 flex items-center gap-2 overflow-x-auto no-scrollbar min-w-0">
          {visibleOthers.length > 0 ? (
            visibleOthers.map((tile) => renderTile(tile, 'w-28 sm:w-36 h-20 sm:h-24'))
          ) : (
            <div className="px-3 py-2 rounded-xl border border-dashed border-slate-800 text-[11px] text-slate-500 flex items-center gap-2 shrink-0">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              <span>{isTutor ? 'Waiting for students to join...' : 'Connected to live classroom'}</span>
            </div>
          )}
        </div>

        {/* Next Page */}
        {totalPages > 1 && (
          <div className="flex items-center gap-1 shrink-0">
            <span className="text-[10px] font-mono text-slate-400 hidden sm:inline">
              {safePage + 1}/{totalPages}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              disabled={safePage >= totalPages - 1}
              title="More Students"
              className="h-16 px-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 disabled:opacity-30"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    );
  }

  // SIDE-BY-SIDE FILMSTRIP MODE (Standard Zoom Side Panel — Zero Obstruction of Slides/Whiteboard!)
  return (
    <aside className="w-44 lg:w-52 xl:w-56 bg-slate-950/95 border-l border-slate-800/90 flex flex-col shrink-0 z-20 overflow-hidden">
      {/* Compact Zoom Filmstrip Header */}
      <div className="px-2.5 py-2 border-b border-slate-800/90 flex items-center justify-between gap-1 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <Users className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="text-[11px] font-bold text-slate-200 truncate">
            Cameras ({totalCount})
          </span>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => onChangePlacement?.('top')}
            title="Move Cameras to Top Strip"
            className="p-1 rounded bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
          >
            <PanelTop className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onOpenGallery}
            title="Full Zoom Gallery View"
            className="p-1 rounded bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onChangePlacement?.('hidden')}
            title="Hide Video Panel (Full Stage)"
            className="p-1 rounded bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
          >
            <EyeOff className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Pinned Tutor / Host Section */}
      {hostTile && (
        <div className="p-2 pb-1.5 border-b border-slate-800/70 shrink-0">
          <div className="flex items-center justify-between mb-1 px-0.5">
            <span className="text-[9px] font-extrabold uppercase tracking-wider text-emerald-400 flex items-center gap-1">
              <Crown className="w-2.5 h-2.5 text-amber-400" />
              Teacher
            </span>
            {hostTile.isActiveSpeaker && (
              <span className="text-[9px] font-bold text-emerald-300">Speaking</span>
            )}
          </div>
          {renderTile(hostTile, 'w-full aspect-video')}
        </div>
      )}

      {/* Paginated Student Cameras Section */}
      <div className="flex-1 flex flex-col min-h-0 p-2 gap-2 overflow-y-auto">
        <div className="flex items-center justify-between px-0.5 shrink-0">
          <span className="text-[9px] font-extrabold uppercase tracking-wider text-slate-400">
            Students ({otherTiles.length})
          </span>
          {totalPages > 1 && (
            <span className="text-[9px] font-mono text-slate-400">
              {safePage + 1} / {totalPages}
            </span>
          )}
        </div>

        {/* Up Pagination Button */}
        {totalPages > 1 && safePage > 0 && (
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            className="w-full py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 text-[10px] font-bold flex items-center justify-center gap-1 shrink-0"
          >
            <ChevronUp className="w-3.5 h-3.5" />
            <span>Prev Students</span>
          </button>
        )}

        {visibleOthers.length > 0 ? (
          <div className="flex flex-col gap-2">
            {visibleOthers.map((tile) => renderTile(tile, 'w-full aspect-video'))}
          </div>
        ) : (
          <div className="flex-1 rounded-xl border border-dashed border-slate-800/90 flex flex-col items-center justify-center p-3 text-center text-slate-500 min-h-[96px]">
            <Users className="w-5 h-5 text-slate-600 mb-1" />
            <span className="text-[10px] font-semibold text-slate-400">
              {isTutor ? 'Awaiting students' : 'Only you & tutor'}
            </span>
            <span className="text-[9px] text-slate-500 mt-0.5">
              Joining students appear here automatically
            </span>
          </div>
        )}

        {/* Down Pagination Button */}
        {totalPages > 1 && safePage < totalPages - 1 && (
          <button
            type="button"
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            className="w-full py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 text-[10px] font-bold flex items-center justify-center gap-1 shrink-0"
          >
            <span>More Students ({otherTiles.length - (safePage + 1) * pageSize})</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Footer Gallery Shortcut for Large Classes */}
      {totalCount >= 3 && (
        <div className="p-2 pt-1.5 border-t border-slate-800/80 shrink-0">
          <button
            type="button"
            onClick={onOpenGallery}
            className="w-full py-1.5 px-2 rounded-lg bg-slate-900 hover:bg-brand-600/20 border border-slate-800 hover:border-brand-500/40 text-[10px] font-bold text-slate-300 hover:text-brand-300 flex items-center justify-center gap-1.5 transition-colors"
          >
            <LayoutGrid className="w-3 h-3" />
            <span>View All in Gallery ({totalCount})</span>
          </button>
        </div>
      )}
    </aside>
  );
};
