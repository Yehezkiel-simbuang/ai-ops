// Setup dari link GitHub: periksa repositori, buat run dari hasilnya, dan kelola token baca-saja untuk repo privat.
import { Router } from 'express';
import { z } from 'zod';
import * as Repo from '../../repo-setup.js';
import { handle, parse } from '../handle.js';

const analyzeBody = z.object({ url: z.string().min(1).max(300), token: z.string().max(300).optional(), branch: z.string().max(100).optional() });
const runBody = z.object({
  url: z.string().min(1).max(300), serverId: z.coerce.number().int().positive(), branch: z.string().max(100).optional(),
  method: z.enum(['native', 'compose', 'docker']).optional(), skip: z.array(z.string().max(60)).max(30).optional(), scope: z.enum(['all', 'ready']).optional(),
  dir: z.string().max(200).optional(), port: z.coerce.number().int().nullish(), domain: z.string().max(253).optional(),
  maxTurns: z.coerce.number().int().min(3).max(200).optional(), tokenBudget: z.coerce.number().int().min(1000).max(5_000_000).optional()
});

export function repoRoutes(): Router {
  const r = Router();
  r.post('/repo/analyze', handle((req) => { const b = parse(analyzeBody, req.body); return Repo.analyze(b.url, { token: b.token, branch: b.branch }); }));
  r.post('/repo/runs', handle((req) => { const b = parse(runBody, req.body); return Repo.createRun({ ...b, port: b.port ?? undefined }); }));
  r.get('/repo/tokens', handle(() => Repo.tokens()));
  r.post('/repo/forget', handle((req) => Repo.forgetToken(parse(z.object({ url: z.string().min(1).max(300) }), req.body).url)));
  return r;
}
