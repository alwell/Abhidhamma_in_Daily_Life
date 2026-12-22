// Rebuilds the Ask page's data from the book's Markdown files.
//   node ask/build.js
// Writes ask/passages.json and updates the chapter list and study questions
// that index.html carries inline (<script type="application/json" id="meta">).
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

// Chapters in book order, from SUMMARY.md
const files = [...read('SUMMARY.md').matchAll(/\[(.+?)\]\((.+?)\.md\)/g)]
  .map(m => ({ t: m[1].trim(), f: m[2] }))
  .filter(c => c.f !== 'README');
let n = 0;
const chapters = files.map(c => ({
  f: c.f,
  t: c.t,
  l: c.f === 'preface' ? 'Preface' : c.f === 'glossary' ? 'Glossary' : c.f === 'footnotes' ? 'Notes' : 'Ch. ' + (++n),
}));

// Strip Markdown and footnote markers; the wording itself is left as it is.
const clean = s => s
  .replace(/\[\((\d+)\)\]\(#[A-Z]+\d+\)/g, '')
  .replace(/\\\s*$/gm, '')
  .replace(/\*\*|__/g, '')
  .replace(/(^|[^\w*])\*(?!\s)([^*\n]+?)\*/g, '$1$2')
  .replace(/([a-z\u00e0-\u024f\u1e00-\u1eff][.!?])([A-Z])/g, '$1 $2')
  .replace(/[ \t]+/g, ' ');
const words = s => s.split(/\s+/).filter(Boolean).length;

const passages = [], questions = [];
chapters.forEach((ch, ci) => {
  const txt = read(ch.f + '.md').replace(/\r/g, '');

  if (ch.f === 'glossary') {
    for (const m of txt.matchAll(/\*\*(.+?)\*\*\s*\n:\s*([\s\S]+?)(?=\n\s*\n|\n \*\*|$)/g)) {
      const term = m[1].trim(), def = clean(m[2]).replace(/\s+/g, ' ').trim();
      passages.push({ c: ci, h: term, t: term + ': ' + def });
    }
    return;
  }
  if (ch.f === 'footnotes') {
    for (const m of txt.matchAll(/###\s*\[\((\d+)\)\]\(#[A-Z]+\d+\)\s*\n([\s\S]+?)(?=\n###|$)/g)) {
      const t = clean(m[2]).replace(/\s+/g, ' ').trim();
      if (t.length > 40) passages.push({ c: ci, h: 'Note ' + m[1], t });
    }
    return;
  }

  // Split into blocks at blank lines and headings; the chapter title is dropped
  // and the closing "Questions" section is kept apart as study questions.
  const lines = txt.split('\n');
  const blocks = [];
  let cur = [], head = '', inQ = false;
  const flush = () => { if (cur.length) { blocks.push({ h: head, q: inQ, s: cur.join('\n') }); cur = []; } };
  for (let i = 0; i < lines.length; i++) {
    const L = lines[i], N = lines[i + 1] || '';
    if (/^\s*(=+|-{3,})\s*$/.test(N) && L.trim() && !/^\s*[-*]\s/.test(L)) {
      flush();
      if (i > 0 || blocks.length) head = L.trim();
      inQ = /^Questions\s*$/i.test(L.trim());
      i++;
      if (i === 1) head = '';
      continue;
    }
    if (/^#{1,6}\s/.test(L)) { flush(); head = L.replace(/^#+\s*/, '').trim(); inQ = /^Questions/i.test(head); continue; }
    if (!L.trim()) { flush(); continue; }
    cur.push(L);
  }
  flush();

  for (const b of blocks.filter(b => b.q)) {
    for (const m of b.s.replace(/\n(?!\d+\.)\s*/g, ' ').split('\n')) {
      const q = clean(m.replace(/^\s*\d+\.\s*/, '')).trim();
      if (q.endsWith('?') && q.length < 160) questions.push({ c: ci, q });
    }
  }

  // Paragraphs become passages of roughly 150 to 320 words.
  const paras = blocks.filter(b => !b.q).map(b => ({
    h: b.h,
    t: clean(b.s.split('\n').map(l => l.replace(/^>\s?/, '').replace(/^\s*[-*]\s+/, '• ')).join('\n'))
      .replace(/\n(?!• )/g, ' ').replace(/ {2,}/g, ' ').trim(),
  })).filter(p => p.t);
  let acc = [], accH = '', accW = 0;
  const push = () => {
    if (acc.length) { passages.push(accH ? { c: ci, h: accH, t: acc.join('\n\n') } : { c: ci, t: acc.join('\n\n') }); acc = []; accW = 0; }
  };
  for (const p of paras) {
    const w = words(p.t);
    if (p.h !== accH && accW > 60) push();
    if (!acc.length) accH = p.h;
    if (w > 320) {
      push();
      accH = p.h;
      const sents = p.t.match(/[^.!?]+[.!?]+["”’)]*\s*|[^.!?]+$/g) || [p.t];
      let buf = '';
      for (const s of sents) {
        if (words(buf + s) > 230 && buf) { passages.push({ c: ci, h: p.h, t: buf.trim() }); buf = ''; }
        buf += s;
      }
      if (buf.trim()) passages.push({ c: ci, h: p.h, t: buf.trim() });
      continue;
    }
    acc.push(p.t);
    accW += w;
    if (accW >= 150) push();
  }
  push();
});

// Fold very short passages into the one before, within the preface and chapters.
const P = [];
for (const p of passages) {
  const last = P[P.length - 1];
  const prose = chapters[p.c].l.startsWith('Ch') || chapters[p.c].l === 'Preface';
  if (last && last.c === p.c && prose && words(p.t) < 45 && words(last.t) < 300) { last.t += '\n\n' + p.t; continue; }
  P.push(p);
}

const json = '[\n' + P.map(p => JSON.stringify(p)).join(',\n') + '\n]\n';
fs.writeFileSync(path.join(__dirname, 'passages.json'), json);

const meta = JSON.stringify({ chapters, questions, bytes: Buffer.byteLength(json) }).replace(/</g, '\\u003c');
const page = path.join(__dirname, 'index.html');
const html = fs.readFileSync(page, 'utf8');
const re = /(<script type="application\/json" id="meta">)[\s\S]*?(<\/script>)/;
if (!re.test(html)) throw new Error('index.html has no <script type="application/json" id="meta"> block');
fs.writeFileSync(page, html.replace(re, (m, a, b) => a + meta + b));

console.log(P.length + ' passages, ' + questions.length + ' study questions, ' + Buffer.byteLength(json) + ' bytes');
