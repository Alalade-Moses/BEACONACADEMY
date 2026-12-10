import { dailyService } from '../services/dailyService.js';
import { store } from '../database/store.js';

/**
 * Daily.co Classroom Controller
 * Generates room URLs and attendee tokens for tutors and students
 */

/**
 * Get access credentials (room URL + meeting token) for a live classroom
 * POST /api/daily/room-access
 */
export const getRoomAccess = async (req, res) => {
  try {
    const { roomId, asRole } = req.body;

    if (!roomId) {
      return res.status(400).json({
        success: false,
        message: 'Room ID or Class ID is required'
      });
    }

    // Check if Daily is configured in .env
    if (!dailyService.isConfigured()) {
      return res.status(200).json({
        success: true,
        configured: false,
        message: 'Daily.co is not configured. Add DAILY_API_KEY in server/.env to enable Google Meet-grade audio.'
      });
    }

    const user = req.user;
    if (!user) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }

    if (user.role === 'blog_manager') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: Blog manager accounts do not have live classroom access.'
      });
    }

    // Enforce tutor-student assignment check before issuing Daily.co video tokens
    const classRecord = await store.getClassById(roomId);
    if (classRecord) {
      if (user.role === 'student') {
        const assignedTutorIds = await store.getAssignedTutorIdsForStudent(user.id, classRecord.course_id);
        if (!assignedTutorIds.includes(classRecord.tutor_id)) {
          return res.status(403).json({
            success: false,
            message: 'Forbidden: You can only join live classes started by your assigned tutor.'
          });
        }
      } else if (user.role === 'tutor' && classRecord.tutor_id !== user.id) {
        return res.status(403).json({
          success: false,
          message: 'Forbidden: This live classroom belongs to another tutor.'
        });
      }
    }

    // Determine owner permissions:
    // Only the assigned tutor (not students, and never explicit student mode) gets host owner rights
    const isExplicitStudent = asRole === 'student' || req.query.as === 'student';
    const isOwner = !isExplicitStudent && user.role === 'tutor';

    // 1. Get or create Daily room
    const roomResult = await dailyService.createOrGetRoom(roomId);

    if (!roomResult.configured || !roomResult.url) {
      console.warn('[dailyController] Daily room notice:', roomResult.error);
      return res.status(200).json({
        success: true,
        configured: false,
        fallback: true,
        message: roomResult.error || 'Daily room initializing. Using WebRTC fallback.'
      });
    }

    // 2. Generate secure meeting token
    const tokenResult = await dailyService.createMeetingToken(roomResult.name, user, isOwner);

    return res.status(200).json({
      success: true,
      configured: true,
      roomUrl: roomResult.url,
      roomName: roomResult.name,
      token: tokenResult.token,
      isOwner: Boolean(isOwner),
      userName: tokenResult.userName || user.full_name || 'Attendee',
      userRole: user.role
    });
  } catch (error) {
    console.error('[dailyController] getRoomAccess error:', error);
    return res.status(200).json({
      success: true,
      configured: false,
      fallback: true,
      message: error.message || 'Daily room error. Falling back to WebRTC.'
    });
  }
};

/**
 * Check Daily.co configuration status
 * GET /api/daily/status
 */
export const getDailyStatus = async (req, res) => {
  try {
    const configured = dailyService.isConfigured();
    const iceResult = await dailyService.getIceServers();
    return res.status(200).json({
      success: true,
      configured,
      hasTurn: iceResult.hasTurn,
      turnProvider: iceResult.provider,
      domain: process.env.DAILY_DOMAIN ? `${process.env.DAILY_DOMAIN}.daily.co` : null,
      message: configured
        ? 'Daily.co Cloud SFU Video & Audio API is active and ready.'
        : 'Daily.co is not configured. Please supply DAILY_API_KEY in Railway Variables for global UK <-> Nigeria SFU audio & video.'
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

/**
 * Dynamic STUN/TURN ICE server provisioning for cross-continent WebRTC fallback
 * GET /api/daily/ice-servers
 */
export const getIceServers = async (req, res) => {
  try {
    const result = await dailyService.getIceServers();
    return res.status(200).json({
      success: true,
      dailyConfigured: dailyService.isConfigured(),
      hasTurn: result.hasTurn,
      provider: result.provider,
      iceServers: result.iceServers
    });
  } catch (error) {
    console.error('[dailyController] getIceServers error:', error.message);
    return res.status(200).json({
      success: true,
      dailyConfigured: dailyService.isConfigured(),
      hasTurn: false,
      provider: 'stun-only',
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun.cloudflare.com:3478' }
      ]
    });
  }
};
