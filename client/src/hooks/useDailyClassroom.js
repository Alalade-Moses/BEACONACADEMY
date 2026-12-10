import { useState, useEffect, useRef, useCallback } from 'react';
import api from '../api/axios';
import { loadDaily } from '../utils/dailyLoader';

const ROOM_ACCESS_TIMEOUT_MS = 15000;
const DAILY_CONNECT_TIMEOUT_MS = 30000;
const MAX_AUTO_RETRIES = 5;
const RETRY_DELAYS_MS = [1500, 3000, 5000, 7000, 10000];

// Module-level serialization lock so Daily's singleton CallObject is NEVER created while a prior destroy() is in flight
let pendingDestroyPromise = Promise.resolve();

const extractDailyErrorMessage = (err, fallback = 'Live media connection interrupted') => {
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

const isCameraOrDeviceError = (err) => {
  const msg = String(extractDailyErrorMessage(err, '') + ' ' + (err?.type || '') + ' ' + (err?.name || '')).toLowerCase();
  return (
    msg.includes('camera') ||
    msg.includes('video') ||
    msg.includes('notreadable') ||
    msg.includes('notfound') ||
    msg.includes('notallowed') ||
    msg.includes('overconstrained') ||
    msg.includes('permission') ||
    msg.includes('device') ||
    msg.includes('getusermedia')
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
 * useDailyClassroom Hook (Global Cross-Country Edition)
 * - Uses Daily.co's global Cloud SFU (sfu_switchover: 1) so Tutor & Student connect reliably
 *   across any country (UK, Nigeria, US, Canada, Australia, UAE, EU, 3G/4G/5G & corporate NATs).
 * - Voice-first reliability: if camera fails/is busy/denied, joins seamlessly in audio-first mode
 *   (and listen-only fallback if mic is denied) so the lesson NEVER crashes.
 * - Self-healing auto-reconnect on transient cross-country packet drops, laptop wake, or network change.
 * - Exposes live network quality, mic/camera/speaker device switching, and Low-Bandwidth Audio-Only mode.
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

  // Participant list & track states (cloned snapshots so React renders reliably on track transitions)
  const [participants, setParticipants] = useState({});
  const [localParticipant, setLocalParticipant] = useState(null);
  const [activeSpeakerId, setActiveSpeakerId] = useState(null);

  // Global cross-country resilience state: network quality, device picker, hardware notices & low-bandwidth voice-priority mode
  const [networkQuality, setNetworkQuality] = useState('good'); // 'good' | 'fair' | 'poor'
  const [lowBandwidthMode, setLowBandwidthMode] = useState(false);
  const [hardwareNotice, setHardwareNotice] = useState(null);
  const [audioDevices, setAudioDevices] = useState([]);
  const [videoDevices, setVideoDevices] = useState([]);
  const [speakerDevices, setSpeakerDevices] = useState([]);
  const [selectedDevices, setSelectedDevices] = useState({ micId: '', camId: '', speakerId: '' });

  const callObjectRef = useRef(null);
  const isMountedRef = useRef(true);
  const intentionalLeaveRef = useRef(false);
  const autoRetryCountRef = useRef(0);
  const autoRetryTimerRef = useRef(null);
  const lowBandwidthRef = useRef(false);

  useEffect(() => {
    lowBandwidthRef.current = lowBandwidthMode;
  }, [lowBandwidthMode]);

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

  const refreshDevices = useCallback(async (callObj) => {
    const co = callObj || callObjectRef.current;
    if (!co || !isMountedRef.current) return;
    try {
      const res = await co.enumerateDevices?.();
      const list = Array.isArray(res?.devices) ? res.devices : [];
      if (!isMountedRef.current) return;
      setAudioDevices(list.filter((d) => d.kind === 'audioinput'));
      setVideoDevices(list.filter((d) => d.kind === 'videoinput'));
      setSpeakerDevices(list.filter((d) => d.kind === 'audiooutput'));

      const inUse = await co.getInputDevices?.();
      if (isMountedRef.current && inUse) {
        setSelectedDevices((prev) => ({
          micId: inUse.mic?.deviceId || prev.micId || '',
          camId: inUse.camera?.deviceId || prev.camId || '',
          speakerId: inUse.speaker?.deviceId || prev.speakerId || ''
        }));
      }
    } catch {
      // ignore on browsers restricting enumerateDevices
    }
  }, []);

  const retryDailyConnection = useCallback(() => {
    if (autoRetryTimerRef.current) {
      clearTimeout(autoRetryTimerRef.current);
      autoRetryTimerRef.current = null;
    }
    autoRetryCountRef.current = 0;
    intentionalLeaveRef.current = false;
    setDailyError(null);
    setReconnectNonce((n) => n + 1);
  }, []);

  // Automatically recover when international WiFi / 4G returns, laptop wakes, or user returns from backgrounded mobile app
  useEffect(() => {
    const handleOnline = () => {
      if (!isMountedRef.current || intentionalLeaveRef.current) return;
      if (dailyConfigured && !isDailyActive && dailyStatus !== 'connecting' && dailyStatus !== 'checking') {
        autoRetryCountRef.current = 0;
        setDailyStatus('reconnecting');
        setDailyError(null);
        setReconnectNonce((n) => n + 1);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return;
      if (!isMountedRef.current || intentionalLeaveRef.current) return;
      const co = callObjectRef.current;
      if (co) {
        try {
          const state = co.meetingState?.();
          if (state === 'joined-meeting') {
            updateParticipants(co);
            refreshDevices(co);
          } else if (dailyConfigured && (state === 'left-meeting' || state === 'error')) {
            autoRetryCountRef.current = 0;
            setDailyStatus('reconnecting');
            setDailyError(null);
            setReconnectNonce((n) => n + 1);
          }
        } catch (_) {}
      } else if (dailyConfigured && dailyStatus === 'error') {
        autoRetryCountRef.current = 0;
        setDailyStatus('reconnecting');
        setDailyError(null);
        setReconnectNonce((n) => n + 1);
      }
    };

    const handleDeviceChange = () => {
      if (!isMountedRef.current) return;
      refreshDevices(callObjectRef.current);
    };

    window.addEventListener('online', handleOnline);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    navigator.mediaDevices?.addEventListener?.('devicechange', handleDeviceChange);
    return () => {
      window.removeEventListener('online', handleOnline);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      navigator.mediaDevices?.removeEventListener?.('devicechange', handleDeviceChange);
    };
  }, [dailyConfigured, isDailyActive, dailyStatus, updateParticipants, refreshDevices]);

  useEffect(() => {
    isMountedRef.current = true;
    intentionalLeaveRef.current = false;
    if (!enabled || !roomId) {
      setDailyStatus(roomId ? 'checking' : 'unavailable');
      setIsDailyActive(false);
      setIsJoining(false);
      return;
    }

    let callObj = null;
    let loadedDailyIframe = null;
    let cancelled = false;
    let statsTimer = null;
    let interruptDebounceTimer = null;
    let retryScheduledForThisRun = false;
    let joinInProgress = false;
    let tearingDownInstance = false;

    const clearInterruptTimer = () => {
      if (interruptDebounceTimer) {
        clearTimeout(interruptDebounceTimer);
        interruptDebounceTimer = null;
      }
    };

    const teardownCurrent = async () => {
      tearingDownInstance = true;
      clearInterruptTimer();
      if (statsTimer) {
        clearInterval(statsTimer);
        statsTimer = null;
      }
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
      tearingDownInstance = false;
    };

    const scheduleAutoReconnect = (reasonText) => {
      if (cancelled || !isMountedRef.current || intentionalLeaveRef.current || retryScheduledForThisRun) return;
      retryScheduledForThisRun = true;
      if (autoRetryCountRef.current >= MAX_AUTO_RETRIES) {
        setDailyError(reasonText || 'Connection interrupted. Click Reconnect Video & Audio to rejoin.');
        setDailyStatus('error');
        setIsDailyActive(false);
        setIsJoining(false);
        return;
      }
      const attemptIdx = autoRetryCountRef.current;
      autoRetryCountRef.current = attemptIdx + 1;
      const delayMs = RETRY_DELAYS_MS[Math.min(attemptIdx, RETRY_DELAYS_MS.length - 1)];
      setDailyStatus('reconnecting');
      setDailyError(null);
      if (autoRetryTimerRef.current) clearTimeout(autoRetryTimerRef.current);
      autoRetryTimerRef.current = setTimeout(() => {
        if (!cancelled && isMountedRef.current && !intentionalLeaveRef.current) {
          setReconnectNonce((n) => n + 1);
        }
      }, delayMs);
    };

    const setupDaily = async () => {
      let serverSaysConfigured = false;
      try {
        setDailyStatus((prev) => (prev === 'reconnecting' ? 'reconnecting' : 'checking'));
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

        const attemptJoin = async ({ startVideoOff = false, startAudioOff = false } = {}) => {
          tearingDownInstance = true;
          await destroyDailyInstanceSafely(callObj, DailyIframe);
          tearingDownInstance = false;
          if (cancelled || !isMountedRef.current) return;

          // 3. Create CSP-safe Call Object (avoid deprecated/overconstrained video constraints that fail on some webcams/mobile browsers)
          const instance = DailyIframe.createCallObject({
            subscribeToTracksAutomatically: true,
            dailyConfig: {
              avoidEval: true
            }
          });
          callObj = instance;
          callObjectRef.current = instance;

          // 4. Attach resilient event listeners
          instance
            .on('started-camera', () => {
              if (cancelled || !isMountedRef.current || callObjectRef.current !== instance) return;
              updateParticipants(instance);
              refreshDevices(instance);
            })
            .on('joined-meeting', () => {
              if (cancelled || !isMountedRef.current || callObjectRef.current !== instance) return;
              clearInterruptTimer();
              if (autoRetryTimerRef.current) {
                clearTimeout(autoRetryTimerRef.current);
                autoRetryTimerRef.current = null;
              }
              retryScheduledForThisRun = false;
              autoRetryCountRef.current = 0;
              setIsDailyActive(true);
              setIsJoining(false);
              setDailyStatus('connected');
              setDailyError(null);
              setNetworkQuality('good');

              // Explicitly enforce SFU cloud relay topology once for reliable cross-continent calls (UK <-> Nigeria <-> Global)
              try {
                instance.setNetworkTopology?.({ topology: 'sfu' })?.catch?.(() => {});
              } catch (_) {}

              try {
                if (!startAudioOff) instance.setLocalAudio(true);
                if (!startVideoOff) instance.setLocalVideo(true);
              } catch (_) {}

              updateParticipants(instance);
              refreshDevices(instance);
              setTimeout(() => updateParticipants(instance), 450);
              setTimeout(() => updateParticipants(instance), 1400);
              setTimeout(() => updateParticipants(instance), 3000);

              // Monitor live network quality every 10s AND self-heal status if meetingState is joined-meeting
              if (statsTimer) clearInterval(statsTimer);
              statsTimer = setInterval(async () => {
                if (cancelled || !isMountedRef.current || callObjectRef.current !== instance) return;
                try {
                  if (instance.meetingState?.() === 'joined-meeting') {
                    setDailyStatus((prev) => (prev === 'reconnecting' ? 'connected' : prev));
                  }
                  const net = await instance.getNetworkStats?.();
                  const threshold = net?.threshold;
                  if (threshold === 'very-low') setNetworkQuality('poor');
                  else if (threshold === 'low') setNetworkQuality('fair');
                  else setNetworkQuality('good');
                } catch {
                  // ignore stats fetch failure
                }
              }, 10000);
            })
            .on('left-meeting', () => {
              // Ignore left-meeting fired during intentional leave, unmount, or internal retry teardown!
              if (cancelled || !isMountedRef.current || tearingDownInstance || joinInProgress || callObjectRef.current !== instance) {
                return;
              }
              clearInterruptTimer();
              setIsDailyActive(false);
              setParticipants({});
              setLocalParticipant(null);
              if (!intentionalLeaveRef.current) {
                scheduleAutoReconnect('Session media disconnected. Reconnecting...');
              }
            })
            .on('network-connection', (e) => {
              if (cancelled || !isMountedRef.current || tearingDownInstance || callObjectRef.current !== instance) return;
              // CRITICAL: Daily fires { type: 'peer-to-peer', event: 'interrupted' } as part of NORMAL P2P -> SFU switchover!
              // Ignore peer-to-peer teardown events so we NEVER get stuck showing "Reconnecting..." while SFU is live!
              if (e?.type === 'peer-to-peer') {
                return;
              }
              if (e?.event === 'interrupted') {
                setNetworkQuality('poor');
                clearInterruptTimer();
                // Short 2.5s grace so transient sub-second hiccups or topology handoffs never flash/stick "Reconnecting..."
                interruptDebounceTimer = setTimeout(() => {
                  if (cancelled || !isMountedRef.current || tearingDownInstance || callObjectRef.current !== instance) return;
                  const state = instance.meetingState?.();
                  if (state !== 'left-meeting') {
                    setDailyStatus('reconnecting');
                  }
                }, 2500);
              } else if (e?.event === 'connected') {
                clearInterruptTimer();
                autoRetryCountRef.current = 0;
                setDailyStatus('connected');
                setDailyError(null);
                setNetworkQuality('good');
                updateParticipants(instance);
              }
            })
            .on('network-quality-change', (e) => {
              if (cancelled || !isMountedRef.current) return;
              const t = e?.threshold;
              if (t === 'very-low') setNetworkQuality('poor');
              else if (t === 'low') setNetworkQuality('fair');
              else if (t === 'good') setNetworkQuality('good');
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
              // Never crash when webcam is busy, missing, or denied — keep voice alive!
              console.warn('[Daily] Camera/Mic hardware notice (keeping voice alive):', err);
              setHardwareNotice('Camera unavailable or busy — staying connected with live voice audio.');
              try {
                instance.setLocalVideo(false);
                instance.setLocalAudio(true);
              } catch (_) {}
              updateParticipants(instance);
            })
            .on('nonfatal-error', (err) => {
              console.warn('[Daily] Non-fatal media notice:', err);
            })
            .on('load-attempt-failed', (err) => {
              console.error('[Daily] Bundle load-attempt-failed:', err);
              if (!cancelled && isMountedRef.current && !joinInProgress) {
                scheduleAutoReconnect(extractDailyErrorMessage(err, 'Live media module failed to load'));
              }
            })
            .on('error', (err) => {
              console.error('[Daily] Call error:', err);
              // Ignore error events while join() promise is actively handling its own fallback/retry
              if (!cancelled && isMountedRef.current && !joinInProgress) {
                scheduleAutoReconnect(extractDailyErrorMessage(err, 'Live video & audio connection interrupted'));
              }
            });

          // 5. Join room with microphone & camera enabled (falls back gracefully if hardware is busy)
          const joinPayload = {
            url: targetUrl,
            token: token || undefined,
            startAudioOff: Boolean(startAudioOff),
            startVideoOff: Boolean(startVideoOff || lowBandwidthRef.current)
          };

          joinInProgress = true;
          try {
            await withTimeout(instance.join(joinPayload), DAILY_CONNECT_TIMEOUT_MS, 'Daily join');
          } finally {
            joinInProgress = false;
          }
        };

        // Join strategy:
        // 1) Full Audio + Video (or Audio-Only if Low-Bandwidth Mode is toggled on)
        // 2) If camera/hardware error -> immediately retry Audio-Only so voice works cleanly!
        // 3) If network timeout -> clean teardown + retry once immediately
        setHardwareNotice(null);
        try {
          await attemptJoin({ startAudioOff: false, startVideoOff: lowBandwidthRef.current });
        } catch (firstErr) {
          if (cancelled || !isMountedRef.current) return;
          const hardwareErr = isCameraOrDeviceError(firstErr);
          console.warn(
            `[useDailyClassroom] Initial join failed (${hardwareErr ? 'device/camera' : 'network'}), retrying:`,
            extractDailyErrorMessage(firstErr)
          );
          await teardownCurrent();
          setDailyStatus('reconnecting');
          await new Promise((r) => setTimeout(r, hardwareErr ? 400 : 1200));
          if (cancelled || !isMountedRef.current) return;

          try {
            await attemptJoin({
              startAudioOff: false,
              startVideoOff: hardwareErr || lowBandwidthRef.current
            });
            if (hardwareErr) {
              setHardwareNotice('Joined in Audio-Only mode because your camera was unavailable or blocked.');
            }
          } catch (secondErr) {
            if (cancelled || !isMountedRef.current) return;
            if (isCameraOrDeviceError(secondErr)) {
              // Final fallback: join listen-only so student/tutor still hears class without crashing
              console.warn('[useDailyClassroom] Joining in listen-only fallback (no mic/cam permissions):', extractDailyErrorMessage(secondErr));
              await teardownCurrent();
              await attemptJoin({ startAudioOff: true, startVideoOff: true });
              setHardwareNotice('Joined in Listen-Only mode — allow microphone access in your browser to speak.');
            } else {
              throw secondErr;
            }
          }
        }

        if (!cancelled && isMountedRef.current && callObj) {
          const state = callObj.meetingState?.();
          if (!state || state === 'joined-meeting') {
            autoRetryCountRef.current = 0;
            setIsDailyActive(true);
            setIsJoining(false);
            setDailyStatus('connected');
            setDailyError(null);
            if (lowBandwidthRef.current) {
              try {
                callObj.updateSendSettings?.({ video: 'bandwidth-optimized' })?.catch?.(() => {});
                callObj.updateReceiveSettings?.({ '*': { video: { layer: 0 } } })?.catch?.(() => {});
              } catch (_) {}
            }
            updateParticipants(callObj);
          }
        }
      } catch (err) {
        const readableErr = extractDailyErrorMessage(err, 'Live video & audio connection failed');
        console.warn('[useDailyClassroom] Daily setup error:', readableErr, err);
        await teardownCurrent();
        if (!cancelled && isMountedRef.current) {
          if (serverSaysConfigured) {
            scheduleAutoReconnect(readableErr);
          } else {
            setDailyError(readableErr);
            setIsJoining(false);
            setIsDailyActive(false);
            setDailyStatus('unavailable');
          }
        }
      }
    };

    setupDaily();

    return () => {
      cancelled = true;
      isMountedRef.current = false;
      clearInterruptTimer();
      if (autoRetryTimerRef.current) {
        clearTimeout(autoRetryTimerRef.current);
        autoRetryTimerRef.current = null;
      }
      teardownCurrent();
    };
  }, [roomId, asRole, enabled, updateParticipants, refreshDevices, reconnectNonce]);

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

  // Switch Mic / Camera / Speaker live without disconnecting
  const switchAudioInput = useCallback(async (deviceId) => {
    const co = callObjectRef.current;
    if (!co || !deviceId) return;
    try {
      await co.setInputDevicesAsync?.({ audioDeviceId: deviceId });
      setSelectedDevices((prev) => ({ ...prev, micId: deviceId }));
      updateParticipants(co);
    } catch (e) {
      console.warn('[Daily] switchAudioInput failed:', e);
    }
  }, [updateParticipants]);

  const switchVideoInput = useCallback(async (deviceId) => {
    const co = callObjectRef.current;
    if (!co || !deviceId) return;
    try {
      await co.setInputDevicesAsync?.({ videoDeviceId: deviceId });
      setSelectedDevices((prev) => ({ ...prev, camId: deviceId }));
      updateParticipants(co);
    } catch (e) {
      console.warn('[Daily] switchVideoInput failed:', e);
    }
  }, [updateParticipants]);

  const switchAudioOutput = useCallback(async (deviceId) => {
    setSelectedDevices((prev) => ({ ...prev, speakerId: deviceId }));
    const co = callObjectRef.current;
    try {
      await co?.setOutputDeviceAsync?.({ outputDeviceId: deviceId });
    } catch {
      // fallback handled by DailyAudioRenderer setSinkId
    }
  }, []);

  // Low-Bandwidth Audio-Priority Mode (for rural / weak international mobile connections)
  // Reduces BOTH send and receive video bandwidth so live voice remains crystal-clear worldwide
  const toggleLowBandwidthMode = useCallback(async () => {
    const co = callObjectRef.current;
    const next = !lowBandwidthMode;
    setLowBandwidthMode(next);
    if (!co) return;
    try {
      if (next) {
        co.setLocalVideo(false);
        await co.updateSendSettings?.({ video: 'bandwidth-optimized' })?.catch?.(() => {});
        await co.updateReceiveSettings?.({ '*': { video: { layer: 0 } } })?.catch?.(() => {});
      } else {
        await co.updateSendSettings?.({ video: 'bandwidth-and-quality-balanced' })?.catch?.(() => {});
        await co.updateReceiveSettings?.({ '*': { video: { layer: 2 } } })?.catch?.(() => {});
        co.setLocalVideo(true);
      }
      setTimeout(() => updateParticipants(co), 200);
    } catch (e) {
      console.warn('[Daily] toggleLowBandwidthMode warn:', e);
    }
  }, [lowBandwidthMode, updateParticipants]);

  // Explicit teardown helper (called immediately when class ends or user leaves)
  const leaveDailyCall = useCallback(() => {
    intentionalLeaveRef.current = true;
    if (autoRetryTimerRef.current) {
      clearTimeout(autoRetryTimerRef.current);
      autoRetryTimerRef.current = null;
    }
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
    networkQuality,
    lowBandwidthMode,
    hardwareNotice,
    clearHardwareNotice: () => setHardwareNotice(null),
    audioDevices,
    videoDevices,
    speakerDevices,
    selectedDevices,
    setLocalAudio,
    setLocalVideo,
    startScreenShare,
    stopScreenShare,
    switchAudioInput,
    switchVideoInput,
    switchAudioOutput,
    toggleLowBandwidthMode,
    refreshDevices,
    retryDailyConnection,
    leaveDailyCall,
    callObject: callObjectRef.current
  };
};
