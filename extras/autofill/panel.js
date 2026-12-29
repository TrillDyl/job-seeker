// The small report shown after filling.
globalThis.__jobPanel = d => {
  document.getElementById('job-autofill')?.remove();
  const host = document.createElement('div'); host.id = 'job-autofill';
  const s = host.attachShadow({ mode: 'closed' });
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  const css = el('style', `:host{all:initial}.p{position:fixed;right:16px;bottom:16px;z-index:2147483647;width:340px;max-height:70vh;overflow:auto;background:#fff;color:#111;border:1px solid #bbb;border-radius:8px;padding:16px;font:14px/1.45 "Helvetica Neue",Arial,sans-serif;box-shadow:0 6px 24px #0003}
b{display:block;font-size:16px;padding-right:32px}h4{margin:14px 0 4px;font-size:14px}ul{margin:0;padding:0;list-style:none}li{display:flex;gap:8px;justify-content:space-between;align-items:start;padding:5px 0;border-top:1px solid #eee}span{min-width:0;overflow-wrap:anywhere}small{display:block;color:#666}
button{font:inherit;border:1px solid #bbb;background:#fff;color:#111;border-radius:5px;padding:3px 9px;cursor:pointer;flex:none}button:focus-visible{outline:2px solid #111}.x{position:absolute;right:12px;top:12px}.w{background:#fff3cd;padding:8px 10px;border-radius:5px;margin-top:10px}p{margin:8px 0 0}`);
  const p = el('div', '', 'p'); p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Autofill report');
  const x = el('button', 'Close', 'x'); x.onclick = () => host.remove(); p.append(x);
  p.append(el('b', d.job ? `${d.job.company}: ${d.job.role}` : 'Autofill'));
  const warn = t => p.append(el('p', t, 'w'));
  if (d.job?.applied) warn(`Your tracker already says “${d.job.applied}” for this job.`);
  if (d.error) warn(d.error);
  else {
    if (d.blocked) warn('The page tried to submit while I was filling it, and I stopped that. Check whether it went through before you submit.');
    if (d.job.warning) warn(d.job.warning);
    const list = (title, items, copy) => {
      if (!items.length) return;
      p.append(el('h4', `${title} (${items.length})`)); const ul = el('ul');
      for (const it of items) {
        const li = el('li'), t = el('span', it.q.slice(0, 110)); if (it.why) t.append(el('small', it.why)); li.append(t);
        if (it.a) { const c = el('button', 'Copy'); c.onclick = async () => { await navigator.clipboard.writeText(it.a); c.textContent = 'Copied'; }; li.append(c); }
        if (it.i !== undefined) { const b = el('button', 'Show'); b.onclick = () => chrome.runtime.sendMessage({ show: it.i, frameId: d.frameId }); li.append(b); }
        ul.append(li);
      }
      p.append(ul);
    };
    list('Needs you', d.needs); list('Check these', d.check); list('Prepared, but not found on this page', d.copy); list('Filled', d.filled);
    p.append(el('p', 'Review everything, then submit it yourself. Afterwards, mark it as submitted in the viewer.'));
  }
  s.append(css, p); document.documentElement.append(host);
};
