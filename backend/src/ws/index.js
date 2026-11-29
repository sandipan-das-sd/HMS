const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');
const { env } = require('../config/env');
const db = require('../db/pool');

let io = null;

const hospitalRoom = (hospitalId) => `hospital:${hospitalId}`;

/**
 * Attaches Socket.IO to the existing HTTP server (same port as the REST API,
 * so no extra port to open/expose). Auth mirrors `middleware/auth.js`: the
 * client sends its JWT once at connect time, and the socket is dropped into
 * a room scoped to that token's hospitalId — the server never trusts a
 * hospitalId coming from the client.
 *
 * Usage from the client: io(URL, { path: env.WS_PATH, auth: { token } })
 */
function initWebSocket(httpServer) {
  io = new Server(httpServer, {
    path: env.WS_PATH,
    cors: { origin: env.CORS_ORIGINS, credentials: true },
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || (socket.handshake.headers.authorization || '').split(' ')[1];
      if (!token) return next(new Error('Unauthorized'));

      const payload = jwt.verify(token, env.JWT_SECRET);
      const { rows } = await db.query('SELECT id, hospital_id FROM users WHERE id = $1', [payload.sub]);
      const user = rows[0];
      if (!user || user.hospital_id !== payload.hospitalId) return next(new Error('Unauthorized'));

      socket.hospitalId = user.hospital_id;
      socket.userId = user.id;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(hospitalRoom(socket.hospitalId));
  });

  return io;
}

/** Push a real-time event to every connected client of one hospital (and no one else's). */
function broadcastToHospital(hospitalId, event, payload) {
  if (!io) return; // WebSocket not initialised (e.g. unit tests) — no-op, never throws
  io.to(hospitalRoom(hospitalId)).emit(event, payload);
}

function closeWebSocket() {
  return io ? io.close() : Promise.resolve();
}

module.exports = { initWebSocket, broadcastToHospital, closeWebSocket };
