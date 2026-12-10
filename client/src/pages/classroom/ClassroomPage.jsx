import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate, useLocation, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import api from '../../api/axios';
import {
  Mic,
  MicOff,
  Video as VideoIcon,
  VideoOff,
  ScreenShare,
  StopCircle,
  PenTool,
  Eraser,
  Square,
  Circle,
  ArrowRight,
  Minus,
  Type,
  RotateCcw,
  Trash2,
  FileUp,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  MessageSquare,
  Users,
  Hand,
  Radio,
  Settings,
  X,
  Send,
  Layers,
  Sparkles,
  Maximize2,
  Minimize2,
  Download,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Volume2,
  VolumeX,
  GraduationCap,
  Plus,
  Eye,
  Clock,
  AlertTriangle,
  Power,
  Loader2,
  RefreshCw,
  LayoutGrid,
  PanelRight,
  PanelTop,
  EyeOff,
  Wifi,
  WifiOff,
  Headphones
} from 'lucide-react';
import { showError, showWarning, showSuccess, showToast, showPermissionBlockedAlert } from '../../utils/swal';
import { useDailyClassroom } from '../../hooks/useDailyClassroom';
import { DailyVideoTile } from '../../components/classroom/DailyVideoTile';
import { DailyGridStage } from '../../components/classroom/DailyGridStage';
import { DailyAudioRenderer } from '../../components/classroom/DailyAudioRenderer';
import { ZoomVideoFilmstrip } from '../../components/classroom/ZoomVideoFilmstrip';
import { getTwoInitials } from '../../components/common/UserAvatar';

// Default STUN servers (augmented dynamically at runtime via GET /api/daily/ice-servers with real TURN credentials)
const DEFAULT_ICE_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:global.stun.twilio.com:3478' }
  ],
  iceCandidatePoolSize: 10
};

const RAILWAY_PUBLIC_ORIGIN = 'https://beaconbridge-server-production.up.railway.app';

const resolveAbsoluteBackendUrl = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  if (/^https?:\/\//i.test(rawUrl)) return rawUrl;
  const normalized = rawUrl.startsWith('/') ? rawUrl : `/${rawUrl}`;
  if (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    return `${window.location.origin}${normalized}`;
  }
  return `${RAILWAY_PUBLIC_ORIGIN}${normalized}`;
};

const createStrokeId = () => `s_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

// Shortest distance from point (px, py) to segment (x1, y1)-(x2, y2) in pixels
const distToSegmentPx = (px, py, x1, y1, x2, y2) => {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
};

// Geometric hit-tester for Smart Instant Stroke Eraser (covers pen, highlighter, rect, circle, line, arrow)
const doesPointHitStroke = (u, v, stroke, canvasW, canvasH, hitRadiusPx) => {
  if (!stroke || stroke.tool === 'eraser') return false;
  const px = u * canvasW;
  const py = v * canvasH;
  const extraPad = Math.max(6, (stroke.width || 4) * 0.75);
  const threshold = hitRadiusPx + extraPad;

  if (stroke.tool === 'pen' || stroke.tool === 'highlighter') {
    const pts = stroke.points || [];
    if (pts.length === 0) return false;
    if (pts.length === 1) {
      return Math.hypot(px - pts[0].u * canvasW, py - pts[0].v * canvasH) <= threshold;
    }
    for (let i = 1; i < pts.length; i++) {
      const d = distToSegmentPx(
        px,
        py,
        pts[i - 1].u * canvasW,
        pts[i - 1].v * canvasH,
        pts[i].u * canvasW,
        pts[i].v * canvasH
      );
      if (d <= threshold) return true;
    }
    return false;
  }

  if (!stroke.start || !stroke.end) return false;
  const x1 = stroke.start.u * canvasW;
  const y1 = stroke.start.v * canvasH;
  const x2 = stroke.end.u * canvasW;
  const y2 = stroke.end.v * canvasH;

  if (stroke.tool === 'line' || stroke.tool === 'arrow') {
    return distToSegmentPx(px, py, x1, y1, x2, y2) <= threshold;
  }

  if (stroke.tool === 'rect') {
    const minX = Math.min(x1, x2);
    const maxX = Math.max(x1, x2);
    const minY = Math.min(y1, y2);
    const maxY = Math.max(y1, y2);
    // Hit any of the 4 edges of the rectangle
    return (
      distToSegmentPx(px, py, minX, minY, maxX, minY) <= threshold ||
      distToSegmentPx(px, py, maxX, minY, maxX, maxY) <= threshold ||
      distToSegmentPx(px, py, maxX, maxY, minX, maxY) <= threshold ||
      distToSegmentPx(px, py, minX, maxY, minX, minY) <= threshold
    );
  }

  if (stroke.tool === 'circle') {
    const radius = Math.hypot(x2 - x1, y2 - y1);
    const distCenter = Math.hypot(px - x1, py - y1);
    return Math.abs(distCenter - radius) <= threshold;
  }

  return false;
};

// Opus Forward Error Correction & High-Fidelity Audio Parameters (Google Meet Standard)
const formatSDPForOpus = (sdp) => {
  if (!sdp) return sdp;
  return sdp.replace(/a=fmtp:(\d+) minptime=\d+/g, 'a=fmtp:$1 minptime=10;useinbandfec=1');
};

// Isolated Remote Media Components ensuring reliable play on Desktop & Mobile browsers (single audio owner, zero echo)
const RemoteParticipantAudio = React.memo(({ stream, unlockTrigger = 0, speakerDeviceId = '', onAudioBlocked }) => {
  const audioRef = useRef(null);
  const onAudioBlockedRef = useRef(onAudioBlocked);

  useEffect(() => {
    onAudioBlockedRef.current = onAudioBlocked;
  }, [onAudioBlocked]);

  useEffect(() => {
    const audioEl = audioRef.current;
    if (!audioEl || !stream) return;

    if (audioEl.srcObject !== stream) {
      audioEl.srcObject = stream;
    }
    audioEl.muted = false;
    audioEl.volume = 1.0;

    if (speakerDeviceId && typeof audioEl.setSinkId === 'function') {
      audioEl.setSinkId(speakerDeviceId).catch(() => {});
    }

    const tryPlay = () => {
      if (!audioEl.srcObject) return;
      const playPromise = audioEl.play();
      if (playPromise !== undefined) {
        playPromise.catch((err) => {
          if (err.name === 'AbortError') return;
          if (err.name === 'NotAllowedError') {
            console.warn('[Audio] Autoplay blocked, awaiting user gesture:', err);
            if (onAudioBlockedRef.current) onAudioBlockedRef.current();
          }
        });
      }
    };

    tryPlay();

    const handleAddTrack = () => tryPlay();
    stream.addEventListener?.('addtrack', handleAddTrack);
    const tracks = stream.getAudioTracks?.() || [];
    tracks.forEach((t) => t.addEventListener?.('unmute', handleAddTrack));

    const recovery = setInterval(() => {
      if (audioEl.paused && audioEl.srcObject && stream.getAudioTracks().some((t) => t.readyState === 'live')) {
        tryPlay();
      }
    }, 2500);

    return () => {
      clearInterval(recovery);
      stream.removeEventListener?.('addtrack', handleAddTrack);
      tracks.forEach((t) => t.removeEventListener?.('unmute', handleAddTrack));
    };
  }, [stream, unlockTrigger, speakerDeviceId]);

  useEffect(() => {
    const el = audioRef.current;
    return () => {
      if (el) {
        try { el.pause(); el.srcObject = null; } catch (_) {}
      }
    };
  }, []);

  return <audio ref={audioRef} autoPlay playsInline style={{ position: 'fixed', top: -100, left: -100, opacity: 0.001, pointerEvents: 'none', width: '1px', height: '1px' }} />;
});

const RemoteParticipantVideo = ({ stream, className, mirror = false }) => {
  const videoRef = useRef(null);

  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl || !stream) return;

    videoEl.srcObject = stream;
    const playPromise = videoEl.play();
    if (playPromise !== undefined) {
      playPromise.catch((err) => {
        if (err.name !== 'AbortError') {
          console.warn('[Video] Remote video playback warning:', err);
        }
      });
    }

    const handleTrackChange = () => {
      videoEl.srcObject = stream;
      videoEl.play().catch(() => {});
    };

    stream.addEventListener('addtrack', handleTrackChange);
    stream.getVideoTracks().forEach(track => {
      track.addEventListener('unmute', handleTrackChange);
    });

    return () => {
      stream.removeEventListener('addtrack', handleTrackChange);
      stream.getVideoTracks().forEach(track => {
        track.removeEventListener('unmute', handleTrackChange);
      });
    };
  }, [stream]);

  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      muted
      className={`${className} ${mirror ? 'scale-x-[-1]' : ''}`}
    />
  );
};

// Memo-safe single-track video player (for Daily.co screen share without stream re-creation flicker)
const TrackVideoPlayer = ({ track, className, mirror = false }) => {
  const videoRef = useRef(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !track) return;
    const existing = el.srcObject ? el.srcObject.getVideoTracks() : [];
    if (existing.length === 0 || existing[0]?.id !== track.id) {
      el.srcObject = new MediaStream([track]);
    }
    el.play().catch(() => {});
  }, [track, track?.id]);

  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      muted
      className={`${className} ${mirror ? 'scale-x-[-1]' : ''}`}
    />
  );
};

// Independent Local Video Component - Avoids Shared Ref Collisions
const LocalParticipantVideo = ({ stream, isVideoActive, className, mirror = true }) => {
  const videoRef = useRef(null);

  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl) return;
    if (stream && isVideoActive) {
      videoEl.srcObject = stream;
      videoEl.play().catch((err) => {
        if (err.name !== 'AbortError') {
          console.warn('[LocalVideo] play warning:', err);
        }
      });
    } else {
      videoEl.srcObject = null;
    }
  }, [stream, isVideoActive]);

  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      muted
      className={`${className} ${mirror ? 'scale-x-[-1]' : ''} ${!isVideoActive || !stream ? 'hidden' : 'block'}`}
    />
  );
};

export const ClassroomPage = () => {
  const { classId } = useParams();
  const normClassId = (classId || '').trim().toUpperCase();
  const { user } = useAuth();
  const socket = useSocket();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const queryRole = searchParams.get('as') || searchParams.get('role');
  const fromStudent = location.state?.from === 'student' || queryRole === 'student' || location.pathname.includes('/student');

  // Strict role separation:
  // A student is NEVER given any tutor or admin controls.
  // If the logged-in role is student OR joined from the student portal: strictly student view.
  const isTutor = (user?.role === 'student' || fromStudent)
    ? false
    : (user?.role === 'tutor' || user?.role === 'superadmin');

  // Class Session Details & Active Session Flags (loaded first so media never connects to ended/unauthorized rooms)
  const [classDetails, setClassDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [classAccessError, setClassAccessError] = useState(null);
  const [isSessionActive, setIsSessionActive] = useState(false);
  const [isSessionEnded, setIsSessionEnded] = useState(false);

  const shouldConnectMedia = Boolean(
    normClassId &&
    !loading &&
    !classAccessError &&
    !isSessionEnded &&
    (isTutor || classDetails?.status === 'live')
  );

  // Daily.co Enterprise WebRTC Video & Audio Engine (Global Cross-Country SFU)
  const {
    dailyStatus,
    dailyConfigured,
    isDailyActive,
    isJoining: isDailyJoining,
    dailyError,
    participants: dailyParticipants,
    localParticipant: dailyLocalParticipant,
    activeSpeakerId: dailyActiveSpeakerId,
    networkQuality,
    lowBandwidthMode,
    hardwareNotice,
    clearHardwareNotice,
    audioDevices,
    videoDevices,
    speakerDevices,
    selectedDevices,
    setLocalAudio: dailySetLocalAudio,
    setLocalVideo: dailySetLocalVideo,
    startScreenShare: dailyStartScreenShare,
    stopScreenShare: dailyStopScreenShare,
    switchAudioInput,
    switchVideoInput,
    switchAudioOutput,
    toggleLowBandwidthMode,
    refreshDevices,
    retryDailyConnection,
    leaveDailyCall
  } = useDailyClassroom({
    roomId: normClassId,
    asRole: isTutor ? 'tutor' : 'student',
    enabled: shouldConnectMedia
  });

  const [audioUnlockTick, setAudioUnlockTick] = useState(0);
  const [mediaSettingsOpen, setMediaSettingsOpen] = useState(false);
  const handleAudioBlocked = useCallback(() => {
    setAudioBlocked(true);
  }, []);

  // NEVER split-brain between Daily.co and Legacy WebRTC when Daily.co is configured!
  // Only fall back to Legacy WebRTC if the server reports Daily.co is 'unavailable' (not configured).
  const dailyActiveRef = useRef(true);
  useEffect(() => {
    dailyActiveRef.current = dailyConfigured || dailyStatus !== 'unavailable';
  }, [dailyConfigured, dailyStatus]);

  // Dynamic ICE / TURN server configuration (fetched securely from /api/daily/ice-servers for UK <-> Nigeria NAT traversal)
  const iceConfigRef = useRef(DEFAULT_ICE_CONFIG);
  const [hasTurnRelay, setHasTurnRelay] = useState(false);
  useEffect(() => {
    let active = true;
    api.get('/daily/ice-servers', { timeout: 8000 })
      .then((res) => {
        if (!active) return;
        const servers = res.data?.iceServers;
        if (Array.isArray(servers) && servers.length > 0) {
          iceConfigRef.current = {
            iceServers: servers,
            iceCandidatePoolSize: 10
          };
          setHasTurnRelay(Boolean(res.data?.hasTurn));
        }
      })
      .catch(() => {
        // Keep DEFAULT_ICE_CONFIG STUN list
      });
    return () => { active = false; };
  }, []);

  // Audio / Video Media Controls
  const [micActive, setMicActive] = useState(false);
  const [videoActive, setVideoActive] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [localStream, setLocalStream] = useState(null);
  const [cameraError, setCameraError] = useState(null);
  const [isCameraStarting, setIsCameraStarting] = useState(false);
  const localVideoRef = useRef(null);
  const localStreamRef = useRef(null);
  const [remoteStreams, setRemoteStreams] = useState(new Map());
  const peerConnectionsRef = useRef(new Map()); // socketId -> RTCPeerConnection
  const pendingCandidatesRef = useRef(new Map()); // socketId -> RTCIceCandidate[]
  const iceRestartCountRef = useRef(new Map()); // socketId -> number of ICE restarts attempted
  const peerAudioElementsRef = useRef(new Map()); // socketId -> HTMLAudioElement (cleanup guard)
  const screenMixAudioCtxRef = useRef(null);
  const localScreenStreamRef = useRef(null);
  const screenVideoRef = useRef(null);
  const [screenSharerInfo, setScreenSharerInfo] = useState(null);
  const [screenStageMode, setScreenStageMode] = useState('whiteboard'); // 'whiteboard' | 'screen'
  const [audioBlocked, setAudioBlocked] = useState(false);
  const audioBlockedRef = useRef(false);
  useEffect(() => {
    audioBlockedRef.current = audioBlocked;
  }, [audioBlocked]);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [handRaiseAlert, setHandRaiseAlert] = useState(null);
  const [launchingClass, setLaunchingClass] = useState(false);

  // Slide Deck & Presentation State
  const [currentSlide, setCurrentSlide] = useState(1);
  const currentSlideRef = useRef(1);
  useEffect(() => {
    currentSlideRef.current = currentSlide;
  }, [currentSlide]);
  const [totalSlides, setTotalSlides] = useState(6);
  const [slideMode, setSlideMode] = useState('presentation'); // 'presentation' | 'whiteboard' | 'gallery'
  const [customSlides, setCustomSlides] = useState([]);
  const [uploadingSlide, setUploadingSlide] = useState(false);
  const slideFileInputRef = useRef(null);

  // Digital Whiteboard & Fast Precision Eraser Tools
  const [currentTool, setCurrentTool] = useState('pen'); // 'pen' | 'highlighter' | 'rect' | 'circle' | 'line' | 'arrow' | 'eraser'
  const [strokeColor, setStrokeColor] = useState('#ef4444'); // Default vibrant red for teaching
  const [strokeWidth, setStrokeWidth] = useState(4);
  const [eraserMode, setEraserMode] = useState('stroke'); // 'stroke' (Smart Instant Stroke Wipe) | 'pixel' (Broad Brush)
  const [eraserSize, setEraserSize] = useState(44); // 28 | 44 | 68 px
  const [eraserCursor, setEraserCursor] = useState({ x: 0, y: 0, visible: false });
  const [strokesBySlide, setStrokesBySlide] = useState({});
  const strokesBySlideRef = useRef({});
  useEffect(() => {
    strokesBySlideRef.current = strokesBySlide;
  }, [strokesBySlide]);

  // Canvas & Real-Time Batched Sync Refs
  const canvasRef = useRef(null);
  const isDrawingRef = useRef(false);
  const currentPathRef = useRef([]);
  const stepBatchBufferRef = useRef([]);
  const stepBatchTimerRef = useRef(null);
  const pendingEraseIdsRef = useRef(new Set());
  const eraseBatchTimerRef = useRef(null);

  // Sidebar Tabs, Standard Zoom Video Layout & Fullscreen Display Controls
  const [activeTab, setActiveTab] = useState('chat'); // 'chat' | 'participants' | 'slides'
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth >= 1024;
    }
    return true;
  });
  const [isCompactViewport, setIsCompactViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  useEffect(() => {
    const onResize = () => setIsCompactViewport(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  // Standard Zoom non-blocking video filmstrip: 'side' (docked right), 'top' (docked top), 'hidden' (focus mode)
  const [videoLayout, setVideoLayout] = useState('side');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const stageContainerRef = useRef(null);
  const slideScrollRef = useRef(null);
  const chatBottomRef = useRef(null);

  // Classroom Chat, Typing Indicators & Interactions
  const [messages, setMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [typingUsers, setTypingUsers] = useState({}); // socketId -> { userName, role, updatedAt }
  const typingStopTimerRef = useRef(null);
  const lastTypingEmitRef = useRef(0);
  const isLocallyTypingRef = useRef(false);
  const [participants, setParticipants] = useState([]);
  const participantsRef = useRef([]);
  useEffect(() => {
    participantsRef.current = participants;
  }, [participants]);
  const [isHandRaised, setIsHandRaised] = useState(false);

  // Recording State
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const mediaRecorderRef = useRef(null);
  const recordedChunksRef = useRef([]);

  // Class Session Duration, Auto-Conclusion & Dashboard Return Controls
  const [totalDurationMinutes, setTotalDurationMinutes] = useState(60);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [classEndedMessage, setClassEndedMessage] = useState(null);
  const [autoReturnSeconds, setAutoReturnSeconds] = useState(null);
  const autoEndedTriggeredRef = useRef(false);
  const [tenMinNoticeDismissed, setTenMinNoticeDismissed] = useState(false);
  const [tenMinNoticePlayed, setTenMinNoticePlayed] = useState(false);

  // Shared AudioContext getter (prevents Chrome/Safari AudioContext limit leaks during long lessons)
  const getSharedAudioContext = useCallback(() => {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!window.__bb_audioCtx || window.__bb_audioCtx.state === 'closed') {
      window.__bb_audioCtx = new AudioCtx();
    }
    if (window.__bb_audioCtx.state === 'suspended') {
      window.__bb_audioCtx.resume().catch(() => {});
    }
    return window.__bb_audioCtx;
  }, []);

  // Audio Notification: Student Hand Raise Chime (Tutor Device Alert)
  const playHandRaiseChime = useCallback(() => {
    try {
      const ctx = getSharedAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;

      // Clean, bright academic notification chime (G5 -> C6)
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gainNode = ctx.createGain();

      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(783.99, now); // G5
      osc1.frequency.exponentialRampToValueAtTime(1046.50, now + 0.12); // C6

      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(1046.50, now + 0.08); // C6

      gainNode.gain.setValueAtTime(0.001, now);
      gainNode.gain.linearRampToValueAtTime(0.35, now + 0.04);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);

      osc1.connect(gainNode);
      osc2.connect(gainNode);
      gainNode.connect(ctx.destination);

      osc1.start(now);
      osc1.stop(now + 0.35);
      osc2.start(now + 0.08);
      osc2.stop(now + 0.7);
    } catch (err) {
      console.warn('[Classroom] Hand raise chime error:', err);
    }
  }, [getSharedAudioContext]);

  // Audio Notification: 10-Minute Concluding Alert Chime (Tutor Only)
  const playTenMinWarningChime = useCallback(() => {
    try {
      const ctx = getSharedAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;

      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now); // C5
      osc.frequency.setValueAtTime(659.25, now + 0.15); // E5
      osc.frequency.setValueAtTime(783.99, now + 0.30); // G5

      gainNode.gain.setValueAtTime(0.001, now);
      gainNode.gain.linearRampToValueAtTime(0.3, now + 0.05);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);

      osc.connect(gainNode);
      gainNode.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.85);
    } catch (err) {
      console.warn('[Classroom] 10 min warning chime error:', err);
    }
  }, [getSharedAudioContext]);

  // 1. Fetch Class Data & Initialize
  useEffect(() => {
    const fetchClassInfo = async () => {
      try {
        setLoading(true);
        setClassAccessError(null);
        const res = await api.get(`/classes/${classId}`);
        if (res.data.success && res.data.class) {
          const cls = res.data.class;
          setClassDetails(cls);
          if (cls.duration_minutes) {
            setTotalDurationMinutes(cls.duration_minutes);
          }
          if (cls.status === 'live') {
            setIsSessionActive(true);
            setIsSessionEnded(false);
          } else if (cls.status === 'completed' || cls.status === 'cancelled') {
            setIsSessionActive(false);
            setIsSessionEnded(true);
            setClassEndedMessage('This live class session has already ended. Returning you to your dashboard.');
          }
        }
      } catch (err) {
        console.error('Failed to load class', err);
        const status = err?.response?.status;
        if (status === 403 || status === 404) {
          setClassAccessError(
            err?.response?.data?.message ||
              (status === 403
                ? 'You can only join live classes hosted by your assigned tutor.'
                : 'This classroom session could not be found.')
          );
        }
      } finally {
        setLoading(false);
      }
    };
    fetchClassInfo();
  }, [classId]);

  // Prune stale typing indicators safely every 1.5s
  useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now();
      setTypingUsers((prev) => {
        const keys = Object.keys(prev);
        if (keys.length === 0) return prev;
        let changed = false;
        const next = {};
        for (const k of keys) {
          if (now - (prev[k]?.updatedAt || 0) < 4500) {
            next[k] = prev[k];
          } else {
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 1500);
    return () => clearInterval(timer);
  }, []);

  // 1b. Real-Time Session Duration & Countdown Counter (Stops when meeting ended)
  useEffect(() => {
    if (!isSessionActive || isSessionEnded) return;

    const interval = setInterval(() => {
      setElapsedSeconds(prev => prev + 1);
    }, 1000);

    return () => clearInterval(interval);
  }, [isSessionActive, isSessionEnded]);

  const totalDurationSeconds = totalDurationMinutes * 60;
  const remainingSeconds = Math.max(0, totalDurationSeconds - elapsedSeconds);
  const isTenMinutesOrLess = isSessionActive && !isSessionEnded && remainingSeconds <= 600 && remainingSeconds > 0;

  // Trigger 10-minute warning chime for Tutor
  useEffect(() => {
    if (isTutor && isTenMinutesOrLess && !tenMinNoticePlayed) {
      playTenMinWarningChime();
      setTenMinNoticePlayed(true);
    }
  }, [isTutor, isTenMinutesOrLess, tenMinNoticePlayed, playTenMinWarningChime]);

  // 2. Camera & Microphone Media Management with Robust Track Teardown
  // Tears down ONLY legacy WebRTC tracks/peers WITHOUT resetting Daily.co's live UI toggles
  const stopLegacyMediaOnly = useCallback(() => {
    try {
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach(track => {
          track.enabled = false;
          track.stop();
        });
        localStreamRef.current = null;
      }
      if (localScreenStreamRef.current) {
        localScreenStreamRef.current.getTracks().forEach(track => {
          track.enabled = false;
          track.stop();
        });
        localScreenStreamRef.current = null;
      }
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = null;
      }
      peerConnectionsRef.current.forEach(pc => {
        try { pc.close(); } catch (e) {}
      });
      peerConnectionsRef.current.clear();
      peerAudioElementsRef.current.forEach(audioEl => {
        try {
          audioEl.pause();
          audioEl.srcObject = null;
          audioEl.remove();
        } catch (e) {}
      });
      if (screenMixAudioCtxRef.current) {
        try { screenMixAudioCtxRef.current.close(); } catch (e) {}
        screenMixAudioCtxRef.current = null;
      }
      peerAudioElementsRef.current.clear();
      setRemoteStreams(new Map());
      setLocalStream(null);
    } catch (err) {
      console.warn('Error terminating legacy media tracks:', err);
    }
  }, []);

  const stopAllMediaTracks = useCallback(() => {
    stopLegacyMediaOnly();
    leaveDailyCall();
    setVideoActive(false);
    setMicActive(false);
  }, [stopLegacyMediaOnly, leaveDailyCall]);

  const handleLeaveClass = useCallback(() => {
    stopAllMediaTracks();
    if (socket) {
      socket.emit('typing_stop', { roomId: normClassId });
      socket.emit('leave_room', { roomId: normClassId });
    }
    // Route each user cleanly back to their own dashboard (Student / Tutor / Admin)
    if (!isTutor || user?.role === 'student' || queryRole === 'student' || location.state?.from === 'student') {
      navigate('/student/dashboard', { replace: true });
    } else if (user?.role === 'superadmin') {
      navigate('/admin/dashboard', { replace: true });
    } else {
      navigate('/tutor/dashboard', { replace: true });
    }
  }, [stopAllMediaTracks, socket, normClassId, isTutor, user?.role, queryRole, location.state, navigate]);

  // 1c. Automatic Class Conclusion when Scheduled Minutes Reach 00:00
  useEffect(() => {
    if (!isSessionActive || isSessionEnded || totalDurationSeconds <= 0) return;
    if (remainingSeconds > 0 || autoEndedTriggeredRef.current) return;

    autoEndedTriggeredRef.current = true;
    setIsSessionActive(false);
    setIsSessionEnded(true);
    setClassEndedMessage('The scheduled class duration has ended. Returning you to your dashboard.');

    if (isTutor) {
      if (socket) {
        socket.emit('end_class', { roomId: normClassId, reason: 'duration_ended' });
      }
      api.post(`/classes/${classDetails?.id || classId}/end`).catch(() => {});
    }
  }, [isSessionActive, isSessionEnded, totalDurationSeconds, remainingSeconds, isTutor, socket, normClassId, classDetails?.id, classId]);

  // 1d. Automatic Dashboard Return whenever Class Ends (Timer Expired OR Tutor Ended Session for All)
  useEffect(() => {
    if (!classEndedMessage) {
      setAutoReturnSeconds(null);
      return;
    }

    // Immediately release camera, microphone, Daily call, and WebRTC tracks so nobody remains live
    stopAllMediaTracks();
    setAutoReturnSeconds(4);

    const countdownInterval = setInterval(() => {
      setAutoReturnSeconds((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          clearInterval(countdownInterval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    const redirectTimer = setTimeout(() => {
      handleLeaveClass();
    }, 4200);

    return () => {
      clearInterval(countdownInterval);
      clearTimeout(redirectTimer);
    };
  }, [classEndedMessage, stopAllMediaTracks, handleLeaveClass]);

  // Sync local audio & video tracks to all active WebRTC peer connections (for BOTH Tutor & Student)
  const updatePeerConnectionsWithStream = useCallback((stream) => {
    if (!stream) return;
    const audioTrack = stream.getAudioTracks()[0] || null;
    const videoTrack = stream.getVideoTracks()[0] || null;

    peerConnectionsRef.current.forEach((pc) => {
      try {
        const transceivers = pc.getTransceivers ? pc.getTransceivers() : [];
        const audioTransceiver = transceivers.find(t =>
          t.sender?.track?.kind === 'audio' || t.receiver?.track?.kind === 'audio'
        ) || transceivers[0];

        if (audioTransceiver && audioTransceiver.sender) {
          try { audioTransceiver.direction = 'sendrecv'; } catch (_) {}
          audioTransceiver.sender.replaceTrack(audioTrack || null).catch(err => {
            console.warn('[WebRTC] Replace audio track warning:', err);
          });
        }

        const videoTransceiver = transceivers.find(t =>
          t.sender?.track?.kind === 'video' || t.receiver?.track?.kind === 'video'
        ) || transceivers[1];

        if (videoTransceiver && videoTransceiver.sender && !localScreenStreamRef.current) {
          try { videoTransceiver.direction = 'sendrecv'; } catch (_) {}
          videoTransceiver.sender.replaceTrack(videoTrack || null).catch(err => {
            console.warn('[WebRTC] Replace video track warning:', err);
          });
        }
      } catch (err) {
        console.warn('[WebRTC] Sync track error:', err);
      }
    });

    if (socket) {
      socket.emit('media_state_change', {
        roomId: normClassId,
        isVideoActive: Boolean(videoTrack && videoTrack.enabled && videoTrack.readyState === 'live'),
        isMicActive: Boolean(audioTrack && audioTrack.enabled && audioTrack.readyState === 'live')
      });
    }
  }, [socket, normClassId]);

  // Peer Connection Factory for Full Two-Way Audio & Video Mesh (BOTH Tutor & Student sendrecv)
  const createPeerConnection = useCallback((targetSocketId, targetUser, isInitiator = false) => {
    if (!targetSocketId) return null;
    if (peerConnectionsRef.current.has(targetSocketId)) {
      return peerConnectionsRef.current.get(targetSocketId);
    }

    const pc = new RTCPeerConnection(iceConfigRef.current || DEFAULT_ICE_CONFIG);
    peerConnectionsRef.current.set(targetSocketId, pc);

    // W3C JSEP compliance:
    // ONLY the Offerer (isInitiator === true) creates transceivers upfront.
    // The Answerer MUST let setRemoteDescription(offer) create matching transceivers first,
    // and then attaches its local audio + video tracks before calling createAnswer().
    if (isInitiator) {
      try {
        const audioTrack = localStreamRef.current?.getAudioTracks()[0] || null;
        const screenTrack = localScreenStreamRef.current?.getVideoTracks()[0] || null;
        const camTrack = localStreamRef.current?.getVideoTracks()[0] || null;
        const initialVideo = screenTrack || camTrack;

        // 1st Audio (m-line 0): sendrecv for BOTH Tutor & Student
        const audioTransceiver = pc.addTransceiver(audioTrack || 'audio', {
          direction: 'sendrecv',
          streams: localStreamRef.current ? [localStreamRef.current] : []
        });
        if (audioTrack && audioTransceiver.sender && audioTransceiver.sender.track !== audioTrack) {
          audioTransceiver.sender.replaceTrack(audioTrack).catch(() => {});
        }

        // 2nd Video (m-line 1): sendrecv for BOTH Tutor & Student so Tutor sees Student AND Student sees Tutor
        const videoStream = screenTrack ? localScreenStreamRef.current : localStreamRef.current;
        const videoTransceiver = pc.addTransceiver(initialVideo || 'video', {
          direction: 'sendrecv',
          streams: videoStream ? [videoStream] : []
        });
        if (initialVideo && videoTransceiver.sender && videoTransceiver.sender.track !== initialVideo) {
          videoTransceiver.sender.replaceTrack(initialVideo).catch(() => {});
        }
      } catch (e) {
        console.warn('[WebRTC] Transceiver setup warning:', e);
      }
    }

    // Route ICE candidate through server relay
    pc.onicecandidate = (event) => {
      if (event.candidate && socket) {
        socket.emit('ice_candidate', {
          targetSocketId,
          candidate: event.candidate
        });
      }
    };

    // Receive incoming remote tracks (Student sees Tutor / Tutor sees Student)
    // Audio playback is owned solely by RemoteParticipantAudio to prevent double-audio echo
    pc.ontrack = (event) => {
      const incomingStream = event.streams && event.streams[0] ? event.streams[0] : null;

      if (event.track.kind === 'audio') {
        event.track.onunmute = () => {
          setRemoteStreams(prev => {
            const existing = prev.get(targetSocketId);
            if (!existing) return prev;
            const next = new Map(prev);
            next.set(targetSocketId, { ...existing, isMicActive: true });
            return next;
          });
        };
      }

      // State synchronization for UI (Video tiles, name tags, mic badges, single audio stream)
      setRemoteStreams(prev => {
        const next = new Map(prev);
        const existing = next.get(targetSocketId);
        let stream = existing?.stream;
        if (!stream) {
          stream = incomingStream || new MediaStream();
        }
        if (event.track) {
          if (!stream.getTracks().some(t => t.id === event.track.id)) {
            stream.addTrack(event.track);
          }
        }

        const hasLiveVideo = stream.getVideoTracks().some(t => t.readyState === 'live' && t.enabled);
        const hasLiveAudio = stream.getAudioTracks().some(t => t.readyState === 'live' && t.enabled);

        next.set(targetSocketId, {
          socketId: targetSocketId,
          user: targetUser || existing?.user,
          stream: stream,
          isVideoActive: hasLiveVideo || (existing?.isVideoActive ?? false),
          isMicActive: hasLiveAudio || (existing?.isMicActive ?? false)
        });
        return next;
      });
    };

    pc.oniceconnectionstatechange = async () => {
      if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
        iceRestartCountRef.current.set(targetSocketId, 0);
        return;
      }
      if (pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'disconnected') {
        const attempts = iceRestartCountRef.current.get(targetSocketId) || 0;
        // Deterministic polite/impolite tie-breaker prevents dual-sided ICE restart glare
        const isRestartLead = Boolean(socket?.id && socket.id < targetSocketId);
        if (isRestartLead && attempts < 3 && pc.signalingState === 'stable' && socket && typeof pc.restartIce === 'function') {
          iceRestartCountRef.current.set(targetSocketId, attempts + 1);
          try {
            pc.restartIce();
            const offer = await pc.createOffer({ iceRestart: true });
            offer.sdp = formatSDPForOpus(offer.sdp);
            await pc.setLocalDescription(offer);
            socket.emit('webrtc_offer', { targetSocketId, offer });
          } catch (restartErr) {
            console.warn('[WebRTC] ICE restart notice:', restartErr.message);
          }
        }
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        iceRestartCountRef.current.set(targetSocketId, 0);
      }
      if (pc.connectionState === 'closed' || (pc.connectionState === 'failed' && (iceRestartCountRef.current.get(targetSocketId) || 0) >= 2)) {
        peerConnectionsRef.current.delete(targetSocketId);
        iceRestartCountRef.current.delete(targetSocketId);
        const audioEl = peerAudioElementsRef.current.get(targetSocketId);
        if (audioEl) {
          try {
            audioEl.pause();
            audioEl.srcObject = null;
            audioEl.remove();
          } catch (e) {}
          peerAudioElementsRef.current.delete(targetSocketId);
        }
        setRemoteStreams(prev => {
          const next = new Map(prev);
          next.delete(targetSocketId);
          return next;
        });
      }
    };

    return pc;
  }, [socket]);

  // Dynamic media acquisition engine (fallback ONLY when Daily.co is unavailable)
  const acquireMedia = useCallback(async (requestVideo = true, requestAudio = true) => {
    setCameraError(null);

    if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const msg = 'Media access not supported in this browser environment.';
      setCameraError(msg);
      showError('Unsupported Browser', msg);
      setVideoActive(false);
      setMicActive(false);
      return;
    }

    // Release any existing tracks of requested type first so hardware camera/mic locks are freed!
    if (localStreamRef.current) {
      if (requestVideo) {
        localStreamRef.current.getVideoTracks().forEach(t => {
          try { t.stop(); } catch (e) {}
          localStreamRef.current.removeTrack(t);
        });
      }
      if (requestAudio) {
        localStreamRef.current.getAudioTracks().forEach(t => {
          try { t.stop(); } catch (e) {}
          localStreamRef.current.removeTrack(t);
        });
      }
    }

    let stream = null;
    try {
      if (requestVideo && requestAudio) {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'user' },
            audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
          });
        } catch (e1) {
          try {
            stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
          } catch (e2) {
            try {
              stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
              requestAudio = false;
            } catch (e3) {
              try {
                stream = await navigator.mediaDevices.getUserMedia({
                  audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
                });
                requestVideo = false;
              } catch (e4) {
                try {
                  stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                  requestVideo = false;
                } catch (e5) {
                  throw e5;
                }
              }
            }
          }
        }
      } else if (requestVideo) {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'user' }
          });
        } catch (e1) {
          try {
            stream = await navigator.mediaDevices.getUserMedia({ video: true });
          } catch (e2) {
            throw e2;
          }
        }
      } else if (requestAudio) {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
              channelCount: 1,
              sampleRate: 48000
            }
          });
        } catch (e1) {
          try {
            stream = await navigator.mediaDevices.getUserMedia({
              audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
            });
          } catch (e2) {
            stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          }
        }
      }

      if (stream) {
        if (localStreamRef.current) {
          stream.getTracks().forEach(track => {
            localStreamRef.current.addTrack(track);
          });
          const updated = new MediaStream(localStreamRef.current.getTracks());
          localStreamRef.current = updated;
          setLocalStream(updated);
        } else {
          localStreamRef.current = stream;
          setLocalStream(stream);
        }

        const hasVideo = localStreamRef.current.getVideoTracks().some(t => t.enabled && t.readyState === 'live');
        const hasAudio = localStreamRef.current.getAudioTracks().some(t => t.enabled && t.readyState === 'live');

        if (hasVideo) setVideoActive(true);
        if (hasAudio) setMicActive(true);
        setCameraError(null);

        // Synchronize acquired tracks to all WebRTC peers
        updatePeerConnectionsWithStream(localStreamRef.current);
      }
    } catch (err) {
      console.warn('acquireMedia error:', err.name, err.message);
      let userMsg = 'Unable to access camera or microphone.';
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
        showPermissionBlockedAlert({
          isMobile,
          onRetry: () => {
            acquireMedia(true, true);
          }
        });
        userMsg = isMobile 
          ? 'Camera access is blocked in mobile Chrome settings.'
          : 'Camera access is blocked by your browser.';
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        userMsg = 'No camera or microphone was detected on this device.';
        showError('Device Not Found', userMsg);
      } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
        userMsg = 'Camera or microphone is currently in use by another app or browser tab. Please close any background apps and retry.';
        showWarning('Camera In Use', userMsg);
      } else if (err.name === 'AbortError') {
        userMsg = 'Media acquisition timed out or was interrupted. Tap Turn On to retry.';
        showToast(userMsg, 'warning');
      } else {
        userMsg = err.message || 'Camera or microphone unavailable.';
        showError('Media Error', userMsg);
      }
      setCameraError(userMsg);
      if (requestVideo) setVideoActive(false);
      if (requestAudio) setMicActive(false);
    }
  }, [updatePeerConnectionsWithStream]);

  // Fallback media acquisition ONLY when Daily.co is unavailable (prevents hardware conflict with Daily.co)
  const startMedia = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Media access not supported in this browser.');
      setVideoActive(false);
      setMicActive(false);
      return;
    }

    try {
      await acquireMedia(true, true);
    } catch (e) {
      console.warn('Initial media acquire warning:', e);
    }
  }, [acquireMedia]);

  // Initiate a clean two-way WebRTC offer to a specific peer (used in WebRTC fallback mode)
  const initiateWebRTCOffer = useCallback(async (targetSocketId, targetUser) => {
    if (dailyActiveRef.current || !socket || !targetSocketId || targetSocketId === socket.id) return;
    try {
      const existingPc = peerConnectionsRef.current.get(targetSocketId);
      if (existingPc && existingPc.connectionState !== 'failed' && existingPc.connectionState !== 'closed') {
        return;
      }
      if (existingPc) {
        try { existingPc.close(); } catch (_) {}
        peerConnectionsRef.current.delete(targetSocketId);
      }

      const pc = createPeerConnection(targetSocketId, targetUser, true);
      if (!pc) return;

      const offer = await pc.createOffer();
      if (offer.sdp) offer.sdp = formatSDPForOpus(offer.sdp);
      await pc.setLocalDescription(offer);

      socket.emit('webrtc_offer', {
        targetSocketId,
        user: {
          id: user?.id,
          full_name: user?.full_name,
          role: user?.role,
          avatar_url: user?.avatar_url
        },
        offer: pc.localDescription,
        isScreen: Boolean(localScreenStreamRef.current)
      });
    } catch (err) {
      console.warn('[WebRTC] Error initiating offer to peer:', err);
    }
  }, [socket, createPeerConnection, user?.id, user?.full_name, user?.role, user?.avatar_url]);

  // Keep toolbar Mic & Camera buttons 100% synced with real Daily.co local track state
  useEffect(() => {
    if (!isDailyActive || !dailyLocalParticipant) return;
    setMicActive(Boolean(dailyLocalParticipant.audio));
    setVideoActive(Boolean(dailyLocalParticipant.video));
  }, [isDailyActive, dailyLocalParticipant?.audio, dailyLocalParticipant?.video]);

  // Coordinate Daily.co primary engine vs WebRTC fallback cleanly (ZERO split-brain!):
  // - When Daily is configured (checking/connecting/connected/reconnecting/error): stay on Daily SFU and NEVER lock camera in legacy WebRTC
  // - ONLY when Daily is 'unavailable' (DAILY_API_KEY not configured): engage two-way WebRTC with deterministic tie-breaker (zero SDP glare)
  useEffect(() => {
    let cancelled = false;

    if (dailyConfigured || dailyStatus === 'connected' || dailyStatus === 'connecting' || dailyStatus === 'reconnecting') {
      stopLegacyMediaOnly();
    } else if (dailyStatus === 'unavailable') {
      (async () => {
        await startMedia();
        if (cancelled || dailyActiveRef.current) return;
        const peers = participantsRef.current || [];
        for (const p of peers) {
          if (p?.socketId && socket?.id && p.socketId !== socket.id && socket.id < p.socketId) {
            initiateWebRTCOffer(p.socketId, p.user);
          }
        }
      })();
    }

    return () => {
      cancelled = true;
    };
  }, [dailyStatus, dailyConfigured, startMedia, stopLegacyMediaOnly, initiateWebRTCOffer, socket]);

  useEffect(() => {
    const handleBeforeUnload = () => {
      stopAllMediaTracks();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      stopAllMediaTracks();
    };
  }, [stopAllMediaTracks]);

  // Mobile & Desktop Universal Audio Context & Native Pipeline Unlocker (Daily.co + WebRTC)
  // Explicit click handler (banner button) — unlocks all paused audio elements cleanly
  const unlockAudioPipeline = useCallback(() => {
    try {
      getSharedAudioContext();
    } catch (e) {}

    document.querySelectorAll('audio').forEach((a) => {
      a.muted = false;
      a.volume = 1.0;
      if (a.srcObject && a.paused) {
        a.play().catch(() => {});
      }
    });

    setAudioUnlockTick((t) => t + 1);
    setAudioBlocked(false);
  }, [getSharedAudioContext]);

  // Passive gesture listener: ONLY wakes audio when autoplay is actually blocked or paused!
  // Never triggers React re-renders on normal whiteboard strokes, clicks, or chat typing!
  useEffect(() => {
    const handlePassiveGesture = () => {
      const ctxSuspended = window.__bb_audioCtx?.state === 'suspended';
      let hasPausedAudio = false;
      if (audioBlockedRef.current || ctxSuspended) {
        hasPausedAudio = true;
      } else {
        const audios = document.querySelectorAll('audio');
        for (let i = 0; i < audios.length; i++) {
          if (audios[i].srcObject && audios[i].paused) {
            hasPausedAudio = true;
            break;
          }
        }
      }
      if (!hasPausedAudio) return;

      try {
        if (window.__bb_audioCtx?.state === 'suspended') {
          window.__bb_audioCtx.resume().catch(() => {});
        }
      } catch (_) {}

      document.querySelectorAll('audio').forEach((a) => {
        if (a.srcObject && a.paused) {
          a.muted = false;
          a.volume = 1.0;
          a.play().catch(() => {});
        }
      });

      if (audioBlockedRef.current) {
        setAudioBlocked(false);
        setAudioUnlockTick((t) => t + 1);
      }
    };

    window.addEventListener('touchstart', handlePassiveGesture, { passive: true });
    window.addEventListener('click', handlePassiveGesture, { passive: true });
    window.addEventListener('keydown', handlePassiveGesture, { passive: true });
    return () => {
      window.removeEventListener('touchstart', handlePassiveGesture);
      window.removeEventListener('click', handlePassiveGesture);
      window.removeEventListener('keydown', handlePassiveGesture);
    };
  }, []);

  // Screen Wake Lock API (Ensures mobile and laptop screens NEVER sleep/dim during live class)
  useEffect(() => {
    let wakeLockSentinel = null;

    const requestWakeLock = async () => {
      try {
        if ('wakeLock' in navigator && navigator.wakeLock?.request) {
          wakeLockSentinel = await navigator.wakeLock.request('screen');
        }
      } catch (err) {
        console.warn('[Classroom] Screen wake lock warning:', err?.message);
      }
    };

    requestWakeLock();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        requestWakeLock();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (wakeLockSentinel) {
        try {
          wakeLockSentinel.release();
        } catch (e) {}
      }
    };
  }, []);

  // Bind localStream to video element safely and trigger play
  useEffect(() => {
    if (localVideoRef.current) {
      if (localStream && videoActive) {
        localVideoRef.current.srcObject = localStream;
        localVideoRef.current.play().catch(() => {});
      } else {
        localVideoRef.current.srcObject = null;
      }
    }
  }, [localStream, videoActive]);

  // 3. Socket.IO Classroom Gateway Sync
  useEffect(() => {
    if (!socket || !user) return;

    const emitJoinRoom = () => {
      socket.emit('join_room', {
        roomId: normClassId,
        user: {
          id: user.id,
          full_name: user.full_name,
          role: user.role,
          avatar_url: user.avatar_url
        }
      });
    };

    // Join room initially and re-join if connection is re-established (e.g. mobile tab resume)
    emitJoinRoom();
    socket.on('connect', emitJoinRoom);

    // Room initial state from server
    socket.on('room_init_state', async (state) => {
      if (state.currentSlide) setCurrentSlide(state.currentSlide);
      if (state.totalSlides) setTotalSlides(state.totalSlides);
      if (state.slideMode) setSlideMode(state.slideMode);
      if (state.presentationSlides && state.presentationSlides.length > 0) {
        setCustomSlides(state.presentationSlides);
      } else if (state.presentationUrl) {
        try {
          const fn = state.presentationUrl.split('/').pop();
          const presRes = await api.get(`/upload/presentation/${fn}`);
          if (presRes.data.success && presRes.data.slides && presRes.data.slides.length > 0) {
            setCustomSlides(presRes.data.slides);
            setTotalSlides(presRes.data.totalSlides || presRes.data.slides.length);
          }
        } catch (e) {
          console.warn('Could not auto-load presentation on room init:', e);
        }
      }
      if (state.strokes) {
        setStrokesBySlide(prev => ({ ...prev, [state.currentSlide || 1]: state.strokes }));
      }
      if (state.participants) {
        participantsRef.current = state.participants;
        setParticipants(state.participants);
        if (!dailyActiveRef.current && Array.isArray(state.participants)) {
          state.participants.forEach((p) => {
            if (p.socketId && p.socketId !== socket.id && socket.id < p.socketId) {
              initiateWebRTCOffer(p.socketId, p.user);
            }
          });
        }
      }

      // Initialize Timing & Status from Room State
      if (state.durationMinutes) setTotalDurationMinutes(state.durationMinutes);
      if (state.screenSharerId) {
        setScreenSharerInfo({ socketId: state.screenSharerId, isSharing: true });
        setScreenStageMode('screen');
      }
      if (state.status === 'live') {
        setIsSessionActive(true);
        setIsSessionEnded(false);
        if (state.startedAt) {
          const elapsed = Math.max(0, Math.floor((Date.now() - new Date(state.startedAt).getTime()) / 1000));
          setElapsedSeconds(elapsed);
        }
      } else if (state.status === 'completed') {
        setIsSessionActive(false);
        setIsSessionEnded(true);
      }
    });

    // Custom Presentation / Slide Deck synchronization
    socket.on('presentation_updated', (data) => {
      setCustomSlides(data.slides || []);
      setCurrentSlide(data.currentSlide || 1);
      setTotalSlides(data.totalSlides || (data.slides && data.slides.length > 0 ? data.slides.length : 6));
      if (!data.preserveStrokes) {
        setStrokesBySlide({});
      }
    });

    // Server-side room authorization or sync notice
    socket.on('classroom_error', (data) => {
      if (data?.message) {
        showWarning('Classroom Access Notice', data.message);
      }
    });

    // Slide Mode synchronization (Digital Whiteboard vs Presentation Deck)
    socket.on('slide_mode_updated', (data) => {
      if (data?.mode) {
        setSlideMode(data.mode);
      }
    });

    // Helper to paint live remote steps crisply (supports both single steps & batched 30ms bursts)
    const paintRemoteStep = (ctx, width, height, step) => {
      if (!step || step.slideIndex !== currentSlideRef.current) return;
      ctx.beginPath();
      if (step.tool === 'eraser') {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.strokeStyle = 'rgba(0,0,0,1)';
        ctx.fillStyle = 'rgba(0,0,0,1)';
        ctx.lineWidth = step.eraserSize || Math.max(28, (step.width || 4) * 6);
      } else {
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = step.color;
        ctx.fillStyle = step.color;
        ctx.lineWidth = step.width;
      }
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalAlpha = step.isHighlighter ? 0.35 : 1.0;

      if (step.isDot && step.to) {
        const r = ctx.lineWidth / 2;
        ctx.arc(step.to.u * width, step.to.v * height, r, 0, 2 * Math.PI);
        ctx.fill();
      } else if (step.from && step.to) {
        ctx.moveTo(step.from.u * width, step.from.v * height);
        ctx.lineTo(step.to.u * width, step.to.v * height);
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1.0;
    };

    // Live continuous drawing stream (single-step legacy + batched low-latency UK <-> Nigeria burst)
    socket.on('stroke_step_received', (step) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      paintRemoteStep(canvas.getContext('2d'), canvas.width, canvas.height, step);
    });

    socket.on('stroke_steps_batch_received', (steps) => {
      if (!Array.isArray(steps) || steps.length === 0) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const width = canvas.width;
      const height = canvas.height;
      for (let i = 0; i < steps.length; i++) {
        paintRemoteStep(ctx, width, height, steps[i]);
      }
    });

    // Instant Smart Stroke Eraser sync: wipes exact strokes on student screen in <50ms with zero smudges
    socket.on('strokes_erased', ({ slideIndex, strokeIds } = {}) => {
      if (!Array.isArray(strokeIds) || strokeIds.length === 0) return;
      const slide = slideIndex || currentSlideRef.current;
      const idSet = new Set(strokeIds.map(String));
      setStrokesBySlide((prev) => {
        const existing = prev[slide] || [];
        const filtered = existing.filter((s) => !s?.id || !idSet.has(String(s.id)));
        if (filtered.length === existing.length) return prev;
        return { ...prev, [slide]: filtered };
      });
    });

    // Roster update
    socket.on('roster_update', (roster) => {
      participantsRef.current = roster || [];
      setParticipants(roster);
    });

    // Slide synchronization (real-time Tutor -> All Students)
    socket.on('slide_updated', (data) => {
      if (data?.slideIndex) {
        setCurrentSlide(data.slideIndex);
      }
      if (data?.totalSlides) {
        setTotalSlides(data.totalSlides);
      }
      if (data?.strokes && data?.slideIndex) {
        setStrokesBySlide(prev => ({ ...prev, [data.slideIndex]: data.strokes }));
      }
    });

    // Stroke synchronization from tutor
    socket.on('stroke_received', (stroke) => {
      setStrokesBySlide(prev => {
        const slide = stroke.slideIndex || 1;
        const existing = prev[slide] || [];
        return { ...prev, [slide]: [...existing, stroke] };
      });
    });

    // Canvas cleared
    socket.on('canvas_cleared', (data) => {
      setStrokesBySlide(prev => ({ ...prev, [data.slideIndex]: [] }));
    });

    // Stroke undone
    socket.on('stroke_undone', (data) => {
      setStrokesBySlide(prev => ({ ...prev, [data.slideIndex]: data.strokes }));
    });

    // Chat message with unread indicator sync
    socket.on('chat_message', (msg) => {
      setMessages(prev => [...prev, msg]);
      setUnreadMessages(count => count + 1);
    });

    // WebRTC Mesh Signaling (fallback ONLY when Daily.co is unavailable)
    socket.on('user_joined', async ({ socketId, user: joinedUser }) => {
      if (dailyActiveRef.current || !socketId || socketId === socket.id) return;
      await initiateWebRTCOffer(socketId, joinedUser);
    });

    // WebRTC Mesh Signaling: Inbound offer (fallback ONLY when Daily.co is unavailable)
    socket.on('webrtc_offer', async ({ senderSocketId, user: senderUser, offer }) => {
      if (dailyActiveRef.current || !senderSocketId || senderSocketId === socket.id) return;
      try {
        let pc = peerConnectionsRef.current.get(senderSocketId);
        if (!pc) {
          pc = createPeerConnection(senderSocketId, senderUser, false);
        }

        // Handle glare or non-stable state safely
        if (pc.signalingState !== 'stable') {
          try {
            await pc.setLocalDescription({ type: 'rollback' });
          } catch (rollbackErr) {
            console.warn('[WebRTC] Rollback error, recreating connection:', rollbackErr);
            try { pc.close(); } catch (e) {}
            peerConnectionsRef.current.delete(senderSocketId);
            pc = createPeerConnection(senderSocketId, senderUser, false);
          }
        }

        // W3C JSEP: setRemoteDescription FIRST so transceivers match offer m-lines cleanly
        await pc.setRemoteDescription(new RTCSessionDescription(offer));

        // Attach local audio & video tracks to matched transceivers BEFORE creating the answer!
        const localAudio = localStreamRef.current?.getAudioTracks()[0] || null;
        const localVideo = localScreenStreamRef.current?.getVideoTracks()[0] || localStreamRef.current?.getVideoTracks()[0] || null;
        for (const transceiver of pc.getTransceivers()) {
          const kind = transceiver.receiver?.track?.kind || transceiver.sender?.track?.kind;
          if (kind === 'audio') {
            try { transceiver.direction = 'sendrecv'; } catch (_) {}
            if (localAudio && transceiver.sender) {
              await transceiver.sender.replaceTrack(localAudio).catch(() => {});
            }
          } else if (kind === 'video') {
            try { transceiver.direction = 'sendrecv'; } catch (_) {}
            if (localVideo && transceiver.sender) {
              await transceiver.sender.replaceTrack(localVideo).catch(() => {});
            }
          }
        }

        // Drain any pending ICE candidates buffered before remote description was set
        const queued = pendingCandidatesRef.current.get(senderSocketId) || [];
        for (const cand of queued) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(cand));
          } catch (e) {
            console.warn('[WebRTC] Drain offer candidate warning:', e);
          }
        }
        pendingCandidatesRef.current.delete(senderSocketId);

        const answer = await pc.createAnswer();
        if (answer.sdp) answer.sdp = formatSDPForOpus(answer.sdp);
        await pc.setLocalDescription(answer);
        socket.emit('webrtc_answer', {
          targetSocketId: senderSocketId,
          user: {
            id: user?.id,
            full_name: user?.full_name,
            role: user?.role,
            avatar_url: user?.avatar_url
          },
          answer: pc.localDescription
        });
      } catch (err) {
        console.warn('[WebRTC] Error replying with answer:', err);
      }
    });

    // WebRTC Mesh Signaling: Inbound answer
    socket.on('webrtc_answer', async ({ senderSocketId, user: senderUser, answer }) => {
      const pc = peerConnectionsRef.current.get(senderSocketId);
      if (senderUser) {
        setRemoteStreams(prev => {
          const existing = prev.get(senderSocketId);
          if (!existing) return prev;
          const next = new Map(prev);
          next.set(senderSocketId, { ...existing, user: senderUser });
          return next;
        });
      }
      if (pc && pc.signalingState === 'have-local-offer') {
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(answer));

          // Drain any pending ICE candidates buffered before answer was set
          const queued = pendingCandidatesRef.current.get(senderSocketId) || [];
          for (const cand of queued) {
            try {
              await pc.addIceCandidate(new RTCIceCandidate(cand));
            } catch (e) {
              console.warn('[WebRTC] Drain answer candidate warning:', e);
            }
          }
          pendingCandidatesRef.current.delete(senderSocketId);
        } catch (err) {
          console.warn('[WebRTC] Error setting remote answer:', err);
        }
      }
    });

    // WebRTC Mesh Signaling: ICE candidate relay with buffering
    socket.on('ice_candidate', async ({ senderSocketId, candidate }) => {
      if (!senderSocketId || !candidate) return;
      const pc = peerConnectionsRef.current.get(senderSocketId);
      if (pc && pc.remoteDescription && pc.remoteDescription.type) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch (err) {
          console.warn('[WebRTC] Error adding ICE candidate:', err);
        }
      } else {
        if (!pendingCandidatesRef.current.has(senderSocketId)) {
          pendingCandidatesRef.current.set(senderSocketId, []);
        }
        pendingCandidatesRef.current.get(senderSocketId).push(candidate);
      }
    });

    // WebRTC Media State Change (Camera on/off, mic mute/unmute)
    socket.on('participant_media_state_changed', ({ socketId, user: senderUser, isVideoActive, isMicActive }) => {
      if (!socketId || socketId === socket.id) return;
      setRemoteStreams(prev => {
        const next = new Map(prev);
        // Never fabricate an empty new MediaStream() — keep stream null until real remote tracks arrive via pc.ontrack!
        const cur = next.get(socketId) || { socketId, user: senderUser, stream: null };
        next.set(socketId, {
          ...cur,
          user: senderUser || cur.user,
          isVideoActive: isVideoActive !== undefined ? isVideoActive : cur.isVideoActive,
          isMicActive: isMicActive !== undefined ? isMicActive : cur.isMicActive
        });
        return next;
      });
      // If running in WebRTC fallback mode and we do not yet have a peer connection to this participant, connect now
      if (!dailyActiveRef.current && !peerConnectionsRef.current.has(socketId) && socket.id < socketId) {
        initiateWebRTCOffer(socketId, senderUser);
      }
    });

    // Live Chat Typing Indicator sync
    socket.on('user_typing', ({ socketId, userId, userName, role, isTyping } = {}) => {
      if (!socketId || socketId === socket.id || (userId && userId === user?.id)) return;
      setTypingUsers((prev) => {
        if (!isTyping) {
          if (!prev[socketId]) return prev;
          const next = { ...prev };
          delete next[socketId];
          return next;
        }
        return {
          ...prev,
          [socketId]: {
            userName: userName || 'Participant',
            role: role || 'student',
            updatedAt: Date.now()
          }
        };
      });
    });

    // Peer disconnected or left room
    socket.on('user_left', ({ socketId }) => {
      if (socketId) {
        setTypingUsers((prev) => {
          if (!prev[socketId]) return prev;
          const next = { ...prev };
          delete next[socketId];
          return next;
        });
        const pc = peerConnectionsRef.current.get(socketId);
        if (pc) {
          try { pc.close(); } catch (e) {}
          peerConnectionsRef.current.delete(socketId);
        }
        const audioEl = peerAudioElementsRef.current.get(socketId);
        if (audioEl) {
          try {
            audioEl.pause();
            audioEl.srcObject = null;
            audioEl.remove();
          } catch (e) {}
          peerAudioElementsRef.current.delete(socketId);
        }
        setRemoteStreams(prev => {
          const next = new Map(prev);
          next.delete(socketId);
          return next;
        });
      }
    });

    // Screen sharing broadcast status
    socket.on('screen_share_status', (data) => {
      if (data?.isSharing) {
        setScreenSharerInfo(data);
        setScreenStageMode('screen');
      } else {
        setScreenSharerInfo(null);
        setScreenStageMode('whiteboard');
      }
    });

    // Hand raise status (Audio chime + Alert toast for tutor)
    socket.on('hand_raise_status', (data) => {
      if (data.user?.id === user?.id) {
        setIsHandRaised(data.isHandRaised);
      }
      if (isTutor && data.user?.id !== user?.id && data.isHandRaised) {
        playHandRaiseChime();
        setHandRaiseAlert({
          socketId: data.socketId,
          studentName: data.user?.full_name || 'A student',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        });
      }
    });

    // Dynamic Class Launch / Conclusion status change
    socket.on('class_status_changed', (data) => {
      if (data.status) {
        setClassDetails(prev => prev ? ({ ...prev, status: data.status }) : prev);
        if (data.status === 'live') {
          setIsSessionActive(true);
          setIsSessionEnded(false);
          if (data.durationMinutes) setTotalDurationMinutes(data.durationMinutes);
          if (data.startedAt) {
            const elapsed = Math.max(0, Math.floor((Date.now() - new Date(data.startedAt).getTime()) / 1000));
            setElapsedSeconds(elapsed);
          }
        } else if (data.status === 'completed') {
          setIsSessionActive(false);
          setIsSessionEnded(true);
          setClassEndedMessage((prev) => prev || 'This live class session has been concluded by the tutor. Returning you to your dashboard.');
        }
      }
    });

    // Class Session Concluded by Instructor or Timer Expiration -> ejects all students & returns everyone to dashboard
    socket.on('class_ended', (data) => {
      setIsSessionActive(false);
      setIsSessionEnded(true);
      setClassEndedMessage(data?.message || 'This live class session has been concluded by the tutor. Returning you to your dashboard.');
    });

    // Remote mute
    socket.on('force_mute', () => {
      setMicActive(false);
      dailySetLocalAudio(false);
      if (localStreamRef.current) {
        localStreamRef.current.getAudioTracks().forEach(t => t.enabled = false);
      }
    });

    // Instant slide/board resync whenever a student or tutor returns to the browser tab
    const handleTabVisibleSync = () => {
      if (document.visibilityState === 'visible' && socket?.connected && normClassId) {
        socket.emit('request_room_sync', { roomId: normClassId });
      }
    };
    document.addEventListener('visibilitychange', handleTabVisibleSync);

    return () => {
      document.removeEventListener('visibilitychange', handleTabVisibleSync);
      socket.off('connect', emitJoinRoom);
      socket.off('room_init_state');
      socket.off('presentation_updated');
      socket.off('classroom_error');
      socket.off('roster_update');
      socket.off('slide_updated');
      socket.off('slide_mode_updated');
      socket.off('stroke_step_received');
      socket.off('stroke_steps_batch_received');
      socket.off('strokes_erased');
      socket.off('stroke_received');
      socket.off('canvas_cleared');
      socket.off('stroke_undone');
      socket.off('chat_message');
      socket.off('user_typing');
      socket.off('user_joined');
      socket.off('webrtc_offer');
      socket.off('webrtc_answer');
      socket.off('ice_candidate');
      socket.off('participant_media_state_changed');
      socket.off('user_left');
      socket.off('screen_share_status');
      socket.off('hand_raise_status');
      socket.off('class_status_changed');
      socket.off('class_ended');
      socket.off('force_mute');
    };
  }, [socket, normClassId, user?.id, isTutor, createPeerConnection, initiateWebRTCOffer, dailySetLocalAudio]);

  // 4. Slide Navigation (Strictly Tutor-driven so Students NEVER drift off the Tutor's live slide)
  const goToSlide = (slideIndex, overrideTotal = null) => {
    if (!isTutor) return;
    const maxSlides = overrideTotal || totalSlides;
    if (slideIndex < 1 || slideIndex > maxSlides) return;
    setCurrentSlide(slideIndex);
    if (socket) {
      socket.emit('slide_change', {
        roomId: normClassId,
        slideIndex,
        totalSlides: maxSlides
      });
    }
  };

  const switchSlideMode = (newMode) => {
    setSlideMode(newMode);
    if (isTutor && socket) {
      socket.emit('slide_mode_change', {
        roomId: normClassId,
        mode: newMode
      });
    }
  };

  const prevSlide = () => {
    if (currentSlide > 1) {
      goToSlide(currentSlide - 1);
    }
  };

  const nextSlide = () => {
    if (currentSlide < totalSlides) {
      goToSlide(currentSlide + 1);
    }
  };

  // 5. Canvas Repainting Engine (Normalized Coordinates UV to Pixels)
  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;

    ctx.clearRect(0, 0, width, height);

    const strokes = strokesBySlide[currentSlide] || [];

    strokes.forEach(stroke => {
      ctx.beginPath();

      if (stroke.tool === 'eraser') {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.strokeStyle = 'rgba(0,0,0,1)';
        ctx.fillStyle = 'rgba(0,0,0,1)';
        const eraseWidth = stroke.eraserSize || Math.max(28, (stroke.width || 4) * 6);
        ctx.lineWidth = eraseWidth;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        if (stroke.points && stroke.points.length === 1) {
          const p = stroke.points[0];
          ctx.beginPath();
          ctx.arc(p.u * width, p.v * height, eraseWidth / 2, 0, 2 * Math.PI);
          ctx.fill();
        } else if (stroke.points && stroke.points.length > 1) {
          ctx.beginPath();
          const first = stroke.points[0];
          ctx.moveTo(first.u * width, first.v * height);
          for (let i = 1; i < stroke.points.length; i++) {
            const pt = stroke.points[i];
            ctx.lineTo(pt.u * width, pt.v * height);
          }
          ctx.stroke();
        }
        ctx.globalCompositeOperation = 'source-over';
        return;
      }

      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = stroke.color;
      ctx.fillStyle = stroke.color;
      ctx.lineWidth = stroke.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (stroke.isHighlighter) {
        ctx.globalAlpha = 0.35;
      } else {
        ctx.globalAlpha = 1.0;
      }

      if (stroke.tool === 'pen' || stroke.tool === 'highlighter') {
        if (stroke.points && stroke.points.length === 1) {
          const p = stroke.points[0];
          ctx.beginPath();
          ctx.arc(p.u * width, p.v * height, (stroke.width || 4) / 2, 0, 2 * Math.PI);
          ctx.fill();
        } else if (stroke.points && stroke.points.length > 1) {
          ctx.beginPath();
          const first = stroke.points[0];
          ctx.moveTo(first.u * width, first.v * height);
          for (let i = 1; i < stroke.points.length; i++) {
            const pt = stroke.points[i];
            ctx.lineTo(pt.u * width, pt.v * height);
          }
          ctx.stroke();
        }
      } else if (stroke.tool === 'rect') {
        const startX = stroke.start.u * width;
        const startY = stroke.start.v * height;
        const endX = stroke.end.u * width;
        const endY = stroke.end.v * height;
        ctx.strokeRect(startX, startY, endX - startX, endY - startY);
      } else if (stroke.tool === 'circle') {
        const startX = stroke.start.u * width;
        const startY = stroke.start.v * height;
        const endX = stroke.end.u * width;
        const endY = stroke.end.v * height;
        const radius = Math.sqrt(Math.pow(endX - startX, 2) + Math.pow(endY - startY, 2));
        ctx.beginPath();
        ctx.arc(startX, startY, radius, 0, 2 * Math.PI);
        ctx.stroke();
      } else if (stroke.tool === 'line') {
        const startX = stroke.start.u * width;
        const startY = stroke.start.v * height;
        const endX = stroke.end.u * width;
        const endY = stroke.end.v * height;
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(endX, endY);
        ctx.stroke();
      } else if (stroke.tool === 'arrow') {
        const startX = stroke.start.u * width;
        const startY = stroke.start.v * height;
        const endX = stroke.end.u * width;
        const endY = stroke.end.v * height;
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(endX, endY);
        ctx.stroke();

        // Arrow head
        const angle = Math.atan2(endY - startY, endX - startX);
        const headLength = 14;
        ctx.beginPath();
        ctx.moveTo(endX, endY);
        ctx.lineTo(endX - headLength * Math.cos(angle - Math.PI / 6), endY - headLength * Math.sin(angle - Math.PI / 6));
        ctx.moveTo(endX, endY);
        ctx.lineTo(endX - headLength * Math.cos(angle + Math.PI / 6), endY - headLength * Math.sin(angle + Math.PI / 6));
        ctx.stroke();
      }
    });

    ctx.globalAlpha = 1.0;
  }, [strokesBySlide, currentSlide]);

  useEffect(() => {
    redrawCanvas();
  }, [redrawCanvas]);

  // Adjust canvas resolution dynamically to match stage container using ResizeObserver
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !canvas.parentElement) return;

    const updateResolution = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width));
      const h = Math.max(1, Math.round(rect.height));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        redrawCanvas();
      }
    };

    updateResolution();

    let ro = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => {
        updateResolution();
      });
      ro.observe(canvas.parentElement);
    }

    window.addEventListener('resize', updateResolution);
    return () => {
      if (ro) ro.disconnect();
      window.removeEventListener('resize', updateResolution);
    };
  }, [redrawCanvas]);

  // Full Screen Presentation Mode Controls
  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      const el = stageContainerRef.current;
      if (el?.requestFullscreen) {
        el.requestFullscreen().catch(() => {
          setIsFullscreen(prev => !prev);
        });
      } else {
        setIsFullscreen(prev => !prev);
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      }
    }
  }, []);

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
      setTimeout(() => {
        const canvas = canvasRef.current;
        if (canvas && canvas.parentElement) {
          canvas.width = canvas.parentElement.clientWidth;
          canvas.height = canvas.parentElement.clientHeight;
          redrawCanvas();
        }
      }, 100);
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, [redrawCanvas]);

  // Keyboard navigation: F for fullscreen, Left/Right arrow for slides, Up/Down arrow to shift slide
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        toggleFullscreen();
      } else if (isTutor && (e.key === 'ArrowRight' || e.key === 'PageDown')) {
        if (currentSlide < totalSlides) goToSlide(currentSlide + 1);
      } else if (isTutor && (e.key === 'ArrowLeft' || e.key === 'PageUp')) {
        if (currentSlide > 1) goToSlide(currentSlide - 1);
      } else if (e.key === 'ArrowDown') {
        if (slideScrollRef.current) {
          e.preventDefault();
          slideScrollRef.current.scrollBy({ top: 100, behavior: 'smooth' });
        }
      } else if (e.key === 'ArrowUp') {
        if (slideScrollRef.current) {
          e.preventDefault();
          slideScrollRef.current.scrollBy({ top: -100, behavior: 'smooth' });
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentSlide, totalSlides, toggleFullscreen, isTutor]);

  // Reset slide scroll position on slide change
  useEffect(() => {
    if (slideScrollRef.current) {
      slideScrollRef.current.scrollTop = 0;
    }
  }, [currentSlide]);

  // Forward wheel scrolling from annotation canvas overlay to slide container
  const handleCanvasWheel = (e) => {
    if (slideScrollRef.current) {
      slideScrollRef.current.scrollTop += e.deltaY;
    }
  };

  // 6. Drawing & High-Speed Eraser Handlers (Normalized Coordinates with Pointer Events + 28ms Batched Sync)
  const flushDrawStepsBatch = useCallback(() => {
    if (stepBatchTimerRef.current) {
      clearTimeout(stepBatchTimerRef.current);
      stepBatchTimerRef.current = null;
    }
    if (!socket || stepBatchBufferRef.current.length === 0) return;
    const batch = stepBatchBufferRef.current.splice(0, stepBatchBufferRef.current.length);
    socket.emit('draw_steps_batch', {
      roomId: normClassId,
      steps: batch
    });
  }, [socket, normClassId]);

  const queueDrawStep = useCallback((step) => {
    if (!socket) return;
    stepBatchBufferRef.current.push(step);
    if (stepBatchBufferRef.current.length >= 16) {
      flushDrawStepsBatch();
      return;
    }
    if (!stepBatchTimerRef.current) {
      stepBatchTimerRef.current = setTimeout(flushDrawStepsBatch, 28);
    }
  }, [socket, flushDrawStepsBatch]);

  const flushErasedStrokeIds = useCallback(() => {
    if (eraseBatchTimerRef.current) {
      clearTimeout(eraseBatchTimerRef.current);
      eraseBatchTimerRef.current = null;
    }
    if (!socket || pendingEraseIdsRef.current.size === 0) return;
    const ids = Array.from(pendingEraseIdsRef.current);
    pendingEraseIdsRef.current.clear();
    socket.emit('erase_strokes', {
      roomId: normClassId,
      slideIndex: currentSlideRef.current,
      strokeIds: ids
    });
  }, [socket, normClassId]);

  const wipeStrokesAtPoint = useCallback((u, v, prevCoords = null) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const width = canvas.width;
    const height = canvas.height;
    const slide = currentSlideRef.current;
    const existing = strokesBySlideRef.current[slide] || [];
    if (existing.length === 0) return;

    // Sample interpolated points along fast swipes so thin strokes are NEVER skipped
    const samplePoints = [{ u, v }];
    if (prevCoords) {
      const distPx = Math.hypot((u - prevCoords.u) * width, (v - prevCoords.v) * height);
      const steps = Math.min(12, Math.floor(distPx / Math.max(8, eraserSize * 0.35)));
      for (let i = 1; i <= steps; i++) {
        const t = i / (steps + 1);
        samplePoints.push({
          u: prevCoords.u + (u - prevCoords.u) * t,
          v: prevCoords.v + (v - prevCoords.v) * t
        });
      }
    }

    const hitRadiusPx = Math.max(14, eraserSize / 2);
    const hitIds = [];
    const remaining = [];

    for (let idx = 0; idx < existing.length; idx++) {
      const stroke = existing[idx];
      let hit = false;
      for (let p = 0; p < samplePoints.length; p++) {
        if (doesPointHitStroke(samplePoints[p].u, samplePoints[p].v, stroke, width, height, hitRadiusPx)) {
          hit = true;
          break;
        }
      }
      if (hit) {
        if (stroke.id) hitIds.push(stroke.id);
      } else {
        remaining.push(stroke);
      }
    }

    if (remaining.length !== existing.length) {
      const nextMap = { ...strokesBySlideRef.current, [slide]: remaining };
      strokesBySlideRef.current = nextMap;
      setStrokesBySlide(nextMap);

      if (hitIds.length > 0 && socket) {
        hitIds.forEach((id) => pendingEraseIdsRef.current.add(id));
        if (!eraseBatchTimerRef.current) {
          eraseBatchTimerRef.current = setTimeout(flushErasedStrokeIds, 24);
        }
      }
    }
  }, [eraserSize, socket, flushErasedStrokeIds]);

  const getCanvasCoords = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return { u: 0, v: 0, x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return { u: 0, v: 0, x: 0, y: 0 };
    const clientX = e.clientX !== undefined ? e.clientX : (e.touches && e.touches[0] ? e.touches[0].clientX : 0);
    const clientY = e.clientY !== undefined ? e.clientY : (e.touches && e.touches[0] ? e.touches[0].clientY : 0);
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    return {
      u: Math.max(0, Math.min(1, x / rect.width)),
      v: Math.max(0, Math.min(1, y / rect.height)),
      x,
      y
    };
  };

  const handlePointerDown = (e) => {
    // Only tutor or authorized participant can draw
    if (!isTutor) return;
    if (e.pointerId && e.target && e.target.setPointerCapture) {
      try { e.target.setPointerCapture(e.pointerId); } catch (err) {}
    }
    isDrawingRef.current = true;
    const coords = getCanvasCoords(e);
    currentPathRef.current = [{ u: coords.u, v: coords.v }];

    if (currentTool === 'eraser') {
      setEraserCursor({ x: coords.x, y: coords.y, visible: true });

      // Smart Instant Stroke Eraser: wipes whole touched strokes cleanly with zero smudges!
      if (eraserMode === 'stroke') {
        wipeStrokesAtPoint(coords.u, coords.v);
        flushErasedStrokeIds();
        return;
      }

      // Broad Pixel Brush Eraser: erase immediately on single tap as well as drag
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        ctx.beginPath();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.fillStyle = 'rgba(0,0,0,1)';
        ctx.arc(coords.u * canvas.width, coords.v * canvas.height, eraserSize / 2, 0, 2 * Math.PI);
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      }
      queueDrawStep({
        tool: 'eraser',
        eraserSize,
        width: strokeWidth,
        isDot: true,
        to: { u: coords.u, v: coords.v },
        slideIndex: currentSlide
      });
      return;
    }

    if (currentTool === 'pen' || currentTool === 'highlighter') {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        ctx.beginPath();
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = strokeColor;
        ctx.globalAlpha = currentTool === 'highlighter' ? 0.35 : 1.0;
        ctx.arc(coords.u * canvas.width, coords.v * canvas.height, strokeWidth / 2, 0, 2 * Math.PI);
        ctx.fill();
        ctx.globalAlpha = 1.0;
      }
      queueDrawStep({
        tool: currentTool,
        color: strokeColor,
        width: strokeWidth,
        isHighlighter: currentTool === 'highlighter',
        isDot: true,
        to: { u: coords.u, v: coords.v },
        slideIndex: currentSlide
      });
    }
  };

  const handlePointerMove = (e) => {
    if (!isTutor) return;
    const coords = getCanvasCoords(e);

    // Always track visible circular eraser ring while hovering over the board
    if (currentTool === 'eraser') {
      setEraserCursor({ x: coords.x, y: coords.y, visible: true });
    }

    if (!isDrawingRef.current) return;

    const prevPts = currentPathRef.current;
    const prev = prevPts.length > 0 ? prevPts[prevPts.length - 1] : null;
    currentPathRef.current.push({ u: coords.u, v: coords.v });

    // Smart Instant Stroke Eraser mode
    if (currentTool === 'eraser' && eraserMode === 'stroke') {
      wipeStrokesAtPoint(coords.u, coords.v, prev);
      return;
    }

    // Live preview on local canvas for smooth 60fps feedback
    const canvas = canvasRef.current;
    if (canvas && prev) {
      const ctx = canvas.getContext('2d');
      const width = canvas.width;
      const height = canvas.height;
      ctx.beginPath();
      if (currentTool === 'eraser') {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.strokeStyle = 'rgba(0,0,0,1)';
        ctx.lineWidth = eraserSize;
      } else {
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = strokeWidth;
      }
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalAlpha = currentTool === 'highlighter' ? 0.35 : 1.0;
      ctx.moveTo(prev.u * width, prev.v * height);
      ctx.lineTo(coords.u * width, coords.v * height);
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1.0;
    }

    // Stream batched steps (every 28ms instead of 120 raw packets/sec -> zero UK <-> Nigeria queue lag!)
    if (prev && (currentTool === 'pen' || currentTool === 'highlighter' || currentTool === 'eraser')) {
      queueDrawStep({
        tool: currentTool,
        color: strokeColor,
        width: strokeWidth,
        eraserSize: currentTool === 'eraser' ? eraserSize : undefined,
        isHighlighter: currentTool === 'highlighter',
        from: prev,
        to: { u: coords.u, v: coords.v },
        slideIndex: currentSlide
      });
    }
  };

  const handlePointerLeave = () => {
    if (eraserCursor.visible) {
      setEraserCursor((prev) => ({ ...prev, visible: false }));
    }
  };

  const handlePointerUp = (e) => {
    if (!isDrawingRef.current || !isTutor) return;
    isDrawingRef.current = false;
    if (e && e.pointerId && e.target && e.target.releasePointerCapture) {
      try { e.target.releasePointerCapture(e.pointerId); } catch (err) {}
    }

    // Flush any remaining batched real-time draw/erase packets immediately
    flushDrawStepsBatch();
    flushErasedStrokeIds();

    // Smart Stroke Eraser already deleted strokes cleanly and synced via erase_strokes
    if (currentTool === 'eraser' && eraserMode === 'stroke') {
      currentPathRef.current = [];
      return;
    }

    const pts = currentPathRef.current;
    if (pts.length === 0) return;

    let strokeObj = null;

    if (currentTool === 'pen' || currentTool === 'highlighter' || currentTool === 'eraser') {
      strokeObj = {
        id: createStrokeId(),
        tool: currentTool,
        color: strokeColor,
        width: strokeWidth,
        eraserSize: currentTool === 'eraser' ? eraserSize : undefined,
        isHighlighter: currentTool === 'highlighter',
        points: pts,
        slideIndex: currentSlide
      };
    } else if (['rect', 'circle', 'line', 'arrow'].includes(currentTool)) {
      strokeObj = {
        id: createStrokeId(),
        tool: currentTool,
        color: strokeColor,
        width: strokeWidth,
        start: pts[0],
        end: pts[pts.length - 1],
        slideIndex: currentSlide
      };
    }

    if (strokeObj) {
      setStrokesBySlide(prev => {
        const next = {
          ...prev,
          [currentSlide]: [...(prev[currentSlide] || []), strokeObj]
        };
        strokesBySlideRef.current = next;
        return next;
      });

      // Broadcast finalized stroke to room
      if (socket) {
        socket.emit('draw_stroke', {
          roomId: normClassId,
          stroke: strokeObj
        });
      }
    }

    currentPathRef.current = [];
    redrawCanvas();
  };

  const clearCanvas = () => {
    if (!isTutor) return;
    setStrokesBySlide(prev => ({ ...prev, [currentSlide]: [] }));
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    if (socket) {
      socket.emit('clear_canvas', { roomId: normClassId, slideIndex: currentSlide });
    }
  };

  const undoStroke = () => {
    if (!isTutor) return;
    if (socket) {
      socket.emit('undo_stroke', { roomId: normClassId, slideIndex: currentSlide });
    }
    setStrokesBySlide(prev => {
      const existing = prev[currentSlide] || [];
      return { ...prev, [currentSlide]: existing.slice(0, -1) };
    });
  };

  // 7. Toggle Mic & Camera (with Daily.co primary & WebRTC fallback)
  const toggleMic = async () => {
    if (!isDailyActive && (dailyStatus === 'checking' || dailyStatus === 'connecting')) {
      showToast('Connecting classroom audio & video — please wait a moment...', 'info');
      return;
    }

    if (isDailyActive) {
      const next = !micActive;
      setMicActive(next);
      dailySetLocalAudio(next);
      if (socket) {
        socket.emit('media_state_change', {
          roomId: normClassId,
          isVideoActive: videoActive,
          isMicActive: next
        });
      }
      return;
    }

    if (localStreamRef.current && localStreamRef.current.getAudioTracks().length > 0) {
      const track = localStreamRef.current.getAudioTracks()[0];
      if (track.readyState === 'live') {
        track.enabled = !track.enabled;
        setMicActive(track.enabled);
        updatePeerConnectionsWithStream(localStreamRef.current);
        if (socket) {
          socket.emit('media_state_change', {
            roomId: normClassId,
            isVideoActive: videoActive,
            isMicActive: track.enabled
          });
        }
        return;
      }
    }
    // Re-acquire audio on explicit user click
    await acquireMedia(false, true);
  };

  const toggleVideo = async () => {
    if (!isDailyActive && (dailyStatus === 'checking' || dailyStatus === 'connecting')) {
      showToast('Connecting classroom audio & video — please wait a moment...', 'info');
      return;
    }

    if (isDailyActive) {
      const next = !videoActive;
      setVideoActive(next);
      dailySetLocalVideo(next);
      if (socket) {
        socket.emit('media_state_change', {
          roomId: normClassId,
          isVideoActive: next,
          isMicActive: micActive
        });
      }
      return;
    }

    if (localStreamRef.current && localStreamRef.current.getVideoTracks().length > 0) {
      const track = localStreamRef.current.getVideoTracks()[0];
      if (track.readyState === 'live') {
        track.enabled = !track.enabled;
        setVideoActive(track.enabled);
        updatePeerConnectionsWithStream(localStreamRef.current);
        if (socket) {
          socket.emit('media_state_change', {
            roomId: normClassId,
            isVideoActive: track.enabled,
            isMicActive: micActive
          });
        }
        return;
      }
    }
    // Re-acquire user-facing video on explicit user click with loading feedback
    try {
      setIsCameraStarting(true);
      await acquireMedia(true, false);
    } finally {
      setIsCameraStarting(false);
    }
  };

  // 8. Screen Sharing Broadcast Engine (Daily.co + WebRTC fallback)
  const stopScreenSharing = useCallback(() => {
    if (isDailyActive) {
      dailyStopScreenShare();
      setIsScreenSharing(false);
      setScreenStageMode('whiteboard');
      if (socket) {
        socket.emit('screen_share_status', { roomId: normClassId, isSharing: false });
      }
      return;
    }

    if (localScreenStreamRef.current) {
      localScreenStreamRef.current.getTracks().forEach(t => t.stop());
      localScreenStreamRef.current = null;
    }
    if (screenMixAudioCtxRef.current) {
      try { screenMixAudioCtxRef.current.close(); } catch (_) {}
      screenMixAudioCtxRef.current = null;
    }
    setIsScreenSharing(false);
    setScreenStageMode('whiteboard');

    // Restore user webcam track & mic track to all peer connections
    const camTrack = localStreamRef.current?.getVideoTracks().find(t => t.readyState === 'live') || null;
    const micTrack = localStreamRef.current?.getAudioTracks().find(t => t.readyState === 'live') || null;
    peerConnectionsRef.current.forEach((pc) => {
      try {
        const transceivers = pc.getTransceivers ? pc.getTransceivers() : [];
        const videoTransceiver = transceivers.find(t => 
          (t.sender?.track && t.sender.track.kind === 'video') || 
          (t.receiver?.track && t.receiver.track.kind === 'video')
        ) || transceivers[1];
        if (videoTransceiver && videoTransceiver.sender) {
          videoTransceiver.sender.replaceTrack(camTrack).catch(() => {});
        }
        const audioTransceiver = transceivers.find(t => 
          (t.sender?.track && t.sender.track.kind === 'audio') || 
          (t.receiver?.track && t.receiver.track.kind === 'audio')
        ) || transceivers[0];
        if (audioTransceiver && audioTransceiver.sender && micTrack) {
          audioTransceiver.sender.replaceTrack(micTrack).catch(() => {});
        }
      } catch (e) {
        console.warn('[ScreenShare] Error restoring camera/mic track:', e);
      }
    });

    if (socket) {
      socket.emit('screen_share_status', { roomId: normClassId, isSharing: false });
    }
  }, [socket, normClassId, isDailyActive, dailyStopScreenShare]);

  const toggleScreenShare = async () => {
    if (isDailyActive) {
      if (!isScreenSharing) {
        showToast("Select 'Entire Screen' or a window to share with students via Daily.co.", 'info');
        dailyStartScreenShare();
        setIsScreenSharing(true);
        setScreenStageMode('screen');
        if (socket) {
          socket.emit('screen_share_status', { roomId: normClassId, isSharing: true });
        }
      } else {
        stopScreenSharing();
      }
      return;
    }

    if (!isScreenSharing) {
      try {
        // Guide tutor to select Entire Screen so switching between tabs, apps, Word, PPT and PDFs is captured
        showToast("Select 'Entire Screen' in the browser prompt to share PowerPoint, Word, PDFs, or other tabs with students.", 'info');

        let stream;
        try {
          stream = await navigator.mediaDevices.getDisplayMedia({
            video: {
              cursor: 'always',
              displaySurface: 'monitor'
            },
            audio: true,
            selfBrowserSurface: 'exclude',
            surfaceSwitching: 'include',
            systemAudio: 'include',
            preferCurrentTab: false
          });
        } catch (specErr) {
          // Standard fallback
          stream = await navigator.mediaDevices.getDisplayMedia({
            video: true,
            audio: true
          });
        }

        localScreenStreamRef.current = stream;
        setIsScreenSharing(true);
        setScreenStageMode('screen');

        if (screenVideoRef.current) {
          screenVideoRef.current.srcObject = stream;
          screenVideoRef.current.play().catch(() => {});
        }

        // Replace video sender on all peer connections with the screen share track
        const screenTrack = stream.getVideoTracks()[0];
        peerConnectionsRef.current.forEach((pc) => {
          try {
            const transceivers = pc.getTransceivers ? pc.getTransceivers() : [];
            const videoTransceiver = transceivers.find(t => 
              (t.sender?.track && t.sender.track.kind === 'video') || 
              (t.receiver?.track && t.receiver.track.kind === 'video')
            ) || transceivers[1];
            if (videoTransceiver && videoTransceiver.sender && screenTrack) {
              videoTransceiver.sender.replaceTrack(screenTrack).catch(() => {});
            }
          } catch (e) {
            console.warn('[ScreenShare] Error routing screen track:', e);
          }
        });

        // Mix presentation system audio with microphone if screen audio is present
        const screenAudioTrack = stream.getAudioTracks()[0];
        const micTrack = localStreamRef.current?.getAudioTracks()[0];
        if (screenAudioTrack && micTrack) {
          try {
            if (screenMixAudioCtxRef.current) {
              try { screenMixAudioCtxRef.current.close(); } catch (_) {}
            }
            const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            screenMixAudioCtxRef.current = audioCtx;
            const micSource = audioCtx.createMediaStreamSource(new MediaStream([micTrack]));
            const screenSource = audioCtx.createMediaStreamSource(new MediaStream([screenAudioTrack]));
            const dest = audioCtx.createMediaStreamDestination();
            micSource.connect(dest);
            screenSource.connect(dest);
            const mixedAudio = dest.stream.getAudioTracks()[0];
            peerConnectionsRef.current.forEach(pc => {
              const transceivers = pc.getTransceivers ? pc.getTransceivers() : [];
              const audioTransceiver = transceivers[0];
              if (audioTransceiver?.sender) {
                audioTransceiver.sender.replaceTrack(mixedAudio).catch(() => {});
              }
            });
          } catch (mixErr) {
            console.warn('[ScreenShare] Audio mix fallback:', mixErr);
          }
        }

        if (socket) {
          socket.emit('screen_share_status', { roomId: normClassId, isSharing: true });
        }

        screenTrack.onended = () => {
          stopScreenSharing();
        };
      } catch (err) {
        console.warn('Screen share canceled or denied:', err);
        setIsScreenSharing(false);
      }
    } else {
      stopScreenSharing();
    }
  };

  // 9. Class Recording Engine
  const startRecording = () => {
    try {
      setIsRecording(true);
      setRecordingSeconds(0);
      recordedChunksRef.current = [];

      // Create stream from stage canvas
      const canvas = canvasRef.current;
      if (canvas) {
        const stream = canvas.captureStream(30);
        if (localStream && localStream.getAudioTracks().length > 0) {
          stream.addTrack(localStream.getAudioTracks()[0]);
        }

        const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) recordedChunksRef.current.push(e.data);
        };
        recorder.start(1000);
        mediaRecorderRef.current = recorder;
      }
    } catch (err) {
      console.warn('MediaRecorder error:', err);
    }
  };

  const stopRecording = async () => {
    setIsRecording(false);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
      setTimeout(async () => {
        const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        
        // Upload real recorded video file to backend (no dummy placeholder URL!)
        try {
          const recFilename = `lecture-recording-${Date.now()}.webm`;
          const fd = new FormData();
          fd.append('file', new File([blob], recFilename, { type: 'video/webm' }));
          const upRes = await api.post('/upload', fd, { timeout: 120000 });
          if (upRes.data?.success && upRes.data?.url) {
            await api.post('/materials/recordings', {
              class_id: classDetails?.id || classId,
              title: `${classDetails?.title || 'Lecture Session'} - Live Recording`,
              recording_url: upRes.data.url,
              duration_seconds: recordingSeconds || 60,
              file_size: blob.size || 0
            });
            showToast('Live lecture recording uploaded and saved to Recordings library.', 'success');
          }
        } catch (err) {
          console.error('Failed to upload/register recording', err);
        }

        // Offer instant file download
        const a = document.createElement('a');
        a.href = url;
        a.download = `lecture-recording-${Date.now()}.webm`;
        a.click();
      }, 500);
    }
  };

  useEffect(() => {
    let interval = null;
    if (isRecording) {
      interval = setInterval(() => setRecordingSeconds(s => s + 1), 1000);
    }
    return () => clearInterval(interval);
  }, [isRecording]);

  // 9b. Tutor Launch Live Class Action
  const handleLaunchClass = async () => {
    try {
      setLaunchingClass(true);
      await api.post(`/classes/${classDetails?.id || classId}/start`);
      setClassDetails(prev => ({ ...prev, status: 'live' }));
      setIsSessionActive(true);
      setIsSessionEnded(false);
      setElapsedSeconds(0);
      if (socket) {
        socket.emit('launch_class', { 
          roomId: normClassId,
          durationMinutes: totalDurationMinutes 
        });
      }
    } catch (err) {
      console.warn('Failed to start class via API, activating locally:', err);
      setClassDetails(prev => ({ ...prev, status: 'live' }));
      setIsSessionActive(true);
      setIsSessionEnded(false);
      setElapsedSeconds(0);
      if (socket) {
        socket.emit('launch_class', { 
          roomId: normClassId,
          durationMinutes: totalDurationMinutes 
        });
      }
    } finally {
      setLaunchingClass(false);
    }
  };

  // 9c. Tutor Conclude / End Live Class Session For All
  const handleEndClassForAll = async () => {
    if (!window.confirm('Are you sure you want to conclude this live class session for all students? The class will be marked completed.')) {
      return;
    }
    try {
      setIsSessionActive(false);
      setIsSessionEnded(true);
      if (socket) {
        socket.emit('end_class', { roomId: normClassId });
      }
      await api.post(`/classes/${classDetails?.id || classId}/end`);
    } catch (err) {
      console.warn('Failed to conclude class via API:', err);
    } finally {
      handleLeaveClass();
    }
  };

  // 10. Hand Raise & Chat
  const toggleHandRaise = () => {
    if (socket) {
      socket.emit('toggle_hand_raise', { roomId: normClassId });
    }
    setIsHandRaised(!isHandRaised);
  };

  const stopTypingIndicator = useCallback(() => {
    if (typingStopTimerRef.current) {
      clearTimeout(typingStopTimerRef.current);
      typingStopTimerRef.current = null;
    }
    if (isLocallyTypingRef.current && socket) {
      isLocallyTypingRef.current = false;
      socket.emit('typing_stop', { roomId: normClassId });
    }
  }, [socket, normClassId]);

  const handleChatInputChange = (e) => {
    const val = e.target.value;
    setChatInput(val);
    if (!socket) return;

    if (!val.trim()) {
      stopTypingIndicator();
      return;
    }

    const now = Date.now();
    if (!isLocallyTypingRef.current || now - lastTypingEmitRef.current > 1500) {
      isLocallyTypingRef.current = true;
      lastTypingEmitRef.current = now;
      socket.emit('typing_start', { roomId: normClassId });
    }

    if (typingStopTimerRef.current) clearTimeout(typingStopTimerRef.current);
    typingStopTimerRef.current = setTimeout(() => {
      stopTypingIndicator();
    }, 2200);
  };

  const sendChatMessage = (e) => {
    e.preventDefault();
    if (!chatInput.trim() || !socket) return;
    stopTypingIndicator();
    socket.emit('chat_message', {
      roomId: normClassId,
      message: chatInput.trim()
    });
    setChatInput('');
  };

  // 11. Custom Slide Presentation Handlers (Exact-Design PowerPoint / PDF / Image Renderer)
  const handleSlideUpload = async (e) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    try {
      setUploadingSlide(true);
      const fd = new FormData();
      if (files.length === 1) {
        fd.append('file', files[0]);
      } else {
        Array.from(files).forEach(f => fd.append('files', f));
      }

      // Let axios interceptor strip JSON Content-Type so browser sets exact multipart boundary;
      // 120s timeout gives LibreOffice + Poppler plenty of time to render large PowerPoint decks at 150 DPI
      const res = await api.post('/upload', fd, {
        timeout: 120000
      });

      if (res.data?.success) {
        const slides = res.data.slides || [{ slideIndex: 1, type: 'file', url: res.data.url, title: 'Uploaded Presentation' }];
        const total = res.data.totalSlides || (slides && slides.length > 0 ? slides.length : 1);

        setCustomSlides(slides);
        setCurrentSlide(1);
        setTotalSlides(total);
        setStrokesBySlide({});
        setSlideMode('presentation');
        setScreenStageMode('whiteboard');

        showToast(
          res.data.message || `Uploaded ${total} slide${total === 1 ? '' : 's'} with exact visual design`,
          'success'
        );

        if (socket) {
          socket.emit('slide_mode_change', { roomId: normClassId, mode: 'presentation' });
          socket.emit('update_presentation', {
            roomId: normClassId,
            presentationUrl: res.data.url,
            slides: slides,
            totalSlides: total
          });
        }
      } else {
        showError('Slide Upload Failed', res.data?.message || 'Unable to process the selected presentation file.');
      }
    } catch (err) {
      const msg = err.code === 'ECONNABORTED'
        ? 'The presentation took too long to convert. Please try a smaller file or export it as PDF.'
        : (err.response?.data?.message || err.message || 'Unknown upload error.');
      showError('Slide Upload Failed', msg);
    } finally {
      setUploadingSlide(false);
      if (slideFileInputRef.current) slideFileInputRef.current.value = '';
    }
  };

  const handleAddWhiteboardSlide = () => {
    if (!isTutor) return;
    const newSlideIndex = totalSlides + 1;
    const newSlide = {
      slideIndex: newSlideIndex,
      type: 'whiteboard',
      title: `Digital Whiteboard (Derivation ${newSlideIndex})`,
      category: 'Tutor Whiteboard Note',
      contentBlocks: []
    };
    const updated = customSlides.length > 0 ? [...customSlides, newSlide] : [
      ...Array.from({ length: totalSlides }, (_, i) => ({ slideIndex: i + 1, title: `Syllabus Slide ${i + 1}`, type: 'standard' })),
      newSlide
    ];
    setCustomSlides(updated);
    setTotalSlides(newSlideIndex);
    setCurrentSlide(newSlideIndex);
    if (socket) {
      socket.emit('update_presentation', {
        roomId: normClassId,
        presentationUrl: null,
        slides: updated,
        totalSlides: newSlideIndex,
        currentSlide: newSlideIndex,
        preserveStrokes: true
      });
    }
  };

  const handleResetSlides = () => {
    setCustomSlides([]);
    setCurrentSlide(1);
    setTotalSlides(6);
    setStrokesBySlide({});
    if (socket) {
      socket.emit('update_presentation', {
        roomId: normClassId,
        presentationUrl: null,
        slides: [],
        totalSlides: 6
      });
    }
  };

  // 12. Slide Contents for Presentation Engine
  const renderSlideContent = () => {
    if (customSlides.length > 0) {
      const activeSlide = customSlides[currentSlide - 1] || customSlides[0];

      // 0. Microsoft Office Online Exact-Design Embed Fallback (for .pptx/.ppt when LibreOffice isn't available)
      if (activeSlide?.type === 'office-embed' && activeSlide.url) {
        const publicFileUrl = resolveAbsoluteBackendUrl(activeSlide.url);
        const officeViewerSrc = `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(publicFileUrl)}`;
        return (
          <div className="w-full h-full flex items-center justify-center bg-slate-950 overflow-hidden select-none">
            <iframe
              src={officeViewerSrc}
              title={activeSlide.title || 'PowerPoint Presentation'}
              className="w-full h-full border-0 bg-white"
              allowFullScreen
            />
          </div>
        );
      }

      // 1. Direct PDF Slide Check
      const isPdf = typeof activeSlide === 'string'
        ? activeSlide.toLowerCase().endsWith('.pdf')
        : activeSlide?.type === 'pdf' || (activeSlide?.url && activeSlide.url.toLowerCase().endsWith('.pdf'));

      if (isPdf) {
        const rawPdfUrl = typeof activeSlide === 'string' ? activeSlide : (activeSlide.url || activeSlide.rawUrl);
        const pdfUrl = resolveAbsoluteBackendUrl(rawPdfUrl);
        const pageUrl = pdfUrl.includes('#page=') ? pdfUrl : `${pdfUrl}#page=${currentSlide}&view=FitH&toolbar=0&navpanes=0`;
        return (
          <div className="w-full h-full flex items-center justify-center bg-slate-950 overflow-hidden select-none">
            <iframe
              key={pageUrl}
              src={pageUrl}
              title={`Slide Page ${currentSlide}`}
              className="w-full h-full border-0"
            />
          </div>
        );
      }

      // 2. Direct / Rendered Exact-Design Slide Image Check (150 DPI LibreOffice + Poppler PNGs or uploaded images)
      const isImage = typeof activeSlide === 'string'
        ? /\.(png|jpe?g|webp|gif)$/i.test(activeSlide.split('?')[0])
        : activeSlide?.type === 'image' || (activeSlide?.url && /\.(png|jpe?g|webp|gif)$/i.test(activeSlide.url.split('?')[0]));

      if (isImage) {
        const rawImgUrl = typeof activeSlide === 'string' ? activeSlide : activeSlide.url;
        const imgUrl = resolveAbsoluteBackendUrl(rawImgUrl);
        return (
          <div className="w-full h-full flex items-center justify-center bg-slate-950 p-1 sm:p-2 overflow-hidden select-none">
            <img
              key={imgUrl}
              src={imgUrl}
              alt={activeSlide?.title || `Slide ${currentSlide}`}
              draggable={false}
              className="max-w-full max-h-full w-auto h-auto object-contain pointer-events-none rounded-lg shadow-2xl border border-slate-800/80 bg-white"
            />
          </div>
        );
      }

      // 3. Pure Whiteboard Slide Check
      if (activeSlide?.type === 'whiteboard') {
        return (
          <div className="w-full h-full flex flex-col justify-between p-6 bg-slate-900 text-white select-none relative">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="px-3 py-1 rounded-full bg-brand-500/20 text-brand-300 text-xs font-bold uppercase tracking-wider border border-brand-500/30">
                Digital Whiteboard Canvas
              </span>
              <span className="text-xs font-mono text-slate-400">Slide {currentSlide} of {totalSlides}</span>
            </div>
            <div className="my-auto text-center border-2 border-dashed border-slate-800 rounded-3xl p-8 max-w-lg mx-auto w-full">
              <PenTool className="w-10 h-10 text-brand-400/50 mx-auto mb-3" />
              <h3 className="text-sm font-bold text-slate-200">Interactive Derivation & Annotation Zone</h3>
              <p className="text-xs text-slate-400 mt-1">Use pen, shapes, or highlighter tools from the top toolbar to sketch notes.</p>
            </div>
            <div className="text-[11px] text-slate-500 border-t border-slate-800 pt-2 flex items-center justify-between">
              <span>Beacon Bridge Academics Live Classroom</span>
              <span>All student cursors & strokes synchronized</span>
            </div>
          </div>
        );
      }

      // 4. Structured Academic Presentation Slide (From PPTX) with Original Slide Colors
      if (typeof activeSlide === 'object' && (activeSlide.title || activeSlide.rawLines)) {
        const isDark = activeSlide.isDark ?? true;
        const slideBg = activeSlide.bgColor || (isDark ? '#0B1A12' : '#F6F8F5');
        const slideTextColor = activeSlide.textColor || (isDark ? '#FFFFFF' : '#15201A');
        const primaryAccent = activeSlide.accentColor || (isDark ? '#38BDF8' : '#046A38');
        const secondaryAccent = activeSlide.secondaryAccent || (isDark ? '#34D399' : '#FF7A1A');

        const blocks = activeSlide.contentBlocks || [];
        const isPercentageList = blocks.some(b => /^\d+%$/.test(b.header?.trim() || ''));
        const narrativeBlocks = blocks.filter(b => (!b.header || b.header.trim() === '') && b.body && b.body.trim().length > 0);
        const cardBlocks = blocks.filter(b => b.header && b.header.trim().length > 0);

        return (
          <div
            style={{ backgroundColor: slideBg, color: slideTextColor }}
            className={`w-full h-full flex flex-col justify-between p-3 sm:p-5 md:p-6 select-text transition-colors relative ${
              isDark ? 'text-white' : 'text-slate-900'
            }`}
          >
            {/* Top Category Badge & Page Counter & Shift Controls */}
            <div
              style={{ borderColor: isDark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.1)' }}
              className="flex items-center justify-between border-b pb-2 shrink-0 select-none"
            >
              <div className="flex items-center space-x-2">
                <span
                  style={{
                    backgroundColor: `${primaryAccent}22`,
                    color: primaryAccent,
                    borderColor: `${primaryAccent}44`
                  }}
                  className="px-2.5 py-0.5 rounded-full text-[10px] sm:text-xs font-extrabold uppercase tracking-wider border shadow-sm"
                >
                  {activeSlide.category || `Slide ${currentSlide}`}
                </span>
                {activeSlide.footerText && (
                  <span
                    style={{ color: isDark ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.45)' }}
                    className="text-[10px] font-mono hidden md:inline truncate max-w-xs"
                  >
                    {activeSlide.footerText}
                  </span>
                )}
              </div>

              <div className="flex items-center space-x-2">
                {/* Shift slide buttons inside header */}
                <div className="flex items-center space-x-1 mr-1">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (slideScrollRef.current) {
                        slideScrollRef.current.scrollBy({ top: -140, behavior: 'smooth' });
                      }
                    }}
                    title="Shift slide up"
                    style={{
                      backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)',
                      color: slideTextColor
                    }}
                    className="p-1 rounded-lg hover:opacity-80 transition-all flex items-center text-[10px] font-medium"
                  >
                    <ChevronUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (slideScrollRef.current) {
                        slideScrollRef.current.scrollBy({ top: 140, behavior: 'smooth' });
                      }
                    }}
                    title="Shift slide down to see remaining text"
                    style={{
                      backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)',
                      color: slideTextColor
                    }}
                    className="p-1 rounded-lg hover:opacity-80 transition-all flex items-center text-[10px] font-medium"
                  >
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                </div>

                <span
                  style={{ color: isDark ? 'rgba(255,255,255,0.6)' : 'rgba(0,0,0,0.5)' }}
                  className="text-xs font-mono font-bold"
                >
                  Slide {currentSlide} of {totalSlides}
                </span>
                <button
                  onClick={toggleFullscreen}
                  title={isFullscreen ? "Exit Fullscreen (Esc)" : "Expand Full Screen (F)"}
                  style={{
                    backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)',
                    color: slideTextColor
                  }}
                  className="p-1 rounded-lg hover:opacity-80 transition-all"
                >
                  {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {/* Slide Title & Subtitle */}
            <div className="my-1.5 sm:my-2 shrink-0 select-none">
              <h2
                style={{ color: isDark ? '#FFFFFF' : '#15201A' }}
                className="text-xl sm:text-2xl md:text-3xl font-extrabold leading-tight tracking-tight"
              >
                {activeSlide.title}
              </h2>
              {activeSlide.subtitle && (
                <p
                  style={{ color: isDark ? 'rgba(255,255,255,0.75)' : 'rgba(21,32,26,0.75)' }}
                  className="text-xs sm:text-sm mt-0.5 leading-snug font-semibold"
                >
                  {activeSlide.subtitle}
                </p>
              )}
            </div>

            {/* Main Slide Content Area (Adaptive Auto-Fitting & Smooth Scroll/Shift) */}
            <div
              ref={slideScrollRef}
              className="flex-1 py-1.5 sm:py-2.5 flex flex-col justify-start min-h-0 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-400/40 hover:scrollbar-thumb-slate-400/70 scrollbar-track-transparent select-text"
            >
              {/* If there's an image/figure, render with clean compact proportion */}
              {activeSlide.images && activeSlide.images.length > 0 && (
                <div className="mb-2.5 flex items-center justify-center shrink-0">
                  <img
                    src={activeSlide.images[0]}
                    alt="Slide Graphic"
                    className="max-h-16 sm:max-h-20 md:max-h-24 object-contain rounded-xl shadow-sm"
                  />
                </div>
              )}

              {/* Dynamic Content Grid or Cards */}
              {isPercentageList ? (
                /* Feature Survey / Percentage Progress Rows (like Slide 9) */
                <div className="max-w-3xl mx-auto w-full space-y-2 py-1">
                  {(() => {
                    const pairs = [];
                    for (let i = 0; i < blocks.length; i++) {
                      const blk = blocks[i];
                      const next = blocks[i + 1];
                      if (next && /^\d+%$/.test(next.header?.trim() || '')) {
                        const pctVal = parseInt(next.header.replace(/\D/g, ''), 10) || 0;
                        pairs.push({ label: blk.header || blk.body, pct: next.header, val: pctVal, note: next.body });
                        i++;
                      } else {
                        pairs.push({ label: blk.header || blk.body, pct: null, val: null, note: blk.body });
                      }
                    }
                    return pairs.map((pair, pIdx) => (
                      <div
                        key={pIdx}
                        style={{
                          backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#FFFFFF',
                          borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)'
                        }}
                        className="p-2 sm:p-2.5 rounded-xl border shadow-sm flex flex-col gap-1"
                      >
                        <div className="flex items-center justify-between text-xs sm:text-sm font-semibold">
                          <span style={{ color: isDark ? '#FFFFFF' : '#15201A' }}>{pair.label}</span>
                          {pair.pct && (
                            <span
                              style={{ color: primaryAccent, backgroundColor: `${primaryAccent}18` }}
                              className="px-2 py-0.5 rounded-md font-extrabold font-mono text-xs"
                            >
                              {pair.pct}
                            </span>
                          )}
                        </div>
                        {pair.val !== null && (
                          <div className="w-full bg-slate-200 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
                            <div
                              style={{ width: `${pair.val}%`, backgroundColor: primaryAccent }}
                              className="h-full rounded-full transition-all duration-500"
                            />
                          </div>
                        )}
                        {pair.note && (
                          <span className="text-[10px] text-slate-500 italic mt-0.5">{pair.note}</span>
                        )}
                      </div>
                    ));
                  })()}
                </div>
              ) : narrativeBlocks.length > 0 && cardBlocks.length > 0 ? (
                /* Mixed Narrative Quote + Highlight Badges (like Slide 2) */
                <div className="max-w-4xl mx-auto w-full space-y-2.5">
                  {/* Narrative Quote Box */}
                  <div
                    style={{
                      backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.85)',
                      borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)'
                    }}
                    className="p-3 sm:p-4 rounded-2xl border shadow-sm backdrop-blur space-y-1.5"
                  >
                    {narrativeBlocks.map((b, nIdx) => (
                      <p
                        key={nIdx}
                        style={{ color: isDark ? 'rgba(255,255,255,0.9)' : '#2D3748' }}
                        className="text-xs sm:text-sm leading-relaxed font-medium italic"
                      >
                        &ldquo;{b.body}&rdquo;
                      </p>
                    ))}
                  </div>

                  {/* Highlight Cards Row */}
                  <div className={`grid gap-2 sm:gap-3 ${
                    cardBlocks.length <= 3 
                      ? 'grid-cols-1 sm:grid-cols-3' 
                      : cardBlocks.length <= 4 
                      ? 'grid-cols-2 sm:grid-cols-4' 
                      : 'grid-cols-2 sm:grid-cols-3'
                  }`}>
                    {cardBlocks.map((blk, cIdx) => (
                      <div
                        key={cIdx}
                        style={{
                          backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#FFFFFF',
                          borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)'
                        }}
                        className="p-2.5 sm:p-3 rounded-xl border shadow-sm flex flex-col items-center justify-center text-center"
                      >
                        <span
                          style={{ backgroundColor: secondaryAccent }}
                          className="w-1.5 h-1.5 rounded-full mb-1"
                        />
                        <h4
                          style={{ color: primaryAccent }}
                          className="text-xs sm:text-sm font-extrabold leading-tight"
                        >
                          {blk.header}
                        </h4>
                        {blk.body && (
                          <p
                            style={{ color: isDark ? 'rgba(255,255,255,0.8)' : '#4A5568' }}
                            className="text-[11px] sm:text-xs mt-1"
                          >
                            {blk.body}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ) : blocks.length > 0 ? (
                /* Standard Grid of Cards / Bullet items */
                <div className={`grid gap-2.5 sm:gap-3 w-full max-w-5xl mx-auto ${
                  blocks.length === 1 
                    ? 'grid-cols-1 max-w-2xl'
                    : blocks.length === 2 
                    ? 'grid-cols-1 sm:grid-cols-2' 
                    : blocks.length <= 4 
                    ? 'grid-cols-1 sm:grid-cols-2' 
                    : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
                }`}>
                  {blocks.map((blk, bIdx) => (
                    <div
                      key={bIdx}
                      style={{
                        backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#FFFFFF',
                        borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)'
                      }}
                      className="p-3 sm:p-3.5 rounded-2xl border shadow-sm backdrop-blur flex flex-col justify-start"
                    >
                      {blk.header && (
                        <h4
                          style={{ color: primaryAccent }}
                          className="text-xs sm:text-sm font-extrabold mb-1 flex items-center gap-1.5"
                        >
                          <span
                            style={{ backgroundColor: secondaryAccent }}
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                          />
                          <span>{blk.header}</span>
                        </h4>
                      )}
                      {blk.body && (
                        <p
                          style={{ color: isDark ? 'rgba(255,255,255,0.85)' : '#334155' }}
                          className="text-[11px] sm:text-xs leading-relaxed font-normal"
                        >
                          {blk.body}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : activeSlide.rawLines && activeSlide.rawLines.length > 0 ? (
                /* Raw Lines */
                <div
                  style={{
                    backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#FFFFFF',
                    borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)'
                  }}
                  className="max-w-2xl mx-auto space-y-1.5 p-3.5 rounded-2xl border shadow-sm w-full"
                >
                  {activeSlide.rawLines.slice(2).map((line, lIdx) => (
                    <div key={lIdx} className="text-xs flex items-start gap-2">
                      <span style={{ color: primaryAccent }} className="font-bold mt-0.5">&bull;</span>
                      <span style={{ color: isDark ? '#E2E8F0' : '#334155' }}>{line}</span>
                    </div>
                  ))}
                </div>
              ) : null}

              {/* Optional Callout / Summary Banner */}
              {activeSlide.callout && (
                <div
                  style={{
                    backgroundColor: isDark ? `${secondaryAccent}20` : `${secondaryAccent}15`,
                    borderColor: `${secondaryAccent}40`,
                    color: isDark ? '#FFFFFF' : '#15201A'
                  }}
                  className="mt-2.5 p-2.5 rounded-xl border text-[11px] sm:text-xs font-semibold text-center max-w-3xl mx-auto w-full shadow-sm"
                >
                  {activeSlide.callout}
                </div>
              )}
            </div>

            {/* Slide Footer */}
            <div
              style={{ borderColor: isDark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.1)' }}
              className="pt-2 border-t flex items-center justify-between text-[10px] sm:text-[11px] shrink-0 select-none"
            >
              <span
                style={{ color: isDark ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.6)' }}
                className="flex items-center gap-1.5 font-semibold"
              >
                <GraduationCap style={{ color: primaryAccent }} className="w-3.5 h-3.5" />
                Beacon Bridge Academics Live Classroom
              </span>
              <div className="flex items-center space-x-2">
                <span
                  style={{ color: isDark ? 'rgba(255,255,255,0.45)' : 'rgba(0,0,0,0.4)' }}
                  className="font-mono hidden sm:inline"
                >
                  {activeSlide.footerText || 'Synchronized Presentation Deck'} &bull; Scroll or use Shift &uarr;&darr;
                </span>
              </div>
            </div>
          </div>
        );
      }
    }
    switch (currentSlide) {
      case 1:
        return (
          <div className="h-full flex flex-col justify-center items-center text-center p-8 bg-gradient-to-br from-indigo-950 via-slate-900 to-brand-950 text-white select-none">
            <span className="px-2.5 sm:px-3.5 py-0.5 sm:py-1 rounded-full bg-brand-500/20 text-brand-300 text-[10px] sm:text-xs font-bold uppercase tracking-wider mb-2 sm:mb-4 border border-brand-500/30">
              {classDetails?.course?.title || 'Beacon Bridge Live Classroom'}
            </span>
            <h2 className="text-xl sm:text-3xl md:text-4xl font-extrabold max-w-2xl leading-snug sm:leading-tight px-2">
              {classDetails?.title || 'Interactive Live Virtual Classroom'}
            </h2>
            <p className="text-slate-300 text-xs sm:text-sm max-w-lg mt-2 sm:mt-4 leading-relaxed px-2">
              {classDetails?.tutor?.full_name || 'Beacon Bridge Academics Faculty'} &bull; Live Interactive Whiteboard & Presentation Room
            </p>
            <div className="mt-4 sm:mt-8 flex flex-wrap justify-center items-center gap-2 sm:gap-4 text-[10px] sm:text-xs text-slate-400">
              <span className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-white/10">Beacon Bridge Classroom</span>
              <span className="hidden sm:inline">&bull;</span>
              <span className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-white/10">WebRTC Mesh Signaling</span>
            </div>
          </div>
        );
      case 2:
        return (
          <div className="h-full flex flex-col justify-between p-3 sm:p-6 md:p-8 bg-slate-900 text-white select-none overflow-y-auto">
            <div>
              <span className="text-[10px] sm:text-xs font-bold text-brand-400 uppercase tracking-widest block mb-1">Section 1.1</span>
              <h3 className="text-base sm:text-xl md:text-2xl font-bold">Normalized UV Coordinate System (0.0 to 1.0)</h3>
              <p className="text-slate-300 text-[11px] sm:text-xs mt-1 sm:mt-2 max-w-xl leading-relaxed">
                Why screen-fixed pixel coordinates fail across varied client displays and how unit-interval vector normalization guarantees identical cross-device fidelity:
              </p>
            </div>
            {/* Diagram */}
            <div className="my-2 sm:my-auto grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-6 max-w-2xl mx-auto w-full">
              <div className="p-3 sm:p-4 rounded-2xl bg-slate-800/80 border border-slate-700/80">
                <h4 className="text-[11px] sm:text-xs font-bold text-rose-400 mb-1 sm:mb-2">Fixed Pixel Coordinate (Anti-Pattern)</h4>
                <code className="text-[10px] sm:text-[11px] block text-slate-300 font-mono bg-slate-950 p-2 sm:p-2.5 rounded-lg">
                  point = (x: 820px, y: 440px)<br />
                  // Clamps or shifts off-screen on mobile!
                </code>
              </div>
              <div className="p-3 sm:p-4 rounded-2xl bg-emerald-950/40 border border-emerald-500/40">
                <h4 className="text-[11px] sm:text-xs font-bold text-emerald-400 mb-1 sm:mb-2">Normalized Vector (Beacon Bridge Standard)</h4>
                <code className="text-[10px] sm:text-[11px] block text-slate-200 font-mono bg-slate-950 p-2 sm:p-2.5 rounded-lg">
                  u = x / stageWidth = 0.512<br />
                  v = y / stageHeight = 0.380
                </code>
              </div>
            </div>
            <div className="text-[10px] sm:text-[11px] text-slate-400 border-t border-slate-800 pt-2 sm:pt-3">
              Tutor annotation overlay remains strictly calibrated regardless of client DPI or viewport resolution.
            </div>
          </div>
        );
      case 3:
        return (
          <div className="h-full flex flex-col justify-between p-3 sm:p-6 md:p-8 bg-slate-900 text-white select-none overflow-y-auto">
            <div>
              <span className="text-[10px] sm:text-xs font-bold text-brand-400 uppercase tracking-widest block mb-1">Section 1.2</span>
              <h3 className="text-base sm:text-xl md:text-2xl font-bold">WebRTC Signaling Pipeline & Mesh SFU Architecture</h3>
              <p className="text-slate-300 text-[11px] sm:text-xs mt-1 sm:mt-2 max-w-xl">
                Peer-to-peer audio and video stream establishment via SDP offer/answer negotiation over WebSocket signaling rooms:
              </p>
            </div>
            {/* Flow sequence representation */}
            <div className="my-2 sm:my-auto p-3 sm:p-6 rounded-2xl bg-slate-950/80 border border-slate-800 max-w-xl mx-auto w-full space-y-2 sm:space-y-3 font-mono text-[10px] sm:text-xs">
              <div className="flex items-center justify-between text-slate-300">
                <span className="text-brand-400 font-bold">Peer A (Tutor)</span>
                <span className="text-slate-500 text-[9px] sm:text-xs">-- [Offer] --&gt;</span>
                <span className="text-emerald-400 font-bold">Gateway</span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span className="text-emerald-400 font-bold">Gateway</span>
                <span className="text-slate-500 text-[9px] sm:text-xs">-- [Relay] --&gt;</span>
                <span className="text-blue-400 font-bold">Peer B (Student)</span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span className="text-blue-400 font-bold">Peer B (Student)</span>
                <span className="text-slate-500 text-[9px] sm:text-xs">&lt;-- [Answer] --</span>
                <span className="text-emerald-400 font-bold">Gateway</span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span className="text-emerald-400 font-bold">Gateway</span>
                <span className="text-slate-500 text-[9px] sm:text-xs">&lt;-- [ICE] --</span>
                <span className="text-brand-400 font-bold">P2P Stream</span>
              </div>
            </div>
            <div className="text-[10px] sm:text-[11px] text-slate-400 border-t border-slate-800 pt-2 sm:pt-3">
              Low-latency media tracks with dynamic Opus audio encoding and VP8/H.264 video hardware acceleration.
            </div>
          </div>
        );
      case 4:
        return (
          <div className="h-full flex flex-col justify-between p-3 sm:p-6 md:p-8 bg-slate-900 text-white select-none overflow-y-auto">
            <div>
              <span className="text-[10px] sm:text-xs font-bold text-brand-400 uppercase tracking-widest block mb-1">Section 2.1</span>
              <h3 className="text-base sm:text-xl md:text-2xl font-bold">Asynchronous Event Loop & Concurrency Model</h3>
            </div>
            <div className="my-2 sm:my-auto max-w-xl mx-auto w-full space-y-3 sm:space-y-4 text-[11px] sm:text-xs leading-relaxed text-slate-300">
              <p>
                Node.js operates on an event-driven, single-threaded execution thread backed by the <strong className="text-brand-400">libuv thread pool</strong> for background I/O operations (file system, socket polling, DNS lookup).
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3 text-center">
                <div className="p-2 sm:p-3 rounded-xl bg-slate-800 border border-slate-700 font-mono">
                  <div className="font-bold text-white mb-0.5 sm:mb-1">Call Stack</div>
                  <div className="text-[9px] sm:text-[10px] text-slate-400">Synchronous Frames</div>
                </div>
                <div className="p-2 sm:p-3 rounded-xl bg-slate-800 border border-slate-700 font-mono">
                  <div className="font-bold text-brand-400 mb-0.5 sm:mb-1">Microtasks</div>
                  <div className="text-[9px] sm:text-[10px] text-slate-400">Promises, nextTick</div>
                </div>
                <div className="p-2 sm:p-3 rounded-xl bg-slate-800 border border-slate-700 font-mono">
                  <div className="font-bold text-emerald-400 mb-0.5 sm:mb-1">Macrotasks</div>
                  <div className="text-[9px] sm:text-[10px] text-slate-400">Timers, I/O Poll</div>
                </div>
              </div>
            </div>
            <div className="text-[10px] sm:text-[11px] text-slate-400 border-t border-slate-800 pt-2 sm:pt-3">
              Use whiteboard tools above to annotate and circle key phases.
            </div>
          </div>
        );
      case 5:
        return (
          <div className="h-full flex flex-col justify-between p-3 sm:p-6 md:p-8 bg-slate-900 text-white select-none overflow-y-auto">
            <div>
              <span className="text-[10px] sm:text-xs font-bold text-brand-400 uppercase tracking-widest block mb-1">Section 3.0</span>
              <h3 className="text-base sm:text-xl md:text-2xl font-bold">Interactive Derivation & Case Analysis</h3>
              <p className="text-[11px] sm:text-xs text-slate-300 mt-1 sm:mt-2">
                This slide is configured for tutor-led live whiteboard drawing and theorem proofs.
              </p>
            </div>
            <div className="my-2 sm:my-auto border border-dashed border-slate-700 rounded-2xl p-4 sm:p-8 text-center text-slate-500 max-w-lg mx-auto w-full">
              <PenTool className="w-6 h-6 sm:w-8 sm:h-8 text-brand-500/50 mx-auto mb-2" />
              <p className="text-xs sm:text-sm font-medium">Digital Whiteboard Derivation Area</p>
              <p className="text-[10px] sm:text-[11px] text-slate-600 mt-1">Select the Pen, Line, or Rectangle tool from the top toolbar to illustrate equations.</p>
            </div>
            <div className="text-[10px] sm:text-[11px] text-slate-400 border-t border-slate-800 pt-2 sm:pt-3">
              Annotations synchronize in real time to all attending students.
            </div>
          </div>
        );
      case 6:
        return (
          <div className="h-full flex flex-col justify-center items-center text-center p-4 sm:p-8 bg-gradient-to-br from-slate-950 to-indigo-950 text-white select-none">
            <CheckCircle2 className="w-10 h-10 sm:w-16 sm:h-16 text-emerald-400 mb-2 sm:mb-4" />
            <h2 className="text-xl sm:text-3xl font-extrabold px-2">Lecture Summary & Q&A Discussion</h2>
            <p className="text-slate-300 text-xs sm:text-sm max-w-md mt-2 sm:mt-3 leading-relaxed px-2">
              Session attendance has been logged. Students may unmute or raise hands to ask questions. Session recording will be available shortly in the Student and Parent hubs.
            </p>
          </div>
        );
      default:
        return null;
    }
  };

  // 12a. Loading & Access Verification Guard (Prevents bypassing waiting room or flashing live stage before status is known)
  if (loading) {
    return (
      <div className="h-screen w-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-6 select-none font-sans">
        <Loader2 className="w-10 h-10 text-emerald-400 animate-spin mb-4" />
        <h2 className="text-base font-extrabold text-white">Connecting to Virtual Classroom...</h2>
        <p className="text-xs text-slate-400 mt-1">Verifying live session room &amp; real-time slide sync</p>
      </div>
    );
  }

  if (classAccessError) {
    return (
      <div className="h-screen w-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6 select-none font-sans">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center space-y-5 shadow-2xl">
          <div className="w-14 h-14 rounded-2xl bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-white">Classroom Unavailable</h2>
            <p className="text-xs text-slate-300 mt-2 leading-relaxed">{classAccessError}</p>
          </div>
          <button
            type="button"
            onClick={handleLeaveClass}
            className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-lg transition-colors"
          >
            Return to Dashboard
          </button>
        </div>
      </div>
    );
  }

  // 12b. Student Waiting Room (when class is scheduled and waiting for tutor to launch)
  if (!isTutor && classDetails?.status === 'scheduled') {
    return (
      <div className="h-screen w-screen bg-slate-950 text-slate-100 flex flex-col justify-between overflow-hidden select-none font-sans p-6 sm:p-12 relative">
        {/* Top Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="bg-white px-2.5 py-1.5 rounded-xl shadow-md shrink-0">
              <img src="/logo.png?v=20261205" alt="Beacon Bridge Academics" className="h-7 w-auto object-contain" />
            </div>
            <div>
              <h1 className="text-sm font-extrabold text-white tracking-tight">Beacon Bridge Academics</h1>
              <p className="text-[11px] text-emerald-400 font-mono">Interactive Lecture Waiting Room</p>
            </div>
          </div>
          <button
            onClick={handleLeaveClass}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-bold transition-all border border-slate-700 flex items-center space-x-2"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Return to Student Dashboard</span>
          </button>
        </div>

        {/* Center Card */}
        <div className="max-w-xl mx-auto w-full bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl text-center space-y-6">
          <div className="w-16 h-16 rounded-3xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center mx-auto shadow-inner animate-pulse">
            <Radio className="w-8 h-8" />
          </div>

          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 text-amber-400 text-xs font-bold border border-amber-500/30 uppercase tracking-wider mb-2">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
              Class Scheduled &bull; Waiting for Tutor
            </span>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white mt-1">
              {classDetails?.title || 'Interactive Virtual Classroom Session'}
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Course: <strong className="text-slate-200">{classDetails?.course?.title || 'Academic Course'}</strong>
              {classDetails?.course_track && <span className="ml-1 text-emerald-400 font-semibold">({classDetails.course_track})</span>}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800/80 text-left space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Assigned Tutor:</span>
              <span className="font-bold text-white flex items-center gap-1.5">
                <span>👨‍🏫</span> {classDetails?.tutor?.full_name || 'Your Tutor'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Scheduled Time:</span>
              <span className="font-mono text-emerald-400">
                {classDetails?.scheduled_at ? new Date(classDetails.scheduled_at).toLocaleString('en-GB') : 'Today'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Admission:</span>
              <span className="text-slate-300 font-medium">Automatic entry when tutor launches room</span>
            </div>
          </div>

          {/* Standby Media Status while waiting for Tutor to launch */}
          <div className="p-4 rounded-2xl bg-slate-800/60 border border-slate-700/60 flex items-center justify-between">
            <div className="flex items-center space-x-3 text-left">
              <div className="w-12 h-12 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
                <Headphones className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs font-bold text-white block">
                  Audio &amp; Video Standby
                </span>
                <span className="text-[11px] text-slate-400">
                  Microphone, camera, and real-time slides connect automatically the moment your tutor launches the class.
                </span>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-slate-500">
            Please keep this window open. When your tutor opens the live stage, you will be admitted automatically.
          </p>
        </div>

        {/* Footer */}
        <div className="text-center text-[11px] text-slate-500">
          Beacon Bridge Academics &bull; High-Performance Interactive Learning Platform
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen bg-slate-950 text-slate-100 flex flex-col overflow-hidden select-none font-sans relative">
      
      {/* ALWAYS-MOUNTED DAILY.CO TWO-WAY AUDIO ENGINE (Tutor <-> Student in ALL views & mobile/desktop) */}
      {isDailyActive && (
        <DailyAudioRenderer
          participants={dailyParticipants}
          unlockTrigger={audioUnlockTick}
          speakerDeviceId={selectedDevices.speakerId}
          onAudioBlocked={handleAudioBlocked}
        />
      )}

      {/* LEGACY WEBRTC FALLBACK BACKGROUND AUDIO ENGINE (Active only if Daily.co unavailable) */}
      {!isDailyActive && !dailyConfigured && (
        <div style={{ position: 'fixed', top: -100, left: -100, width: 1, height: 1, opacity: 0.001, pointerEvents: 'none', zIndex: -1 }}>
          {Array.from(remoteStreams.values()).map((peer) => (
            <RemoteParticipantAudio
              key={`audio-global-${peer.socketId}`}
              stream={peer.stream}
              unlockTrigger={audioUnlockTick}
              speakerDeviceId={selectedDevices.speakerId}
              onAudioBlocked={handleAudioBlocked}
            />
          ))}
        </div>
      )}

      {/* MOBILE AUTOPLAY AUDIO PERMISSION UNBLOCK BANNER */}
      {audioBlocked && (
        <button
          type="button"
          onClick={unlockAudioPipeline}
          className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white px-6 py-3 rounded-full shadow-2xl font-black text-xs sm:text-sm flex items-center space-x-2.5 cursor-pointer border-2 border-white animate-bounce transition-transform"
        >
          <Volume2 className="w-5 h-5 text-emerald-200 animate-pulse" />
          <span>Tap to Enable Classroom Audio 🔊</span>
        </button>
      )}

      {/* AUTO-RECONNECTING BANNER (Smooth recovery during cross-country mobile/WiFi hiccups) */}
      {dailyStatus === 'reconnecting' && (
        <div className="bg-amber-950/95 border-b border-amber-500/50 px-4 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0 z-30">
          <div className="flex items-center space-x-2 text-amber-200 text-xs font-semibold">
            <Loader2 className="w-4 h-4 text-amber-400 animate-spin shrink-0" />
            <span>
              Reconnecting global audio &amp; video automatically — your class and whiteboard remain active...
            </span>
          </div>
          <button
            type="button"
            onClick={retryDailyConnection}
            className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 shadow-sm transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Reconnect Now</span>
          </button>
        </div>
      )}

      {/* HARDWARE NOTICE BANNER (Audio-only or Listen-only safe fallback) */}
      {hardwareNotice && dailyStatus === 'connected' && (
        <div className="bg-sky-950/95 border-b border-sky-500/40 px-4 py-1.5 flex items-center justify-between gap-2 shrink-0 z-30">
          <div className="flex items-center space-x-2 text-sky-200 text-xs font-medium">
            <AlertCircle className="w-4 h-4 text-sky-400 shrink-0" />
            <span>{hardwareNotice}</span>
          </div>
          <button
            type="button"
            onClick={clearHardwareNotice}
            className="p-1 text-sky-300 hover:text-white rounded"
            title="Dismiss"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* DAILY.CO SFU CONNECTION INTERRUPTED BANNER (Never split-brains to incompatible WebRTC!) */}
      {dailyStatus === 'error' && (
        <div className="bg-rose-950/95 border-b border-rose-500/60 px-4 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0 z-30">
          <div className="flex items-center space-x-2 text-rose-200 text-xs font-semibold">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>
              {dailyError || 'Live video & audio connection was interrupted. Click Reconnect to rejoin immediately.'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {!lowBandwidthMode && (
              <button
                type="button"
                onClick={() => {
                  toggleLowBandwidthMode();
                  retryDailyConnection();
                }}
                className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 shadow-sm transition-colors"
              >
                <Headphones className="w-3.5 h-3.5" />
                <span>Rejoin Voice-Only</span>
              </button>
            )}
            <button
              type="button"
              onClick={retryDailyConnection}
              className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reconnect Video &amp; Audio</span>
            </button>
          </div>
        </div>
      )}

      {/* TUTOR LAUNCH BAR (When class is scheduled) */}
      {isTutor && classDetails?.status === 'scheduled' && (
        <div className="bg-amber-500/20 border-b border-amber-500/40 px-4 py-2 flex items-center justify-between shrink-0 z-30">
          <div className="flex items-center space-x-2 text-amber-300 text-xs font-bold">
            <AlertCircle className="w-4 h-4 text-amber-400 animate-pulse" />
            <span>This class is currently in Scheduled mode. Enrolled students are in the waiting room.</span>
          </div>
          <button
            onClick={handleLaunchClass}
            disabled={launchingClass}
            className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs shadow-md transition-all active:scale-95 flex items-center space-x-1.5"
          >
            <Radio className="w-3.5 h-3.5 text-emerald-200" />
            <span>{launchingClass ? 'Launching Room...' : 'Launch Live Class Now'}</span>
          </button>
        </div>
      )}

      {/* TUTOR HAND RAISE ALERT TOAST WITH AUDIBLE CHIME & ACTION */}
      {handRaiseAlert && isTutor && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-40 bg-amber-400 text-slate-950 px-4 py-2.5 rounded-2xl shadow-2xl flex items-center space-x-3 border-2 border-white animate-in slide-in-from-top-2">
          <Hand className="w-5 h-5 animate-bounce text-slate-900" />
          <span className="text-xs font-extrabold">
            Student <u>{handRaiseAlert.studentName}</u> raised their hand at {handRaiseAlert.time}!
          </span>
          <div className="flex items-center space-x-1 pl-2 border-l border-slate-900/20">
            {handRaiseAlert.socketId && (
              <button
                onClick={() => {
                  socket?.emit('lower_hand', { roomId: normClassId, targetSocketId: handRaiseAlert.socketId });
                  setHandRaiseAlert(null);
                }}
                className="px-2 py-0.5 rounded bg-slate-900 text-white text-[11px] font-bold hover:bg-slate-800 transition-colors shadow-sm"
                title="Lower Student Hand"
              >
                Lower Hand
              </button>
            )}
            <button
              onClick={() => setHandRaiseAlert(null)}
              className="p-1 rounded-lg bg-black/10 hover:bg-black/20 text-slate-900 transition-colors"
              title="Dismiss Alert"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* TUTOR ONLY: 10-MINUTE CONCLUDING NOTICE BANNER */}
      {isTutor && isTenMinutesOrLess && !tenMinNoticeDismissed && (
        <div className="bg-gradient-to-r from-amber-950 via-amber-900 to-amber-950 border-b-2 border-amber-500 px-4 py-2.5 flex items-center justify-between text-white shrink-0 z-30 shadow-xl animate-in slide-in-from-top duration-300">
          <div className="flex items-center space-x-3">
            <div className="p-1.5 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/40 shrink-0">
              <AlertTriangle className="w-4 h-4 animate-bounce" />
            </div>
            <div>
              <span className="text-xs font-extrabold text-amber-300 mr-2 uppercase tracking-wide">
                ⏰ 10 Minutes Remaining
              </span>
              <span className="text-xs text-amber-100">
                Notice: Scheduled class session concludes in <strong>{Math.floor(remainingSeconds / 60)}m {remainingSeconds % 60}s</strong> ({totalDurationMinutes}m session). Please begin summarizing key concepts and answering final questions.
              </span>
            </div>
          </div>
          <div className="flex items-center space-x-2 shrink-0 ml-4">
            <button
              onClick={() => setTenMinNoticeDismissed(true)}
              className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-all shadow-sm"
            >
              Acknowledge
            </button>
            <button
              onClick={() => setTenMinNoticeDismissed(true)}
              className="p-1 text-amber-300/70 hover:text-white rounded"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* 1. TOP CLASSROOM STATUS BAR */}
      <header className="h-14 bg-slate-900 border-b border-slate-800 px-2.5 sm:px-4 flex items-center justify-between shrink-0 z-20 gap-2">
        
        {/* Left: Class Title & Info */}
        <div className="flex items-center space-x-2 sm:space-x-3 min-w-0 flex-1 mr-1">
          <button
            onClick={handleLeaveClass}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors shrink-0"
            title="Leave Classroom"
          >
            <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex items-center space-x-1.5 sm:space-x-2 min-w-0">
              <span className="font-bold text-xs sm:text-sm text-white truncate max-w-[120px] xs:max-w-[160px] sm:max-w-xs md:max-w-md">
                {classDetails?.title || 'Interactive Virtual Classroom Session'}
              </span>
              {isSessionEnded || classDetails?.status === 'completed' ? (
                <span className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-full bg-slate-700/60 text-slate-300 text-[9px] sm:text-[10px] font-bold border border-slate-600 shrink-0">
                  ENDED
                </span>
              ) : isSessionActive || classDetails?.status === 'live' ? (
                <span className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-400 text-[9px] sm:text-[10px] font-bold border border-rose-500/30 shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping" />
                  LIVE
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[9px] sm:text-[10px] font-bold border border-amber-500/30 shrink-0">
                  SCHEDULED
                </span>
              )}
              <span
                className={`hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold border shrink-0 ${
                  dailyStatus === 'connected'
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                    : dailyStatus === 'error'
                    ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                    : dailyStatus === 'unavailable'
                    ? (hasTurnRelay
                      ? 'bg-sky-500/15 border-sky-500/30 text-sky-300'
                      : 'bg-amber-500/15 border-amber-500/30 text-amber-300')
                    : 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                }`}
                title={
                  dailyStatus === 'connected'
                    ? 'Global Cloud SFU active (UK ↔ International HD Video & Audio)'
                    : dailyStatus === 'error'
                    ? (dailyError || 'Connection interrupted — click Reconnect')
                    : dailyStatus === 'unavailable'
                    ? (hasTurnRelay ? 'WebRTC with TURN Relay Active' : 'WebRTC P2P Direct (Configure Daily.co or TURN for UK ↔ Nigeria calls)')
                    : 'Connecting live media...'
                }
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    dailyStatus === 'connected'
                      ? 'bg-emerald-400 animate-pulse'
                      : dailyStatus === 'error'
                      ? 'bg-rose-400 animate-ping'
                      : dailyStatus === 'unavailable'
                      ? (hasTurnRelay ? 'bg-sky-400' : 'bg-amber-400')
                      : 'bg-amber-400 animate-ping'
                  }`}
                />
                {dailyStatus === 'connected'
                  ? (lowBandwidthMode
                      ? 'Voice Priority'
                      : networkQuality === 'poor'
                        ? 'Weak Signal'
                        : networkQuality === 'fair'
                          ? 'Fair Signal'
                          : 'HD Global SFU')
                  : dailyStatus === 'reconnecting'
                  ? 'Reconnecting...'
                  : dailyStatus === 'error'
                  ? 'Media Interrupted'
                  : dailyStatus === 'unavailable'
                  ? (hasTurnRelay ? 'WebRTC Relay' : 'WebRTC Direct')
                  : 'Connecting Media...'}
              </span>
            </div>
            <p className="text-[10px] sm:text-[11px] text-slate-400 hidden sm:block truncate">
              Room: {classId} &bull; Tutor: {classDetails?.tutor?.full_name || 'Course Tutor'}
            </p>
          </div>
        </div>

        {/* Center: Presentation Controls (Tutor Only) or Student Attendance Status */}
        <div className="hidden md:flex items-center space-x-3">
          {!isTutor && (
            <span className="px-3 py-1 rounded-full bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-1.5 shadow-sm">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Attending as Student
            </span>
          )}

          {/* Whiteboard, Presentation Mode & Custom Slide Upload (Tutor Only) */}
          {isTutor && (
            <div className="flex items-center space-x-2">
              <div className="flex items-center space-x-1 bg-slate-800 p-1 rounded-xl border border-slate-700/80">
              <button
                onClick={() => switchSlideMode('presentation')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                  slideMode === 'presentation' ? 'bg-brand-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                Slide Presentation
              </button>
              <button
                onClick={() => switchSlideMode('whiteboard')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                  slideMode === 'whiteboard' ? 'bg-brand-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                Digital Whiteboard
              </button>
              <button
                onClick={() => switchSlideMode('gallery')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                  slideMode === 'gallery' ? 'bg-brand-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                Gallery Grid
              </button>
            </div>

            {isDailyActive && (
              <span className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                HD Audio (Daily.co)
              </span>
            )}

            {/* Custom Slide Uploader */}
            <input
              type="file"
              ref={slideFileInputRef}
              onChange={handleSlideUpload}
              accept=".pptx,.ppt,.pdf,.png,.jpg,.jpeg,.webp"
              multiple
              className="hidden"
            />
            <button
              onClick={() => slideFileInputRef.current?.click()}
              disabled={uploadingSlide}
              title="Upload your own slides (PowerPoint PPTX, PDF, or Images)"
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700 transition-all shadow-sm active:scale-95"
            >
              <FileUp className="w-3.5 h-3.5 text-brand-400" />
              <span>{uploadingSlide ? 'Processing Deck...' : 'Upload Slides'}</span>
            </button>

            {customSlides.length > 0 && (
              <button
                onClick={handleResetSlides}
                title="Revert to standard syllabus slide deck"
                className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 text-xs font-semibold border border-slate-700 active:scale-95"
              >
                <RotateCcw className="w-3 h-3 text-slate-400" />
                <span>Reset Slides</span>
              </button>
            )}

            <button
              onClick={toggleFullscreen}
              title={isFullscreen ? "Exit Fullscreen (Esc)" : "Full Screen Presentation Mode (F)"}
              className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all shadow-sm active:scale-95 ${
                isFullscreen 
                  ? 'bg-brand-600 text-white border-brand-500 shadow-brand-500/30' 
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border-slate-700'
              }`}
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              <span>{isFullscreen ? 'Exit Full Screen' : 'Full Screen'}</span>
            </button>
            </div>
          )}
        </div>

        {/* Right: Live Session Countdown Timer, Recording Status, Participants Count & Sidebar Toggle */}
        <div className="flex items-center space-x-1.5 sm:space-x-3 shrink-0">
          {/* Class Minutes Countdown & Elapsed Timer */}
          <div 
            className="flex items-center space-x-1 sm:space-x-2 px-2 sm:px-3 py-1 rounded-xl bg-slate-800/90 border border-slate-700 text-xs shadow-sm shrink-0"
            title={`Scheduled: ${totalDurationMinutes} mins total | Elapsed: ${Math.floor(elapsedSeconds / 60)}m`}
          >
            <Clock className={`w-3 h-3 sm:w-3.5 sm:h-3.5 ${
              isSessionEnded 
                ? 'text-rose-400' 
                : isTenMinutesOrLess 
                  ? 'text-amber-400 animate-pulse' 
                  : 'text-emerald-400'
            }`} />
            <div className="flex items-center space-x-1 font-mono text-[11px] sm:text-xs">
              {isSessionEnded ? (
                <span className="text-rose-300 font-bold">Ended</span>
              ) : (
                <>
                  <span className={`font-bold ${isTenMinutesOrLess ? 'text-amber-300' : 'text-white'}`}>
                    {Math.floor(remainingSeconds / 60).toString().padStart(2, '0')}:{(remainingSeconds % 60).toString().padStart(2, '0')}
                  </span>
                  <span className="text-[10px] text-slate-400 font-normal hidden lg:inline">
                    left / {totalDurationMinutes}m
                  </span>
                </>
              )}
            </div>
          </div>
          {isRecording && (
            <div className="flex items-center space-x-1 px-2 py-1 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-300 text-[10px] sm:text-xs font-mono font-bold animate-pulse shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
              <span>REC</span>
            </div>
          )}

          <button
            onClick={() => {
              setActiveTab('participants');
              setSidebarOpen(true);
            }}
            className="flex items-center space-x-1 px-2 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition-colors shrink-0"
            title="Attendees Roster"
          >
            <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400" />
            <span className="hidden sm:inline">{participants.length || 1} Attending</span>
            <span className="sm:hidden text-[11px]">{participants.length || 1}</span>
          </button>

          <button
            onClick={() => {
              setSidebarOpen(!sidebarOpen);
              if (!sidebarOpen) setUnreadMessages(0);
            }}
            className={`p-1.5 sm:p-2 rounded-xl transition-colors shrink-0 relative ${
              sidebarOpen ? 'bg-brand-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'
            }`}
            title="Toggle Live Chat & Roster"
          >
            <MessageSquare className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            {unreadMessages > 0 && !sidebarOpen && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center animate-pulse shadow-sm">
                {unreadMessages > 9 ? '9+' : unreadMessages}
              </span>
            )}
          </button>
        </div>

      </header>

      {/* 2. MAIN CLASSROOM WORKSPACE (STAGE + SIDEBAR) */}
      <div className="flex-1 flex min-h-0 relative">
        
        {/* CENTER STAGE: Slide Presentation / Digital Whiteboard */}
        <div 
          ref={stageContainerRef}
          className={`flex-1 flex flex-col min-w-0 bg-slate-950 relative overflow-hidden transition-all ${
            isFullscreen ? 'fixed inset-0 z-50 w-screen h-screen' : ''
          }`}
        >
          
          {/* ANNOTATION TOOLBAR (FOR TUTORS) - PERSISTS IN BOTH NORMAL AND FULLSCREEN MODE */}
          {isTutor && (
            <div className={`h-12 bg-slate-900/95 backdrop-blur border-b border-slate-800 px-4 flex items-center justify-between shrink-0 overflow-x-auto z-20 ${
              isFullscreen ? 'shadow-2xl border-b-2 border-brand-500/50 bg-slate-900' : ''
            }`}>
              
              {/* Drawing Tools */}
              <div className="flex items-center space-x-1">
                {[
                  { tool: 'pen', label: 'Pen', icon: PenTool },
                  { tool: 'highlighter', label: 'Highlighter', icon: Sparkles },
                  { tool: 'rect', label: 'Rectangle', icon: Square },
                  { tool: 'circle', label: 'Circle', icon: Circle },
                  { tool: 'arrow', label: 'Arrow', icon: ArrowRight },
                  { tool: 'line', label: 'Line', icon: Minus },
                  { tool: 'eraser', label: 'Eraser', icon: Eraser },
                ].map((item) => {
                  const Icon = item.icon;
                  const isSelected = currentTool === item.tool;
                  return (
                    <button
                      key={item.tool}
                      onClick={() => setCurrentTool(item.tool)}
                      title={item.label}
                      className={`p-2 rounded-lg text-xs font-medium transition-all ${
                        isSelected 
                          ? 'bg-brand-600 text-white shadow-sm ring-2 ring-brand-400/30' 
                          : 'text-slate-400 hover:text-white hover:bg-slate-800'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </button>
                  );
                })}

                <div className="h-5 w-px bg-slate-700 mx-2" />

                {/* Color Palette */}
                <div className="flex items-center space-x-1.5">
                  {['#ef4444', '#10b981', '#3b82f6', '#f59e0b', '#a855f7', '#ffffff'].map((color) => (
                    <button
                      key={color}
                      onClick={() => setStrokeColor(color)}
                      style={{ backgroundColor: color }}
                      className={`w-5 h-5 rounded-full transition-transform ${
                        strokeColor === color ? 'scale-125 ring-2 ring-white ring-offset-2 ring-offset-slate-900' : 'opacity-80 hover:opacity-100'
                      }`}
                    />
                  ))}
                </div>

                <div className="h-5 w-px bg-slate-700 mx-2" />

                {/* Stroke Width OR Fast Eraser Mode & Size Controls */}
                {currentTool === 'eraser' ? (
                  <div className="flex items-center space-x-1.5">
                    <div className="flex items-center bg-slate-800 p-0.5 rounded-lg border border-slate-700">
                      <button
                        type="button"
                        onClick={() => setEraserMode('stroke')}
                        title="Smart Stroke Wipe: touch any line or shape to erase it completely & instantly for all students"
                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold transition-colors ${
                          eraserMode === 'stroke'
                            ? 'bg-emerald-600 text-white shadow-sm'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        Smart Wipe
                      </button>
                      <button
                        type="button"
                        onClick={() => setEraserMode('pixel')}
                        title="Precision Brush Eraser: erase partial areas smoothly"
                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold transition-colors ${
                          eraserMode === 'pixel'
                            ? 'bg-brand-600 text-white shadow-sm'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        Brush
                      </button>
                    </div>
                    <div className="flex items-center space-x-1 bg-slate-800 p-0.5 rounded-lg border border-slate-700">
                      {[
                        { size: 28, label: 'S' },
                        { size: 44, label: 'M' },
                        { size: 68, label: 'L' }
                      ].map((opt) => (
                        <button
                          key={opt.size}
                          type="button"
                          onClick={() => setEraserSize(opt.size)}
                          title={`Eraser size: ${opt.size}px`}
                          className={`w-6 h-5 rounded text-[10px] font-extrabold transition-colors ${
                            eraserSize === opt.size
                              ? 'bg-slate-200 text-slate-950'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <select
                    value={strokeWidth}
                    onChange={(e) => setStrokeWidth(parseInt(e.target.value, 10))}
                    className="bg-slate-800 text-xs text-slate-300 rounded-lg px-2 py-1 border border-slate-700 focus:outline-none"
                  >
                    <option value={2}>Thin (2px)</option>
                    <option value={4}>Medium (4px)</option>
                    <option value={8}>Thick (8px)</option>
                    <option value={16}>Broad (16px)</option>
                  </select>
                )}
              </div>

              {/* Action Buttons: Undo / Clear + Fullscreen Slide Navigation */}
              <div className="flex items-center space-x-2">
                <button
                  onClick={undoStroke}
                  title="Undo last stroke"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  onClick={clearCanvas}
                  title="Clear all annotations on this slide"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>

                {/* When in Fullscreen Mode: Show Slide Navigation & Exit Fullscreen Button */}
                {isFullscreen && (
                  <div className="flex items-center space-x-2 pl-3 border-l border-slate-700">
                    <button
                      onClick={prevSlide}
                      disabled={currentSlide <= 1}
                      className="p-1 rounded bg-slate-800 text-slate-300 hover:text-white disabled:opacity-30 transition-colors"
                      title="Previous Slide"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="text-xs font-bold text-slate-300 font-mono">
                      {currentSlide} / {totalSlides}
                    </span>
                    <button
                      onClick={nextSlide}
                      disabled={currentSlide >= totalSlides}
                      className="p-1 rounded bg-slate-800 text-slate-300 hover:text-white disabled:opacity-30 transition-colors"
                      title="Next Slide"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    <button
                      onClick={toggleFullscreen}
                      className="px-2.5 py-1 rounded-lg bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold flex items-center space-x-1.5 transition-colors shadow-sm ml-2"
                      title="Exit Full Screen (Esc)"
                    >
                      <Minimize2 className="w-3.5 h-3.5" />
                      <span>Exit Full Screen</span>
                    </button>
                  </div>
                )}
              </div>

            </div>
          )}

          {/* Student Fullscreen Exit Button Overlay */}
          {!isTutor && isFullscreen && (
            <div className="absolute top-3 right-3 z-30">
              <button
                onClick={toggleFullscreen}
                className="px-3 py-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-white text-xs font-bold flex items-center space-x-1.5 border border-slate-700 shadow-xl backdrop-blur transition-all"
                title="Exit Full Screen (Esc)"
              >
                <Minimize2 className="w-3.5 h-3.5 text-brand-400" />
                <span>Exit Full Screen</span>
              </button>
            </div>
          )}

          {/* ACTIVE PRESENTATION STAGE + STANDARD ZOOM NON-BLOCKING VIDEO FILMSTRIP */}
          {(() => {
            const effectiveVideoLayout =
              slideMode === 'gallery'
                ? 'hidden'
                : videoLayout === 'side' && isCompactViewport
                  ? 'top'
                  : videoLayout;

            const openZoomGallery = () => {
              if (isTutor) {
                switchSlideMode('gallery');
              } else {
                setSlideMode('gallery');
              }
            };

            const returnFromGallery = () => {
              if (isTutor) {
                switchSlideMode('presentation');
              } else {
                setSlideMode('presentation');
              }
            };

            const zoomFilmstripProps = {
              onChangePlacement: (nextLayout) => setVideoLayout(nextLayout),
              onOpenGallery: openZoomGallery,
              isDailyActive,
              dailyParticipants,
              dailyLocalParticipant,
              dailyActiveSpeakerId,
              localStream,
              remoteStreams,
              localUser: user,
              isTutor,
              videoActive,
              micActive,
              cameraError,
              onEnableCamera: toggleVideo,
              tutorName: classDetails?.tutor?.full_name || 'Course Tutor',
              participantsRoster: participants
            };

            return (
              <div
                className={`flex-1 flex min-h-0 min-w-0 overflow-hidden bg-slate-950 ${
                  effectiveVideoLayout === 'top' ? 'flex-col' : 'flex-row'
                }`}
              >
                {/* ZOOM TOP CAMERA RIBBON (Zero obstruction of slide/whiteboard) */}
                {effectiveVideoLayout === 'top' && (
                  <ZoomVideoFilmstrip placement="top" {...zoomFilmstripProps} />
                )}

                {/* DEDICATED UNOBSTRUCTED SLIDE / WHITEBOARD / GALLERY STAGE */}
                <div className="relative flex-1 min-w-0 min-h-0 bg-slate-900 overflow-hidden flex flex-col justify-between transition-all">
                  {/* Underlying Presentation, Screen Broadcast, Gallery, or Whiteboard Layer */}
                  {screenStageMode === 'screen' ? (
                    <div className="absolute inset-0 z-0 bg-black flex items-center justify-center overflow-hidden">
                      {(() => {
                        // Check Daily.co screen-share track first when Daily is active
                        if (isDailyActive) {
                          const dailySharer = Object.values(dailyParticipants).find(
                            (p) => p?.tracks?.screenVideo && (p.tracks.screenVideo.persistentTrack || p.tracks.screenVideo.track) && p.tracks.screenVideo.state !== 'off'
                          );
                          const dailyScreenTrack = dailySharer?.tracks?.screenVideo?.persistentTrack || dailySharer?.tracks?.screenVideo?.track || null;
                          if (dailyScreenTrack) {
                            return (
                              <TrackVideoPlayer
                                track={dailyScreenTrack}
                                className="w-full h-full object-contain"
                                mirror={false}
                              />
                            );
                          }
                        }

                        if (isScreenSharing && localScreenStreamRef.current) {
                          return (
                            <video
                              ref={screenVideoRef}
                              autoPlay
                              muted
                              playsInline
                              className="w-full h-full object-contain"
                            />
                          );
                        }

                        const screenStream = (screenSharerInfo?.socketId && remoteStreams.get(screenSharerInfo.socketId)?.stream)
                          || Array.from(remoteStreams.values()).find(p => p.socketId === screenSharerInfo?.socketId)?.stream
                          || Array.from(remoteStreams.values()).find(p => p.user?.role === 'tutor')?.stream
                          || Array.from(remoteStreams.values())[0]?.stream;

                        return screenStream ? (
                          <RemoteParticipantVideo
                            stream={screenStream}
                            className="w-full h-full object-contain"
                            mirror={false}
                          />
                        ) : (
                          <div className="text-center text-slate-400 p-6 max-w-sm">
                            <ScreenShare className="w-12 h-12 mx-auto mb-3 text-emerald-400 animate-pulse" />
                            <h4 className="text-sm font-bold text-white mb-1">Live Screen Broadcast</h4>
                            <p className="text-xs text-slate-400">Receiving presentation display stream from instructor...</p>
                          </div>
                        );
                      })()}
                    </div>
                  ) : slideMode === 'gallery' ? (
                    <div className="absolute inset-0 z-0">
                      <DailyGridStage
                        isDailyActive={isDailyActive}
                        participants={dailyParticipants}
                        localParticipant={dailyLocalParticipant}
                        activeSpeakerId={dailyActiveSpeakerId}
                        isTutor={isTutor}
                        webrtcLocalStream={localStream}
                        webrtcRemoteStreams={remoteStreams}
                        webrtcLocalUser={user}
                        webrtcVideoActive={videoActive}
                        webrtcMicActive={micActive}
                        participantsRoster={participants}
                        onReturnToSlides={returnFromGallery}
                      />
                    </div>
                  ) : slideMode === 'presentation' ? (
                    <div className="absolute inset-0 z-0">
                      {renderSlideContent()}
                    </div>
                  ) : (
                    /* Pure Whiteboard Mode with Grid */
                    <div className="absolute inset-0 z-0 bg-slate-900">
                      <svg className="w-full h-full opacity-10 pointer-events-none" width="100%" height="100%">
                        <defs>
                          <pattern id="whiteboardGrid" width="30" height="30" patternUnits="userSpaceOnUse">
                            <path d="M 30 0 L 0 0 0 30" fill="none" stroke="white" strokeWidth="1" />
                          </pattern>
                        </defs>
                        <rect width="100%" height="100%" fill="url(#whiteboardGrid)" />
                      </svg>
                      <div className="absolute top-4 left-4 text-xs font-mono text-slate-500">
                        Beacon Bridge Infinite Digital Whiteboard Stage
                      </div>
                    </div>
                  )}

                  {/* REAL-TIME VECTOR ANNOTATION CANVAS (OVERLAY) */}
                  <canvas
                    ref={canvasRef}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerUp}
                    onPointerLeave={handlePointerLeave}
                    onWheel={handleCanvasWheel}
                    className={`absolute inset-0 z-10 w-full h-full touch-none ${
                      slideMode === 'gallery'
                        ? 'hidden pointer-events-none'
                        : isTutor
                          ? (currentTool === 'eraser' ? 'cursor-none' : 'cursor-crosshair')
                          : 'cursor-default pointer-events-none'
                    }`}
                  />

                  {/* LIVE CIRCULAR ERASER RING CURSOR (Shows exact wipe zone while cleaning) */}
                  {isTutor && slideMode !== 'gallery' && currentTool === 'eraser' && eraserCursor.visible && (
                    <div
                      aria-hidden="true"
                      style={{
                        left: `${eraserCursor.x}px`,
                        top: `${eraserCursor.y}px`,
                        width: `${eraserSize}px`,
                        height: `${eraserSize}px`,
                        transform: 'translate(-50%, -50%)'
                      }}
                      className={`absolute z-20 rounded-full pointer-events-none border-2 shadow-sm ${
                        eraserMode === 'stroke'
                          ? 'border-emerald-400 bg-emerald-400/15'
                          : 'border-rose-400 bg-rose-400/15'
                      }`}
                    />
                  )}

                  {/* Floating Screen Broadcast Switcher (when screen sharing is active) */}
                  {(isScreenSharing || screenSharerInfo) && (
                    <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1 bg-slate-900/90 backdrop-blur-md p-1 rounded-2xl border border-brand-500/40 shadow-xl">
                      <button
                        onClick={() => setScreenStageMode('screen')}
                        className={`px-3 py-1 rounded-xl text-xs font-bold flex items-center space-x-1.5 transition-all ${
                          screenStageMode === 'screen' ? 'bg-brand-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <ScreenShare className="w-3.5 h-3.5 text-brand-300" />
                        <span>Live Screen</span>
                      </button>
                      <button
                        onClick={() => setScreenStageMode('whiteboard')}
                        className={`px-3 py-1 rounded-xl text-xs font-bold flex items-center space-x-1.5 transition-all ${
                          screenStageMode === 'whiteboard' ? 'bg-brand-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <Layers className="w-3.5 h-3.5 text-emerald-300" />
                        <span>{slideMode === 'presentation' ? 'Slides' : 'Whiteboard'}</span>
                      </button>
                    </div>
                  )}

                  {/* Floating Fullscreen Slide Controls Bar */}
                  {isFullscreen && (
                    <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-30 flex items-center space-x-2 bg-slate-900/95 backdrop-blur-md px-4 py-2 rounded-2xl border border-slate-700/80 shadow-2xl animate-in fade-in slide-in-from-bottom-2">
                      {isTutor ? (
                        <>
                          <button
                            onClick={() => goToSlide(currentSlide - 1)}
                            disabled={currentSlide <= 1}
                            className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white disabled:opacity-30"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <span className="text-xs font-bold text-white px-2">
                            Slide {currentSlide} of {totalSlides}
                          </span>
                          <button
                            onClick={() => goToSlide(currentSlide + 1)}
                            disabled={currentSlide >= totalSlides}
                            className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white disabled:opacity-30"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </>
                      ) : (
                        <span className="text-xs font-bold text-emerald-400 px-2 flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                          Slide {currentSlide} of {totalSlides} &bull; Synced with Tutor
                        </span>
                      )}
                      <div className="h-4 w-px bg-slate-700 mx-1" />
                      <button
                        onClick={() => {
                          if (slideScrollRef.current) {
                            slideScrollRef.current.scrollBy({ top: -140, behavior: 'smooth' });
                          }
                        }}
                        title="Shift Slide Up"
                        className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
                      >
                        <ChevronUp className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => {
                          if (slideScrollRef.current) {
                            slideScrollRef.current.scrollBy({ top: 140, behavior: 'smooth' });
                          }
                        }}
                        title="Shift Slide Down"
                        className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
                      >
                        <ChevronDown className="w-4 h-4" />
                      </button>
                      {isTutor && (
                        <>
                          <div className="h-4 w-px bg-slate-700 mx-1" />
                          <div className="hidden sm:flex items-center space-x-1 max-w-xs overflow-x-auto">
                            {[...Array(totalSlides)].map((_, i) => (
                              <button
                                key={i + 1}
                                onClick={() => goToSlide(i + 1)}
                                className={`min-w-6 h-6 px-1 rounded-md text-xs font-bold ${
                                  currentSlide === i + 1 ? 'bg-brand-600 text-white shadow-sm' : 'bg-slate-800 text-slate-400 hover:text-white'
                                }`}
                              >
                                {i + 1}
                              </button>
                            ))}
                          </div>
                        </>
                      )}
                      <div className="h-4 w-px bg-slate-700 mx-1" />
                      <button
                        onClick={toggleFullscreen}
                        title="Exit Fullscreen (Esc)"
                        className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-rose-400 hover:bg-slate-700"
                      >
                        <Minimize2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                {/* STANDARD ZOOM RIGHT-SIDE CAMERA FILMSTRIP (Zero obstruction of slides/whiteboard!) */}
                {effectiveVideoLayout === 'side' && (
                  <ZoomVideoFilmstrip placement="side" {...zoomFilmstripProps} />
                )}
              </div>
            );
          })()}

          {/* SLIDE NAVIGATION BAR */}
          <div className="h-12 bg-slate-900 border-t border-slate-800 px-4 sm:px-6 flex items-center justify-between shrink-0">
            <div className="flex items-center space-x-2 sm:space-x-3">
              {isTutor ? (
                <>
                  <button
                    onClick={() => goToSlide(currentSlide - 1)}
                    disabled={currentSlide <= 1}
                    title="Previous Slide"
                    className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 disabled:opacity-30 disabled:pointer-events-none transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-bold text-slate-200 whitespace-nowrap">
                    Slide {currentSlide} of {totalSlides}
                  </span>
                  <button
                    onClick={() => goToSlide(currentSlide + 1)}
                    disabled={currentSlide >= totalSlides}
                    title="Next Slide"
                    className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 disabled:opacity-30 disabled:pointer-events-none transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <div className="flex items-center space-x-2">
                  <span className="px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full bg-slate-800/80 border border-slate-700 text-[11px] sm:text-xs font-bold text-emerald-400 flex items-center gap-1.5 shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                    <span className="hidden sm:inline">Slide {currentSlide} of {totalSlides} &bull; Synced with Tutor</span>
                    <span className="sm:hidden">{currentSlide}/{totalSlides} &bull; Synced</span>
                  </span>
                </div>
              )}

              {/* Dedicated Shift Slide Up & Down buttons (Essential for reading long slide text) */}
              <div className="h-4 w-px bg-slate-700 mx-1 hidden sm:block" />
              <div className="flex items-center space-x-1">
                <button
                  onClick={() => {
                    if (slideScrollRef.current) {
                      slideScrollRef.current.scrollBy({ top: -140, behavior: 'smooth' });
                    }
                  }}
                  title="Shift Slide Up (View Top Content)"
                  className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white active:scale-95 transition-all flex items-center space-x-1 text-xs"
                >
                  <ChevronUp className="w-4 h-4 text-brand-400" />
                  <span className="hidden sm:inline text-[11px]">Shift Up</span>
                </button>
                <button
                  onClick={() => {
                    if (slideScrollRef.current) {
                      slideScrollRef.current.scrollBy({ top: 140, behavior: 'smooth' });
                    }
                  }}
                  title="Shift Slide Down (View Bottom Content / Callout)"
                  className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white active:scale-95 transition-all flex items-center space-x-1 text-xs"
                >
                  <ChevronDown className="w-4 h-4 text-brand-400" />
                  <span className="hidden sm:inline text-[11px]">Shift Down</span>
                </button>
              </div>

              {isTutor && (
                <button
                  onClick={handleAddWhiteboardSlide}
                  title="Add an interactive whiteboard slide for live notes or math derivations"
                  className="hidden sm:inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-brand-300 text-xs font-bold border border-slate-700 transition-all shadow-sm active:scale-95"
                >
                  <Plus className="w-3.5 h-3.5 text-brand-400" />
                  <span>Add Slide</span>
                </button>
              )}
            </div>

            {/* Quick jump slide selector pills (Tutor Only) */}
            {isTutor && (
              <div className="hidden md:flex items-center space-x-1 max-w-md overflow-x-auto py-1">
                {[...Array(totalSlides)].map((_, i) => (
                  <button
                    key={i + 1}
                    onClick={() => goToSlide(i + 1)}
                    className={`min-w-6 h-6 px-1.5 rounded-md text-xs font-bold transition-all ${
                      currentSlide === i + 1 
                        ? 'bg-brand-600 text-white shadow-sm' 
                        : 'bg-slate-800/80 text-slate-400 hover:text-white hover:bg-slate-700'
                    }`}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center space-x-2">
              {/* Standard Zoom Video Layout Switcher (Available to both Tutor & Students) */}
              <div className="flex items-center bg-slate-800/90 border border-slate-700 rounded-lg p-0.5">
                {videoLayout === 'hidden' && slideMode !== 'gallery' ? (
                  <button
                    type="button"
                    onClick={() => setVideoLayout('side')}
                    title="Show Docked Camera Strip"
                    className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold transition-colors"
                  >
                    <VideoIcon className="w-3 h-3" />
                    <span>Show Cameras</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        if (slideMode === 'gallery') {
                          isTutor ? switchSlideMode('presentation') : setSlideMode('presentation');
                        }
                        setVideoLayout('side');
                      }}
                      title="Zoom Side-by-Side Cameras (Does not cover slide)"
                      className={`hidden md:inline-flex p-1 rounded-md transition-colors ${
                        slideMode !== 'gallery' && videoLayout === 'side'
                          ? 'bg-brand-600 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <PanelRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (slideMode === 'gallery') {
                          isTutor ? switchSlideMode('presentation') : setSlideMode('presentation');
                        }
                        setVideoLayout('top');
                      }}
                      title="Zoom Top Camera Strip (Does not cover slide)"
                      className={`p-1 rounded-md transition-colors ${
                        slideMode !== 'gallery' && (videoLayout === 'top' || (videoLayout === 'side' && isCompactViewport))
                          ? 'bg-brand-600 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <PanelTop className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => (isTutor ? switchSlideMode('gallery') : setSlideMode('gallery'))}
                      title="Zoom Gallery Grid (All Students)"
                      className={`p-1 rounded-md transition-colors ${
                        slideMode === 'gallery'
                          ? 'bg-brand-600 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <LayoutGrid className="w-3.5 h-3.5" />
                    </button>
                    {slideMode !== 'gallery' && (
                      <button
                        type="button"
                        onClick={() => setVideoLayout('hidden')}
                        title="Hide Cameras (100% Full Stage)"
                        className="p-1 rounded-md text-slate-400 hover:text-white transition-colors"
                      >
                        <EyeOff className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </>
                )}
              </div>

              <button
                onClick={toggleFullscreen}
                title={isFullscreen ? "Exit Fullscreen (Esc)" : "Full Screen Presentation Mode (F)"}
                className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold border border-slate-700 active:scale-95 transition-all"
              >
                {isFullscreen ? <Minimize2 className="w-3.5 h-3.5 text-rose-400" /> : <Maximize2 className="w-3.5 h-3.5 text-brand-400" />}
                <span className="hidden sm:inline">{isFullscreen ? 'Exit Full Screen' : 'Full Screen'}</span>
              </button>
              <button
                onClick={() => {
                  setActiveTab('slides');
                  setSidebarOpen(true);
                }}
                title="Open Slide Deck in Sidebar"
                className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold border border-slate-700"
              >
                <Layers className="w-3.5 h-3.5 text-brand-400" />
                <span className="hidden sm:inline">Deck List</span>
              </button>
              <div className="text-[11px] text-slate-400 hidden lg:block">
                {isTutor ? 'Controlling presentation sync' : 'Synchronized with Tutor'}
              </div>
            </div>
          </div>

        </div>

        {/* RIGHT COLLAPSIBLE SIDEBAR: Chat, Participants, Slide Deck */}
        {sidebarOpen && (
          <>
            {/* Mobile / Tablet Backdrop Overlay */}
            <div
              className="fixed inset-0 bg-black/60 backdrop-blur-xs z-40 lg:hidden"
              onClick={() => setSidebarOpen(false)}
            />
            <aside className="fixed inset-y-0 right-0 z-50 w-full sm:w-85 md:w-96 lg:static lg:w-96 bg-slate-900 border-l border-slate-800 flex flex-col shrink-0 shadow-2xl lg:shadow-none animate-in slide-in-from-right duration-200">
            
            {/* Sidebar Tabs */}
            <div className="h-12 border-b border-slate-800 flex items-center justify-between px-3">
              <div className="flex items-center space-x-1.5">
                <button
                  onClick={() => setActiveTab('chat')}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1 ${
                    activeTab === 'chat' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Chat</span>
                  {Object.keys(typingUsers).length > 0 && activeTab !== 'chat' && (
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" title="Someone is typing..." />
                  )}
                </button>
                <button
                  onClick={() => setActiveTab('participants')}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1 ${
                    activeTab === 'participants' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Roster ({participants.length || 1})</span>
                  {participants.some(p => p.isHandRaised) && (
                    <span className="px-1.5 py-0.2 rounded-full bg-amber-400 text-slate-950 text-[10px] font-extrabold animate-pulse">
                      ✋ {participants.filter(p => p.isHandRaised).length}
                    </span>
                  )}
                </button>
                <button
                  onClick={() => setActiveTab('slides')}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1 ${
                    activeTab === 'slides' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5 text-brand-400" />
                  <span>Slides ({totalSlides})</span>
                </button>
              </div>

              <button
                onClick={() => setSidebarOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Tab 1: Live Classroom Chat */}
            {activeTab === 'chat' && (
              <div className="flex-1 flex flex-col min-h-0">
                <div className="flex-1 p-4 overflow-y-auto space-y-3">
                  {messages.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center text-slate-500 text-xs p-4">
                      <MessageSquare className="w-8 h-8 mb-2 opacity-50" />
                      <span>Welcome to the live chat! Questions and comments will appear here.</span>
                    </div>
                  ) : (
                    messages.map((m) => {
                      const isMe = m.sender?.id === user?.id;
                      return (
                        <div key={m.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                          <div className="flex items-center space-x-2 mb-1">
                            <span className="text-[11px] font-bold text-slate-300">{m.sender?.full_name}</span>
                            <span className="text-[10px] text-slate-500">{m.timestamp}</span>
                          </div>
                          <div className={`p-3 rounded-2xl text-xs max-w-[85%] leading-relaxed ${
                            isMe ? 'bg-brand-600 text-white rounded-tr-none' : 'bg-slate-800 text-slate-200 rounded-tl-none'
                          }`}>
                            {m.text}
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={chatBottomRef} />
                </div>

                {/* Live Typing Status Bar */}
                {(() => {
                  const activeTypers = Object.values(typingUsers);
                  if (activeTypers.length === 0) return null;
                  const label =
                    activeTypers.length === 1
                      ? `${activeTypers[0].userName} is typing`
                      : activeTypers.length === 2
                        ? `${activeTypers[0].userName} and ${activeTypers[1].userName} are typing`
                        : `${activeTypers[0].userName} and ${activeTypers.length - 1} others are typing`;
                  return (
                    <div className="px-4 py-1.5 bg-slate-900/95 border-t border-slate-800/70 flex items-center space-x-2 text-[11px] text-emerald-400 font-medium">
                      <span className="inline-flex items-center space-x-0.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-bounce [animation-delay:-0.25s]" />
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-bounce [animation-delay:-0.12s]" />
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-bounce" />
                      </span>
                      <span className="truncate italic">{label}...</span>
                    </div>
                  );
                })()}

                {/* Chat Input */}
                <form onSubmit={sendChatMessage} className="p-3 border-t border-slate-800 flex items-center space-x-2">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={handleChatInputChange}
                    onBlur={stopTypingIndicator}
                    placeholder="Ask a question or comment..."
                    className="flex-1 bg-slate-800 text-slate-100 placeholder-slate-500 text-xs px-3.5 py-2.5 rounded-xl border border-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                  <button
                    type="submit"
                    className="p-2.5 bg-brand-600 hover:bg-brand-700 text-white rounded-xl shadow-md transition-colors"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>
            )}

            {/* Tab 2: Participant Roster & Hand Raises */}
            {activeTab === 'participants' && (
              <div className="flex-1 p-4 overflow-y-auto space-y-2">
                <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center justify-between">
                  <span>Active Attendees ({participants.length || 1})</span>
                  {participants.some(p => p.isHandRaised) && (
                    <span className="text-[10px] font-bold text-amber-300 bg-amber-500/20 border border-amber-500/40 px-2 py-0.5 rounded-full animate-pulse">
                      ✋ {participants.filter(p => p.isHandRaised).length} Hand(s) Raised
                    </span>
                  )}
                </div>
                {participants.map((p) => {
                  const hasHandUp = p.isHandRaised || (p.user?.id === user?.id && isHandRaised);
                  return (
                    <div 
                      key={p.socketId || p.user?.id} 
                      className={`p-3 rounded-xl border flex items-center justify-between transition-all ${
                        hasHandUp
                          ? 'bg-amber-950/40 border-amber-500/80 ring-1 ring-amber-500/50 shadow-md shadow-amber-950/50'
                          : 'bg-slate-800/70 border-slate-800'
                      }`}
                    >
                      <div className="flex items-center space-x-3 overflow-hidden">
                        <div className={`w-8 h-8 rounded-full font-bold text-xs flex items-center justify-center shrink-0 ${
                          hasHandUp ? 'bg-amber-500 text-slate-950 font-extrabold' : 'bg-slate-700 text-white'
                        }`}>
                          {getTwoInitials(p.user?.full_name, 'BB')}
                        </div>
                        <div className="overflow-hidden">
                          <div className="flex items-center space-x-1.5">
                            <span className="text-xs font-bold text-white truncate">{p.user?.full_name}</span>
                            {p.user?.role === 'tutor' && (
                              <span className="px-1.5 py-0.2 rounded bg-emerald-950 text-emerald-400 text-[9px] font-bold">TUTOR</span>
                            )}
                            {p.user?.id === user?.id && (
                              <span className="text-[9px] text-slate-400">(You)</span>
                            )}
                          </div>
                          <div className="flex items-center space-x-2 mt-0.5">
                            <span className="text-[10px] text-slate-400 capitalize">{p.user?.role}</span>
                            {hasHandUp && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-300 bg-amber-500/20 px-1.5 py-0.2 rounded border border-amber-500/40 animate-pulse">
                                ✋ Hand Raised
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center space-x-2 shrink-0">
                        {hasHandUp && isTutor && (
                          <button
                            onClick={() => socket?.emit('lower_hand', { roomId: normClassId, targetSocketId: p.socketId })}
                            className="px-2 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[10px] shadow transition-colors flex items-center space-x-1"
                            title="Lower this student's hand"
                          >
                            <span>Lower Hand</span>
                          </button>
                        )}
                        {isTutor && p.user?.role !== 'tutor' && (
                          <button
                            onClick={() => socket?.emit('mute_participant', { roomId: normClassId, targetSocketId: p.socketId })}
                            title="Remotely Mute Student"
                            className="p-1 rounded text-slate-400 hover:text-rose-400 hover:bg-slate-700 transition-colors"
                          >
                            <VolumeX className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Tab 3: Presentation Deck Overview & Slide Picker */}
            {activeTab === 'slides' && (
              <div className="flex-1 flex flex-col min-h-0">
                <div className="p-3 border-b border-slate-800 flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-slate-200 block">
                      Presentation Deck
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {totalSlides} total slides &bull; {isTutor ? 'Click to present to students' : 'Synced live with Tutor'}
                    </span>
                  </div>
                  {isTutor && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => slideFileInputRef.current?.click()}
                        disabled={uploadingSlide}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold border border-slate-700 flex items-center gap-1 transition-all active:scale-95"
                        title="Upload PowerPoint (PPTX/PPT), PDF, or Images"
                      >
                        <FileUp className="w-3 h-3 text-brand-400" />
                        <span>{uploadingSlide ? 'Converting...' : 'Upload'}</span>
                      </button>
                      <button
                        onClick={handleAddWhiteboardSlide}
                        className="px-2.5 py-1 rounded-lg bg-brand-600 hover:bg-brand-500 text-white text-[11px] font-bold flex items-center gap-1 shadow-sm transition-all active:scale-95"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Add Slide</span>
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex-1 p-3 overflow-y-auto space-y-2">
                  {Array.from({ length: totalSlides }).map((_, idx) => {
                    const slideObj = customSlides[idx];
                    const slideTitle = slideObj?.title || `Slide ${idx + 1}`;
                    const slideCat = slideObj?.category || (slideObj?.subtitle ? slideObj.subtitle.substring(0, 32) : `Page ${idx + 1}`);
                    const isActive = currentSlide === idx + 1;

                    return isTutor ? (
                      <button
                        key={idx}
                        onClick={() => goToSlide(idx + 1)}
                        className={`w-full p-2.5 rounded-xl text-left transition-all flex items-start space-x-2.5 ${
                          isActive
                            ? 'bg-brand-600/30 border border-brand-500/80 text-white ring-1 ring-brand-400 shadow-sm'
                            : 'bg-slate-800/60 hover:bg-slate-800 text-slate-300 border border-slate-800'
                        }`}
                      >
                        <span className={`w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                          isActive ? 'bg-brand-600 text-white shadow-sm' : 'bg-slate-900 text-slate-400'
                        }`}>
                          {idx + 1}
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold truncate text-white">{slideTitle}</p>
                          <p className="text-[10px] text-slate-400 truncate">{slideCat}</p>
                        </div>
                      </button>
                    ) : (
                      <div
                        key={idx}
                        className={`w-full p-2.5 rounded-xl text-left flex items-start space-x-2.5 ${
                          isActive
                            ? 'bg-emerald-600/25 border border-emerald-500/70 text-white ring-1 ring-emerald-400 shadow-sm'
                            : 'bg-slate-800/40 text-slate-400 border border-slate-800/80'
                        }`}
                      >
                        <span className={`w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                          isActive ? 'bg-emerald-600 text-white shadow-sm' : 'bg-slate-900 text-slate-500'
                        }`}>
                          {idx + 1}
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold truncate text-white">{slideTitle}</p>
                          <p className="text-[10px] text-slate-400 truncate">
                            {isActive ? 'Tutor presenting now' : slideCat}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

          </aside>
        </>
      )}

      </div>

      {/* 3. BOTTOM CONTROL BAR (VIDEO, MIC, SCREEN SHARE, RECORD, HAND RAISE) */}
      <footer className="h-16 sm:h-18 bg-slate-900 border-t border-slate-800 px-2 sm:px-4 py-2 sm:py-3 flex items-center justify-between shrink-0 z-30">
        
        {/* Left: Class duration / Room info */}
        <div className="items-center space-x-3 hidden sm:flex">
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-xs font-mono text-slate-300 truncate max-w-[150px]">Room: {classId}</span>
        </div>

        {/* Center: Essential Classroom Controls */}
        <div className="flex items-center space-x-1.5 sm:space-x-3 mx-auto">
          
          {/* Mic */}
          <button
            onClick={toggleMic}
            className={`p-2.5 sm:p-3 rounded-xl sm:rounded-2xl transition-all ${
              micActive 
                ? 'bg-slate-800 text-white hover:bg-slate-700' 
                : 'bg-rose-600 text-white hover:bg-rose-700 shadow-md shadow-rose-600/30'
            }`}
            title={micActive ? 'Mute Microphone' : 'Unmute Microphone'}
          >
            {micActive ? <Mic className="w-4 h-4 sm:w-5 sm:h-5" /> : <MicOff className="w-4 h-4 sm:w-5 sm:h-5" />}
          </button>

          {/* Camera (Enabled for BOTH Tutor & Student via Daily.co) */}
          <button
            onClick={toggleVideo}
            disabled={isCameraStarting}
            className={`p-2.5 sm:p-3 rounded-xl sm:rounded-2xl transition-all ${
              videoActive
                ? 'bg-slate-800 text-white hover:bg-slate-700'
                : 'bg-rose-600 text-white hover:bg-rose-700 shadow-md shadow-rose-600/30'
            } ${isCameraStarting ? 'opacity-70 animate-pulse' : ''}`}
            title={videoActive ? 'Turn Off Camera' : 'Turn On Camera'}
          >
            {isCameraStarting ? (
              <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 animate-spin text-white" />
            ) : videoActive ? (
              <VideoIcon className="w-4 h-4 sm:w-5 sm:h-5" />
            ) : (
              <VideoOff className="w-4 h-4 sm:w-5 sm:h-5" />
            )}
          </button>

          {/* Screen Share (Tutor Only) */}
          {isTutor && (
            <button
              onClick={toggleScreenShare}
              className={`p-2.5 sm:p-3 rounded-xl sm:rounded-2xl transition-all ${
                isScreenSharing 
                  ? 'bg-brand-600 text-white shadow-md shadow-brand-500/30' 
                  : 'bg-slate-800 text-white hover:bg-slate-700'
              }`}
              title="Share Screen"
            >
              <ScreenShare className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          )}

          {/* Student Raise Hand Toggle */}
          {!isTutor && (
            <button
              onClick={toggleHandRaise}
              className={`p-2.5 sm:p-3 rounded-xl sm:rounded-2xl transition-all ${
                isHandRaised 
                  ? 'bg-amber-600 text-white shadow-md shadow-amber-500/30 animate-pulse' 
                  : 'bg-slate-800 text-white hover:bg-slate-700'
              }`}
              title={isHandRaised ? 'Lower Hand' : 'Raise Hand'}
            >
              <Hand className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          )}

          {/* Tutor Recording Toggle */}
          {isTutor && (
            <button
              onClick={isRecording ? stopRecording : startRecording}
              className={`px-3 sm:px-4 py-2 sm:py-3 rounded-xl sm:rounded-2xl text-xs font-bold transition-all flex items-center space-x-1.5 sm:space-x-2 ${
                isRecording 
                  ? 'bg-rose-600 text-white hover:bg-rose-700 shadow-md shadow-rose-600/30' 
                  : 'bg-slate-800 text-white hover:bg-slate-700'
              }`}
            >
              {isRecording ? <StopCircle className="w-4 h-4" /> : <Radio className="w-4 h-4 text-rose-500" />}
              <span className="hidden sm:inline">{isRecording ? 'Stop Recording' : 'Record Session'}</span>
            </button>
          )}

          {/* Chat Button (Quick Access for Mobile & Desktop) */}
          <button
            onClick={() => {
              setActiveTab('chat');
              setSidebarOpen(prev => !prev);
              setUnreadMessages(0);
            }}
            className={`p-2.5 sm:p-3 rounded-xl sm:rounded-2xl transition-all relative ${
              sidebarOpen && activeTab === 'chat'
                ? 'bg-brand-600 text-white shadow-md shadow-brand-500/30'
                : 'bg-slate-800 text-white hover:bg-slate-700'
            }`}
            title="Classroom Chat"
          >
            <MessageSquare className="w-4 h-4 sm:w-5 sm:h-5" />
            {unreadMessages > 0 && !(sidebarOpen && activeTab === 'chat') && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center animate-pulse shadow-sm">
                {unreadMessages > 9 ? '9+' : unreadMessages}
              </span>
            )}
          </button>

          {/* Voice-Priority / Low-Bandwidth Mode Toggle (Ideal for international/mobile 3G-4G connections) */}
          {isDailyActive && (
            <button
              type="button"
              onClick={toggleLowBandwidthMode}
              className={`p-2.5 sm:p-3 rounded-xl sm:rounded-2xl transition-all flex items-center space-x-1.5 ${
                lowBandwidthMode
                  ? 'bg-amber-500 text-slate-950 font-extrabold shadow-md shadow-amber-500/30'
                  : networkQuality === 'poor'
                    ? 'bg-amber-900/70 text-amber-200 border border-amber-500/50 animate-pulse'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
              title={lowBandwidthMode ? 'Voice-Priority Mode Active (Click to restore HD Video)' : 'Switch to Voice-Priority Low-Bandwidth Mode for slow internet'}
            >
              {lowBandwidthMode ? <Headphones className="w-4 h-4 sm:w-5 sm:h-5" /> : (networkQuality === 'poor' ? <WifiOff className="w-4 h-4 sm:w-5 sm:h-5" /> : <Wifi className="w-4 h-4 sm:w-5 sm:h-5" />)}
              <span className="hidden lg:inline text-xs font-bold">{lowBandwidthMode ? 'Voice Only' : 'Data Saver'}</span>
            </button>
          )}

          {/* Audio / Video Device Picker & Media Self-Heal Settings Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                const next = !mediaSettingsOpen;
                setMediaSettingsOpen(next);
                if (next) refreshDevices();
              }}
              className={`p-2.5 sm:p-3 rounded-xl sm:rounded-2xl transition-all ${
                mediaSettingsOpen
                  ? 'bg-brand-600 text-white shadow-md shadow-brand-500/30'
                  : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
              title="Audio, Camera & Connection Settings"
            >
              <Settings className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>

            {mediaSettingsOpen && (
              <div className="absolute bottom-14 right-0 w-72 sm:w-80 bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl p-4 z-50 text-left space-y-3">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <div>
                    <h4 className="text-xs font-extrabold text-white">Audio &amp; Video Settings</h4>
                    <p className="text-[10px] text-slate-400">
                      Signal: <span className={networkQuality === 'poor' ? 'text-rose-400 font-bold' : networkQuality === 'fair' ? 'text-amber-300 font-bold' : 'text-emerald-400 font-bold'}>{networkQuality.toUpperCase()}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMediaSettingsOpen(false)}
                    className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {isDailyActive && (
                  <div className="space-y-2.5">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                        Microphone
                      </label>
                      <select
                        value={selectedDevices.micId}
                        onChange={(e) => switchAudioInput(e.target.value)}
                        className="w-full bg-slate-800 text-slate-100 text-xs rounded-xl px-2.5 py-2 border border-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      >
                        {audioDevices.length === 0 && <option value="">Default Microphone</option>}
                        {audioDevices.map((d, idx) => (
                          <option key={d.deviceId || idx} value={d.deviceId}>
                            {d.label || `Microphone ${idx + 1}`}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                        Camera
                      </label>
                      <select
                        value={selectedDevices.camId}
                        onChange={(e) => switchVideoInput(e.target.value)}
                        className="w-full bg-slate-800 text-slate-100 text-xs rounded-xl px-2.5 py-2 border border-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      >
                        {videoDevices.length === 0 && <option value="">Default Camera</option>}
                        {videoDevices.map((d, idx) => (
                          <option key={d.deviceId || idx} value={d.deviceId}>
                            {d.label || `Camera ${idx + 1}`}
                          </option>
                        ))}
                      </select>
                    </div>

                    {speakerDevices.length > 0 && (
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                          Speaker / Headphones
                        </label>
                        <select
                          value={selectedDevices.speakerId}
                          onChange={(e) => switchAudioOutput(e.target.value)}
                          className="w-full bg-slate-800 text-slate-100 text-xs rounded-xl px-2.5 py-2 border border-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        >
                          {speakerDevices.map((d, idx) => (
                            <option key={d.deviceId || idx} value={d.deviceId}>
                              {d.label || `Speaker ${idx + 1}`}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                )}

                <div className="pt-2 border-t border-slate-800 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      unlockAudioPipeline();
                      showToast('Classroom audio output refreshed.', 'success');
                    }}
                    className="w-full py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5 border border-slate-700"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Refresh / Unblock Speaker Audio</span>
                  </button>
                  {dailyConfigured && (
                    <button
                      type="button"
                      onClick={() => {
                        setMediaSettingsOpen(false);
                        retryDailyConnection();
                      }}
                      className="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Reconnect Audio &amp; Video</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

        </div>

        {/* Right: End Class / Leave Room */}
        <div className="flex items-center space-x-1.5 sm:space-x-2">
          {isTutor && (
            <button
              onClick={handleEndClassForAll}
              className="px-2.5 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs shadow-md transition-colors active:scale-95 flex items-center space-x-1"
              title="Conclude live session for all students"
            >
              <Power className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">End Session for All</span>
              <span className="sm:hidden">End</span>
            </button>
          )}
          <button
            onClick={handleLeaveClass}
            className="px-2.5 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white font-bold text-xs shadow-md transition-colors active:scale-95 flex items-center space-x-1 border border-slate-700"
          >
            <span className="hidden sm:inline">Leave Session</span>
            <span className="sm:hidden">Leave</span>
          </button>
        </div>

      </footer>

      {/* Session Concluded Notice Modal (When meeting ends for all) */}
      {classEndedMessage && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-300">
          <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 text-center space-y-5 shadow-2xl">
            <div className="w-16 h-16 rounded-3xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center mx-auto shadow-inner">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-xl font-extrabold text-white">Class Session Concluded</h3>
              <p className="text-xs text-slate-300 mt-2 leading-relaxed">{classEndedMessage}</p>
            </div>
            <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800/80 text-xs font-mono text-slate-400 flex items-center justify-around">
              <div>
                <span className="text-[10px] text-slate-500 block">SCHEDULED</span>
                <span className="text-white font-bold">{totalDurationMinutes} mins</span>
              </div>
              <div className="h-6 w-px bg-slate-800" />
              <div>
                <span className="text-[10px] text-slate-500 block">SESSION LENGTH</span>
                <span className="text-emerald-400 font-bold">{Math.floor(elapsedSeconds / 60)}m {elapsedSeconds % 60}s</span>
              </div>
            </div>
            <button
              onClick={handleLeaveClass}
              className="w-full py-3 rounded-xl bg-brand-600 hover:bg-brand-500 text-white font-bold text-xs shadow-lg transition-all active:scale-95"
            >
              {autoReturnSeconds !== null && autoReturnSeconds > 0
                ? `Return to Dashboard Now (${autoReturnSeconds}s)`
                : 'Returning to Dashboard...'}
            </button>
          </div>
        </div>
      )}

    </div>
  );
};
