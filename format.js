// Repository formats the app can write. Pure functions (no DOM) so they can be unit-tested in node.
//   ai-diary: diary/YYYY/YYYY-MM-DD.md + stats/<cat>/index.md, Japanese, yen. Same-day input is merged into the file.
//   kit:      LLM Wiki Kit Pro "life log" — raw/diary/YYYY/YYYY-MM-DD.md + wiki/<cat>/index.md, English, dollars,
//             ASCII kebab-case file names. raw/ is immutable: a second input for the day becomes YYYY-MM-DD-2.md.
export const FORMATS = {
  'ai-diary': { diaryDir: 'diary', statsDir: 'stats', merge: true, marker: true },
  kit: { diaryDir: 'raw/diary', statsDir: 'wiki', merge: false, marker: false },
};
export const fmt = (f) => FORMATS[f] || FORMATS['ai-diary'];
export const CATS = ['people', 'shops', 'places', 'media', 'activities', 'cooking'];

export function diaryPath(f, date, n = 1) { const [y] = date.split('-'); return `${fmt(f).diaryDir}/${y}/${date}${n > 1 ? `-${n}` : ''}.md`; }
export const entryNo = (path) => Number(String(path).match(/\d{4}-\d\d-\d\d-(\d+)\.md$/)?.[1] || 1); // 1 for YYYY-MM-DD.md
export const indexPath = (f, cat) => `${fmt(f).statsDir}/${cat}/index.md`;
export const dayOfWeek = (f, date) => (f === 'kit' ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : '日月火水木金土')[new Date(date + 'T12:00:00').getDay()];

// Known names from a category index. ai-diary rows: | [名前](名前.md) | …   kit rows: | [[slug]] | … | In one line |
export function parseKnown(f, text) {
  if (!text) return [];
  if (f === 'kit') return [...text.matchAll(/^\|\s*\[\[([^\]|]+)\]\][^\n]*\|\s*([^|\n]*?)\s*\|\s*$/gm)].map((m) => (m[2] ? `${m[1]} (${m[2]})` : m[1]));
  return [...text.matchAll(/^\|\s*\[([^\]]+)\]\(/gm)].map((m) => m[1]);
}
// kit: names on a page's "- Also called: Mom, Ellen" line (Kit resolves names by these; the index has only slugs).
export const ALIAS_CATS = ['people', 'shops', 'places', 'activities'];
export const parseAliases = (text) => { const m = String(text || '').match(/^-\s*Also called:\s*(.+)$/m); return m ? m[1].split(',').map((x) => x.trim()).filter(Boolean) : []; };
// 'slug (one line)' + ['Mom', 'Ellen'] → 'slug (one line; also called: Mom, Ellen)'
export const withAliases = (entry, aliases) => (!aliases?.length ? entry : /\)$/.test(entry) ? `${entry.slice(0, -1)}; also called: ${aliases.join(', ')})` : `${entry} (also called: ${aliases.join(', ')})`);
export const knownSlug = (entry) => String(entry).split(' (')[0];
// Is the name in the list? kit entries are 'slug (one line)'; an ai-diary name may itself hold ' (' (「東京 (駅)」).
export const isKnown = (list, name) => (list || []).some((k) => k === name || knownSlug(k) === name);
// Names written in committed entries whose pages don't exist yet (the ingest writes pages later). Kept on the device so the
// next entry reuses the same slug instead of inventing another; dropped once the index has the slug, or after 14 days.
export const PENDING_DAYS = 14;
export function addPending(pending, entities, date, now = Date.now()) {
  const out = (pending || []).slice();
  for (const e of entities || []) {
    if (!e?.isNew || !CATS.includes(e.category) || !e.name || out.some((p) => p.category === e.category && p.name === e.name)) continue;
    out.push({ category: e.category, name: String(e.name), date, at: now });
  }
  return out;
}
export const prunePending = (pending, known, now = Date.now()) => (pending || []).filter((p) => now - p.at < PENDING_DAYS * 864e5 && !isKnown(known?.[p.category], p.name));
export function withPending(f, known, pending) {
  const out = Object.fromEntries(Object.entries(known || {}).map(([c, v]) => [c, v.slice()]));
  for (const p of pending || []) {
    const v = (out[p.category] ||= []);
    if (isKnown(v, p.name)) continue;
    v.push(f === 'kit' ? `${p.name} (new on ${p.date}; page not written yet)` : p.name);
  }
  return out;
}
// kit: spending categories from wiki/finance/index.md (- [[spend-dining]] — …)
export const parseSpendCats = (text) => [...(text || '').matchAll(/^\s*-\s*\[\[spend-([a-z0-9-]+)\]\]/gm)].map((m) => m[1]);

export const kebab = (s) => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '');

// Where image i (0-based) goes, and the link to it from the diary file. entry = N of YYYY-MM-DD-N.md (kit), so a
// second entry's images never overwrite the first's. kit receipts: the Receipt: line links the transcription
// raw/receipts/<name>.md (Kit convention; scripts/life-check.py reads its Total), which /life-ingest writes from the
// image of the same name. Linking the .jpg itself would break life-check for good, since raw/ is never edited.
export function imageFile(f, date, info, i, entry = 1) {
  const [y] = date.split('-'); const receipt = info?.kind === 'receipt'; const n = i ? `-${i + 1}` : '';
  if (f === 'kit') {
    const name = `${date}${entry > 1 ? `-${entry}` : ''}-${kebab(info?.slug) || (receipt ? 'receipt' : 'photo')}${n}.jpg`;
    return receipt ? { path: `raw/receipts/images/${name}`, rel: `../../receipts/${name.replace(/\.jpg$/, '.md')}` } : { path: `raw/diary/${y}/images/${name}`, rel: `images/${name}` };
  }
  const slug = (info?.slug || `写真${i + 1}`).replace(/[\\/:*?"<>|\s]+/g, '-').slice(0, 24);
  const name = `${date}-${receipt ? 'レシート-' : ''}${slug}${n}.jpg`;
  return { path: `diary/${y}/images/${name}`, rel: `images/${name}` };
}

// ai-diary merges a second input into the day's file, so its images must not reuse a name the file already links
// (a second receipt from the same shop would otherwise overwrite the morning's on commit). taken = names already in use
// (from the existing file's links, plus earlier picks in this batch); the next free -2, -3 … is used.
export const linkedImages = (text) => new Set([...String(text || '').matchAll(/\(images\/([^)\s]+)\)/g)].map((m) => m[1]));

// ai-diary: the arithmetic of the receipt check is done here, not by the model. The model reads each new receipt
// (receipts: [{shop, lines: [{label, amount}] as printed, total}]); code decides what each line is and sums: items
// and discounts (negative) count, 外税 counts, 小計・内税・お預り・お釣り do not. When the sum differs from the total
// and the entry has no 不一致: line for it, one is added under the last 不一致:/合計: line. Haiku 4.5 read ¥680 right
// but skipped the check 5/5 times once the day's file already had a 不一致: line; asked for the sum it copied the
// total 2/4, asked for items + tax it invented a tax of 80 3/4 (2026-11-28 tests/merge2-ja.live.mjs).
const NOT_ITEM = /小計|合計|計$|内税|内消費税|内\s*税|お預|預り|釣|対象|点数|^\(|^（/;
// kit (US receipts, Kit schema/life-log-workflow.md section 2: items sum to Subtotal, Subtotal + Tax = Total): items,
// discounts (negative) and a printed Tax line count; Subtotal, Total, the payment, change, "incl. tax" and "you saved"
// lines do not (2026-12-04).
const NOT_ITEM_EN = /\bsub\s*-?\s*total|\btotal\b|\bamount\s+due\b|\bbalance\b|\bcash\b|\bchange\b|\btender|\bpaid\b|\bvisa\b|\bmaster\s*card\b|\bamex\b|\bdebit\b|\bcredit\b|\bincl|\bsaved\b|\bsavings\b|\bitems?\s+sold\b/i;
// tax (kit, 2026-12-10): the printed Tax amount the model also returns on its own. Haiku 4.5 left the TAX line out of
// lines 1/8 (tests/receipt-kit2.live.mjs, 2026-12-08), so the sum came out as the Subtotal and the Mismatch said $26.74
// instead of $29.01. When no counted line is a tax line, the separate tax is added; when one is, it is not (no double).
const TAX_LINE = /\btax\b|消費税|外税/i;
export function receiptSum(lines, tax = null) { // items, discounts and a printed 外税/消費税/Tax line; null when nothing was read
  let sum = 0; let n = 0; let taxed = false;
  for (const l of lines || []) {
    const a = Number(l?.amount); if (!Number.isFinite(a)) return null;
    const label = String(l?.label || '').trim();
    if (NOT_ITEM.test(label) || NOT_ITEM_EN.test(label)) continue;
    if (TAX_LINE.test(label)) taxed = true;
    sum += a; n++;
  }
  const t = tax === null || tax === undefined || tax === '' ? NaN : Number(tax);
  if (n && !taxed && Number.isFinite(t) && t > 0) sum += t;
  return n ? Math.round(sum * 100) / 100 : null;
}
const yen = (n) => `${Math.round(Number(n)).toLocaleString('en-US')}円`;
const usd = (n) => `$${Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
// f = 'ai-diary' (default) or 'kit'. kit writes the Kit's own wording `Mismatch: items sum to $X, receipt says $Y`
// under the last Mismatch:/Total: line; each kit entry is its own file, so md holds only this input's receipts.
export function addMismatch(md, receipts = [], f = 'ai-diary') {
  const kit = f === 'kit'; const cur = kit ? usd : yen;
  // kit: any line starting "Mismatch" counts as the model's (Haiku 4.5 wrote "Mismatch (Ridgeline Hardware): …" and
  // "Mismatch: Ridgeline Hardware items sum to $19.73 plus tax $1.76 ($21.49), receipt shows $23.49.", 2026-12-04),
  // and is rewritten to the Kit's exact wording unless it already is.
  const head = kit ? /^Mismatch\b/ : /^不一致: /; const tot = kit ? /^Total: / : /^合計: /;
  const added = [];
  for (const r of receipts || []) {
    const sum = receiptSum(r?.lines, kit ? r?.tax : null); if (sum === null || !Number.isFinite(Number(r.total))) continue;
    if (Math.round(sum * 100) === Math.round(Number(r.total) * 100)) continue;
    // The model's own line for this receipt (same printed total, in any spacing — Haiku 4.5 wrote「1,125 円」, or the
    // pre-tax 1,023 as the sum, 2026-11-30) is kept when its sum is code's, else rewritten to code's numbers.
    const n = (s) => s.replace(/[\s,，]/g, '');
    const line = kit ? `Mismatch: items sum to ${usd(sum)}, receipt says ${usd(r.total)}` : `不一致: 明細の和 ${yen(sum)}、レシートの合計 ${yen(r.total)}（${r.shop || 'レシート'}）`;
    const L = md.split('\n'); const mine = L.map((l, i) => (head.test(l) && n(l).includes(n(cur(r.total))) ? i : -1)).filter((i) => i >= 0);
    if (mine.some((i) => (kit ? L[i].trim() === line : n(L[i]).includes(n(cur(sum)))))) continue;
    if (mine.length) { L[mine[0]] = line; md = L.join('\n'); added.push(line); continue; }
    let at = -1;
    L.forEach((l, i) => { if (head.test(l)) at = i; }); if (at < 0) at = L.findIndex((l) => tot.test(l));
    if (at < 0) continue; // no spending table: nothing to attach it to (the question below still tells the owner)
    L.splice(at + 1, 0, line); md = L.join('\n'); added.push(line);
  }
  return { md, added };
}

// ai-diary merge: the existing file's image links must survive the rewrite. Haiku 4.5 replaced the morning photo with
// the evening one of the same description, and once renamed a morning receipt link to "-1.jpg" (a file that does not
// exist), 2026-11-28 tests/merge2-ja.live.mjs. Put back every link the existing file had: a link the model invented
// (not in the file, not one of this input's new images) of the same kind is renamed back; otherwise the old line is
// re-added (photo → ## 写真, receipt → the 明細: line). The same for a new image the text does not link. Returns the
// names put back so the app can say so.
export function restoreLinks(md, existingText, newRels = []) {
  const old = [...linkedImages(existingText)]; const now = linkedImages(md); const restored = [];
  const fresh = new Set(newRels.map((r) => String(r).replace(/^images\//, '')));
  const bogus = [...now].filter((n) => !old.includes(n) && !fresh.has(n));
  const isR = (n) => n.includes('-レシート-');
  // also this input's own images when the model left a placeholder out (the file would be committed but never linked)
  for (const n of [...old.filter((x) => !now.has(x)), ...[...fresh].filter((x) => !now.has(x) && !old.includes(x))]) {
    const bi = bogus.findIndex((b) => isR(b) === isR(n));
    if (bi >= 0) { md = md.split(`(images/${bogus[bi]})`).join(`(images/${n})`); bogus.splice(bi, 1); restored.push(n); continue; }
    const oldLine = String(existingText).split('\n').find((l) => l.includes(`(images/${n})`)) || '';
    if (isR(n)) {
      const link = (oldLine.match(new RegExp(`\\[[^\\]]*\\]\\(images/${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\)`)) || [`[レシート](images/${n})`])[0];
      if (/^明細: .*$/m.test(md)) md = md.replace(/^明細: .*$/m, (l) => `${l} ${link}`);
      else md = insertSection(md, '## 支出', `明細: ${link}`);
    } else {
      const line = /^!\[/.test(oldLine) ? oldLine.trim() : `![写真](images/${n})`;
      md = insertSection(md, '## 写真', line);
    }
    restored.push(n);
  }
  return { md, restored };
}
// kit: each entry is its own file, so only this input's images can go missing. Haiku 4.5 left the {{IMG}} off a
// receipt's Receipt: line 1/2 (2026-12-04 tests/receipt.live.mjs) — the .jpg would be committed but the entry would not
// link its transcription. fresh = [{rel, receipt}] from imageFile. A link the model invented of the same kind (a
// receipts/ .md or images/ path that is not this input's, or a placeholder number that was not given) is renamed;
// otherwise a receipt gets its own `Receipt: [receipt](rel)` line under the last Receipt:/Mismatch/Total: line (Kit's
// life-check.py reads one link per Receipt: line), a photo a line at the end of ## Photos. A split line is not reported.
export function kitLinks(md, fresh = []) {
  // one link per Receipt: line: Haiku 4.5 put both receipts on one line, "Receipt: [receipt 1](…), [receipt 2](…)"
  // (1/4, 2026-12-06), and life-check.py would check only the first
  md = md.split('\n').flatMap((l) => { if (!/^Receipts?: /i.test(l)) return [l]; const ls = l.match(/\[[^\]]*\]\([^)\s]+\)/g) || []; return ls.length > 1 ? ls.map((x) => `Receipt: ${x}`) : [l]; }).join('\n');
  const restored = []; const has = (rel) => md.includes(`](${rel})`);
  const want = new Set(fresh.map((x) => x.rel));
  const links = [...md.matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1]);
  const bogus = [...new Set(links.filter((l) => !want.has(l) && (/^\.\.\/\.\.\/receipts\//.test(l) || /^images\//.test(l) || /^\{\{IMG\d+\}\}$/.test(l))))];
  const kindOf = (l) => (/^\{\{IMG/.test(l) ? null : /receipts\//.test(l));
  for (const x of fresh) {
    if (has(x.rel)) continue;
    const bi = bogus.findIndex((b) => kindOf(b) === null || kindOf(b) === !!x.receipt);
    if (bi >= 0) { md = md.split(`](${bogus[bi]})`).join(`](${x.rel})`); bogus.splice(bi, 1); restored.push(x.rel.split('/').pop()); continue; }
    if (x.receipt) {
      const L = md.split('\n'); let at = -1;
      for (const re of [/^Receipt: /, /^Mismatch\b/, /^Total: /]) { if (at < 0) L.forEach((l, i) => { if (re.test(l)) at = i; }); }
      if (at >= 0) { L.splice(at + 1, 0, `Receipt: [receipt](${x.rel})`); md = L.join('\n'); } else md = insertSection(md, '## Spending', `Receipt: [receipt](${x.rel})`);
    } else md = insertSection(md, '## Photos', `![photo](${x.rel})`);
    restored.push(x.rel.split('/').pop());
  }
  return { md, restored };
}
// kit: what a -2 (-3 …) file must be, done by code (2026-12-08 tests/receipt-kit2.live.mjs, Haiku 4.5 ×4 on a
// same-day second entry with a receipt: the heading dropped 1/4, the Fulfillment line dropped 2/4, and once the whole
// morning entry copied in — its rows (Total $78.06 instead of $49.01), its Mismatch and its receipt on one
// "Receipts: […], […]" line). life-check.py reads the first line as "# YYYY-MM-DD (Dow)" and needs a Fulfillment line
// and Total = the rows; /life-rollup would count the copied rows twice.
//   - heading: the right one on the first line (a wrong or misplaced one is removed)
//   - Fulfillment: the owner's number, or —/100 when none was given this time; one line, under the heading
//   - lines copied verbatim from the day's earlier entries (table rows, Receipt:/Mismatch lines, sentences) are dropped
//     and returned, so the app can say so (an identical row the owner really bought twice is restored in the editor)
//   - Total: the sum of the rows left
export function kitEntry(md, { date, dow, fulfill = null, earlier = [] } = {}) {
  const want = `# ${date} (${dow})`;
  let L = String(md).replace(/\r/g, '').split('\n').flatMap((l) => { // "Receipts: [a](x), [b](y)" → one Receipt: line per link
    if (!/^Receipts?:\s/i.test(l)) return [l]; const ls = l.match(/\[[^\]]*\]\([^)\s]+\)/g) || []; return ls.length ? ls.map((x) => `Receipt: ${x}`) : [l];
  });
  L = L.filter((l) => !/^# \S/.test(l) && !/^Fulfillment\s*:/i.test(l));
  const seen = new Set(); const links = new Set();
  for (const e of earlier || []) for (const l of String(e).replace(/\r/g, '').split('\n')) { const t = l.trim(); if (t) seen.add(t); for (const m of t.matchAll(/\]\(([^)\s]+)\)/g)) if (/receipts\//.test(m[1])) links.add(m[1]); }
  const earlierText = (earlier || []).join('\n');
  const keep = (t) => !t || /^#/.test(t) || /^\|[\s|:-]*$/.test(t) || /^\|\s*Shop\s*\|/i.test(t) || /^Total:/.test(t);
  const dropped = [];
  L = L.filter((l) => {
    const t = l.trim(); if (keep(t)) return true;
    const rl = /^Receipt:/.test(t) && t.match(/\]\(([^)\s]+)\)/);
    if (seen.has(t) || (rl && links.has(rl[1]))) { dropped.push(t); return false; }
    return true;
  }).map((l) => { // a sentence copied verbatim into a new paragraph ("Oat latte at … on the way. Evening bouldering …")
    if (/^[|!<]|^(Receipt|Mismatch|Total):|^#/.test(l.trim()) || !l.trim()) return l;
    const ss = l.split(/(?<=[.!?])\s+/); const kept = ss.filter((x) => !(x.length >= 20 && earlierText.includes(x)));
    if (kept.length === ss.length) return l; ss.filter((x) => !kept.includes(x)).forEach((x) => dropped.push(x)); return kept.join(' ');
  });
  // an amount without cents ("$22", "$4.5") is the Kit's "$22.00": Haiku 4.5 wrote `| … | $22 |` and the row fell out of
  // Total ("Total: $0.00", life-check.py failed after /life-ingest; week e2e 2026-12-12)
  L = L.map((l) => (/^\|/.test(l) ? l.replace(/(\|\s*)(-?)\$(-?)([\d,]+)(?:\.(\d))?(\s*\|\s*)$/, (_, a, s1, s2, n, d, b) => `${a}${s1}$${s2}${n}.${d ? d + '0' : '00'}${b}`) : l));
  const rows = L.filter((l) => /^\|/.test(l) && /\$-?[\d,]+\.\d\d\s*\|\s*$/.test(l));
  const sum = Math.round(rows.reduce((a, l) => { const m = l.match(/(-?)\$(-?)([\d,]+\.\d\d)\s*\|\s*$/); return a + (m[1] || m[2] ? -1 : 1) * Number(m[3].replace(/,/g, '')); }, 0) * 100) / 100;
  const ti = L.findIndex((l) => /^Total:/.test(l));
  if (ti >= 0) L[ti] = `Total: ${money('kit', sum)}`;
  while (L.length && L[0].trim() === '') L.shift();
  const out = [want, '', `Fulfillment: ${fulfill === null || fulfill === undefined || fulfill === '' ? '—' : Number(fulfill)}/100`, '', ...L].join('\n').replace(/\n{3,}/g, '\n\n').replace(/\s*$/, '\n');
  return { md: out, dropped, total: rows.length ? sum : 0, changed: out !== String(md) };
}
// entities the model linked but did not list: Haiku 4.5 returned entities: [] for a -2 entry that linked three known
// pages (2/4, 2026-12-08), so a new slug would miss the pending list and the next input would not know it. Read them
// from the links; a slug not in known (which already holds the pending ones) is new.
// isNew is also the list's call, not the model's: Haiku 5.5 returned a listed shop with isNew: true (receipt-ja 1/5,
// 2026-12-24), so the review said 「（新規）」 and the name went to the pending list. In known → false. Linked and not in
// known → true (a new slug reported as known would never reach the pending list). Neither → the model's word stands: an
// unlinked name may be a nickname (「サイゼ」), which must not become a pending page name.
export function linkedEntities(f, md, entities = [], known = {}) {
  const out = (entities || []).filter((e) => e && CATS.includes(e.category) && e.name).map((e) => ({ ...e })); const added = [], fixed = [], linked = new Set();
  const re = f === 'kit' ? /\]\(\.\.\/\.\.\/\.\.\/wiki\/([a-z]+)\/([^)\s/]+)\.md\)/g : /\]\(\.\.\/\.\.\/stats\/([a-z]+)\/([^)\s/]+)\.md\)/g;
  for (const [, c, raw] of String(md).matchAll(re)) {
    if (!CATS.includes(c)) continue; let name = raw; try { name = decodeURIComponent(raw); } catch {}
    linked.add(`${c}/${name}`); if (out.some((e) => e.category === c && e.name === name)) continue;
    const e = { category: c, name, isNew: !isKnown(known[c], name) }; out.push(e); added.push(e);
  }
  for (const e of out) {
    const want = isKnown(known[e.category], e.name) ? false : linked.has(`${e.category}/${e.name}`) ? true : e.isNew;
    if (want !== e.isNew) { e.isNew = want; fixed.push(`${e.category}/${e.name}`); }
  }
  return { entities: out, added, fixed };
}
// Append line at the end of the section (before the next ## heading or the app's marker); create the section if absent.
function insertSection(md, heading, line) {
  const L = md.replace(/\s*$/, '').split('\n'); const h = L.indexOf(heading);
  const isEnd = (l) => /^## /.test(l) || l.startsWith('<!-- life-log-app');
  if (h < 0) { let at = L.findIndex((l) => l.startsWith('<!-- life-log-app')); if (at < 0) at = L.length; L.splice(at, 0, ...(at && L[at - 1] !== '' ? [''] : []), heading, '', line, ...(at < L.length ? [''] : [])); return `${L.join('\n')}\n`; }
  let e = h + 1; while (e < L.length && !isEnd(L[e])) e++;
  let at = e; while (at > h + 1 && L[at - 1] === '') at--;
  L.splice(at, 0, line); return `${L.join('\n')}\n`;
}
export function freeImageFile(f, date, info, i, entry = 1, taken = new Set()) {
  const base = imageFile(f, date, info, i, entry); let out = base;
  for (let k = 2; taken.has(out.path.split('/').pop()); k++) out = { path: base.path.replace(/\.jpg$/, `-${k}.jpg`), rel: base.rel.replace(/\.jpg$/, `-${k}.jpg`) };
  taken.add(out.path.split('/').pop()); return out;
}

// ai-diary merge: the 充実度 value sent with a same-day input. When the owner skips it this time but the day's file
// already has one, send that value (Sonnet/Haiku dropped the existing 充実度 line on "記録しない" 6/6 runs, 2026-11-16).
export function fulfillValue(fulfill, existingText) {
  if (fulfill !== null && fulfill !== undefined) return String(fulfill);
  const m = String(existingText || '').match(/^充実度: (\d{1,3})\/100\s*$/m);
  return m ? `${m[1]}（同日の既存ファイルの値。今回は付けていないので残す）` : '記録しない';
}

// The day's fulfillment already written: ai-diary's file (充実度: NN/100) or the last Kit entry with Fulfillment: NN/100.
export function dayFulfill(texts) {
  let v = null;
  for (const t of [].concat(texts || [])) { const m = String(t || '').match(/^(?:充実度|Fulfillment): (\d{1,3})\/100\s*$/m); if (m) v = Number(m[1]); }
  return v;
}
// What to send for this input. The slider starts at 70, so an untouched slider is not the owner's number when the day
// already has one (a second input would overwrite 60 with 70, or add a second 70 to the Kit month average): send null
// and report the kept value. Touched or no earlier value: the slider (or null when skipped), as before.
export function pickFulfill({ value, skip, touched, earlier }) {
  if (skip) return { fulfill: null, kept: null };
  if (!touched && earlier !== null && earlier !== undefined) return { fulfill: null, kept: earlier };
  return { fulfill: Number(value), kept: null };
}

// ai-diary: the 充実度 line is the owner's number in one fixed form, so code writes it (Haiku 4.5 wrote 「充実度: 70」 without
// /100 on receipt-ja 2/2, 2026-11-28). `want` = the value sent (slider, or the day's existing value); null = 記録しない.
// Any whole line 充実度[:：] NN[/100|点] becomes `充実度: NN/100` (want wins over the model's number), extra copies are
// dropped, and a missing line is put under the # heading when want is a number. A line the model wrote for a skipped
// day (the owner said a number in the text) is kept in the fixed form. changed = the number was put in or replaced.
export function fixFulfill(md, want) {
  const re = /^[ \t]*充実度[ \t]*[:：][ \t]*(\d{1,3})[ \t]*(?:\/[ \t]*100|点)?[ \t]*$/;
  const L = String(md || '').split('\n'); const at = L.findIndex((l) => re.test(l));
  const w = want === null || want === undefined || want === '' ? null : Number(want);
  if (at < 0) {
    if (w === null) return { md, changed: false };
    const h = L.findIndex((l) => /^# /.test(l)); if (h < 0) return { md, changed: false };
    L.splice(h + 1, 0, '', `充実度: ${w}/100`, ...(L[h + 1] === '' ? [] : [''])); return { md: L.join('\n'), changed: true };
  }
  const had = Number(L[at].match(re)[1]); const v = w === null ? had : w;
  const out = []; L.forEach((l, i) => { if (i === at) out.push(`充実度: ${v}/100`); else if (i > at && re.test(l)) { if (out[out.length - 1] === '' && L[i + 1] === '') out.pop(); } else out.push(l); });
  return { md: out.join('\n'), changed: v !== had };
}

export const money = (f, v) => (f === 'kit' ? `$${Number(v).toFixed(2)}` : `${Math.round(v).toLocaleString('ja-JP')}円`);

// ai-diary: the 支出 table's カテゴリ cell is a link to stats/finance/<カテゴリ>.md (prompt.js example). Haiku 4.5 wrote a
// bare `外食` in 1 of 7 days of the week e2e (2026-12-14) — the other days linked it. A bare cell that is one of the nine
// categories becomes the link; anything else is left as written (not guessed).
export const SPEND_CATS = ['食費', '外食', '日用品', '趣味・娯楽', '交通', '旅行', '医療・健康', 'ペット', 'その他'];
export function catLinks(md) {
  const L = String(md || '').split('\n'); const fixed = []; let inSpend = false;
  for (let i = 0; i < L.length; i++) {
    if (/^## /.test(L[i])) { inSpend = /^## 支出\s*$/.test(L[i]); continue; }
    if (!inSpend || !/^\|/.test(L[i]) || /^\|\s*:?-/.test(L[i])) continue;
    const cells = L[i].split('|'); if (cells.length < 6) continue; // | 店 | 品目 | カテゴリ | 金額 |
    const c = cells[3].trim(); if (!SPEND_CATS.includes(c)) continue;
    cells[3] = ` [${c}](../../stats/finance/${c}.md) `; L[i] = cells.join('|'); fixed.push(c);
  }
  return { md: L.join('\n'), fixed };
}

// ai-diary: the 支出 table's 店 cell is the payee, so it may link a shop or a named place only. A link to an activity (or
// any other category) becomes its plain text, an empty cell 「—」. Seen when no shop was named: 「ボルダリング、1 日券
// 1,800円」 → [ボルダリング](../../stats/activities/…) 2 of 3 runs (2026-12-14). Common nouns linked as new shops pages
// (「ピザ屋」) are the prompt's job: code cannot tell them from a real name.
// Kit (f = 'kit', 2026-12-30): the same for `## Spending` | Shop | Item | Category | Amount | and ../../../wiki/ links,
// plus a note the model put after a common noun ("Mall (name not given)", Haiku 5.5 shop.live 1/3) is dropped.
export function shopCells(md, f = 'ai-diary') {
  const kit = f === 'kit'; const L = String(md || '').split('\n'); const fixed = []; let inSpend = false;
  const head = kit ? /^## Spending\s*$/ : /^## 支出\s*$/; const title = kit ? 'Shop' : '店';
  const other = kit ? /\[([^\]]+)\]\(\.\.\/\.\.\/\.\.\/wiki\/(?!shops\/|places\/)[^)]*\)/g : /\[([^\]]+)\]\(\.\.\/\.\.\/stats\/(?!shops\/|places\/)[^)]*\)/g;
  for (let i = 0; i < L.length; i++) {
    if (/^## /.test(L[i])) { inSpend = head.test(L[i]); continue; }
    if (!inSpend || !/^\|/.test(L[i]) || /^\|\s*:?-/.test(L[i])) continue;
    const cells = L[i].split('|'); if (cells.length < 6 || cells[1].trim() === title) continue; // | 店 | 品目 | カテゴリ | 金額 |
    const c = cells[1].trim(); let to = c === '' ? '—' : c.replace(other, '$1');
    if (kit) to = to.replace(/\s*\((?:name |shop |store )?(?:not given|unknown|unnamed|no name)\)\s*$/i, '') || '—';
    if (to === c) continue;
    cells[1] = ` ${to} `; L[i] = cells.join('|'); fixed.push(to);
  }
  return { md: L.join('\n'), fixed };
}
