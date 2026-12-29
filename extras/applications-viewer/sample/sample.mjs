// Builds a throwaway data folder of made-up applications, so the viewer can be tried without real data.
// Every person, company and job here is invented.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PERSON = { name: 'Jane Smith', email: 'jane.smith@example.com', phone: '(555) 010-0100', where: 'Denver, Colorado' };
const contact = [
  { q: 'First name', a: 'Jane', kind: 'ready' }, { q: 'Last name', a: 'Smith', kind: 'ready' }, { q: 'Full name', a: PERSON.name, kind: 'ready' },
  { q: 'Email', a: PERSON.email, kind: 'ready' }, { q: 'Phone', a: PERSON.phone, kind: 'ready' }, { q: 'Current location', a: PERSON.where, kind: 'ready' },
];
const JOBS = [
  { company: 'Northwind Robotics', role: 'Support Engineer', score: 4.5, status: 'Evaluated', pay: '$85,000 to $100,000', location: 'Remote, US', travel: 'None',
    verdict: 'Close match on support and scripting', gap: 'No robotics background', warning: 'Sample note: this employer asks for one application per person.',
    answers: [
      { q: 'Why do you want to work here?', a: 'I like support work where the fix ends up in the product. (Sample draft.)', kind: 'draft', note: 'Written from the sample posting. Check the tone.' },
      { q: 'What are your salary expectations?', a: '', kind: 'you' },
      { q: 'Will you require visa sponsorship?', a: '', kind: 'you' },
    ] },
  { company: 'Harbor Lane Software', role: 'Onboarding Specialist', score: 4.2, status: 'Evaluated', pay: '$90,000', location: 'Denver, CO', travel: 'Up to 10%', verdict: 'Client-facing setup work', gap: 'Wants two more years', answers: [] },
  { company: 'Juniper & Finch', role: 'Business Systems Analyst', score: 4.1, status: 'Applied', pay: '$80,000 to $95,000', location: 'Remote, US', travel: 'None', verdict: 'Strong overlap with past projects', gap: 'No finance systems', answers: [] },
  { company: 'Cobalt Health', role: 'Field Engineer', score: 4.0, status: 'Interview', pay: '$105,000', location: 'Hybrid, Denver', travel: 'Quarterly', verdict: 'Good fit on demos', gap: 'Healthcare is new', answers: [] },
];

// The smallest one-page PDF that opens everywhere.
function pdf(lines) {
  const safe = s => s.replace(/[\\()]/g, '\\$&');
  const draw = `BT /F1 16 Tf 72 720 Td 24 TL ${lines.map(l => `(${safe(l)}) Tj T*`).join(' ')} ET`;
  const parts = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    '<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>',
    `<</Length ${draw.length}>>stream\n${draw}\nendstream`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>'];
  let out = '%PDF-1.4\n'; const at = [];
  parts.forEach((p, i) => { at.push(out.length); out += `${i + 1} 0 obj${p}endobj\n`; });
  const start = out.length;
  return `${out}xref\n0 6\n0000000000 65535 f \n${at.map(n => String(n).padStart(10, '0') + ' 00000 n \n').join('')}trailer<</Size 6/Root 1 0 R>>\nstartxref\n${start}\n%%EOF\n`;
}

export function makeSample(port) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'job-seeker-sample-'));
  for (const d of ['data/applications-viewer', 'config', 'output', 'reports']) fs.mkdirSync(path.join(root, d), { recursive: true });
  const write = (f, s) => fs.writeFileSync(path.join(root, f), s);
  const packets = {}, rows = [], log = [];
  JOBS.forEach((j, i) => {
    const num = i + 1, id = String(num).padStart(3, '0'), slug = j.company.toLowerCase().replace(/[^a-z0-9]+/g, '-'), date = `2026-01-0${num + 4}`;
    const url = `http://localhost:${port}/sample/jobs/${1000000 + num}`;
    const report = `reports/${id}-${slug}-${date}.md`;
    rows.push(`| ${num} | ${date} | ${j.company} | ${j.role} | ${j.score}/5 | ${j.status} | ✅ | [${id}](../${report}) | Sample row | ${url} |`);
    if (j.status !== 'Evaluated') log.push([num, date, 'Evaluated', 'Applied', 'web'].join('\t'));
    if (j.status === 'Interview') log.push([num, '2026-01-12', 'Applied', 'Interview', 'web'].join('\t'));
    const { pay, location, travel, verdict, gap, warning = '' } = j;
    packets[num] = { pay, location, travel, verdict, gap, posted: '2026-01-02', url, warning, cover: `Dear Hiring Team,\n\nThis is a sample cover letter for ${j.company}.\n\nSincerely,\n${PERSON.name}`, answers: [...contact, ...j.answers] };
    write(`output/${id}-${slug}-cv-jane-smith-${date}.pdf`, pdf([PERSON.name, 'Sample resume', `${j.role}, ${j.company}`]));
    write(`output/${id}-${slug}-cover-jane-smith-${date}.pdf`, pdf([PERSON.name, 'Sample cover letter', `${j.role}, ${j.company}`]));
    write(report, `# ${j.company}: ${j.role}\n\n**Score:** ${j.score}/5\n**URL:** ${url}\n**Legitimacy:** Sample\n\nThis is a sample report.\n\n## Job Description (archived verbatim)\n\nSample posting.\n`);
  });
  write('data/applications.md', `# Applications Tracker\n\n| # | Date | Company | Role | Score | Status | PDF | Report | Notes | URL |\n|---|------|---------|------|-------|--------|-----|--------|-------|-----|\n${rows.join('\n')}\n`);
  write('data/status-log.tsv', log.join('\n') + '\n');
  write('data/applications-viewer/packets.json', JSON.stringify(packets, null, 1));
  write('config/profile.yml', `candidate:\n  full_name: "${PERSON.name}"\n  email: "${PERSON.email}"\nlocation:\n  country: "United States"\n`);
  return root;
}
