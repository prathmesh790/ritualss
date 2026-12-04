import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';
import { corsOriginValidator, env } from '../config/env.js';
import { logger } from '../config/logger.js';

let ioInstance = null;

export function getUserRoom(userId) {
  return `user:${String(userId)}`;
}

/**
 * Attach Socket.IO to the HTTP server with JWT authentication on handshake.
 * Joins each authenticated user exclusively to their personal room `user:<userId>`.
 */
export function initSocketServer(httpServer) {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: corsOriginValidator,
      credentials: true,
    },
  });

  ioInstance.use((socket, next) => {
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
      socket.user = {
        id: String(payload.sub),
        role: payload.role,
        handle: payload.handle,
      };
      return next();
    } catch {
      return next(new Error('Invalid or expired real-time session token.'));
    }
  });

  ioInstance.on('connection', (socket) => {
    const room = getUserRoom(socket.user.id);
    socket.join(room);
    logger.info('Socket client connected', { userId: socket.user.id, role: socket.user.role });
  });

  return ioInstance;
}

/**
 * Emit an event only to specific user IDs (e.g., host followers or group participants).
 */
export function emitToUsers(userIds, eventName, payload) {
  if (!ioInstance || !Array.isArray(userIds) || userIds.length === 0) return;
  const uniqueRooms = [...new Set(userIds.map((id) => getUserRoom(id)))];
  let emitter = ioInstance;
  for (const room of uniqueRooms) {
    emitter = emitter.to(room);
  }
  emitter.emit(eventName, payload);
}

export function getSocketServer() {
  return ioInstance;
}
