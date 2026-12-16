import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';
import { corsOriginValidator, env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { ACCOUNT_STATUS } from '../constants/index.js';
import { User } from '../models/User.js';

let ioInstance = null;

export function getUserRoom(userId) {
  return `user:${String(userId)}`;
}

export function getRoleRoom(role) {
  return `role:${String(role)}`;
}

/**
 * Attach Socket.IO to the HTTP server with JWT + live user status verification on handshake.
 * Joins each authenticated user to `user:<userId>` and `role:<role>`.
 */
export function initSocketServer(httpServer) {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: corsOriginValidator,
      credentials: true,
    },
  });

  ioInstance.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization?.startsWith('Bearer ')
          ? socket.handshake.headers.authorization.slice(7)
          : null);

      if (!token) {
        return next(new Error('Authentication required for real-time updates.'));
      }

      const payload = jwt.verify(token, env.jwtSecret);
      const user = await User.findById(payload.sub);
      if (!user) {
        return next(new Error('Account associated with this token no longer exists.'));
      }
      if (user.status === ACCOUNT_STATUS.PENDING || user.status === ACCOUNT_STATUS.SUSPENDED) {
        return next(new Error('Account is not eligible for real-time updates.'));
      }

      socket.user = {
        id: String(user._id),
        role: user.role,
        handle: user.handle,
      };
      return next();
    } catch {
      return next(new Error('Invalid or expired real-time session token.'));
    }
  });

  ioInstance.on('connection', (socket) => {
    socket.join(getUserRoom(socket.user.id));
    socket.join(getRoleRoom(socket.user.role));
    logger.info('Socket client connected', { userId: socket.user.id, role: socket.user.role });
  });

  return ioInstance;
}

/**
 * Emit an event only to specific user IDs (e.g., host followers or group participants).
 */
export function emitToUsers(userIds, eventName, payload) {
  if (!ioInstance || !Array.isArray(userIds) || userIds.length === 0) return;
  const uniqueRooms = [...new Set(userIds.filter(Boolean).map((id) => getUserRoom(id)))];
  if (uniqueRooms.length === 0) return;
  let emitter = ioInstance;
  for (const room of uniqueRooms) {
    emitter = emitter.to(room);
  }
  emitter.emit(eventName, payload);
}

/**
 * Emit an event to all authenticated clients holding a specific role (e.g., admin).
 */
export function emitToRole(role, eventName, payload) {
  if (!ioInstance || !role) return;
  ioInstance.to(getRoleRoom(role)).emit(eventName, payload);
}

export function getSocketServer() {
  return ioInstance;
}
