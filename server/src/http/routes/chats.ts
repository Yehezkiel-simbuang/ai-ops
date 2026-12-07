// Chat per server dengan penjaga audit: sesi, pesan, persetujuan perintah.
import { Router } from 'express';
import { z } from 'zod';
import * as Chat from '../../chat.js';
import { handle, idParam, parse, strParam } from '../handle.js';

const messageBody = z.object({ content: z.string().min(1).max(4000) });

export function chatRoutes(): Router {
  const r = Router();
  r.get('/servers/:id/chat', handle((req) => Chat.current(idParam(req))));
  r.get('/servers/:id/chat/history', handle((req) => Chat.pastSessions(idParam(req))));
  r.post('/servers/:id/chat/new', handle((req) => Chat.fresh(idParam(req))));
  r.get('/chats/:id', handle((req) => Chat.detail(strParam(req))));
  r.post('/chats/:id/continue', handle((req) => Chat.continueFrom(strParam(req))));
  r.post('/chats/:id/messages', handle((req) => Chat.send(strParam(req), parse(messageBody, req.body).content)));
  r.post('/chats/:id/resume', handle((req) => Chat.resume(strParam(req))));
  r.post('/chats/:id/stop', handle(async (req) => { await Chat.stop(strParam(req)); return Chat.detail(strParam(req)); }));
  r.post('/chat-commands/:id/approve', handle((req) => Chat.decide(idParam(req), true, undefined, parse(z.object({ acknowledged: z.boolean().optional() }), req.body ?? {}).acknowledged === true)));
  r.post('/chat-commands/:id/reject', handle((req) => Chat.decide(idParam(req), false, parse(z.object({ reason: z.string().max(300).optional() }), req.body).reason)));
  return r;
}
