import { useState, useEffect, useRef, useCallback } from 'react';
import api from '../api/axios';
import { loadDaily } from '../utils/dailyLoader';

const ROOM_ACCESS_TIMEOUT_MS = 15000;
const DAILY_CONNECT_TIMEOUT_MS = 25000;

const withTimeout = (promise, ms, label) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`${label} timed out after ${Math.round(ms / 1000)}s`));
    }, ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });

/**
 * useDailyClassroom Hook
 * Connects the classroom to Daily.co's global Cloud SFU WebRTC engine using strict CSP-safe mode
 * (avoidEval: true) and forced SFU topology for reliable UK <-> Nigeria <-> Global two-way audio & video.
 */
export const useDailyClassroom = ({ roomId, asRole, enabled = true }) => {
  const [dailyStatus, setDailyStatus] = useState('checking'); // 'checking' | 'connecting' | 'connected' | 'reconnecting' | 'unavailable'
  const [dailyConfigured, setDailyConfigured] = useState(false);
  const [isDailyActive, setIsDailyActive] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [dailyError, setDailyError] = useState(null);
  const [roomUrl, setRoomUrl] = useState(null);
  const [dailyToken, setDailyToken] = useState(null);
  const [isOwner, setIsOwner] = useState(false);
  const [reconnectNonce, setReconnectNonce] = useState(0);

  // Participant list & track states (cloned snapshots so React always re-renders on track state changes)
  const [participants, setParticipants] = useState({});
  const [localParticipant, setLocalParticipant] = useState(null);
  const [activeSpeakerId, setActiveSpeakerId] = useState(null);

  const callObjectRef = useRef(null);
  const isMountedRef = useRef(true);

  const updateParticipants = useCallback((callObj) => {
    if (!callObj || !isMountedRef.current) return;
    try {
      const all = callObj.participants() || {};
      const snapshot = {};
      for (const [key, p] of Object.entries(all)) {
        if (!p) continue;
        snapshot[key] = {
          ...p,
          tracks: {
            audio: p.tracks?.audio ? { ...p.tracks.audio } : undefined,
            video: p.tracks?.video ? { ...p.tracks.video } : undefined,
            screenVideo: p.tracks?.screenVideo ? { ...p.tracks.screenVideo } : undefined,
            screenAudio: p.tracks?.screenAudio ? { ...p.tracks.screenAudio } : undefined
          }
        };
      }
      setParticipants(snapshot);
      setLocalParticipant(snapshot.local || null);
    } catch (e) {
      console.warn('[Daily] updateParticipants warn:', e);
    }
  }, []);

  const retryDailyConnection = useCallback(() => {
    setDailyError(null);
    setReconnectNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    if (!enabled || !roomId) {
      setDailyStatus('unavailable');
      return;
    }

    let callObj = null;
    let cancelled = false;

    const cleanupCallObj = (instance) => {
      if (!instance) return;
      try {
        instance.leave().catch(() => {});
      } catch (_) {}
      try {
        instance.destroy().catch(() => {});
      } catch (_) {}
    };

    const setupDaily = async () => {
      let serverSaysConfigured = false;
      try {
        setDailyStatus('checking');
        setIsJoining(true);
        setDailyError(null);

        // 1. Fetch room URL & signed meeting token from backend (generous timeout for international links)
        const res = await withTimeout(
          api.post('/daily/room-access', { roomId, asRole }),
          ROOM_ACCESS_TIMEOUT_MS,
          'Daily room access'
        );

        if (cancelled || !isMountedRef.current) return;

        if (!res.data?.success || !res.data?.configured || !res.data?.roomUrl) {
          setDailyConfigured(false);
          setIsDailyActive(false);
          setIsJoining(false);
          setDailyStatus('unavailable');
          return;
        }

        serverSaysConfigured = true;
        const { roomUrl: targetUrl, token, isOwner: ownerFlag } = res.data;
        setDailyConfigured(true);
        setRoomUrl(targetUrl);
        setDailyToken(token);
        setIsOwner(Boolean(ownerFlag));
        setDailyStatus('connecting');

        // 2. Load locally bundled Daily.co SDK (lazy Vite chunk, zero external CDN dependency)
        const DailyIframe = await withTimeout(loadDaily(), 12000, 'Daily SDK load');
        if (cancelled || !isMountedRef.current) return;

        const attemptJoin = async () => {
          // 3. Create CSP-safe Call Object
          const instance = DailyIframe.createCallObject({
            subscribeToTracksAutomatically: true,
            dailyConfig: {
              avoidEval: true
            }
          });
          callObj = instance;
          callObjectRef.current = instance;

          // 4. Attach comprehensive event listeners so every audio/video track update reaches React
          instance
            .on('started-camera', () => updateParticipants(instance))
            .on('joined-meeting', () => {
              if (cancelled || !isMountedRef.current) return;
              setIsDailyActive(true);
              setIsJoining(false);
              setDailyStatus('connected');
              setDailyError(null);

              // Explicitly enforce SFU cloud relay topology so UK <-> Nigeria calls never stall on P2P NAT
              try {
                instance.setNetworkTopology?.({ topology: 'sfu' })?.catch?.(() => {});
              } catch (_) {}

              try {
                instance.setLocalAudio(true);
              } catch (_) {}

              updateParticipants(instance);
              setTimeout(() => updateParticipants(instance), 400);
              setTimeout(() => updateParticipants(instance), 1200);
              setTimeout(() => updateParticipants(instance), 2500);
            })
            .on('left-meeting', () => {
              if (cancelled || !isMountedRef.current) return;
              setIsDailyActive(false);
              setParticipants({});
              setLocalParticipant(null);
            })
            .on('network-connection', (e) => {
              if (cancelled || !isMountedRef.current) return;
              if (e?.event === 'interrupted') {
                setDailyStatus('reconnecting');
              } else if (e?.event === 'connected') {
                setDailyStatus('connected');
                updateParticipants(instance);
              }
            })
            .on('participant-joined', () => updateParticipants(instance))
            .on('participant-updated', () => updateParticipants(instance))
            .on('participant-left', () => updateParticipants(instance))
            .on('track-started', () => updateParticipants(instance))
            .on('track-stopped', () => updateParticipants(instance))
            .on('local-screen-share-started', () => updateParticipants(instance))
            .on('local-screen-share-stopped', () => updateParticipants(instance))
            .on('active-speaker-change', (e) => {
              if (!cancelled && isMountedRef.current && e?.activeSpeaker) {
                setActiveSpeakerId(e.activeSpeaker.peerId);
              }
            })
            .on('camera-error', (err) => {
              console.warn('[Daily] Camera/Mic hardware notice:', err);
              try {
                instance.setLocalAudio(true);
              } catch (_) {}
              updateParticipants(instance);
            })
            .on('error', (err) => {
              console.error('[Daily] Call error:', err);
              if (!cancelled && isMountedRef.current) {
                setDailyError(err?.errorMsg || 'Daily media connection error');
              }
            });

          // 5. Join room with BOTH microphone and camera enabled (for both Tutor & Student)
          const joinPayload = {
            url: targetUrl,
            token: token || undefined,
            startAudioOff: false,
            startVideoOff: false
          };

          await withTimeout(instance.join(joinPayload), DAILY_CONNECT_TIMEOUT_MS, 'Daily join');
        };

        // Try joining Daily.co (with 1 automatic clean retry before reporting failure so international latency never causes split-brain!)
        try {
          await attemptJoin();
        } catch (firstErr) {
          if (cancelled || !isMountedRef.current) return;
          console.warn('[useDailyClassroom] First Daily join attempt failed, retrying once:', firstErr?.message);
          cleanupCallObj(callObj);
          callObj = null;
          callObjectRef.current = null;
          setDailyStatus('reconnecting');
          await new Promise((r) => setTimeout(r, 1200));
          if (cancelled || !isMountedRef.current) return;
          await attemptJoin();
        }

        if (!cancelled && isMountedRef.current) {
          setIsDailyActive(true);
          setIsJoining(false);
          setDailyStatus('connected');
          updateParticipants(callObj);
        }
      } catch (err) {
        console.warn('[useDailyClassroom] Daily setup error:', err?.message || err);
        cleanupCallObj(callObj);
        callObj = null;
        if (callObjectRef.current) {
          callObjectRef.current = null;
        }
        if (!cancelled && isMountedRef.current) {
          setDailyError(err?.message || 'Daily media connection failed');
          setIsJoining(false);
          setIsDailyActive(false);
          // Only drop into WebRTC fallback if Daily is NOT configured on the server;
          // if Daily IS configured, falling into P2P WebRTC would cause split-brain with participants already on Daily!
          setDailyStatus(serverSaysConfigured ? 'error' : 'unavailable');
        }
      }
    };

    setupDaily();

    return () => {
      cancelled = true;
      isMountedRef.current = false;
      cleanupCallObj(callObj);
      callObjectRef.current = null;
    };
  }, [roomId, asRole, enabled, updateParticipants, reconnectNonce]);

  // Audio / Mic Control
  const setLocalAudio = useCallback((enable) => {
    const co = callObjectRef.current;
    if (!co) return;
    try {
      co.setLocalAudio(Boolean(enable));
      setTimeout(() => updateParticipants(co), 150);
    } catch (e) {
      console.warn('[Daily] setLocalAudio failed:', e);
    }
  }, [updateParticipants]);

  // Video / Camera Control
  const setLocalVideo = useCallback((enable) => {
    const co = callObjectRef.current;
    if (!co) return;
    try {
      co.setLocalVideo(Boolean(enable));
      setTimeout(() => updateParticipants(co), 150);
    } catch (e) {
      console.warn('[Daily] setLocalVideo failed:', e);
    }
  }, [updateParticipants]);

  // Screen Share Control
  const startScreenShare = useCallback(() => {
    const co = callObjectRef.current;
    if (!co || !isDailyActive) return;
    try {
      co.startScreenShare();
      setTimeout(() => updateParticipants(co), 300);
    } catch (e) {
      console.warn('[Daily] startScreenShare failed:', e);
    }
  }, [isDailyActive, updateParticipants]);

  const stopScreenShare = useCallback(() => {
    const co = callObjectRef.current;
    if (!co || !isDailyActive) return;
    try {
      co.stopScreenShare();
      setTimeout(() => updateParticipants(co), 200);
    } catch (e) {
      console.warn('[Daily] stopScreenShare failed:', e);
    }
  }, [isDailyActive, updateParticipants]);

  return {
    dailyStatus,
    dailyConfigured,
    isDailyActive,
    isJoining,
    dailyError,
    roomUrl,
    dailyToken,
    isOwner,
    participants,
    localParticipant,
    activeSpeakerId,
    setLocalAudio,
    setLocalVideo,
    startScreenShare,
    stopScreenShare,
    retryDailyConnection,
    callObject: callObjectRef.current
  };
};
