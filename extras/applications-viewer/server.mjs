#!/usr/bin/env node
// Local viewer for job applications. Reads the career-ops tracker; status changes go through set-status.mjs.
// Runs on this computer only (127.0.0.1) and sends nothing anywhere.
// `node server.mjs --sample` shows made-up applications from a temporary folder instead of yours.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { load as loadYaml } from 'js-yaml';
import { getCodeRoot, getDataRoot, getProfilePath, resolveTrackerPath } from '../../path-resolver.mjs';
import { resolveColumns, parseTrackerRow, firstLinkTarget } from '../../tracker-parse.mjs';
import { makeSample } from './sample/sample.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 4380;
const SAMPLE = process.argv.includes('--sample');
if (SAMPLE) {
  // Point everything, set-status.mjs included, at the temporary folder so your own tracker is never touched.
  for (const k of ['CAREER_OPS_DATA_DIR', 'CAREER_OPS_TRACKER', 'CAREER_OPS_PROFILE', 'CAREER_OPS_PIPELINE']) delete process.env[k];
  process.env.CAREER_OPS_ROOT = makeSample(PORT);
}
const ROOT = getDataRoot(), CODE = getCodeRoot();
const HOSTS = new Set([`localhost:${PORT}`, `127.0.0.1:${PORT}`]);
const STATES = ['Evaluated', 'Applied', 'Responded', 'Assessment', 'Interview', 'Offer', 'Hired', 'Rejected', 'Discarded'];
const SAVED = path.join(ROOT, 'data', 'applications-viewer');
const EDITS = path.join(SAVED, 'edits.json');
const text = f => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
const json = f => { const t = text(f); return t ? JSON.parse(t) : {}; };

// Your name (for download file names) and country (for the autofill extension) come from config/profile.yml.
function profile() {
  let p; try { p = loadYaml(text(getProfilePath(ROOT))); } catch { /* unreadable profile: carry on without it */ }
  return { name: p?.candidate?.full_name || '', country: p?.location?.country || '' };
}

function files(num) {
  const id = String(num).padStart(3, '0') + '-', out = path.join(ROOT, 'output');
  const all = fs.existsSync(out) ? fs.readdirSync(out).filter(f => f.startsWith(id) && f.endsWith('.pdf') && !f.includes('overflow')).sort() : [];
  const last = kind => all.filter(f => f.includes(`-${kind}-`)).pop();
  return { resume: last('cv') && path.join(out, last('cv')), cover: last('cover') && path.join(out, last('cover')) };
}

function history() {
  const log = {};
  for (const line of text(path.join(path.dirname(resolveTrackerPath(ROOT)), 'status-log.tsv')).split('\n')) {
    const [num, date, from, to] = line.split('\t');
    if (!/^\d+$/.test(num || '')) continue;
    log[num] ||= [];
    if (to === '-') log[num].pop(); // an undo cancels the change before it
    else log[num].push({ date, from, to });
  }
  return log;
}

function applications() {
  const lines = text(resolveTrackerPath(ROOT)).split('\n'), cols = resolveColumns(lines);
  const packets = json(path.join(SAVED, 'packets.json')), edits = json(EDITS), log = history(), rows = [];
  for (const line of lines) {
    const r = parseTrackerRow(line, cols);
    if (!r || !Number(r.num)) continue;
    const p = packets[r.num] || {}, f = files(r.num), h = log[r.num] || [];
    const sent = h.filter(x => x.to === 'Applied').pop();
    rows.push({
      num: Number(r.num), date: r.date, company: r.company, role: r.role, score: parseFloat(r.score) || null, status: r.status, notes: r.notes,
      ...p, url: p.url || firstLinkTarget(r.url || '') || '', history: h, submitted: sent?.date || '',
      answers: (p.answers || []).map((a, i) => ({ ...a, a: edits[r.num]?.[i] ?? a.a })),
      cover: edits[r.num]?.cover ?? p.cover ?? '',
      resumeFile: f.resume && path.basename(f.resume), coverFile: f.cover && path.basename(f.cover), report: firstLinkTarget(r.report || '') || '',
    });
  }
  return rows;
}

const send = (res, code, body, type = 'application/json; charset=utf-8') => {
  res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; frame-ancestors 'self'" });
  res.end(Buffer.isBuffer(body) || typeof body === 'string' ? body : JSON.stringify(body));
};
const body = req => new Promise((ok, no) => { let s = ''; req.on('data', d => { s += d; if (s.length > 1e5) { no(Error('Too large')); req.destroy(); } }); req.on('end', () => { try { ok(JSON.parse(s)); } catch { no(Error('Bad request')); } }); });

http.createServer(async (req, res) => {
  try {
    if (!HOSTS.has(req.headers.host)) return send(res, 403, { error: 'Local use only' });
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (req.method === 'GET') {
      if (url.pathname === '/') return send(res, 200, fs.readFileSync(path.join(HERE, 'index.html')), 'text/html; charset=utf-8');
      if (url.pathname === '/api/applications') return send(res, 200, { states: STATES, ...profile(), rows: applications() });
      if (SAMPLE && /^\/sample\/jobs\/\d+$/.test(url.pathname)) return send(res, 200, fs.readFileSync(path.join(HERE, 'sample', 'form.html')), 'text/html; charset=utf-8');
      const m = url.pathname.match(/^\/file\/(\d+)\/(resume|cover|report)$/);
      if (m && m[2] !== 'report') { const f = files(m[1])[m[2]]; if (f) return send(res, 200, fs.readFileSync(f), 'application/pdf'); }
      if (m && m[2] === 'report') { const n = m[1].padStart(3, '0') + '-', d = path.join(ROOT, 'reports'), f = fs.readdirSync(d).find(x => x.startsWith(n) && x.endsWith('.md')); if (f) return send(res, 200, fs.readFileSync(path.join(d, f)), 'text/plain; charset=utf-8'); }
      return send(res, 404, { error: 'Not found' });
    }
    // Writes: same-origin JSON only, so another website cannot trigger them.
    if (req.method !== 'POST' || !HOSTS.has((req.headers.origin || '').replace('http://', '')) || !/^application\/json/.test(req.headers['content-type'] || '')) return send(res, 403, { error: 'Not allowed' });
    const b = await body(req), row = applications().find(r => r.num === Number(b.num));
    if (!row) return send(res, 404, { error: 'No such application' });
    if (url.pathname === '/api/status') {
      if (!STATES.includes(b.status)) return send(res, 400, { error: 'Unknown status' });
      if (b.date && !/^\d{4}-\d{2}-\d{2}$/.test(b.date)) return send(res, 400, { error: 'Use a full date' });
      const args = ['set-status.mjs', '--row', String(row.num), ...(b.undo ? ['--undo'] : [b.status, '--source', 'web', '--detach-jd-archive', ...(b.date ? ['--on', b.date] : [])]), '--json'];
      return execFile(process.execPath, args, { cwd: CODE, timeout: 30000 }, (err, out, errOut) => err ? send(res, 409, { error: (errOut || err.message).trim().slice(0, 300) }) : send(res, 200, { ok: true }));
    }
    if (url.pathname === '/api/answer') {
      const key = b.key === 'cover' ? 'cover' : Number(b.key);
      if (key !== 'cover' && !row.answers[key] || typeof b.text !== 'string') return send(res, 400, { error: 'Bad answer' });
      const e = json(EDITS); (e[row.num] ||= {})[key] = b.text;
      fs.mkdirSync(SAVED, { recursive: true });
      fs.writeFileSync(EDITS + '.tmp', JSON.stringify(e, null, 1)); fs.renameSync(EDITS + '.tmp', EDITS);
      return send(res, 200, { ok: true });
    }
    send(res, 404, { error: 'Not found' });
  } catch (e) { send(res, 500, { error: e.message }); }
}).listen(PORT, '127.0.0.1', () => console.log(`Applications viewer${SAMPLE ? ' (sample data)' : ''}: http://localhost:${PORT}`));
