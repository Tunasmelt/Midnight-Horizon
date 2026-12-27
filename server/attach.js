// Puts the room server on an http server. Used by the function on Vercel and by `npm start`.
import { WebSocketServer } from 'ws';
import { Rooms, SIZE } from './rooms.js';

/** Only the game's own pages may connect. */
export const sameSite = req => {
  const from = req.headers.origin, here = req.headers['x-forwarded-host'] || req.headers.host;
  try { return !!from && !!here && new URL(from).host === here; } catch { return false; }
};
export function attach(server, { path = '/api/ws', most = 600 } = {}) {
  const rooms = new Rooms(), wss = new WebSocketServer({ server, maxPayload: SIZE + 1000, perMessageDeflate: false, verifyClient: ({ req }) => sameSite(req) && wss.clients.size < most && new URL(req.url, 'http://x').pathname === path });
  // Vercel sets this header itself, so it can be believed there and nowhere else.
  const who = req => (process.env.VERCEL ? String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() : '') || req.socket.remoteAddress || '';
  wss.on('connection', (ws, req) => {
    const line = rooms.open({ send: m => { if (ws.readyState === 1 && ws.bufferedAmount < 1e6) ws.send(m); }, close: () => ws.close() }, who(req));
    ws.on('message', (data, binary) => { if (!binary) line.hear(String(data)); }); ws.on('close', () => line.close()); ws.on('error', () => ws.terminate());
  });
  setInterval(() => rooms.sweep(), 2000).unref(); return { rooms, wss };
}
