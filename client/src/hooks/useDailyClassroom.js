import { useState, useEffect, useRef, useCallback } from 'react';
import api from '../api/axios';
import { loadDaily } from '../utils/dailyLoader';

const ROOM_ACCESS_TIMEOUT_MS = 15000;
const DAILY_CONNECT_TIMEOUT_MS = 25000;

// Module-level serialization lock so Daily's singleton CallObject is NEVER created while a prior destroy() is in flight
let pendingDestroyPromise = Promise.resolve();

const extractDailyErrorMessage = (err, fallback = 'Daily media connection failed') => {
  if (!err) return fallback;
  if (typeof err === 'string') return err;
  return (
    err.errorMsg ||
    err.error?.msg ||
    err.error?.message ||
    err.message ||
    (typeof err.error === 'string' ? err.error : '') ||
    fallback
  );
};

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

const destroyDailyInstanceSafely = async (instance, DailyIframe) => {
  const targets = new Set();
  if (instance) targets.add(instance);
  try {
    const existingSingleton = DailyIframe?.getCallInstance?.();
    if (existingSingleton) targets.add(existingSingleton);
  } catch (_) {}

  for (const co of targets) {
    try {
      await co.leave().catch(() => {});
    } catch (_) {}
    try {
      await co.destroy().catch(() => {});
    } catch (_) {}
  }
};

/**
 * useDailyClassroom Hook
 * Connects the classroom to Daily.co's global Cloud SFU WebRTC engine using strict CSP-safe mode
 * (avoidEval: true), serialized singleton teardown (preventing Duplicate DailyIframe errors),
 * and explicit SFU topology for reliable UK <-> Nigeria <-> Global two-way audio & video.
 */
export const useDailyClassroom = ({ roomId, asRole, enabled = true }) => {
  const [dailyStatus, setDailyStatus] = useState('checking'); // 'checking' | 'connecting' | 'connected' | 'reconnecting' | 'error' | 'unavailable'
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
    let loadedDailyIframe = null;
    let cancelled = false;

    const teardownCurrent = async () => {
      const toDestroy = callObj;
      callObj = null;
      if (callObjectRef.current === toDestroy) {
        callObjectRef.current = null;
      }
      const nextDestroy = pendingDestroyPromise
        .catch(() => {})
        .then(() => destroyDailyInstanceSafely(toDestroy, loadedDailyIframe));
      pendingDestroyPromise = nextDestroy;
      await nextDestroy;
    };

    const setupDaily = async () => {
      let serverSaysConfigured = false;
      try {
        setDailyStatus('checking');
        setIsJoining(true);
        setDailyError(null);

        // Wait for any previous teardown to finish completely before starting
        await pendingDestroyPromise.catch(() => {});
        if (cancelled || !isMountedRef.current) return;

        // 1. Fetch room URL & signed meeting token from backend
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

        // 2. Load locally bundled Daily.co SDK
        const DailyIframe = await withTimeout(loadDaily(), 12000, 'Daily SDK load');
        loadedDailyIframe = DailyIframe;
        if (cancelled || !isMountedRef.current) return;

        const attemptJoin = async () => {
          // Ensure NO stale singleton CallObject exists before creating a fresh one!
          await destroyDailyInstanceSafely(callObj, DailyIframe);
          if (cancelled || !isMountedRef.current) return;

          // 3. Create CSP-safe Call Object
          const instance = DailyIframe.createCallObject({
            subscribeToTracksAutomatically: true,
            dailyConfig: {
              avoidEval: true
            }
          });
          callObj = instance;
          callObjectRef.current = instance;

          // 4. Attach comprehensive event listeners so BOTH tutor & student video/audio render reliably
          instance
            .on('started-camera', () => updateParticipants(instance))
            .on('joined-meeting', () => {
              if (cancelled || !isMountedRef.current) return;
              setIsDailyActive(true);
              setIsJoining(false);
              setDailyStatus('connected');
              setDailyError(null);

              // Explicitly enforce SFU cloud relay topology for reliable UK <-> Nigeria calls
              try {
                instance.setNetworkTopology?.({ topology: 'sfu' })?.catch?.(() => {});
              } catch (_) {}

              try {
                instance.setLocalAudio(true);
                instance.setLocalVideo(true);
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
                setDailyError(null);
                updateParticipants(instance);
              }
            })
            .on('participant-joined', () => {
              updateParticipants(instance);
              setTimeout(() => updateParticipants(instance), 500);
            })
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
            .on('load-attempt-failed', (err) => {
              console.error('[Daily] Bundle load-attempt-failed:', err);
              if (!cancelled && isMountedRef.current) {
                setDailyError(extractDailyErrorMessage(err, 'Daily video bundle failed to load'));
              }
            })
            .on('error', (err) => {
              console.error('[Daily] Call error:', err);
              if (!cancelled && isMountedRef.current) {
                setDailyError(extractDailyErrorMessage(err, 'Daily media connection error'));
              }
            });

          // 5. Join room with BOTH microphone and camera enabled (for BOTH Tutor & Student)
          const joinPayload = {
            url: targetUrl,
            token: token || undefined,
            startAudioOff: false,
            startVideoOff: false
          };

          await withTimeout(instance.join(joinPayload), DAILY_CONNECT_TIMEOUT_MS, 'Daily join');
        };

        // Try joining Daily.co (with 1 clean, fully-awaited retry before falling back)
        try {
          await attemptJoin();
        } catch (firstErr) {
          if (cancelled || !isMountedRef.current) return;
          console.warn('[useDailyClassroom] First Daily join attempt failed, retrying once:', extractDailyErrorMessage(firstErr), firstErr);
          await teardownCurrent();
          setDailyStatus('reconnecting');
          await new Promise((r) => setTimeout(r, 1200));
          if (cancelled || !isMountedRef.current) return;
          await attemptJoin();
        }

        if (!cancelled && isMountedRef.current) {
          setIsDailyActive(true);
          setIsJoining(false);
          setDailyStatus('connected');
          setDailyError(null);
          updateParticipants(callObj);
        }
      } catch (err) {
        const readableErr = extractDailyErrorMessage(err, 'Daily media connection failed');
        console.warn('[useDailyClassroom] Daily setup error:', readableErr, err);
        await teardownCurrent();
        if (!cancelled && isMountedRef.current) {
          setDailyError(readableErr);
          setIsJoining(false);
          setIsDailyActive(false);
          setDailyStatus(serverSaysConfigured ? 'error' : 'unavailable');
        }
      }
    };

    setupDaily();

    return () => {
      cancelled = true;
      isMountedRef.current = false;
      teardownCurrent();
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

  // Explicit teardown helper (called immediately when class ends or user leaves)
  const leaveDailyCall = useCallback(() => {
    const co = callObjectRef.current;
    callObjectRef.current = null;
    if (co) {
      pendingDestroyPromise = pendingDestroyPromise
        .catch(() => {})
        .then(() => destroyDailyInstanceSafely(co, null));
    }
    setIsDailyActive(false);
    setParticipants({});
    setLocalParticipant(null);
  }, []);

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
    leaveDailyCall,
    callObject: callObjectRef.current
  };
};
