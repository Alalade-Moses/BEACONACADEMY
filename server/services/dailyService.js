/**
 * Daily.co Live Virtual Classroom API Service
 * Handles room creation, token provisioning, and participant configuration
 * for Beacon Bridge Academics virtual classrooms.
 */

const DAILY_API_BASE = 'https://api.daily.co/v1';

class DailyService {
  constructor() {
    this.apiKey = process.env.DAILY_API_KEY || '';
    this.domain = process.env.DAILY_DOMAIN || '';
  }

  /**
   * Check if Daily.co credentials are configured in the environment
   */
  isConfigured() {
    return Boolean(process.env.DAILY_API_KEY && process.env.DAILY_API_KEY.trim() !== '');
  }

  /**
   * Helper: Get standard auth headers
   */
  getHeaders() {
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${process.env.DAILY_API_KEY}`
    };
  }

  /**
   * Sanitize room code to fit Daily.co naming standards
   * (alphanumeric, hyphens, lowercase, up to 64 chars)
   */
  sanitizeRoomName(rawRoomId) {
    if (!rawRoomId) return `beacon-room-${Date.now()}`;
    const clean = String(rawRoomId)
      .toLowerCase()
      .replace(/[^a-z0-9-_]/g, '-')
      .replace(/-+/g, '-')
      .slice(0, 60);
    return clean.startsWith('beacon-') ? clean : `beacon-${clean}`;
  }

  /**
   * Create a new Daily room or fetch it if already exists
   * @param {string} rawRoomId - The Beacon Bridge class / room ID
   * @param {object} customProps - Optional overrides
   */
  async createOrGetRoom(rawRoomId, customProps = {}) {
    if (!this.isConfigured()) {
      return {
        configured: false,
        message: 'Daily.co is not yet configured. Please supply DAILY_API_KEY in server/.env.'
      };
    }

    const roomName = this.sanitizeRoomName(rawRoomId);

    try {
      // 1. Try to fetch existing room
      const getRes = await fetch(`${DAILY_API_BASE}/rooms/${roomName}`, {
        method: 'GET',
        headers: this.getHeaders(),
        signal: AbortSignal.timeout(10000)
      });

      if (getRes.ok) {
        const existingRoom = await getRes.json();
        const nowSec = Math.floor(Date.now() / 1000);
        const existingExp = existingRoom?.config?.exp;
        const currentSwitchover = existingRoom?.config?.sfu_switchover;
        const needsSfuUpgrade = currentSwitchover !== 0.5 && currentSwitchover !== 1;
        // Always ensure room is NOT near expiry AND enforces Cloud SFU relay for reliable cross-country audio/video
        if (!existingExp || existingExp < nowSec + 1800 || needsSfuUpgrade) {
          try {
            const refreshedExp = Math.max(existingExp || 0, nowSec + (4 * 3600));
            const refreshProps = {
              exp: refreshedExp,
              start_video_off: false,
              start_audio_off: false,
              enable_screenshare: true,
              enable_knocking: false,
              eject_at_room_exp: false,
              // 0.5 forces Daily Cloud SFU relay from the 1st participant (zero fragile cross-country P2P switchover!)
              sfu_switchover: 0.5
            };
            let patchRes = await fetch(`${DAILY_API_BASE}/rooms/${roomName}`, {
              method: 'POST',
              headers: this.getHeaders(),
              signal: AbortSignal.timeout(10000),
              body: JSON.stringify({ properties: refreshProps })
            });
            if (!patchRes.ok && patchRes.status === 400) {
              patchRes = await fetch(`${DAILY_API_BASE}/rooms/${roomName}`, {
                method: 'POST',
                headers: this.getHeaders(),
                signal: AbortSignal.timeout(10000),
                body: JSON.stringify({ properties: { ...refreshProps, sfu_switchover: 1 } })
              });
            }
            if (patchRes.ok) {
              const updatedRoom = await patchRes.json();
              return {
                configured: true,
                room: updatedRoom,
                url: updatedRoom.url,
                name: updatedRoom.name
              };
            }
          } catch (refreshErr) {
            console.warn('[DailyService] Room expiry/SFU refresh warning:', refreshErr.message);
          }
        }
        return {
          configured: true,
          room: existingRoom,
          url: existingRoom.url,
          name: existingRoom.name
        };
      }

      // 2. Room doesn't exist, create it
      // Default: expires in 4 hours from now to allow full class + margin
      const expTimestamp = Math.floor(Date.now() / 1000) + (4 * 3600);

      const baseProps = {
        enable_chat: true,
        enable_screenshare: true,
        enable_knocking: false,
        start_video_off: false,
        start_audio_off: false,
        exp: expTimestamp,
        eject_at_room_exp: false,
        ...customProps
      };

      const payload = {
        name: roomName,
        privacy: 'public', // Access is gated via Beacon Bridge token & auth
        properties: {
          ...baseProps,
          sfu_switchover: 0.5
        }
      };

      let createRes = await fetch(`${DAILY_API_BASE}/rooms`, {
        method: 'POST',
        headers: this.getHeaders(),
        signal: AbortSignal.timeout(10000),
        body: JSON.stringify(payload)
      });

      let data = await createRes.json();

      // If Daily rejects 0.5 on a plan, retry with integer sfu_switchover: 1, then baseProps cleanly
      if (!createRes.ok && createRes.status === 400 && !String(data.info || data.error || '').includes('already exists')) {
        console.warn('[DailyService] Retrying room creation with sfu_switchover: 1:', data.info || data.error);
        createRes = await fetch(`${DAILY_API_BASE}/rooms`, {
          method: 'POST',
          headers: this.getHeaders(),
          signal: AbortSignal.timeout(10000),
          body: JSON.stringify({
            name: roomName,
            privacy: 'public',
            properties: { ...baseProps, sfu_switchover: 1 }
          })
        });
        data = await createRes.json();
      }

      if (!createRes.ok && createRes.status === 400 && !String(data.info || data.error || '').includes('already exists')) {
        console.warn('[DailyService] Retrying room creation without sfu_switchover:', data.info || data.error);
        createRes = await fetch(`${DAILY_API_BASE}/rooms`, {
          method: 'POST',
          headers: this.getHeaders(),
          signal: AbortSignal.timeout(10000),
          body: JSON.stringify({
            name: roomName,
            privacy: 'public',
            properties: baseProps
          })
        });
        data = await createRes.json();
      }

      if (!createRes.ok) {
        // If it was created concurrently in another thread
        if (data.info?.includes('already exists') || data.error?.includes('already exists')) {
          const fallbackRes = await fetch(`${DAILY_API_BASE}/rooms/${roomName}`, {
            method: 'GET',
            headers: this.getHeaders(),
            signal: AbortSignal.timeout(10000)
          });
          if (fallbackRes.ok) {
            const fetched = await fallbackRes.json();
            return { configured: true, room: fetched, url: fetched.url, name: fetched.name };
          }
        }
        throw new Error(data.error || data.info || 'Failed to create Daily room');
      }

      return {
        configured: true,
        room: data,
        url: data.url,
        name: data.name
      };
    } catch (err) {
      console.error('[DailyService] Room retrieval/creation error:', err.message);
      return {
        configured: false,
        error: err.message
      };
    }
  }

  /**
   * Provision a secure meeting token with specific permissions (owner vs student)
   * @param {string} roomName - The sanitized Daily room name
   * @param {object} user - The authenticated user { id, name, role }
   * @param {boolean} isOwner - Whether the user has tutor/admin controls
   */
  async createMeetingToken(roomName, user = {}, isOwner = false) {
    if (!this.isConfigured()) {
      return { token: null, configured: false };
    }

    try {
      const expTimestamp = Math.floor(Date.now() / 1000) + (4 * 3600);
      const userName = user.full_name || user.name || (isOwner ? 'Lead Tutor' : 'Student');

      const payload = {
        properties: {
          room_name: roomName,
          user_name: userName,
          user_id: String(user.id || 'usr-anonymous'),
          is_owner: Boolean(isOwner),
          start_video_off: false,
          start_audio_off: false,
          enable_screenshare: true,
          exp: expTimestamp
        }
      };

      const res = await fetch(`${DAILY_API_BASE}/meeting-tokens`, {
        method: 'POST',
        headers: this.getHeaders(),
        signal: AbortSignal.timeout(10000),
        body: JSON.stringify(payload)
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to create Daily meeting token');
      }

      return {
        configured: true,
        token: data.token,
        isOwner: Boolean(isOwner),
        userName
      };
    } catch (err) {
      console.error('[DailyService] Token provisioning error:', err.message);
      return {
        configured: false,
        token: null,
        error: err.message
      };
    }
  }

  /**
   * Check whether an external TURN relay provider is configured for WebRTC fallback
   */
  hasTurnConfigured() {
    return Boolean(
      (process.env.METERED_DOMAIN && process.env.METERED_API_KEY) ||
      (process.env.CLOUDFLARE_TURN_KEY_ID && process.env.CLOUDFLARE_TURN_API_TOKEN) ||
      (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) ||
      (process.env.TURN_URLS && process.env.TURN_USERNAME && process.env.TURN_CREDENTIAL)
    );
  }

  /**
   * Provision working STUN + global TURN ICE servers (for cross-continent UK <-> Nigeria NAT traversal).
   * Supports Metered.ca, Cloudflare Calls TURN, Twilio NTS, or custom TURN env vars.
   */
  async getIceServers() {
    const baseStun = [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun.cloudflare.com:3478' },
      { urls: 'stun:global.stun.twilio.com:3478' }
    ];

    // 1. Metered.ca Global TURN API (free tier includes global UK/EU/Africa TURN over port 80 & 443)
    if (process.env.METERED_DOMAIN && process.env.METERED_API_KEY) {
      try {
        const domain = process.env.METERED_DOMAIN.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
        const url = `https://${domain}/api/v1/turn/credentials?apiKey=${encodeURIComponent(process.env.METERED_API_KEY.trim())}`;
        const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
        if (res.ok) {
          const list = await res.json();
          if (Array.isArray(list) && list.length > 0) {
            return { iceServers: [...baseStun, ...list], hasTurn: true, provider: 'metered' };
          }
        }
      } catch (err) {
        console.warn('[ICE] Metered TURN fetch warning:', err.message);
      }
    }

    // 2. Cloudflare Calls Global Anycast TURN API
    if (process.env.CLOUDFLARE_TURN_KEY_ID && process.env.CLOUDFLARE_TURN_API_TOKEN) {
      try {
        const keyId = process.env.CLOUDFLARE_TURN_KEY_ID.trim();
        const apiToken = process.env.CLOUDFLARE_TURN_API_TOKEN.trim();
        const res = await fetch(
          `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(keyId)}/credentials/generate`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${apiToken}`,
              'Content-Type': 'application/json'
            },
            signal: AbortSignal.timeout(8000),
            body: JSON.stringify({ ttl: 14400 })
          }
        );
        if (res.ok) {
          const data = await res.json();
          if (data?.iceServers) {
            const list = Array.isArray(data.iceServers) ? data.iceServers : [data.iceServers];
            return { iceServers: [...baseStun, ...list], hasTurn: true, provider: 'cloudflare' };
          }
        }
      } catch (err) {
        console.warn('[ICE] Cloudflare TURN fetch warning:', err.message);
      }
    }

    // 3. Twilio Network Traversal Service (NTS) TURN API
    if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
      try {
        const sid = process.env.TWILIO_ACCOUNT_SID.trim();
        const auth = Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN.trim()}`).toString('base64');
        const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Tokens.json`, {
          method: 'POST',
          headers: { Authorization: `Basic ${auth}` },
          signal: AbortSignal.timeout(8000)
        });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data?.ice_servers) && data.ice_servers.length > 0) {
            return { iceServers: [...baseStun, ...data.ice_servers], hasTurn: true, provider: 'twilio' };
          }
        }
      } catch (err) {
        console.warn('[ICE] Twilio NTS TURN fetch warning:', err.message);
      }
    }

    // 4. Custom TURN Server (e.g. Coturn / Xirsys via env vars)
    if (process.env.TURN_URLS && process.env.TURN_USERNAME && process.env.TURN_CREDENTIAL) {
      const urls = process.env.TURN_URLS.split(',').map((u) => u.trim()).filter(Boolean);
      if (urls.length > 0) {
        return {
          iceServers: [
            ...baseStun,
            {
              urls,
              username: process.env.TURN_USERNAME.trim(),
              credential: process.env.TURN_CREDENTIAL.trim()
            }
          ],
          hasTurn: true,
          provider: 'custom-turn'
        };
      }
    }

    return {
      iceServers: baseStun,
      hasTurn: false,
      provider: 'stun-only'
    };
  }
}

export const dailyService = new DailyService();
