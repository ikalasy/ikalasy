// Small, safe Markdown-to-HTML converter for the privacy policy (../store/privacy-policy.md).
// No dependencies. It covers what that file uses: ATX headings, paragraphs (with hard line breaks
// written as a trailing backslash or two trailing spaces), unordered and ordered lists (one level),
// GFM pipe tables, **bold**, `code`, [text](url) links and bare https URLs / email addresses.
// All text is HTML-escaped; raw HTML in the source is shown as text, never emitted as markup.
// Only https:, http: and mailto: link targets are linked.
//
// Editorial notes ([PLACEHOLDER], [PLACEHOLDER: ...], [TO CONFIRM...]) never reach the HTML:
//   - an annotation on real text is removed: every [TO CONFIRM...] note, a bare [PLACEHOLDER], and a
//     [PLACEHOLDER: confirm ...] note ("privacy@x [PLACEHOLDER: confirm this mailbox]" -> "privacy@x");
//   - any other [PLACEHOLDER: ...] stands in for missing content (effective date, postal address) and is
//     replaced by a visible "To be added before launch" marker.
// Every note found is returned in `notes` so the build can warn about it (or fail with --strict).

const NOTE_RE = /([ \t]*)\[(PLACEHOLDER|TO CONFIRM)(?=[\]\s:])([^\]]*)\]/g;
const MARK = '\u0001'; // stands for the "to be added" marker
const BREAK = '\u0002'; // stands for a hard line break
export const TBD_TEXT = 'To be added before launch';

export function esc(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

/** Classify and replace every editorial note. Returns the cleaned source and the list of notes. */
export function processNotes(source) {
  const notes = [];
  const text = source.replace(NOTE_RE, (whole, space, tag, rest, offset) => {
    const body = rest.replace(/^\s*:?\s*/, '').replace(/\s+/g, ' ').trim();
    const annotation = tag === 'TO CONFIRM' || body === '' || /^confirm\b/i.test(body);
    const line = source.slice(0, offset + space.length).split('\n').length;
    notes.push({ line, kind: annotation ? 'stripped' : 'marker', text: `${tag}${rest.replace(/\s+/g, ' ').trimEnd()}` });
    return annotation ? '' : `${space}${MARK}`;
  });
  return { text, notes };
}

function safeUrl(url) {
  return /^(https?:\/\/|mailto:)/i.test(url) ? url : null;
}

const INLINE_RE = new RegExp(
  [
    '`([^`\\n]+)`', // 1 code
    '\\*\\*([\\s\\S]+?)\\*\\*', // 2 bold
    '\\[([^\\]\\n]+)\\]\\(([^)\\s]+)\\)', // 3,4 link
    '(https?:\\/\\/[^\\s<>"()\\[\\]]+)', // 5 bare URL
    '([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,})', // 6 email
    `(${MARK})`, // 7 marker
    `(${BREAK})`, // 8 hard break
  ].join('|'),
  'g',
);

/** Inline Markdown to HTML. Every piece of source text passes through esc(). */
export function inline(raw) {
  let out = '';
  let last = 0;
  for (const m of raw.matchAll(INLINE_RE)) {
    out += esc(raw.slice(last, m.index));
    last = m.index + m[0].length;
    if (m[1] != null) out += `<code>${esc(m[1])}</code>`;
    else if (m[2] != null) out += `<strong>${inline(m[2])}</strong>`;
    else if (m[3] != null) {
      const href = safeUrl(m[4]);
      out += href ? `<a href="${esc(href)}">${inline(m[3])}</a>` : esc(m[0]);
    } else if (m[5] != null) {
      // Trailing sentence punctuation is not part of the URL.
      const url = m[5].replace(/[.,;:!?']+$/, '');
      out += `<a href="${esc(url)}">${esc(url)}</a>${esc(m[5].slice(url.length))}`;
    } else if (m[6] != null) {
      const addr = m[6].replace(/\.+$/, '');
      out += `<a href="mailto:${esc(addr)}">${esc(addr)}</a>${esc(m[6].slice(addr.length))}`;
    } else if (m[7] != null) out += `<mark class="tbd">${TBD_TEXT}</mark>`;
    else if (m[8] != null) out += '<br>';
  }
  return out + esc(raw.slice(last));
}

function plain(raw) {
  return raw.replace(/\*\*|`/g, '').replace(new RegExp(`[${MARK}${BREAK}]`, 'g'), '').trim();
}

function slug(raw) {
  return plain(raw).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'section';
}

/** Join wrapped lines; a trailing backslash or two trailing spaces make a hard break. */
function joinLines(lines) {
  return lines
    .map((l, i) => {
      const t = l.trim();
      if (i === lines.length - 1) return t;
      if (/\\$/.test(t)) return t.slice(0, -1).trimEnd() + BREAK;
      if (/ {2,}$/.test(l)) return t + BREAK;
      return `${t} `;
    })
    .join('')
    .trim();
}

const HEADING = /^(#{1,6})\s+(.*?)\s*#*\s*$/;
const UL = /^\s{0,3}[-*+]\s+/;
const OL = /^\s{0,3}\d{1,3}[.)]\s+/;
const TABLE_SEP = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/;
const isTableRow = (l) => /^\s*\|/.test(l);
const blank = (l) => l.trim() === '';

function cells(row) {
  return row.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
}

function startsBlock(lines, i) {
  const l = lines[i];
  return HEADING.test(l) || UL.test(l) || OL.test(l) || (isTableRow(l) && TABLE_SEP.test(lines[i + 1] || ''));
}

/** Block-level Markdown to HTML. */
export function markdownToHtml(source) {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const html = [];
  const ids = new Set();
  let h1Seen = false;
  let title = null;
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (blank(line)) {
      i++;
      continue;
    }
    const h = line.match(HEADING);
    if (h) {
      let level = h[1].length;
      if (level === 1 && h1Seen) level = 2; // exactly one h1 per page
      if (level === 1) {
        h1Seen = true;
        title = plain(h[2]);
        html.push(`<h1>${inline(h[2])}</h1>`);
      } else {
        let id = slug(h[2]);
        while (ids.has(id)) id += '-x';
        ids.add(id);
        html.push(`<h${level} id="${esc(id)}">${inline(h[2])}</h${level}>`);
      }
      i++;
      continue;
    }
    if (isTableRow(line) && TABLE_SEP.test(lines[i + 1] || '')) {
      const head = cells(line);
      i += 2;
      const rows = [];
      while (i < lines.length && isTableRow(lines[i])) rows.push(cells(lines[i++]));
      const caption = plain(head.join(', '));
      html.push(
        `<div class="table-scroll" role="region" tabindex="0" aria-label="${esc(`Table: ${caption}`)}"><table>\n<thead><tr>${head.map((c) => `<th scope="col">${inline(c)}</th>`).join('')}</tr></thead>\n<tbody>\n${rows
          .map((r) => `<tr>${head.map((_, k) => `<td>${inline(r[k] ?? '')}</td>`).join('')}</tr>`)
          .join('\n')}\n</tbody></table></div>`,
      );
      continue;
    }
    if (UL.test(line) || OL.test(line)) {
      const re = UL.test(line) ? UL : OL;
      const tag = re === UL ? 'ul' : 'ol';
      const items = [];
      while (i < lines.length) {
        if (re.test(lines[i])) {
          items.push([lines[i].replace(re, '')]);
          i++;
        } else if (!blank(lines[i]) && !startsBlock(lines, i)) {
          items[items.length - 1].push(lines[i]); // continuation line
          i++;
        } else if (blank(lines[i])) {
          let j = i;
          while (j < lines.length && blank(lines[j])) j++;
          if (j < lines.length && re.test(lines[j])) i = j;
          else break;
        } else break;
      }
      const start = tag === 'ol' ? Number(line.match(/\d+/)[0]) : 1;
      html.push(`<${tag}${start !== 1 ? ` start="${start}"` : ''}>\n${items.map((it) => `<li>${inline(joinLines(it))}</li>`).join('\n')}\n</${tag}>`);
      continue;
    }
    const para = [];
    while (i < lines.length && !blank(lines[i]) && !(para.length && startsBlock(lines, i))) para.push(lines[i++]);
    const text = joinLines(para);
    if (text.replace(new RegExp(BREAK, 'g'), '').trim()) html.push(`<p>${inline(text)}</p>`);
  }
  return { html: html.join('\n'), title };
}

/** Render the policy: notes handled, Markdown converted. Throws if a note slipped through. */
export function renderPolicy(source) {
  const clean = String(source).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
  const { text, notes } = processNotes(clean);
  const { html, title } = markdownToHtml(text);
  const leak = html.match(/PLACEHOLDER|TO CONFIRM/);
  if (leak) throw new Error(`privacy policy: an editorial note could not be removed (unclosed bracket?) near "${leak[0]}"`);
  return { html, title, notes, markers: notes.filter((n) => n.kind === 'marker').length };
}
