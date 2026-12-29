// Fills fields on the page. It never presses Enter and never clicks a submit button.
(() => {
  if (globalThis.__jobFill) return;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const clean = s => (s || '').replace(/[✱*]/g, ' ').replace(/\s+/g, ' ').trim();
  // "Denver, CO" and "CO" both read as Colorado. Only capitals after a comma, or on their own, count as a state.
  const STATES = Object.fromEntries('AL:Alabama AK:Alaska AZ:Arizona AR:Arkansas CA:California CO:Colorado CT:Connecticut DE:Delaware DC:District_of_Columbia FL:Florida GA:Georgia HI:Hawaii ID:Idaho IL:Illinois IN:Indiana IA:Iowa KS:Kansas KY:Kentucky LA:Louisiana ME:Maine MD:Maryland MA:Massachusetts MI:Michigan MN:Minnesota MS:Mississippi MO:Missouri MT:Montana NE:Nebraska NV:Nevada NH:New_Hampshire NJ:New_Jersey NM:New_Mexico NY:New_York NC:North_Carolina ND:North_Dakota OH:Ohio OK:Oklahoma OR:Oregon PA:Pennsylvania RI:Rhode_Island SC:South_Carolina SD:South_Dakota TN:Tennessee TX:Texas UT:Utah VT:Vermont VA:Virginia WA:Washington WV:West_Virginia WI:Wisconsin WY:Wyoming'.split(' ').map(x => x.replace(/_/g, ' ').split(':')));
  const states = s => s.replace(/(^|,\s*)([A-Z]{2})(?=\s*(?:$|[,(]))/g, (all, before, code) => STATES[code] ? before + STATES[code] : all);
  const norm = s => states(clean(s)).toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9+$%]+/g, ' ')
    .replace(/\bsaint\b/g, 'st').replace(/\s*\+\d+$/, '').trim();
  const visible = e => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);
  const SENSITIVE = /salar|compensation|pay expect|expected pay|sponsor|visa|work permit|authori[sz]|citizen|criminal|convict|felon|disab|veteran|gender|\brace\b|ethnic|hispanic|pronoun|demograph|orientation/i;

  // Questions that employers word differently but that ask the same thing. First match wins.
  const TOPICS = [
    ['sponsor', /sponsor|\bvisa\b|work permit/i], ['authorized', /authori[sz]ed to work|work authori[sz]ation|legally (able|allowed|eligible)/i],
    ['salary', /salar|compensation|expected pay|pay expect/i], ['pronouns', /pronoun|demograph/i],
    ['heard', /(how|where) did you (first )?(hear|see|find|learn)/i],
    ['relatives', /relatives/i], ['worked-here', /ever worked (at|for)/i], ['employee', /current(ly)? an? employee/i],
    ['relocate', /relocat|located in the postings? location|located in the posting.s location/i], ['travel', /travel/i], ['notice', /notice period/i],
    ['linkedin', /linked ?in/i], ['portfolio', /portfolio|github|personal website|^website$/i],
    ['email', /^e-?mail( address)?$/i], ['phone', /^(what is your )?(mobile |cell )?phone( number)?$/i],
    ['first', /^(legal )?first name$/i], ['last', /^(legal )?last name$|^surname$/i],
    ['preferred', /preferred (first )?name/i], ['legal', /^(full )?legal name$|legal first and last name/i],
    ['full', /^(full )?name$|^first and last name$/i],
    ['state', /state of residence|state province|which (u ?s ?)?state|^state$/i],
    ['where', /where are you (currently )?(located|based)|current location|^location( city)?$|^city$/i],
    ['company', /^current (company|employer)( name)?$/i],
  ];
  // "Authorized without needing sponsorship?" flips the usual answer, so it always goes to the person.
  const MIXED = /(authori[sz]ed|eligible|able|allowed).{0,80}without.{0,40}(sponsor|visa)/i;
  const topic = s => { if (MIXED.test(s)) return 'mixed'; const t = clean(s).replace(/\(optional\)|\(required\)/i, '').replace(/u\.s\./gi, 'US').replace(/[()/?:.]/g, ' ').replace(/\s+/g, ' ').trim(); return TOPICS.find(([, re]) => re.test(t))?.[0]; };
  const STOP = new Set('a an and are as at be been by can did do does have how i if in is it its me of on or our please tell that the this to us was we were what when which with would you your optional required select all'.split(' '));
  const words = s => new Set(norm(s).split(' ').filter(w => w && !STOP.has(w)).map(w => w.replace(/(ing|ed|s)$/, '')));
  function alike(a, b) {
    const A = words(a), B = words(b); let n = 0;
    for (const w of A) if (B.has(w)) n++;
    return n < 2 ? 0 : n / Math.min(A.size, B.size);
  }

  const root = () => {
    const file = [...document.querySelectorAll('input[type=file]')].find(f => isResume(f));
    return file && (file.closest('form') || file.closest('.ashby-application-form-container') || document.body);
  };
  const fileText = f => clean([f.id, f.name, f.dataset.testid, f.labels?.[0]?.innerText, f.getAttribute('aria-label'), f.closest('[data-field-path],[role=group],fieldset')?.innerText?.slice(0, 80)].join(' ')).replace(/_/g, ' ');
  const isCover = f => /cover.?letter/i.test(fileText(f));
  const isResume = f => !isCover(f) && /resume|résumé|\bcv\b/i.test(fileText(f)) && !/autofill/i.test(fileText(f));

  function label(e) {
    const entry = e.closest('[data-field-path]')?.querySelector('.ashby-application-form-question-title');
    if (entry) return clean(entry.innerText);
    const by = (e.getAttribute('aria-labelledby') || '').split(/\s+/).map(i => i && document.getElementById(i)?.innerText).filter(Boolean).join(' ');
    if (e.type === 'radio' || e.type === 'checkbox') {
      const box = e.closest('fieldset,[role=radiogroup],[role=group],.application-question');
      return clean(box?.querySelector('legend,.application-label,.text')?.innerText || (e.type === 'checkbox' ? e.labels?.[0]?.innerText : ''));
    }
    return clean(e.labels?.[0]?.innerText || by || e.getAttribute('aria-label') || e.placeholder);
  }

  const TEXTS = 'Receive text message updates?';
  // One entry per question on the form.
  function fields(r) {
    const out = [], seen = new Set();
    for (const e of r.querySelectorAll('input,textarea,select')) {
      const type = (e.type || '').toLowerCase();
      if (['hidden', 'file', 'submit', 'button', 'search', 'image', 'reset', 'password'].includes(type) || e.disabled || /captcha/i.test(e.name + e.id) || (e.closest('[aria-hidden=true]') && !e.closest('[role=radio]'))) continue;
      // Rippling draws its choices as boxes around a hidden radio button.
      const boxes = type === 'radio' && e.closest('[role=radio]') && e.closest('[role=radiogroup]');
      if (boxes) { if (!seen.has(boxes)) { seen.add(boxes); const options = [...boxes.querySelectorAll('[role=radio]')]; out.push({ e: options[0], kind: 'boxes', q: /sms/i.test(e.name) ? TEXTS : label(e) || clean(boxes.innerText).slice(0, 110), options, need: false }); } continue; }
      const entry = e.closest('[data-field-path]');
      // A phone field can carry its own Yes/No about text messages. That is a separate question.
      const texting = (type === 'checkbox' || type === 'radio') && !!entry?.querySelector('input[type=tel]');
      const pair = entry && (type === 'checkbox') && [...entry.querySelectorAll('button')].filter(b => b.type !== 'submit' && /^(yes|no)$/i.test(b.innerText.trim()));
      if (pair?.length === 2) { if (!seen.has(entry)) { seen.add(entry); out.push({ e: pair[0], kind: 'buttons', q: texting ? TEXTS : label(e), options: pair, need: !!entry.querySelector('[class*=_required]') }); } continue; }
      if (!visible(e) && !(type === 'radio' || type === 'checkbox')) continue;
      const need = e.required || e.getAttribute('aria-required') === 'true' || !!entry?.querySelector('[class*=_required]');
      if (type === 'radio' || type === 'checkbox') {
        const key = entry || e.closest('fieldset,[role=radiogroup],.application-question') || e.name || e;
        if (seen.has(key)) continue; seen.add(key);
        const options = key instanceof Element && key !== e ? [...key.querySelectorAll(`input[type=${type}]`)] : [...r.querySelectorAll(`input[type=${type}]`)].filter(x => x.name && x.name === e.name);
        out.push({ e, kind: type, q: texting ? TEXTS : label(e), options: options.length ? options : [e], need });
      } else if (e.getAttribute('role') === 'combobox') { const q = label(e); if (!(/^(search|select\W*)$/i.test(q) && e.value)) out.push({ e, kind: 'menu', q, need }); } // skips a preset phone code
      else {
        const q = label(e);
        if (q) out.push({ e, kind: e.tagName === 'SELECT' ? 'select' : 'text', q, need });
      }
    }
    return out;
  }

  const menuBox = e => e.closest('[class*=select__control],[class*=control]') || e.parentElement;
  const optionText = o => clean(o.labels?.[0]?.innerText || o.innerText || o.value);
  function value(f) {
    if (f.kind === 'text') return f.e.value.trim();
    if (f.kind === 'select') return f.e.value ? clean(f.e.selectedOptions[0]?.text) : '';
    if (f.kind === 'menu') return clean(menuBox(f.e)?.querySelector('[class*=single-value],[class*=singleValue]')?.innerText) || f.e.value.trim();
    if (f.kind === 'buttons') return f.options.filter(b => /active|selected/i.test(b.className) || b.getAttribute('aria-pressed') === 'true').map(optionText).join('');
    if (f.kind === 'boxes') return f.options.filter(o => o.getAttribute('aria-checked') === 'true').map(optionText).join('');
    return f.options.filter(o => o.checked).map(optionText).join('; ');
  }

  function type(e, text) {
    const proto = e.tagName === 'TEXTAREA' ? HTMLTextAreaElement : HTMLInputElement;
    e.focus();
    Object.getOwnPropertyDescriptor(proto.prototype, 'value').set.call(e, text);
    e.dispatchEvent(new Event('input', { bubbles: true }));
    e.dispatchEvent(new Event('change', { bubbles: true }));
  }
  // The exact option only. For places, the same place with "United States" on the end also counts,
  // so "Portland, Maine" can never land on Portland, Oregon.
  function pick(options, want, loose) {
    const w = norm(want), t = options.map(o => norm(optionText(o)));
    const same = t.flatMap((x, i) => x === w ? [i] : []);
    if (same.length) return options[same[0]];
    const us = loose ? t.findIndex(x => [' united states', ' usa', ' us'].some(s => x === w + s)) : -1;
    return us < 0 ? null : options[us];
  }
  const mouse = (e, ...kinds) => { for (const k of kinds) e.dispatchEvent(new MouseEvent(k, { bubbles: true, cancelable: true, button: 0, view: window })); };
  async function menu(f, want) {
    f.e.focus();
    if (!document.hasFocus()) f.e.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    if (f.e.getAttribute('aria-expanded') === 'false') { mouse(menuBox(f.e), 'mousedown', 'mouseup'); await sleep(80); }
    type(f.e, want);
    const place = f.t === 'where' || f.t === 'country';
    for (let i = 0; i < 12; i++) {
      await sleep(250);
      const list = document.getElementById(f.e.getAttribute('aria-controls') || f.e.getAttribute('aria-owns') || '');
      const o = pick([...(list || document).querySelectorAll('[role=option]')].filter(visible), want, place);
      if (!o) continue;
      const text = optionText(o);
      mouse(o, 'mousedown', 'mouseup', 'click');
      await sleep(200);
      return norm(value(f)) === norm(text) || (f.t === 'country' && value(f) === '+1');
    }
    type(f.e, ''); // leave no half-typed text behind
    f.e.blur();
    return false;
  }
  async function put(f, want) {
    if (f.e.id === 'location-input') { // Lever's own place list
      type(f.e, want);
      for (const k of ['keydown', 'keyup']) f.e.dispatchEvent(new KeyboardEvent(k, { bubbles: true, key: 'a' })); // its lookup starts on a key press
      for (let i = 0; i < 12; i++) {
        await sleep(250);
        const o = pick([...f.e.parentElement.querySelectorAll('.dropdown-location')].filter(visible), want, true);
        if (o) { mouse(o, 'mousedown', 'mouseup', 'click'); await sleep(200); return norm(value(f)).startsWith(norm(want)); }
      }
      type(f.e, ''); return false;
    }
    if (f.t === 'where' && f.kind === 'text' && /(^|\.)rippling\.com$/.test(location.hostname)) return menu(f, want);
    if (f.kind === 'text') { type(f.e, want); f.e.blur(); await sleep(60); return value(f) === want.trim() || (f.e.type === 'tel' && value(f).replace(/\D/g, '').endsWith(want.replace(/\D/g, ''))); }
    if (f.kind === 'menu') return menu(f, want);
    if (f.kind === 'select') { const o = pick([...f.e.options], want); if (!o) return false; f.e.value = o.value; f.e.dispatchEvent(new Event('change', { bubbles: true })); return true; }
    if (/(^|\.)lever\.co$/.test(location.hostname)) return false; // Lever can raise a check on scripted clicks, so choices stay with the person
    if (f.kind === 'boxes') { // "Yes" may be written "Yes - I consent...", but only for the text-message question
      const o = pick(f.options, want) || (f.q === TEXTS && /^(yes|no)$/i.test(want) && f.options.find(x => norm(optionText(x)).startsWith(norm(want) + ' ')));
      if (!o) return false;
      o.click(); await sleep(200);
      return o.getAttribute('aria-checked') === 'true';
    }
    const wants = f.kind === 'checkbox' ? want.split(/;\s*/) : [want];
    const hits = wants.map(w => pick(f.options, w));
    if (hits.some(h => !h)) return false;
    for (const h of hits) if (!h.checked) h.click();
    await sleep(150);
    return f.kind === 'buttons' ? norm(value(f)) === norm(want) : hits.every(h => h.checked);
  }
  function attach(input, b64, name) {
    const dt = new DataTransfer();
    dt.items.add(new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], name, { type: 'application/pdf' }));
    input.files = dt.files;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  let marked = [];
  // Pages can redraw a field, so look it up again by id.
  const live = m => m.f.e.isConnected ? m.f.e : (m.f.e.id && document.getElementById(m.f.e.id)) || m.f.e;
  const boxOf = m => { const e = live(m); return m.f.kind === 'menu' ? menuBox(e) || e : visible(e) ? e : e.closest('fieldset,[data-field-path]') || e.parentElement || e; };
  const paint = () => { for (const m of marked) boxOf(m).style.outline = `2px solid ${m.color}`; };
  const note = (list, f, q, extra) => {
    marked.push({ f, color: list === out.filled ? '#2e7d32' : list === out.check ? '#e0a800' : '#c62828' });
    list.push({ q, i: marked.length - 1, ...extra });
  };
  let out;

  async function run({ company, answers, cover, shared, files, country }) {
    out = { filled: [], check: [], needs: [], copy: [] }; marked = [];
    const stop = ev => { ev.preventDefault(); ev.stopImmediatePropagation(); out.blocked = true; };
    window.addEventListener('submit', stop, true); // nothing may send the form while it is being filled
    try {
      const r = root(), used = new Set(), done = [], retry = [];
      const blankOnPurpose = a => /^leave blank/i.test(a.a || '');
      for (const f of fields(r)) {
        f.t = /^country/i.test(f.q) ? 'country' : topic(f.q);
        let a = f.t && f.t !== 'country' ? answers.find(x => !used.has(x) && topic(x.q) === f.t) : null;
        if (!a && !f.t) {
          const best = answers.filter(x => !used.has(x) && !topic(x.q)).map(x => [alike(x.q, f.q), x]).sort((x, y) => y[0] - x[0]);
          if (best[0]?.[0] >= 0.6 && best[0][0] !== best[1]?.[0]) a = best[0][1];
        }
        if (!a && f.t === 'country' && country) a = { q: 'Country', a: country, kind: 'ready' };
        if (!a && ['first', 'last', 'full', 'email', 'phone', 'linkedin', 'where', 'company'].includes(f.t)) { const s = shared.find(x => topic(x.q) === f.t); if (s) a = { ...s, kind: 'ready' }; }
        const hush = SENSITIVE.test(f.q) || (a && SENSITIVE.test(a.q));
        if (a) used.add(a);
        let want = a && !blankOnPurpose(a) ? (a.a || '').trim() : '', had = value(f);
        if (had) { if (!want || norm(had) !== norm(want)) note(out.check, f, f.q, { why: 'Already filled in, so I left it' }); else note(out.filled, f, f.q); continue; }
        // A draft that still holds a note to the person, such as "[ADD: who the customer was]", is not finished.
        if (/\[(add|edit)\b/i.test(want)) { note(out.needs, f, f.q, { a: want, why: 'Unfinished draft, so I left it blank' }); continue; }
        // Sensitive questions are filled only with an answer the person typed into the viewer.
        if (!want || (hush && a.kind !== 'you')) { if (f.need || (a && a.kind === 'you')) note(out.needs, f, f.q); continue; }
        if (/^city$/i.test(f.q)) want = want.split(',')[0];
        if (f.e.type === 'tel' && /country code/i.test(f.e.closest('[data-field-path]')?.innerText || '') && want.replace(/\D/g, '').length === 10 && country === 'United States') want = '+1 ' + want;
        let ok = await put(f, want);
        if (!ok && f.kind === 'text') { await sleep(500); f.e = (f.e.id && document.getElementById(f.e.id)) || f.e; if (!value(f)) ok = await put(f, want); } // the form may have redrawn the field
        if (!ok && f.kind === 'menu' && f.t === 'where' && want.includes(',')) ok = await put(f, want.split(',').pop().trim()); // some lists only offer states
        if (ok) { note(a.kind === 'ready' ? out.filled : out.check, f, f.q, { why: a.kind === 'draft' ? 'Drafted for you' : a.kind === 'you' ? 'Your answer' : '' }); done.push([f, want, value(f)]); }
        else if (f.kind === 'text' && f.e.id && !f.e.isConnected) { retry.push([f, want, a]); }
        else note(out.needs, f, f.q, { a: want, why: 'Couldn’t set this one' });
      }
      for (const [f, want, a] of retry) { f.e = document.getElementById(f.e.id) || f.e; const ok = await put(f, want); note(!ok ? out.needs : a.kind === 'ready' ? out.filled : out.check, f, f.q, ok ? {} : { a: want, why: 'Couldn’t set this one' }); }
      const who = (shared.find(x => topic(x.q) === 'full')?.a || '').replace(/\s+/g, '-'), at = company.replace(/[^A-Za-z0-9]+/g, '-');
      for (const input of r.querySelectorAll('input[type=file]')) {
        const kind = isCover(input) ? 'cover' : isResume(input) ? 'resume' : null;
        if (!kind || !files[kind]) continue;
        const f = { e: input }, q = kind === 'cover' ? 'Cover letter' : 'Resume';
        if (input.files.length) { note(out.check, f, q, { why: 'A file was already attached' }); continue; }
        attach(input, files[kind], [who, kind === 'cover' ? 'Cover-Letter' : 'Resume', at].filter(Boolean).join('-') + '.pdf');
        note(out.check, f, q, { why: kind === 'cover' ? 'PDF attached. Edits made in the viewer aren’t in it' : 'PDF attached' });
      }
      await sleep(/(^|\.)rippling\.com$/.test(location.hostname) ? 6000 : 1500); // some forms rewrite fields from the resume
      for (const [f, want, was] of done) {
        if (!f.e.isConnected) f.e = (f.e.id && document.getElementById(f.e.id)) || f.e; // the page redrew this field
        if (value(f) === was || (f.kind === 'text' && !value(f) && await put(f, want))) continue;
        note(out.check, f, f.q, { why: 'The form changed this after I filled it' });
      }
      for (const a of answers) if (!used.has(a) && a.kind === 'you' && !a.a && !/demographic/i.test(a.q)) out.needs.push({ q: a.q, why: 'I couldn’t find this on the form. Look for it' });
      paint();
      out.copy = answers.filter(a => !used.has(a) && a.a && !blankOnPurpose(a) && !['first', 'last', 'full'].includes(topic(a.q))).map(({ q, a }) => ({ q, a }));
      return out;
    } finally { window.removeEventListener('submit', stop, true); }
  }
  globalThis.__jobFill = { hasForm: () => !!root(), run, show: i => { const m = marked[i]; if (!m) return; boxOf(m).scrollIntoView({ block: 'center' }); if (visible(live(m))) live(m).focus({ preventScroll: true }); } };
})();
