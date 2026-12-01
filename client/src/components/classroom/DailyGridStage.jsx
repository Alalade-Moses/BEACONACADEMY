import React, { useEffect, useMemo, useState } from 'react';
import { DailyVideoTile } from './DailyVideoTile';
import { WebRTCVideoTile } from './ZoomVideoFilmstrip';
import { Users, Radio, ChevronLeft, ChevronRight, Hand, Presentation } from 'lucide-react';

/**
 * DailyGridStage (Standard Zoom Gallery View)
 * Displays 1 teacher + 1 to 100+ students cleanly using Zoom-style pagination (up to 16 tiles per page),
 * with the Teacher pinned first and Active Speakers / Raised Hands automatically prioritized.
 * Works identically across BOTH Daily.co Cloud SFU and WebRTC fallback modes.
 */
export const DailyGridStage = ({
  isDailyActive = true,
  participants = {},
  localParticipant = null,
  activeSpeakerId = null,
  isTutor = false,
  // WebRTC fallback props
  webrtcLocalStream = null,
  webrtcRemoteStreams = new Map(),
  webrtcLocalUser = null,
  webrtcVideoActive = false,
  webrtcMicActive = false,
  participantsRoster = [],
  onReturnToSlides = null
}) => {
  const [page, setPage] = useState(0);
  const TILES_PER_PAGE = 16; // Clean 4x4 Zoom Gallery page (readable even with 50+ students!)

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

  const orderedTiles = useMemo(() => {
    const list = [];

    if (isDailyActive) {
      if (localParticipant) {
        list.push({
          key: localParticipant.session_id || 'local-daily',
          engine: 'daily',
          participant: localParticipant,
          isLocal: true,
          isTutor: Boolean(isTutor || localParticipant.owner),
          isActiveSpeaker: activeSpeakerId === localParticipant.session_id,
          isHandRaised: raisedHandLookup.byId.has(String(webrtcLocalUser?.id || '')),
          userName: localParticipant.user_name || webrtcLocalUser?.full_name || 'You'
        });
      }
      Object.values(participants || {})
        .filter((p) => p && !p.local)
        .forEach((p) => {
          const nameKey = String(p.user_name || '').trim().toLowerCase();
          list.push({
            key: p.session_id || p.user_id,
            engine: 'daily',
            participant: p,
            isLocal: false,
            isTutor: Boolean(p.owner),
            isActiveSpeaker: activeSpeakerId === p.session_id,
            isHandRaised:
              raisedHandLookup.byId.has(String(p.user_id || '')) ||
              raisedHandLookup.byName.has(nameKey),
            userName: p.user_name || 'Student'
          });
        });
    } else {
      list.push({
        key: 'local-webrtc',
        engine: 'webrtc',
        stream: webrtcLocalStream,
        isLocal: true,
        isTutor,
        isVideoActive: webrtcVideoActive,
        isMicActive: webrtcMicActive,
        isActiveSpeaker: false,
        isHandRaised: raisedHandLookup.byId.has(String(webrtcLocalUser?.id || '')),
        userName: webrtcLocalUser?.full_name || 'You'
      });

      Array.from(webrtcRemoteStreams?.values?.() || []).forEach((peer) => {
        const nameKey = String(peer.user?.full_name || '').trim().toLowerCase();
        list.push({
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
          userName: peer.user?.full_name || 'Student'
        });
      });
    }

    // Standard Zoom ordering: Teacher pinned first -> Active Speaker -> Hand Raised -> Self -> Alphabetical
    list.sort((a, b) => {
      if (a.isTutor !== b.isTutor) return a.isTutor ? -1 : 1;
      if (a.isActiveSpeaker !== b.isActiveSpeaker) return a.isActiveSpeaker ? -1 : 1;
      if (a.isHandRaised !== b.isHandRaised) return a.isHandRaised ? -1 : 1;
      if (a.isLocal !== b.isLocal) return a.isLocal ? -1 : 1;
      return String(a.userName || '').localeCompare(String(b.userName || ''));
    });

    return list;
  }, [
    isDailyActive,
    participants,
    localParticipant,
    activeSpeakerId,
    isTutor,
    webrtcLocalStream,
    webrtcRemoteStreams,
    webrtcLocalUser,
    webrtcVideoActive,
    webrtcMicActive,
    raisedHandLookup
  ]);

  const totalCount = orderedTiles.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / TILES_PER_PAGE));
  const safePage = Math.min(page, totalPages - 1);

  useEffect(() => {
    if (page !== safePage) setPage(safePage);
  }, [page, safePage]);

  const pageTiles = orderedTiles.slice(safePage * TILES_PER_PAGE, (safePage + 1) * TILES_PER_PAGE);

  // Determine dynamic Zoom grid columns based on count on the CURRENT page
  const getGridClass = (count) => {
    if (count <= 1) return 'grid-cols-1 max-w-3xl mx-auto w-full';
    if (count === 2) return 'grid-cols-1 sm:grid-cols-2';
    if (count <= 4) return 'grid-cols-2';
    if (count <= 6) return 'grid-cols-2 sm:grid-cols-3';
    if (count <= 9) return 'grid-cols-2 sm:grid-cols-3';
    if (count <= 12) return 'grid-cols-3 sm:grid-cols-4';
    return 'grid-cols-3 sm:grid-cols-4';
  };

  return (
    <div className="w-full h-full bg-slate-950 p-2 sm:p-4 flex flex-col justify-between overflow-hidden">
      {/* Zoom Gallery Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 text-xs text-slate-400 border-b border-slate-800/80 mb-2 shrink-0">
        <div className="flex items-center space-x-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 font-bold border border-emerald-500/20 text-[11px]">
            <Radio className="w-3 h-3 text-emerald-400 animate-pulse" />
            Zoom Gallery View
          </span>
          <span className="hidden md:inline text-[11px] text-slate-400">
            {isDailyActive
              ? 'Global Cloud SFU Engine (UK ↔ International HD)'
              : 'Live Classroom Video Grid'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {totalPages > 1 && (
            <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 rounded-lg px-1.5 py-0.5">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={safePage === 0}
                className="p-0.5 text-slate-300 hover:text-white disabled:opacity-30"
                title="Previous Page"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-[11px] font-bold text-slate-200 px-1">
                Page {safePage + 1} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                disabled={safePage >= totalPages - 1}
                className="p-0.5 text-slate-300 hover:text-white disabled:opacity-30"
                title="Next Page"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="flex items-center space-x-1.5 text-[11px] font-bold text-slate-300 px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-800">
            <Users className="w-3.5 h-3.5 text-brand-400" />
            <span>
              {totalCount} {totalCount === 1 ? 'Participant' : 'Participants'}
            </span>
          </div>

          {onReturnToSlides && (
            <button
              type="button"
              onClick={onReturnToSlides}
              className="px-2.5 py-1 rounded-lg bg-brand-600 hover:bg-brand-500 text-white text-[11px] font-bold flex items-center gap-1.5 transition-colors"
            >
              <Presentation className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Back to Slides</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Responsive Paginated Zoom Grid */}
      <div className={`flex-1 grid gap-2 sm:gap-3 min-h-0 overflow-y-auto ${getGridClass(pageTiles.length)} auto-rows-fr`}>
        {pageTiles.map((tile) =>
          tile.engine === 'daily' ? (
            <div key={tile.key} className="relative w-full h-full min-h-[140px]">
              <DailyVideoTile
                participant={tile.participant}
                isLocal={tile.isLocal}
                isTutor={tile.isTutor}
                isActiveSpeaker={tile.isActiveSpeaker}
                className="w-full h-full"
              />
              {tile.isHandRaised && (
                <div className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-amber-500 text-slate-950 text-[10px] font-extrabold flex items-center gap-1 shadow pointer-events-none">
                  <Hand className="w-3 h-3" />
                  <span>Hand Raised</span>
                </div>
              )}
            </div>
          ) : (
            <WebRTCVideoTile
              key={tile.key}
              stream={tile.stream}
              userName={tile.userName}
              isLocal={tile.isLocal}
              isTutor={tile.isTutor}
              isVideoActive={tile.isVideoActive}
              isMicActive={tile.isMicActive}
              isHandRaised={tile.isHandRaised}
              className="w-full h-full min-h-[140px]"
            />
          )
        )}

        {totalCount <= 1 && (
          <div className="rounded-xl border border-dashed border-slate-800 flex flex-col items-center justify-center p-6 text-center text-slate-500">
            <Users className="w-8 h-8 text-slate-600 mb-2 animate-pulse" />
            <span className="text-xs font-bold text-slate-400">Classroom Open & Ready</span>
            <span className="text-[10px] text-slate-500 mt-1">
              Students will appear here automatically as they join (supports 1 to 100+ students).
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
