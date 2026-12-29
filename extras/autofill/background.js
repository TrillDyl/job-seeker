// Click the toolbar button on an open application form. This finds the matching job in the
// local viewer, fills the form, and shows what is left. It has no code that submits a form.
const VIEWER = 'http://localhost:4380';

// The part of a job link that identifies the posting: a UUID, a long number, or a Workday R-number.
const jobIds = url => url.match(/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}|\bR\d{4,}|(?<=_)R\d{4,}|\d{7,}/gi) || [];

const inTab = (tabId, func, args = [], frameIds) =>
  chrome.scripting.executeScript({ target: frameIds ? { tabId, frameIds } : { tabId }, func, args });

async function show(tabId, data) {
  await chrome.scripting.executeScript({ target: { tabId }, files: ['panel.js'] });
  await inTab(tabId, d => globalThis.__jobPanel(d), [data]);
}

async function pdf(num, kind) {
  const r = await fetch(`${VIEWER}/file/${num}/${kind}`);
  if (!r.ok) throw Error(`Could not read the ${kind} PDF`);
  let s = '';
  for (const b of new Uint8Array(await r.arrayBuffer())) s += String.fromCharCode(b);
  return btoa(s);
}

async function fill(tab) {
  if (/(^|\.)linkedin\.com$/.test(new URL(tab.url).hostname)) return { error: 'Not on LinkedIn. Open the job on the company’s own careers page.' };
  let rows, country; // country is location.country in config/profile.yml
  try { ({ rows, country } = await (await fetch(`${VIEWER}/api/applications`)).json()); }
  catch { return { error: 'The applications viewer isn’t running. Double-click “Open Applications”, then try again.' }; }

  const here = jobIds(tab.url).map(s => s.toLowerCase());
  const row = rows.find(r => jobIds(r.url || '').some(id => here.includes(id.toLowerCase())));
  if (!row) return { error: 'This page doesn’t match a prepared application. Nothing was filled.' };
  const job = { num: row.num, company: row.company, role: row.role, warning: row.warning || '', applied: row.status !== 'Evaluated' ? row.status : '' };

  await chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, files: ['fill.js'] });
  const probes = await chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, func: () => globalThis.__jobFill?.hasForm() });
  const frame = probes.find(p => p.result);
  if (!frame) return { job, error: 'No application form on this page yet. Click Apply, then try again.' };

  // Contact facts that are identical in every other prepared application fill gaps in this one.
  const facts = {};
  for (const r of rows) for (const a of r.answers) if (a.kind === 'ready' && a.a) (facts[a.q] ||= new Set()).add(a.a);
  const shared = Object.entries(facts).filter(([, v]) => v.size === 1).map(([q, v]) => ({ q, a: [...v][0] }));

  const files = {};
  if (row.resumeFile) files.resume = await pdf(row.num, 'resume');
  if (row.coverFile) files.cover = await pdf(row.num, 'cover');
  const [{ result }] = await inTab(tab.id, d => globalThis.__jobFill.run(d),
    [{ company: row.company, answers: row.answers, cover: row.cover || '', shared, files, country }], [frame.frameId]);
  return { job, frameId: frame.frameId, ...result };
}

chrome.action.onClicked.addListener(async tab => {
  let out;
  try { out = await fill(tab); } catch (e) { out = { error: `Stopped: ${e.message}` }; }
  try { await show(tab.id, out); } catch { chrome.action.setBadgeText({ tabId: tab.id, text: '!' }); }
});

// "Show" in the panel scrolls to a field, which may sit in an embedded frame.
chrome.runtime.onMessage.addListener((m, sender) => {
  if (m.show !== undefined && sender.tab) inTab(sender.tab.id, i => globalThis.__jobFill?.show(i), [m.show], [m.frameId]);
});
