/* ============================================================================
   pdf-reports.js — Generador nativo de Informes PDF (PDF 1.4, cero dependencias)
   Informes por Usuario y por Sección orgánica para TAREAS_GT (Gestión Tributaria)
   ============================================================================ */

// Tabla oficial de anchos de glifos Helvetica (unidades por 1000 pt) para códigos WinAnsi 32..255
const HELVETICA_WIDTHS = {
  32: 278, 33: 278, 34: 355, 35: 556, 36: 556, 37: 889, 38: 667, 39: 191,
  40: 333, 41: 333, 42: 389, 43: 584, 44: 278, 45: 333, 46: 278, 47: 278,
  48: 556, 49: 556, 50: 556, 51: 556, 52: 556, 53: 556, 54: 556, 55: 556,
  56: 556, 57: 556, 58: 278, 59: 278, 60: 584, 61: 584, 62: 584, 63: 556,
  64: 1015, 65: 667, 66: 667, 67: 722, 68: 722, 69: 667, 70: 611, 71: 778,
  72: 722, 73: 278, 74: 500, 75: 667, 76: 556, 77: 833, 78: 722, 79: 778,
  80: 667, 81: 778, 82: 722, 83: 667, 84: 611, 85: 722, 86: 667, 87: 944,
  88: 667, 89: 667, 90: 611, 91: 278, 92: 278, 93: 278, 94: 469, 95: 556,
  96: 333, 97: 556, 98: 556, 99: 500, 100: 556, 101: 556, 102: 278, 103: 556,
  104: 556, 105: 222, 106: 222, 107: 500, 108: 222, 109: 833, 110: 556, 111: 556,
  112: 556, 113: 556, 114: 333, 115: 500, 116: 278, 117: 556, 118: 500, 119: 722,
  120: 500, 121: 500, 122: 500, 123: 334, 124: 260, 125: 334, 126: 584,
  128: 556, 133: 1000, 145: 222, 146: 222, 147: 333, 148: 333, 149: 350,
  150: 556, 151: 1000, 160: 278, 161: 333, 167: 556, 170: 370, 171: 556,
  176: 400, 183: 278, 186: 365, 187: 556, 191: 611, 192: 667, 193: 667,
  194: 667, 195: 667, 196: 667, 197: 667, 199: 722, 200: 667, 201: 667,
  202: 667, 203: 667, 204: 278, 205: 278, 206: 278, 207: 278, 209: 722,
  210: 778, 211: 778, 212: 778, 213: 778, 214: 778, 217: 722, 218: 722,
  219: 722, 220: 722, 224: 556, 225: 556, 226: 556, 227: 556, 228: 556,
  229: 556, 231: 500, 232: 556, 233: 556, 234: 556, 235: 556, 236: 278,
  237: 278, 238: 278, 239: 278, 241: 556, 242: 556, 243: 556, 244: 556,
  245: 556, 246: 556, 249: 556, 250: 556, 251: 556, 252: 556,
};

// Mapeo Unicode -> byte WinAnsi (CP1252) para caracteres fuera de Latin-1
const UNICODE_TO_WINANSI = {
  0x20ac: 0x80, // €
  0x2026: 0x85, // …
  0x2018: 0x91, // ‘
  0x2019: 0x92, // ’
  0x201c: 0x93, // “
  0x201d: 0x94, // ”
  0x2022: 0x95, // •
  0x2013: 0x96, // –
  0x2014: 0x97, // —
  0x2122: 0x99, // ™
  0x2039: 0x8b, // ‹
  0x203a: 0x9b, // ›
  0x2713: 0x2a, // ✓ -> * (se reemplaza previamente por [x])
  0x2714: 0x2a,
  0x25cb: 0x2d, // ○ -> -
};

const PDF_COLORS = {
  emerald: [0.02, 0.59, 0.41],       // #059669
  emeraldDark: [0.02, 0.37, 0.27],   // #065f46
  emeraldSoft: [0.92, 0.99, 0.96],   // #ecfdf5
  emeraldBorder: [0.65, 0.91, 0.80], // #a7e8cc
  black: [0.02, 0.02, 0.03],         // #050508
  slate900: [0.06, 0.09, 0.16],      // #0f172a
  slate700: [0.20, 0.25, 0.33],      // #334155
  slate500: [0.39, 0.45, 0.55],      // #64748b
  slate400: [0.58, 0.64, 0.72],      // #94a3b8
  slate200: [0.89, 0.91, 0.94],      // #e2e8f0
  slate100: [0.95, 0.96, 0.98],      // #f1f5f9
  slate50: [0.97, 0.98, 0.99],       // #f8fafc
  white: [1, 1, 1],
  pendiente: [0.39, 0.45, 0.55],
  pendienteBg: [0.94, 0.95, 0.97],
  enProgreso: [0.01, 0.52, 0.78],
  enProgresoBg: [0.88, 0.95, 0.99],
  enRevision: [0.85, 0.47, 0.02],
  enRevisionBg: [0.99, 0.95, 0.86],
  resuelto: [0.02, 0.59, 0.41],
  resueltoBg: [0.89, 0.98, 0.93],
  critica: [0.86, 0.15, 0.15],
  criticaBg: [0.99, 0.90, 0.90],
  alta: [0.92, 0.35, 0.05],
  altaBg: [1.0, 0.93, 0.86],
  media: [0.15, 0.39, 0.92],
  mediaBg: [0.90, 0.94, 1.0],
  baja: [0.39, 0.45, 0.55],
  bajaBg: [0.94, 0.95, 0.97],
  danger: [0.86, 0.15, 0.15],
  dangerBg: [0.99, 0.92, 0.92],
};

const STATUS_META = {
  pendiente: { label: 'Pendiente', color: PDF_COLORS.pendiente, bg: PDF_COLORS.pendienteBg },
  en_progreso: { label: 'En progreso', color: PDF_COLORS.enProgreso, bg: PDF_COLORS.enProgresoBg },
  en_revision: { label: 'En revisión', color: PDF_COLORS.enRevision, bg: PDF_COLORS.enRevisionBg },
  resuelto: { label: 'Resuelto', color: PDF_COLORS.resuelto, bg: PDF_COLORS.resueltoBg },
};

const PRIORITY_META = {
  critica: { label: 'Crítica', weight: 4, color: PDF_COLORS.critica, bg: PDF_COLORS.criticaBg },
  alta: { label: 'Alta', weight: 3, color: PDF_COLORS.alta, bg: PDF_COLORS.altaBg },
  media: { label: 'Media', weight: 2, color: PDF_COLORS.media, bg: PDF_COLORS.mediaBg },
  baja: { label: 'Baja', weight: 1, color: PDF_COLORS.baja, bg: PDF_COLORS.bajaBg },
};

function sanitizePdfText(input) {
  return String(input ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\t/g, '  ')
    .replace(/→/g, '->')
    .replace(/←/g, '<-')
    .replace(/✓|✔/g, '[x]')
    .replace(/○|☐/g, '[ ]')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/\s+/g, (m) => (m.includes('\n') ? '\n' : ' '))
    .trim();
}

function toWinAnsiBytes(text) {
  const bytes = [];
  const str = String(text ?? '');
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (code >= 0x20 && code <= 0x7e) {
      bytes.push(code);
    } else if (code >= 0xa0 && code <= 0xff) {
      bytes.push(code);
    } else if (UNICODE_TO_WINANSI[code] !== undefined) {
      bytes.push(UNICODE_TO_WINANSI[code]);
    } else if (code === 0x0a) {
      bytes.push(0x20);
    } else {
      bytes.push(0x3f); // '?'
    }
  }
  return bytes;
}

function encodePdfLiteral(text) {
  const bytes = toWinAnsiBytes(text);
  let out = '(';
  for (let i = 0; i < bytes.length; i += 1) {
    const b = bytes[i];
    if (b === 0x28 || b === 0x29 || b === 0x5c) {
      out += `\\${String.fromCharCode(b)}`;
    } else if (b >= 0x20 && b <= 0x7e) {
      out += String.fromCharCode(b);
    } else {
      out += `\\${b.toString(8).padStart(3, '0')}`;
    }
  }
  out += ')';
  return out;
}

function measureTextWidth(text, fontSize, fontKey = 'F1') {
  const bytes = toWinAnsiBytes(text);
  const boldFactor = fontKey === 'F2' ? 1.045 : 1.0;
  let total = 0;
  for (let i = 0; i < bytes.length; i += 1) {
    const w = fontKey === 'F4' ? 600 : HELVETICA_WIDTHS[bytes[i]] || 556;
    total += w;
  }
  return (total / 1000) * fontSize * boldFactor;
}

function wrapText(text, maxWidth, fontSize, fontKey = 'F1', maxLines = 0) {
  const clean = sanitizePdfText(text);
  if (!clean) return [];
  const paragraphs = clean.split('\n');
  const lines = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) continue;
    const words = trimmed.split(/\s+/);
    let current = '';

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (measureTextWidth(candidate, fontSize, fontKey) <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        // Si una sola palabra supera el ancho máximo, trocearla con seguridad
        if (measureTextWidth(word, fontSize, fontKey) > maxWidth) {
          let chunk = '';
          for (const ch of word) {
            if (measureTextWidth(chunk + ch, fontSize, fontKey) > maxWidth && chunk) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        } else {
          current = word;
        }
      }
    }
    if (current) lines.push(current);
  }

  if (maxLines > 0 && lines.length > maxLines) {
    const truncated = lines.slice(0, maxLines);
    let last = truncated[maxLines - 1];
    while (last.length > 3 && measureTextWidth(`${last}...`, fontSize, fontKey) > maxWidth) {
      last = last.slice(0, -1);
    }
    truncated[maxLines - 1] = `${last.trimEnd()}...`;
    return truncated;
  }

  return lines;
}

function n(val) {
  return Number(val).toFixed(2);
}

function rgbFill(rgb) {
  return `${n(rgb[0])} ${n(rgb[1])} ${n(rgb[2])} rg`;
}

function rgbStroke(rgb) {
  return `${n(rgb[0])} ${n(rgb[1])} ${n(rgb[2])} RG`;
}

/**
 * Escritor ligero de PDF 1.4 con coordenadas top-down (origen arriba-izquierda).
 */
class SimplePdfWriter {
  constructor({ orientation = 'portrait', title = 'Informe TAREAS_GT', author = 'TeamFlow · Gestión Tributaria' } = {}) {
    const isPortrait = orientation !== 'landscape';
    this.width = isPortrait ? 595.28 : 841.89;
    this.height = isPortrait ? 841.89 : 595.28;
    this.marginX = isPortrait ? 30 : 34;
    this.marginTop = 30;
    this.marginBottom = 36;
    this.contentWidth = this.width - this.marginX * 2;
    this.title = sanitizePdfText(title);
    this.author = sanitizePdfText(author);
    this.pages = [];
    this.currentPage = null;
    this.cursorY = this.marginTop;
    this.onNewPage = null;
  }

  py(topY) {
    return this.height - topY;
  }

  addPage({ runHook = true } = {}) {
    const ops = [];
    this.pages.push(ops);
    this.currentPage = ops;
    this.cursorY = this.marginTop;
    if (runHook && typeof this.onNewPage === 'function') {
      this.onNewPage(this.pages.length);
    }
    return this.pages.length;
  }

  ensureSpace(neededHeight, onBreak = null) {
    if (!this.currentPage) this.addPage({ runHook: false });
    if (this.cursorY + neededHeight > this.height - this.marginBottom) {
      this.addPage({ runHook: true });
      if (typeof onBreak === 'function') onBreak();
      return true;
    }
    return false;
  }

  rect(x, y, w, h, { fill = null, stroke = null, lineWidth = 0.6, radius = 0 } = {}) {
    if (!this.currentPage) return;
    const ops = this.currentPage;
    ops.push('q');
    if (fill) ops.push(rgbFill(fill));
    if (stroke) {
      ops.push(`${n(lineWidth)} w`);
      ops.push(rgbStroke(stroke));
    }

    const r = Math.min(radius, w / 2, h / 2);
    if (r <= 0.1) {
      ops.push(`${n(x)} ${n(this.py(y + h))} ${n(w)} ${n(h)} re`);
    } else {
      const k = 0.55228475 * r;
      const x0 = x;
      const x1 = x + w;
      const yTop = this.py(y);
      const yBot = this.py(y + h);
      ops.push(`${n(x0 + r)} ${n(yTop)} m`);
      ops.push(`${n(x1 - r)} ${n(yTop)} l`);
      ops.push(`${n(x1 - r + k)} ${n(yTop)} ${n(x1)} ${n(yTop - r + k)} ${n(x1)} ${n(yTop - r)} c`);
      ops.push(`${n(x1)} ${n(yBot + r)} l`);
      ops.push(`${n(x1)} ${n(yBot + r - k)} ${n(x1 - r + k)} ${n(yBot)} ${n(x1 - r)} ${n(yBot)} c`);
      ops.push(`${n(x0 + r)} ${n(yBot)} l`);
      ops.push(`${n(x0 + r - k)} ${n(yBot)} ${n(x0)} ${n(yBot + r - k)} ${n(x0)} ${n(yBot + r)} c`);
      ops.push(`${n(x0)} ${n(yTop - r)} l`);
      ops.push(`${n(x0)} ${n(yTop - r + k)} ${n(x0 + r - k)} ${n(yTop)} ${n(x0 + r)} ${n(yTop)} c`);
    }

    if (fill && stroke) ops.push('B');
    else if (fill) ops.push('f');
    else if (stroke) ops.push('S');
    ops.push('Q');
  }

  line(x1, y1, x2, y2, { color = PDF_COLORS.slate200, width = 0.6 } = {}) {
    if (!this.currentPage) return;
    this.currentPage.push(
      'q',
      `${n(width)} w`,
      rgbStroke(color),
      `${n(x1)} ${n(this.py(y1))} m ${n(x2)} ${n(this.py(y2))} l S`,
      'Q'
    );
  }

  text(str, x, baselineY, { size = 9, font = 'F1', color = PDF_COLORS.slate900, align = 'left' } = {}) {
    if (!this.currentPage || str === '' || str === null || str === undefined) return;
    const clean = sanitizePdfText(str);
    if (!clean) return;
    let tx = x;
    if (align === 'right') {
      tx = x - measureTextWidth(clean, size, font);
    } else if (align === 'center') {
      tx = x - measureTextWidth(clean, size, font) / 2;
    }
    this.currentPage.push(
      'BT',
      `/${font} ${n(size)} Tf`,
      rgbFill(color),
      `1 0 0 1 ${n(tx)} ${n(this.py(baselineY))} Tm`,
      `${encodePdfLiteral(clean)} Tj`,
      'ET'
    );
  }

  pill(label, x, y, w, h, { bg = PDF_COLORS.slate100, color = PDF_COLORS.slate700, size = 7.2 } = {}) {
    this.rect(x, y, w, h, { fill: bg, radius: h / 2 });
    this.text(label, x + w / 2, y + h * 0.72, { size, font: 'F2', color, align: 'center' });
  }

  finalizeFooters(footerLeft) {
    const total = this.pages.length;
    const savedPage = this.currentPage;
    for (let idx = 0; idx < total; idx += 1) {
      this.currentPage = this.pages[idx];
      const footY = this.height - 22;
      this.line(this.marginX, footY - 10, this.width - this.marginX, footY - 10, {
        color: PDF_COLORS.slate200,
        width: 0.6,
      });
      this.text(footerLeft, this.marginX, footY, {
        size: 7.5,
        font: 'F1',
        color: PDF_COLORS.slate500,
      });
      this.text(`Página ${idx + 1} de ${total}`, this.width - this.marginX, footY, {
        size: 7.5,
        font: 'F2',
        color: PDF_COLORS.slate500,
        align: 'right',
      });
    }
    this.currentPage = savedPage;
  }

  toUint8Array() {
    const objects = [];
    const addObj = (body) => {
      objects.push(body);
      return objects.length;
    };

    const fontF1 = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    const fontF2 = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    const fontF3 = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique /Encoding /WinAnsiEncoding >>');
    const fontF4 = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>');

    const pagesObjNum = objects.length + 1;
    addObj(''); // Placeholder /Pages

    const pageObjNums = [];
    for (const ops of this.pages) {
      const streamContent = ops.join('\n');
      const contentObjNum = addObj(
        `<< /Length ${streamContent.length} >>\nstream\n${streamContent}\nendstream`
      );
      const pageObjNum = addObj(
        `<< /Type /Page /Parent ${pagesObjNum} 0 R /MediaBox [0 0 ${n(this.width)} ${n(this.height)}] ` +
          `/CropBox [0 0 ${n(this.width)} ${n(this.height)}] ` +
          `/Resources << /Font << /F1 ${fontF1} 0 R /F2 ${fontF2} 0 R /F3 ${fontF3} 0 R /F4 ${fontF4} 0 R >> >> ` +
          `/Contents ${contentObjNum} 0 R >>`
      );
      pageObjNums.push(pageObjNum);
    }

    objects[pagesObjNum - 1] = `<< /Type /Pages /Kids [${pageObjNums.map((p) => `${p} 0 R`).join(' ')}] /Count ${pageObjNums.length} >>`;

    const catalogObjNum = addObj(`<< /Type /Catalog /Pages ${pagesObjNum} 0 R /ViewerPreferences << /PickTrayByPDFSize true >> >>`);
    const nowPdfDate = formatPdfDate(new Date());
    const infoObjNum = addObj(
      `<< /Title ${encodePdfLiteral(this.title)} /Author ${encodePdfLiteral(this.author)} ` +
        `/Creator ${encodePdfLiteral('TAREAS_GT v2.0')} /CreationDate (${nowPdfDate}) >>`
    );

    const chunks = [];
    let offset = 0;
    const pushStr = (s) => {
      chunks.push(s);
      offset += s.length;
    };

    pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    const offsets = [0];
    for (let i = 0; i < objects.length; i += 1) {
      offsets.push(offset);
      pushStr(`${i + 1} 0 obj\n${objects[i]}\nendobj\n`);
    }

    const xrefOffset = offset;
    pushStr(`xref\n0 ${objects.length + 1}\n`);
    pushStr('0000000000 65535 f \n');
    for (let i = 1; i <= objects.length; i += 1) {
      pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
    }
    pushStr(
      `trailer\n<< /Size ${objects.length + 1} /Root ${catalogObjNum} 0 R /Info ${infoObjNum} 0 R >>\n` +
        `startxref\n${xrefOffset}\n%%EOF\n`
    );

    const fullStr = chunks.join('');
    const out = new Uint8Array(fullStr.length);
    for (let i = 0; i < fullStr.length; i += 1) {
      out[i] = fullStr.charCodeAt(i) & 0xff;
    }
    return out;
  }

  toBlob() {
    return new Blob([this.toUint8Array()], { type: 'application/pdf' });
  }
}

function formatPdfDate(d) {
  const pad = (v) => String(v).padStart(2, '0');
  return `D:${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

function formatEsDateTime(d = new Date()) {
  const pad = (v) => String(v).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatEsIsoDate(iso) {
  const s = String(iso || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '—';
  const [y, m, d] = s.split('-');
  return `${d}/${m}/${y}`;
}

function getTodayIsoLocal() {
  const now = new Date();
  const pad = (v) => String(v).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function isTaskOverdue(item, todayIso) {
  return item.status !== 'resuelto' && /^\d{4}-\d{2}-\d{2}$/.test(String(item.dueDate || '')) && item.dueDate < todayIso;
}

function slugifyFilename(str) {
  return String(str || 'informe')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'informe';
}

function computeStats(items, todayIso) {
  const total = items.length;
  const pendiente = items.filter((i) => i.status === 'pendiente').length;
  const enProgreso = items.filter((i) => i.status === 'en_progreso').length;
  const enRevision = items.filter((i) => i.status === 'en_revision').length;
  const resuelto = items.filter((i) => i.status === 'resuelto').length;
  const open = total - resuelto;
  const overdue = items.filter((i) => isTaskOverdue(i, todayIso)).length;
  const tareas = items.filter((i) => i.type === 'tarea').length;
  const incidencias = items.filter((i) => i.type === 'incidencia').length;
  const pct = total > 0 ? Math.round((resuelto / total) * 100) : 0;
  return { total, pendiente, enProgreso, enRevision, resuelto, open, overdue, tareas, incidencias, pct };
}

function sortReportItems(items, todayIso) {
  const statusRank = { en_progreso: 1, en_revision: 2, pendiente: 3, resuelto: 4 };
  return [...items].sort((a, b) => {
    const aOver = isTaskOverdue(a, todayIso) ? 0 : 1;
    const bOver = isTaskOverdue(b, todayIso) ? 0 : 1;
    if (aOver !== bOver) return aOver - bOver;
    const aStat = statusRank[a.status] || 5;
    const bStat = statusRank[b.status] || 5;
    if (aStat !== bStat) return aStat - bStat;
    const aPrio = PRIORITY_META[a.priority]?.weight || 0;
    const bPrio = PRIORITY_META[b.priority]?.weight || 0;
    if (bPrio !== aPrio) return bPrio - aPrio;
    return String(a.dueDate || '9999-12-31').localeCompare(String(b.dueDate || '9999-12-31'));
  });
}

function drawTopBanner(pdf, { workspaceName, workspaceTagline, title, subtitle, filterLabel, generatedAt }) {
  const x = pdf.marginX;
  const y = pdf.marginTop;
  const w = pdf.contentWidth;
  const isPortrait = pdf.width < 650;
  const h = isPortrait ? 66 : 62;

  pdf.rect(x, y, w, h, { fill: PDF_COLORS.emeraldDark, radius: 6 });
  // Franja decorativa izquierda esmeralda brillante
  pdf.rect(x, y, 6, h, { fill: PDF_COLORS.emerald, radius: 2 });

  pdf.text(`${workspaceName} · ${workspaceTagline}`.toUpperCase(), x + 15, y + 17, {
    size: 7.2,
    font: 'F2',
    color: [0.68, 0.95, 0.84],
  });

  const titleMaxW = isPortrait ? w - 165 : w - 210;
  const titleSize = isPortrait ? 13.5 : 16;
  const titleLine = wrapText(title, titleMaxW, titleSize, 'F2', 1)[0] || title;
  pdf.text(titleLine, x + 15, y + 36, {
    size: titleSize,
    font: 'F2',
    color: PDF_COLORS.white,
  });

  if (subtitle) {
    const subLines = wrapText(subtitle, isPortrait ? w - 28 : w - 210, 8, 'F1', 1);
    if (subLines[0]) {
      pdf.text(subLines[0], x + 15, y + 53, {
        size: 8,
        font: 'F1',
        color: [0.86, 0.96, 0.91],
      });
    }
  }

  pdf.text(`Generado: ${generatedAt}`, x + w - 12, y + 20, {
    size: 7.5,
    font: 'F2',
    color: PDF_COLORS.white,
    align: 'right',
  });

  if (filterLabel) {
    pdf.text(filterLabel, x + w - 12, y + 34, {
      size: 7,
      font: 'F1',
      color: [0.76, 0.94, 0.86],
      align: 'right',
    });
  }

  pdf.cursorY = y + h + 13;
}

function drawRunningHeader(pdf, { workspaceName, runningTitle }) {
  const x = pdf.marginX;
  const y = pdf.marginTop;
  pdf.text(`${workspaceName} · Informe PDF`, x, y + 8, {
    size: 7.5,
    font: 'F2',
    color: PDF_COLORS.emerald,
  });
  pdf.text(runningTitle, x + pdf.contentWidth, y + 8, {
    size: 7.5,
    font: 'F1',
    color: PDF_COLORS.slate500,
    align: 'right',
  });
  pdf.line(x, y + 14, x + pdf.contentWidth, y + 14, { color: PDF_COLORS.slate200, width: 0.7 });
  pdf.cursorY = y + 24;
}

function drawKpiStrip(pdf, stats) {
  const x = pdf.marginX;
  const y = pdf.cursorY;
  const isPortrait = pdf.width < 650;
  const gap = 8;
  const cards = [
    { label: 'TOTAL REGISTROS', val: String(stats.total), sub: `${stats.tareas} tareas · ${stats.incidencias} inc.`, color: PDF_COLORS.slate900 },
    { label: 'PENDIENTES', val: String(stats.pendiente), sub: 'Sin iniciar', color: PDF_COLORS.pendiente },
    { label: 'EN PROGRESO', val: String(stats.enProgreso), sub: 'Trabajo activo', color: PDF_COLORS.enProgreso },
    { label: 'EN REVISIÓN', val: String(stats.enRevision), sub: 'Pendiente validar', color: PDF_COLORS.enRevision },
    { label: 'RESUELTAS', val: `${stats.resuelto} (${stats.pct}%)`, sub: 'Tasa resolución', color: PDF_COLORS.resuelto },
    {
      label: 'VENCIDAS',
      val: String(stats.overdue),
      sub: stats.overdue > 0 ? 'Requieren atención' : 'Plazos al día',
      color: stats.overdue > 0 ? PDF_COLORS.danger : PDF_COLORS.emerald,
      alert: stats.overdue > 0,
    },
  ];

  const colsPerRow = isPortrait ? 3 : 6;
  const rowsCount = Math.ceil(cards.length / colsPerRow);
  const cardW = (pdf.contentWidth - gap * (colsPerRow - 1)) / colsPerRow;
  const cardH = isPortrait ? 38 : 44;

  cards.forEach((c, idx) => {
    const col = idx % colsPerRow;
    const row = Math.floor(idx / colsPerRow);
    const cx = x + col * (cardW + gap);
    const cy = y + row * (cardH + 6);
    pdf.rect(cx, cy, cardW, cardH, {
      fill: c.alert ? PDF_COLORS.dangerBg : PDF_COLORS.slate50,
      stroke: c.alert ? PDF_COLORS.danger : PDF_COLORS.slate200,
      lineWidth: c.alert ? 0.8 : 0.6,
      radius: 4,
    });
    pdf.text(c.label, cx + 8, cy + 11, { size: 6.4, font: 'F2', color: PDF_COLORS.slate500 });
    pdf.text(c.val, cx + 8, cy + (isPortrait ? 24 : 27), { size: isPortrait ? 11.5 : 12.5, font: 'F2', color: c.color });
    pdf.text(c.sub, cx + 8, cy + (isPortrait ? 33.5 : 38), { size: 6.8, font: 'F1', color: PDF_COLORS.slate500 });
  });

  // Barra apilada proporcional debajo de los KPIs
  const totalGridH = rowsCount * cardH + (rowsCount - 1) * 6;
  const barY = y + totalGridH + 7;
  const barH = 6;
  pdf.rect(x, barY, pdf.contentWidth, barH, { fill: PDF_COLORS.slate100, radius: 3 });
  if (stats.total > 0) {
    const segs = [
      { v: stats.resuelto, c: PDF_COLORS.resuelto },
      { v: stats.enRevision, c: PDF_COLORS.enRevision },
      { v: stats.enProgreso, c: PDF_COLORS.enProgreso },
      { v: stats.pendiente, c: PDF_COLORS.pendiente },
    ];
    let sx = x;
    for (const s of segs) {
      if (s.v <= 0) continue;
      const sw = (s.v / stats.total) * pdf.contentWidth;
      pdf.rect(sx, barY, Math.max(2, sw), barH, { fill: s.c, radius: 0 });
      sx += sw;
    }
  }

  pdf.cursorY = barY + barH + 14;
}

function drawSectionHeading(pdf, title, badgeText = '') {
  pdf.ensureSpace(26);
  const x = pdf.marginX;
  const y = pdf.cursorY;
  pdf.rect(x, y + 1, 3.5, 13, { fill: PDF_COLORS.emerald, radius: 1.5 });
  pdf.text(title, x + 9, y + 11.5, { size: 10.5, font: 'F2', color: PDF_COLORS.slate900 });
  if (badgeText) {
    pdf.text(badgeText, x + pdf.contentWidth, y + 11, {
      size: 7.8,
      font: 'F2',
      color: PDF_COLORS.slate500,
      align: 'right',
    });
  }
  pdf.line(x, y + 18, x + pdf.contentWidth, y + 18, { color: PDF_COLORS.slate200, width: 0.6 });
  pdf.cursorY = y + 24;
}

function drawSummaryTable(pdf, { columns, rows }) {
  const x = pdf.marginX;
  const headerH = 20;
  const rowH = 19;

  const drawHeader = () => {
    const y = pdf.cursorY;
    pdf.rect(x, y, pdf.contentWidth, headerH, { fill: PDF_COLORS.emeraldSoft, stroke: PDF_COLORS.emeraldBorder, lineWidth: 0.6, radius: 3 });
    let cx = x;
    for (const col of columns) {
      const tx = col.align === 'right' ? cx + col.width - 5 : col.align === 'center' ? cx + col.width / 2 : cx + 6;
      pdf.text(col.label, tx, y + 13, {
        size: 7,
        font: 'F2',
        color: PDF_COLORS.emeraldDark,
        align: col.align || 'left',
      });
      cx += col.width;
    }
    pdf.cursorY = y + headerH + 2;
  };

  pdf.ensureSpace(headerH + rowH + 6);
  drawHeader();

  rows.forEach((row, idx) => {
    pdf.ensureSpace(rowH + 4, drawHeader);
    const y = pdf.cursorY;
    if (idx % 2 === 1) {
      pdf.rect(x, y, pdf.contentWidth, rowH, { fill: PDF_COLORS.slate50 });
    }
    pdf.line(x, y + rowH, x + pdf.contentWidth, y + rowH, { color: PDF_COLORS.slate200, width: 0.4 });
    let cx = x;
    columns.forEach((col, cIdx) => {
      const cellVal = row[cIdx];
      const textStr = typeof cellVal === 'object' && cellVal !== null ? cellVal.text : String(cellVal ?? '');
      const color = typeof cellVal === 'object' && cellVal !== null && cellVal.color ? cellVal.color : PDF_COLORS.slate700;
      const font = typeof cellVal === 'object' && cellVal !== null && cellVal.bold ? 'F2' : col.bold ? 'F2' : 'F1';
      const maxCharsW = col.width - 8;
      const wrapped = wrapText(textStr, maxCharsW, 7.8, font, 1)[0] || '';
      const tx = col.align === 'right' ? cx + col.width - 5 : col.align === 'center' ? cx + col.width / 2 : cx + 6;
      pdf.text(wrapped, tx, y + 12.5, { size: 7.8, font, color, align: col.align || 'left' });
      cx += col.width;
    });
    pdf.cursorY = y + rowH;
  });

  pdf.cursorY += 12;
}

function drawTasksLegend(pdf) {
  const x = pdf.marginX;
  const y = pdf.cursorY;
  const isPortrait = pdf.width < 650;
  const fontSize = isPortrait ? 6.6 : 7.0;
  const sq = 6.5;

  let cx = x;
  pdf.text('Código:', cx, y + 7, { size: fontSize, font: 'F2', color: PDF_COLORS.slate500 });
  cx += measureTextWidth('Código:', fontSize, 'F2') + 4;

  pdf.text('Tarea', cx, y + 7, { size: fontSize, font: 'F4', color: PDF_COLORS.black });
  cx += measureTextWidth('Tarea', fontSize, 'F4') + 4;

  pdf.text('/', cx, y + 7, { size: fontSize, font: 'F1', color: PDF_COLORS.slate400 });
  cx += measureTextWidth('/', fontSize, 'F1') + 4;

  pdf.text('Incidencia', cx, y + 7, { size: fontSize, font: 'F4', color: PDF_COLORS.critica });
  cx += measureTextWidth('Incidencia', fontSize, 'F4') + 12;

  pdf.text('|', cx, y + 7, { size: fontSize, font: 'F1', color: PDF_COLORS.slate400 });
  cx += 10;

  pdf.text('Prioridad:', cx, y + 7, { size: fontSize, font: 'F2', color: PDF_COLORS.slate500 });
  cx += measureTextWidth('Prioridad:', fontSize, 'F2') + 5;

  const prioItems = [
    { key: 'critica', label: 'Crítica', color: PDF_COLORS.critica },
    { key: 'alta', label: 'Alta', color: PDF_COLORS.alta },
    { key: 'media', label: 'Media', color: PDF_COLORS.media },
    { key: 'baja', label: 'Baja', color: PDF_COLORS.baja },
  ];

  for (const p of prioItems) {
    pdf.rect(cx, y + 1.4, sq, sq, { fill: p.color, radius: 1.4 });
    cx += sq + 3.5;
    pdf.text(p.label, cx, y + 7, { size: fontSize, font: 'F1', color: PDF_COLORS.slate700 });
    cx += measureTextWidth(p.label, fontSize, 'F1') + 9;
  }

  pdf.cursorY = y + 13;
}

function drawTasksTable(pdf, items, {
  showAssignee = false,
  includeDescriptions = true,
  includeSubtasks = true,
  todayIso = getTodayIsoLocal(),
} = {}) {
  const x = pdf.marginX;
  const totalW = pdf.contentWidth;
  const isPortrait = pdf.width < 650;

  if (items.length === 0) {
    pdf.ensureSpace(32);
    pdf.rect(x, pdf.cursorY, totalW, 28, { fill: PDF_COLORS.slate50, stroke: PDF_COLORS.slate200, radius: 4 });
    pdf.text('No hay tareas ni incidencias registradas con los filtros aplicados.', x + totalW / 2, pdf.cursorY + 17, {
      size: 8.5,
      font: 'F3',
      color: PDF_COLORS.slate500,
      align: 'center',
    });
    pdf.cursorY += 38;
    return;
  }

  // Anchos compactos sin columna TIPO y con cuadradito de prioridad para maximizar TAREA / DETALLE
  const codeW = isPortrait ? 44 : 56;
  const assigneeW = showAssignee ? (isPortrait ? 62 : 104) : 0;
  const entityW = isPortrait ? (showAssignee ? 64 : 74) : 108;
  const prioW = isPortrait ? 28 : 34;
  const statusW = isPortrait ? 52 : 68;
  const dueW = isPortrait ? 46 : 62;
  const titleW = Math.max(160, totalW - codeW - assigneeW - entityW - prioW - statusW - dueW);

  const cols = [
    { key: 'code', label: 'CÓDIGO', width: codeW, align: 'left' },
    ...(showAssignee ? [{ key: 'assignee', label: 'RESPONSABLE', width: assigneeW, align: 'left' }] : []),
    { key: 'title', label: 'TAREA / DETALLE', width: titleW, align: 'left' },
    { key: 'entity', label: 'ENTIDAD', width: entityW, align: 'left' },
    { key: 'priority', label: 'PRIO.', width: prioW, align: 'center' },
    { key: 'status', label: 'ESTADO', width: statusW, align: 'center' },
    { key: 'dueDate', label: 'FECHA FIN', width: dueW, align: 'center' },
  ];

  const headerH = 20;
  const drawTableHeader = () => {
    const y = pdf.cursorY;
    pdf.rect(x, y, totalW, headerH, { fill: PDF_COLORS.emeraldDark, radius: 3 });
    let cx = x;
    for (const col of cols) {
      const tx = col.align === 'center' ? cx + col.width / 2 : cx + 5;
      pdf.text(col.label, tx, y + 13, {
        size: col.key === 'priority' && isPortrait ? 6.6 : 7.1,
        font: 'F2',
        color: PDF_COLORS.white,
        align: col.align,
      });
      cx += col.width;
    }
    pdf.cursorY = y + headerH + 2;
  };

  pdf.ensureSpace(headerH + 48);
  drawTasksLegend(pdf);
  drawTableHeader();

  items.forEach((item, idx) => {
    const overdue = isTaskOverdue(item, todayIso);
    const titleLines = wrapText(item.title || 'Sin título', titleW - 10, 8.5, 'F2', 4);
    const descLines =
      includeDescriptions && item.description
        ? wrapText(item.description, titleW - 10, 7.3, 'F1', 4)
        : [];
    const subLines = [];
    if (includeSubtasks && Array.isArray(item.subtasks) && item.subtasks.length > 0) {
      const doneCount = item.subtasks.filter((s) => s.done || s.status === 'resuelto').length;
      subLines.push(`Subtareas (${doneCount}/${item.subtasks.length}):`);
      const shownSubs = item.subtasks.slice(0, 6);
      for (const s of shownSubs) {
        const isDone = Boolean(s.done || s.status === 'resuelto');
        const mark = isDone ? '[x]' : '[ ]';
        const line = wrapText(`${mark} ${s.title || ''}`, titleW - 14, 7.1, 'F1', 1)[0];
        if (line) subLines.push(line);
      }
      if (item.subtasks.length > 6) {
        subLines.push(`... y ${item.subtasks.length - 6} subtareas más`);
      }
    }

    const assigneeLines = showAssignee
      ? wrapText(item.assignee || 'Sin asignar', assigneeW - 8, 7.6, 'F1', 2)
      : [];
    const rawEntityName = String(item.entityName || '').trim();
    const entityText = rawEntityName || '—';
    const entityLines = wrapText(entityText, entityW - 8, 7.3, 'F1', 2);

    const titleBlockH =
      titleLines.length * 10.5 +
      (descLines.length > 0 ? 2.5 + descLines.length * 9 : 0) +
      (subLines.length > 0 ? 3 + subLines.length * 8.8 : 0);
    const sideBlockH = Math.max(assigneeLines.length * 9.5, entityLines.length * 9.5, 16);
    const rowH = Math.max(24, Math.max(titleBlockH, sideBlockH) + 10);

    pdf.ensureSpace(rowH + 3, drawTableHeader);

    const y = pdf.cursorY;
    if (overdue) {
      pdf.rect(x, y, totalW, rowH, { fill: PDF_COLORS.dangerBg });
    } else if (idx % 2 === 1) {
      pdf.rect(x, y, totalW, rowH, { fill: PDF_COLORS.slate50 });
    }
    pdf.line(x, y + rowH, x + totalW, y + rowH, { color: PDF_COLORS.slate200, width: 0.45 });

    let cx = x;
    for (const col of cols) {
      if (col.key === 'code') {
        const isBug = item.type === 'incidencia';
        pdf.text(item.code || '—', cx + 5, y + 14, {
          size: 7.6,
          font: 'F4',
          color: isBug ? PDF_COLORS.critica : PDF_COLORS.black,
        });
      } else if (col.key === 'assignee') {
        let ay = y + 13;
        for (const al of assigneeLines) {
          pdf.text(al, cx + 4, ay, { size: 7.6, font: 'F1', color: PDF_COLORS.slate700 });
          ay += 9.5;
        }
      } else if (col.key === 'title') {
        let ty = y + 13;
        for (const tl of titleLines) {
          pdf.text(tl, cx + 5, ty, { size: 8.5, font: 'F2', color: PDF_COLORS.slate900 });
          ty += 10.5;
        }
        if (descLines.length > 0) {
          ty += 1.5;
          for (const dl of descLines) {
            pdf.text(dl, cx + 5, ty, { size: 7.3, font: 'F1', color: PDF_COLORS.slate500 });
            ty += 9;
          }
        }
        if (subLines.length > 0) {
          ty += 2;
          subLines.forEach((sl, sIdx) => {
            pdf.text(sl, cx + (sIdx === 0 ? 5 : 9), ty, {
              size: 7.1,
              font: sIdx === 0 ? 'F2' : 'F1',
              color: sIdx === 0 ? PDF_COLORS.emeraldDark : PDF_COLORS.slate700,
            });
            ty += 8.8;
          });
        }
      } else if (col.key === 'entity') {
        let ey = y + 13;
        for (const el of entityLines) {
          pdf.text(el, cx + 4, ey, { size: 7.3, font: 'F1', color: rawEntityName ? PDF_COLORS.slate700 : PDF_COLORS.slate400 });
          ey += 9.5;
        }
      } else if (col.key === 'priority') {
        const pm = PRIORITY_META[item.priority] || PRIORITY_META.media;
        const sqSize = 10;
        const sqX = cx + (col.width - sqSize) / 2;
        const sqY = y + 7.5;
        pdf.rect(sqX, sqY, sqSize, sqSize, {
          fill: pm.color,
          stroke: PDF_COLORS.slate200,
          lineWidth: 0.4,
          radius: 2,
        });
      } else if (col.key === 'status') {
        const sm = STATUS_META[item.status] || STATUS_META.pendiente;
        pdf.pill(sm.label, cx + 3, y + 6, col.width - 6, 13, { bg: sm.bg, color: sm.color, size: 6.5 });
      } else if (col.key === 'dueDate') {
        const dLabel = formatEsIsoDate(item.dueDate);
        pdf.text(dLabel, cx + col.width / 2, y + 13.5, {
          size: 7.4,
          font: overdue ? 'F2' : 'F1',
          color: overdue ? PDF_COLORS.danger : PDF_COLORS.slate700,
          align: 'center',
        });
        if (overdue) {
          pdf.text('VENCIDA', cx + col.width / 2, y + 22, {
            size: 6.0,
            font: 'F2',
            color: PDF_COLORS.danger,
            align: 'center',
          });
        }
      }
      cx += col.width;
    }

    pdf.cursorY = y + rowH;
  });

  pdf.cursorY += 10;
}

function buildFilterLabel({ statusFilter = 'all', typeFilter = 'all' } = {}) {
  const statusMap = {
    all: 'Estado: Todos',
    open: 'Estado: Abiertas',
    overdue: 'Estado: Vencidas',
    resuelto: 'Estado: Resueltas',
  };
  const typeMap = {
    all: 'Tipo: Todos',
    tarea: 'Solo Tareas',
    incidencia: 'Solo Incidencias',
  };
  return `${statusMap[statusFilter] || statusMap.all} · ${typeMap[typeFilter] || typeMap.all}`;
}

export function filterItemsForPdf(items, { statusFilter = 'all', typeFilter = 'all', todayIso = getTodayIsoLocal() } = {}) {
  return items.filter((item) => {
    if (typeFilter !== 'all' && item.type !== typeFilter) return false;
    if (statusFilter === 'open' && item.status === 'resuelto') return false;
    if (statusFilter === 'resuelto' && item.status !== 'resuelto') return false;
    if (statusFilter === 'overdue' && !isTaskOverdue(item, todayIso)) return false;
    return true;
  });
}

/**
 * Genera el Blob PDF + nombre de archivo para un usuario concreto o para todos los usuarios.
 */
export function buildUserPdfReport({
  workspaceName = 'TEAMFLOW',
  workspaceTagline = 'GESTIÓN TRIBUTARIA V2.0',
  userTarget = 'all', // 'all' o nombre exacto del usuario
  profiles = [],
  items = [],
  statusFilter = 'all',
  typeFilter = 'all',
  includeDescriptions = true,
  includeSubtasks = true,
  includeEmpty = false,
  orientation = 'portrait',
} = {}) {
  const todayIso = getTodayIsoLocal();
  const generatedAt = formatEsDateTime();
  const filterLabel = buildFilterLabel({ statusFilter, typeFilter });
  const scopedItems = filterItemsForPdf(items, { statusFilter, typeFilter, todayIso });

  const isAll = userTarget === 'all';
  const runningTitle = isAll
    ? 'Informe completo de tareas por usuario'
    : `Informe de tareas · ${userTarget}`;

  const pdf = new SimplePdfWriter({
    orientation,
    title: runningTitle,
    author: `${workspaceName} · ${workspaceTagline}`,
  });
  pdf.onNewPage = () => drawRunningHeader(pdf, { workspaceName, runningTitle });

  if (!isAll) {
    const profile = profiles.find((p) => String(p.name || '').toLowerCase() === String(userTarget).toLowerCase());
    const userItems = sortReportItems(
      scopedItems.filter((i) => String(i.assignee || '').toLowerCase() === String(userTarget).toLowerCase()),
      todayIso
    );
    const stats = computeStats(userItems, todayIso);
    const metaParts = [];
    if (profile?.role) metaParts.push(profile.role);
    if (profile?.sectionUnit) metaParts.push(`Sección: ${profile.sectionUnit}`);
    if (profile?.negociadoUnit) metaParts.push(profile.negociadoUnit);
    if (profile?.email) metaParts.push(profile.email);
    const subtitle = metaParts.join(' · ') || 'Miembro del equipo';

    pdf.addPage({ runHook: false });
    drawTopBanner(pdf, {
      workspaceName,
      workspaceTagline,
      title: `Informe de tareas · ${userTarget}`,
      subtitle,
      filterLabel,
      generatedAt,
    });
    drawKpiStrip(pdf, stats);
    drawSectionHeading(
      pdf,
      'Listado detallado de tareas e incidencias',
      `${userItems.length} ${userItems.length === 1 ? 'registro' : 'registros'}`
    );
    drawTasksTable(pdf, userItems, {
      showAssignee: false,
      includeDescriptions,
      includeSubtasks,
      todayIso,
    });
    pdf.finalizeFooters(`${workspaceName} · Informe de usuario (${userTarget}) · ${generatedAt}`);

    return {
      blob: pdf.toBlob(),
      filename: `informe-usuario-${slugifyFilename(userTarget)}-${todayIso}.pdf`,
      itemCount: userItems.length,
      pageCount: pdf.pages.length,
    };
  }

  // Informe completo de TODOS los usuarios
  const memberNames = [];
  const seen = new Set();
  for (const p of profiles) {
    if (!p?.name) continue;
    const k = p.name.toLowerCase();
    if (!seen.has(k)) {
      seen.add(k);
      memberNames.push({ name: p.name, profile: p });
    }
  }
  for (const item of scopedItems) {
    const name = String(item.assignee || '').trim() || 'Sin asignar';
    const k = name.toLowerCase();
    if (!seen.has(k)) {
      seen.add(k);
      memberNames.push({ name, profile: null });
    }
  }

  const userEntries = memberNames
    .map(({ name, profile }) => {
      const list = sortReportItems(
        scopedItems.filter((i) => (String(i.assignee || '').trim() || 'Sin asignar').toLowerCase() === name.toLowerCase()),
        todayIso
      );
      return { name, profile, items: list, stats: computeStats(list, todayIso) };
    })
    .filter((entry) => includeEmpty || entry.items.length > 0)
    .sort((a, b) => b.items.length - a.items.length || a.name.localeCompare(b.name, 'es'));

  const globalStats = computeStats(scopedItems, todayIso);
  pdf.addPage({ runHook: false });
  drawTopBanner(pdf, {
    workspaceName,
    workspaceTagline,
    title: 'Informe de tareas por usuario',
    subtitle: `${userEntries.length} ${userEntries.length === 1 ? 'usuario incluido' : 'usuarios incluidos'} · Vista ejecutiva y desglose individual`,
    filterLabel,
    generatedAt,
  });
  drawKpiStrip(pdf, globalStats);
  drawSectionHeading(pdf, 'Resumen comparativo por usuario', `${userEntries.length} usuarios`);

  const w = pdf.contentWidth;
  const isPortrait = pdf.width < 650;
  const cTot = isPortrait ? 38 : 52;
  const cPend = isPortrait ? 38 : 52;
  const cCur = isPortrait ? 44 : 56;
  const cRev = isPortrait ? 38 : 52;
  const cRes = isPortrait ? 60 : 66;
  const cVen = isPortrait ? 40 : 52;
  const secColW = isPortrait ? 112 : Math.min(165, w * 0.24);
  const nameColW = Math.max(110, w - secColW - (cTot + cPend + cCur + cRev + cRes + cVen));
  drawSummaryTable(pdf, {
    columns: [
      { label: 'USUARIO', width: nameColW, align: 'left', bold: true },
      { label: 'SECCIÓN', width: secColW, align: 'left' },
      { label: 'TOTAL', width: cTot, align: 'right', bold: true },
      { label: 'PEND.', width: cPend, align: 'right' },
      { label: isPortrait ? 'CURSO' : 'EN CURSO', width: cCur, align: 'right' },
      { label: isPortrait ? 'REV.' : 'REVISIÓN', width: cRev, align: 'right' },
      { label: 'RESUELT.', width: cRes, align: 'right' },
      { label: isPortrait ? 'VENC.' : 'VENCIDAS', width: cVen, align: 'right' },
    ],
    rows: userEntries.map((u) => [
      u.name,
      u.profile?.sectionUnit || 'Sin sección',
      String(u.stats.total),
      String(u.stats.pendiente),
      String(u.stats.enProgreso),
      String(u.stats.enRevision),
      { text: `${u.stats.resuelto} (${u.stats.pct}%)`, color: PDF_COLORS.resuelto, bold: true },
      { text: String(u.stats.overdue), color: u.stats.overdue > 0 ? PDF_COLORS.danger : PDF_COLORS.slate500, bold: u.stats.overdue > 0 },
    ]),
  });

  // Desglose por cada usuario (cada usuario inicia en nueva página para entrega limpia)
  for (const entry of userEntries) {
    pdf.addPage({ runHook: true });
    const metaParts = [];
    if (entry.profile?.role) metaParts.push(entry.profile.role);
    if (entry.profile?.sectionUnit) metaParts.push(entry.profile.sectionUnit);
    if (entry.profile?.email) metaParts.push(entry.profile.email);
    drawSectionHeading(
      pdf,
      entry.name,
      `${entry.stats.total} ${entry.stats.total === 1 ? 'registro' : 'registros'} · ${entry.stats.pct}% resuelto`
    );
    if (metaParts.length > 0) {
      pdf.text(metaParts.join(' · '), pdf.marginX, pdf.cursorY - 8, {
        size: 8,
        font: 'F1',
        color: PDF_COLORS.slate500,
      });
      pdf.cursorY += 4;
    }
    drawKpiStrip(pdf, entry.stats);
    drawTasksTable(pdf, entry.items, {
      showAssignee: false,
      includeDescriptions,
      includeSubtasks,
      todayIso,
    });
  }

  pdf.finalizeFooters(`${workspaceName} · Informe general por usuarios · ${generatedAt}`);
  return {
    blob: pdf.toBlob(),
    filename: `informe-todos-los-usuarios-${todayIso}.pdf`,
    itemCount: scopedItems.length,
    pageCount: pdf.pages.length,
  };
}

/**
 * Genera el Blob PDF + nombre de archivo para una sección orgánica o todas las secciones.
 */
export function buildSectionPdfReport({
  workspaceName = 'TEAMFLOW',
  workspaceTagline = 'GESTIÓN TRIBUTARIA V2.0',
  sectionTarget = 'all', // 'all' o nombre de la sección orgánica
  sectionOrder = [],
  profiles = [],
  items = [],
  getAssigneeSectionUnit = null,
  statusFilter = 'all',
  typeFilter = 'all',
  includeDescriptions = true,
  includeSubtasks = true,
  includeEmpty = false,
  orientation = 'portrait',
} = {}) {
  const todayIso = getTodayIsoLocal();
  const generatedAt = formatEsDateTime();
  const filterLabel = buildFilterLabel({ statusFilter, typeFilter });
  const scopedItems = filterItemsForPdf(items, { statusFilter, typeFilter, todayIso });

  const resolveSection = (assignee) => {
    if (typeof getAssigneeSectionUnit === 'function') return getAssigneeSectionUnit(assignee);
    const clean = String(assignee || '').trim().toLowerCase();
    if (!clean) return 'Sin asignar';
    const match = profiles.find((p) => String(p.name || '').trim().toLowerCase() === clean);
    return match?.sectionUnit || 'Sin sección';
  };

  const isAll = sectionTarget === 'all';
  const runningTitle = isAll
    ? 'Informe completo de tareas por sección orgánica'
    : `Informe de sección · ${sectionTarget}`;

  const pdf = new SimplePdfWriter({
    orientation,
    title: runningTitle,
    author: `${workspaceName} · ${workspaceTagline}`,
  });
  pdf.onNewPage = () => drawRunningHeader(pdf, { workspaceName, runningTitle });

  const renderSectionWorkloadAndTasks = (secName, secItems) => {
    // Resumen de carga por miembro dentro de la sección
    const byMember = new Map();
    for (const p of profiles) {
      if (p.sectionUnit === secName) {
        byMember.set(p.name, { name: p.name, role: p.role || 'Equipo', items: [] });
      }
    }
    for (const item of secItems) {
      const mName = String(item.assignee || '').trim() || 'Sin asignar';
      if (!byMember.has(mName)) {
        const prof = profiles.find((p) => String(p.name || '').toLowerCase() === mName.toLowerCase());
        byMember.set(mName, { name: mName, role: prof?.role || 'Asignado', items: [] });
      }
      byMember.get(mName).items.push(item);
    }

    const memberRows = [...byMember.values()]
      .map((m) => ({ ...m, stats: computeStats(m.items, todayIso) }))
      .filter((m) => m.stats.total > 0 || includeEmpty)
      .sort((a, b) => b.stats.total - a.stats.total || a.name.localeCompare(b.name, 'es'));

    if (memberRows.length > 0) {
      drawSectionHeading(
        pdf,
        `Carga por miembro · ${secName}`,
        `${memberRows.length} ${memberRows.length === 1 ? 'miembro' : 'miembros'}`
      );
      const w = pdf.contentWidth;
      const isPortrait = pdf.width < 650;
      const cTot = isPortrait ? 38 : 50;
      const cPend = isPortrait ? 38 : 50;
      const cCur = isPortrait ? 44 : 56;
      const cRev = isPortrait ? 38 : 50;
      const cRes = isPortrait ? 60 : 64;
      const cVen = isPortrait ? 40 : 50;
      const roleColW = isPortrait ? 112 : Math.min(170, w * 0.24);
      const nameColW = Math.max(110, w - roleColW - (cTot + cPend + cCur + cRev + cRes + cVen));
      drawSummaryTable(pdf, {
        columns: [
          { label: 'MIEMBRO', width: nameColW, align: 'left', bold: true },
          { label: 'PUESTO / ROL', width: roleColW, align: 'left' },
          { label: 'TOTAL', width: cTot, align: 'right', bold: true },
          { label: 'PEND.', width: cPend, align: 'right' },
          { label: isPortrait ? 'CURSO' : 'EN CURSO', width: cCur, align: 'right' },
          { label: isPortrait ? 'REV.' : 'REVISIÓN', width: cRev, align: 'right' },
          { label: 'RESUELT.', width: cRes, align: 'right' },
          { label: isPortrait ? 'VENC.' : 'VENCIDAS', width: cVen, align: 'right' },
        ],
        rows: memberRows.map((m) => [
          m.name,
          m.role,
          String(m.stats.total),
          String(m.stats.pendiente),
          String(m.stats.enProgreso),
          String(m.stats.enRevision),
          { text: `${m.stats.resuelto} (${m.stats.pct}%)`, color: PDF_COLORS.resuelto, bold: true },
          { text: String(m.stats.overdue), color: m.stats.overdue > 0 ? PDF_COLORS.danger : PDF_COLORS.slate500, bold: m.stats.overdue > 0 },
        ]),
      });
    }

    drawSectionHeading(
      pdf,
      `Tareas e incidencias · ${secName}`,
      `${secItems.length} ${secItems.length === 1 ? 'registro' : 'registros'}`
    );
    drawTasksTable(pdf, sortReportItems(secItems, todayIso), {
      showAssignee: true,
      includeDescriptions,
      includeSubtasks,
      todayIso,
    });
  };

  if (!isAll) {
    const secItems = scopedItems.filter((i) => resolveSection(i.assignee) === sectionTarget);
    const secMembersCount = profiles.filter((p) => p.sectionUnit === sectionTarget).length;
    const stats = computeStats(secItems, todayIso);

    pdf.addPage({ runHook: false });
    drawTopBanner(pdf, {
      workspaceName,
      workspaceTagline,
      title: `Informe de sección · ${sectionTarget}`,
      subtitle: `${secMembersCount} ${secMembersCount === 1 ? 'miembro adscrito' : 'miembros adscritos'} · Seguimiento operativo y carga de tareas`,
      filterLabel,
      generatedAt,
    });
    drawKpiStrip(pdf, stats);
    renderSectionWorkloadAndTasks(sectionTarget, secItems);
    pdf.finalizeFooters(`${workspaceName} · Informe de sección (${sectionTarget}) · ${generatedAt}`);

    return {
      blob: pdf.toBlob(),
      filename: `informe-seccion-${slugifyFilename(sectionTarget)}-${todayIso}.pdf`,
      itemCount: secItems.length,
      pageCount: pdf.pages.length,
    };
  }

  // Informe completo de TODAS las secciones orgánicas
  const secNames = [...sectionOrder];
  for (const item of scopedItems) {
    const sec = resolveSection(item.assignee);
    if (!secNames.includes(sec)) secNames.push(sec);
  }

  const sectionEntries = secNames
    .map((secName) => {
      const list = scopedItems.filter((i) => resolveSection(i.assignee) === secName);
      const membersCount = profiles.filter((p) => p.sectionUnit === secName).length;
      return { name: secName, membersCount, items: list, stats: computeStats(list, todayIso) };
    })
    .filter((entry) => includeEmpty || entry.items.length > 0);

  const globalStats = computeStats(scopedItems, todayIso);
  pdf.addPage({ runHook: false });
  drawTopBanner(pdf, {
    workspaceName,
    workspaceTagline,
    title: 'Informe de tareas por sección orgánica',
    subtitle: `${sectionEntries.length} ${sectionEntries.length === 1 ? 'sección incluida' : 'secciones incluidas'} · Consolidado del servicio y desglose por unidad`,
    filterLabel,
    generatedAt,
  });
  drawKpiStrip(pdf, globalStats);
  drawSectionHeading(pdf, 'Resumen global por sección orgánica', `${sectionEntries.length} secciones`);

  const w = pdf.contentWidth;
  const isPortrait = pdf.width < 650;
  const cEq = isPortrait ? 44 : 54;
  const cTot = isPortrait ? 40 : 54;
  const cPend = isPortrait ? 40 : 54;
  const cCur = isPortrait ? 46 : 58;
  const cRev = isPortrait ? 40 : 54;
  const cRes = isPortrait ? 64 : 68;
  const cVen = isPortrait ? 44 : 54;
  const nameColW = Math.max(140, w - (cEq + cTot + cPend + cCur + cRev + cRes + cVen));
  drawSummaryTable(pdf, {
    columns: [
      { label: 'SECCIÓN ORGÁNICA', width: nameColW, align: 'left', bold: true },
      { label: 'EQUIPO', width: cEq, align: 'right' },
      { label: 'TOTAL', width: cTot, align: 'right', bold: true },
      { label: 'PEND.', width: cPend, align: 'right' },
      { label: isPortrait ? 'CURSO' : 'EN CURSO', width: cCur, align: 'right' },
      { label: isPortrait ? 'REV.' : 'REVISIÓN', width: cRev, align: 'right' },
      { label: 'RESUELT.', width: cRes, align: 'right' },
      { label: isPortrait ? 'VENC.' : 'VENCIDAS', width: cVen, align: 'right' },
    ],
    rows: sectionEntries.map((s) => [
      s.name,
      String(s.membersCount),
      String(s.stats.total),
      String(s.stats.pendiente),
      String(s.stats.enProgreso),
      String(s.stats.enRevision),
      { text: `${s.stats.resuelto} (${s.stats.pct}%)`, color: PDF_COLORS.resuelto, bold: true },
      { text: String(s.stats.overdue), color: s.stats.overdue > 0 ? PDF_COLORS.danger : PDF_COLORS.slate500, bold: s.stats.overdue > 0 },
    ]),
  });

  for (const entry of sectionEntries) {
    pdf.addPage({ runHook: true });
    drawSectionHeading(
      pdf,
      `Sección: ${entry.name}`,
      `${entry.stats.total} ${entry.stats.total === 1 ? 'registro' : 'registros'} · ${entry.stats.pct}% resuelto`
    );
    drawKpiStrip(pdf, entry.stats);
    renderSectionWorkloadAndTasks(entry.name, entry.items);
  }

  pdf.finalizeFooters(`${workspaceName} · Informe general por secciones · ${generatedAt}`);
  return {
    blob: pdf.toBlob(),
    filename: `informe-todas-las-secciones-${todayIso}.pdf`,
    itemCount: scopedItems.length,
    pageCount: pdf.pages.length,
  };
}

const PROJECT_STATUS_META_PDF = {
  planificacion: { label: 'Planificación', color: PDF_COLORS.pendiente, bg: PDF_COLORS.pendienteBg },
  en_curso: { label: 'En curso', color: PDF_COLORS.enProgreso, bg: PDF_COLORS.enProgresoBg },
  en_pausa: { label: 'En pausa', color: PDF_COLORS.enRevision, bg: PDF_COLORS.enRevisionBg },
  completado: { label: 'Completado', color: PDF_COLORS.resuelto, bg: PDF_COLORS.resueltoBg },
  cancelado: { label: 'Cancelado', color: PDF_COLORS.danger, bg: PDF_COLORS.dangerBg },
};

const PROJECT_LOG_META_PDF = {
  avance: { label: 'Avance', color: PDF_COLORS.resuelto, bg: PDF_COLORS.resueltoBg },
  decision: { label: 'Decisión', color: PDF_COLORS.media, bg: PDF_COLORS.mediaBg },
  reunion: { label: 'Reunión', color: PDF_COLORS.enProgreso, bg: PDF_COLORS.enProgresoBg },
  riesgo: { label: 'Riesgo', color: PDF_COLORS.danger, bg: PDF_COLORS.dangerBg },
};

const PROJECT_DOC_CAT_PDF = {
  pliego: 'Pliego / Bases',
  acta: 'Acta / Reunión',
  informe: 'Informe',
  tecnico: 'Técnico',
  otro: 'Otro',
};

function computeProjectProgressPdf(project, linkedItems = []) {
  if (project?.status === 'completado') return 100;
  const objs = Array.isArray(project?.objectives) ? project.objectives : [];
  const mils = Array.isArray(project?.milestones) ? project.milestones : [];
  const totalUnits = objs.length + mils.length + linkedItems.length;
  if (totalUnits === 0) return 0;
  const doneUnits =
    objs.filter((o) => o.done).length +
    mils.filter((m) => m.status === 'completado').length +
    linkedItems.filter((i) => i.status === 'resuelto').length;
  return Math.round((doneUnits / totalUnits) * 100);
}

function formatDocBytesPdf(bytes) {
  const b = Number(bytes || 0);
  if (!b) return '—';
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Genera un informe PDF vertical (A4) completo de un proyecto concreto.
 */
export function buildProjectPdfReport({
  workspaceName = 'TEAMFLOW',
  workspaceTagline = 'GESTIÓN TRIBUTARIA V2.0',
  project,
  items = [],
  orientation = 'portrait',
} = {}) {
  const todayIso = getTodayIsoLocal();
  const generatedAt = formatEsDateTime();
  const linkedIds = new Set(Array.isArray(project?.linkedItemIds) ? project.linkedItemIds : []);
  const linkedItems = sortReportItems(
    items.filter((i) => linkedIds.has(i.id)),
    todayIso
  );
  const objs = Array.isArray(project?.objectives) ? project.objectives : [];
  const mils = Array.isArray(project?.milestones) ? project.milestones : [];
  const logs = Array.isArray(project?.trackingLog)
    ? [...project.trackingLog].sort((a, b) => String(b.date || b.createdAt || '').localeCompare(String(a.date || a.createdAt || '')))
    : [];
  const docs = Array.isArray(project?.documents) ? project.documents : [];

  const statusMeta = PROJECT_STATUS_META_PDF[project?.status] || PROJECT_STATUS_META_PDF.planificacion;
  const prioMeta = PRIORITY_META[project?.priority] || PRIORITY_META.media;
  const pct = computeProjectProgressPdf(project, linkedItems);

  const runningTitle = `Proyecto ${project?.code || ''} · ${project?.name || 'Sin nombre'}`;
  const pdf = new SimplePdfWriter({
    orientation,
    title: runningTitle,
    author: `${workspaceName} · ${workspaceTagline}`,
  });
  pdf.onNewPage = () => drawRunningHeader(pdf, { workspaceName, runningTitle });

  const entityLabel = project?.entityName
    ? `Entidad: ${project.entityName}`
    : 'Proyecto interno (sin entidad vinculada)';
  const subtitleParts = [
    entityLabel,
    project?.leadName ? `Responsable: ${project.leadName}` : 'Responsable: Sin asignar',
    `Estado: ${statusMeta.label}`,
  ];

  pdf.addPage({ runHook: false });
  drawTopBanner(pdf, {
    workspaceName,
    workspaceTagline,
    title: `${project?.code ? `${project.code} · ` : ''}${project?.name || 'Proyecto'}`,
    subtitle: subtitleParts.join(' · '),
    filterLabel: `Prioridad: ${prioMeta.label} · Avance: ${pct}%`,
    generatedAt,
  });

  // Ficha ejecutiva del proyecto
  const x = pdf.marginX;
  const w = pdf.contentWidth;
  const teamText =
    Array.isArray(project?.teamMembers) && project.teamMembers.length > 0
      ? project.teamMembers.join(', ')
      : '—';
  const descLines = project?.description ? wrapText(project.description, w - 20, 8.2, 'F1', 6) : [];
  const metaBoxH = 54 + (descLines.length > 0 ? 10 + descLines.length * 10.2 : 0);

  pdf.ensureSpace(metaBoxH + 12);
  const boxY = pdf.cursorY;
  pdf.rect(x, boxY, w, metaBoxH, { fill: PDF_COLORS.slate50, stroke: PDF_COLORS.slate200, radius: 5 });

  const colW = (w - 24) / 3;
  pdf.text('RESPONSABLE PRINCIPAL', x + 10, boxY + 13, { size: 6.4, font: 'F2', color: PDF_COLORS.slate500 });
  pdf.text(wrapText(project?.leadName || 'Sin asignar', colW - 6, 8.3, 'F2', 1)[0] || '—', x + 10, boxY + 24, {
    size: 8.3,
    font: 'F2',
    color: PDF_COLORS.slate900,
  });

  pdf.text('ENTIDAD / ÁMBITO', x + 10 + colW, boxY + 13, { size: 6.4, font: 'F2', color: PDF_COLORS.slate500 });
  pdf.text(
    wrapText(project?.entityName || 'Proyecto interno', colW - 6, 8.3, 'F2', 1)[0] || '—',
    x + 10 + colW,
    boxY + 24,
    { size: 8.3, font: 'F2', color: PDF_COLORS.slate900 }
  );

  pdf.text('PERIODO PREVISTO', x + 10 + colW * 2, boxY + 13, { size: 6.4, font: 'F2', color: PDF_COLORS.slate500 });
  const dateRange = `${formatEsIsoDate(project?.startDate)}  ->  ${formatEsIsoDate(project?.targetDate)}`;
  pdf.text(dateRange, x + 10 + colW * 2, boxY + 24, { size: 8.2, font: 'F2', color: PDF_COLORS.slate900 });

  pdf.text('EQUIPO / CORRESPONSABLES:', x + 10, boxY + 41, { size: 6.5, font: 'F2', color: PDF_COLORS.slate500 });
  const teamShort = wrapText(teamText, w - 130, 7.8, 'F1', 1)[0] || '—';
  pdf.text(teamShort, x + 122, boxY + 41, { size: 7.8, font: 'F1', color: PDF_COLORS.slate700 });

  if (descLines.length > 0) {
    pdf.line(x + 10, boxY + 49, x + w - 10, boxY + 49, { color: PDF_COLORS.slate200, width: 0.5 });
    let dy = boxY + 61;
    for (const dl of descLines) {
      pdf.text(dl, x + 10, dy, { size: 8.2, font: 'F1', color: PDF_COLORS.slate700 });
      dy += 10.2;
    }
  }
  pdf.cursorY = boxY + metaBoxH + 10;

  // 4 KPIs del proyecto + barra de avance
  const objsDone = objs.filter((o) => o.done).length;
  const milsDone = mils.filter((m) => m.status === 'completado').length;
  const tasksDone = linkedItems.filter((i) => i.status === 'resuelto').length;
  const kpiGap = 8;
  const kpiW = (w - kpiGap * 3) / 4;
  const kpiH = 38;
  const kpiY = pdf.cursorY;
  const kpiCards = [
    { label: 'AVANCE GLOBAL', val: `${pct}%`, sub: statusMeta.label, color: statusMeta.color },
    { label: 'OBJETIVOS', val: `${objsDone} / ${objs.length}`, sub: 'Cumplidos', color: PDF_COLORS.emerald },
    { label: 'HITOS', val: `${milsDone} / ${mils.length}`, sub: 'Completados', color: PDF_COLORS.enProgreso },
    { label: 'TAREAS VINCULADAS', val: `${tasksDone} / ${linkedItems.length}`, sub: `${docs.length} docs · ${logs.length} notas`, color: PDF_COLORS.slate900 },
  ];
  kpiCards.forEach((c, idx) => {
    const cx = x + idx * (kpiW + kpiGap);
    pdf.rect(cx, kpiY, kpiW, kpiH, { fill: PDF_COLORS.slate50, stroke: PDF_COLORS.slate200, radius: 4 });
    pdf.text(c.label, cx + 8, kpiY + 11, { size: 6.2, font: 'F2', color: PDF_COLORS.slate500 });
    pdf.text(c.val, cx + 8, kpiY + 24, { size: 11.2, font: 'F2', color: c.color });
    pdf.text(c.sub, cx + 8, kpiY + 33.5, { size: 6.7, font: 'F1', color: PDF_COLORS.slate500 });
  });

  const barY = kpiY + kpiH + 6;
  pdf.rect(x, barY, w, 6, { fill: PDF_COLORS.slate100, radius: 3 });
  if (pct > 0) {
    pdf.rect(x, barY, Math.max(4, (pct / 100) * w), 6, { fill: PDF_COLORS.emerald, radius: 3 });
  }
  pdf.cursorY = barY + 16;

  // 1. Objetivos
  drawSectionHeading(pdf, 'Objetivos del proyecto', `${objsDone}/${objs.length} cumplidos`);
  if (objs.length === 0) {
    pdf.ensureSpace(22);
    pdf.text('Sin objetivos registrados todavía.', x + 4, pdf.cursorY + 10, { size: 8, font: 'F3', color: PDF_COLORS.slate500 });
    pdf.cursorY += 20;
  } else {
    drawSummaryTable(pdf, {
      columns: [
        { label: 'ESTADO', width: 58, align: 'center', bold: true },
        { label: 'OBJETIVO', width: w - 188, align: 'left' },
        { label: 'INDICADOR / META', width: 130, align: 'left' },
      ],
      rows: objs.map((o) => [
        { text: o.done ? '[x] Cumplido' : '[ ] Pendiente', color: o.done ? PDF_COLORS.resuelto : PDF_COLORS.slate500, bold: o.done },
        o.title || '—',
        o.targetMetric || '—',
      ]),
    });
  }

  // 2. Hitos
  drawSectionHeading(pdf, 'Hitos clave', `${milsDone}/${mils.length} completados`);
  if (mils.length === 0) {
    pdf.ensureSpace(22);
    pdf.text('Sin hitos definidos todavía.', x + 4, pdf.cursorY + 10, { size: 8, font: 'F3', color: PDF_COLORS.slate500 });
    pdf.cursorY += 20;
  } else {
    const milSorted = [...mils].sort((a, b) => String(a.dueDate || '9999-12-31').localeCompare(String(b.dueDate || '9999-12-31')));
    drawSummaryTable(pdf, {
      columns: [
        { label: 'FECHA', width: 64, align: 'center', bold: true },
        { label: 'HITO', width: 180, align: 'left', bold: true },
        { label: 'ESTADO', width: 68, align: 'center' },
        { label: 'NOTAS / ENTREGABLE', width: Math.max(100, w - 312), align: 'left' },
      ],
      rows: milSorted.map((m) => {
        const isLate = m.status !== 'completado' && m.dueDate && m.dueDate < todayIso;
        const stLabel = m.status === 'completado' ? 'Completado' : m.status === 'en_curso' ? 'En curso' : isLate ? 'Retrasado' : 'Pendiente';
        const stColor = m.status === 'completado' ? PDF_COLORS.resuelto : isLate ? PDF_COLORS.danger : m.status === 'en_curso' ? PDF_COLORS.enProgreso : PDF_COLORS.slate500;
        return [
          { text: formatEsIsoDate(m.dueDate), color: isLate ? PDF_COLORS.danger : PDF_COLORS.slate700, bold: isLate },
          m.title || '—',
          { text: stLabel, color: stColor, bold: true },
          m.notes || '—',
        ];
      }),
    });
  }

  // 3. Tareas y subtareas vinculadas
  drawSectionHeading(pdf, 'Tareas y subtareas vinculadas', `${linkedItems.length} ${linkedItems.length === 1 ? 'registro' : 'registros'}`);
  drawTasksTable(pdf, linkedItems, {
    showAssignee: true,
    includeDescriptions: true,
    includeSubtasks: true,
    todayIso,
  });

  // 4. Bitácora de seguimiento
  drawSectionHeading(pdf, 'Seguimiento del proyecto', `${logs.length} ${logs.length === 1 ? 'anotación' : 'anotaciones'}`);
  if (logs.length === 0) {
    pdf.ensureSpace(22);
    pdf.text('Sin anotaciones de seguimiento todavía.', x + 4, pdf.cursorY + 10, { size: 8, font: 'F3', color: PDF_COLORS.slate500 });
    pdf.cursorY += 20;
  } else {
    for (const entry of logs) {
      const lm = PROJECT_LOG_META_PDF[entry.type] || PROJECT_LOG_META_PDF.avance;
      const noteLines = wrapText(entry.note || '—', w - 18, 8, 'F1', 5);
      const cardH = 22 + noteLines.length * 10;
      pdf.ensureSpace(cardH + 6);
      const cy = pdf.cursorY;
      pdf.rect(x, cy, w, cardH, { fill: PDF_COLORS.slate50, stroke: PDF_COLORS.slate200, radius: 4 });
      pdf.pill(lm.label, x + 8, cy + 5, 50, 12, { bg: lm.bg, color: lm.color, size: 6.6 });
      pdf.text(formatEsIsoDate(entry.date), x + 64, cy + 13.5, { size: 7.4, font: 'F2', color: PDF_COLORS.slate700 });
      if (entry.author) {
        pdf.text(`· ${entry.author}`, x + 114, cy + 13.5, { size: 7.4, font: 'F1', color: PDF_COLORS.slate500 });
      }
      let ny = cy + 25;
      for (const nl of noteLines) {
        pdf.text(nl, x + 9, ny, { size: 8, font: 'F1', color: PDF_COLORS.slate900 });
        ny += 10;
      }
      pdf.cursorY = cy + cardH + 5;
    }
    pdf.cursorY += 6;
  }

  // 5. Documentación adjunta
  drawSectionHeading(pdf, 'Gestión documental adjunta', `${docs.length} ${docs.length === 1 ? 'documento' : 'documentos'}`);
  if (docs.length === 0) {
    pdf.ensureSpace(22);
    pdf.text('Sin documentos adjuntos todavía.', x + 4, pdf.cursorY + 10, { size: 8, font: 'F3', color: PDF_COLORS.slate500 });
    pdf.cursorY += 20;
  } else {
    drawSummaryTable(pdf, {
      columns: [
        { label: 'DOCUMENTO', width: w - 216, align: 'left', bold: true },
        { label: 'CATEGORÍA', width: 82, align: 'left' },
        { label: 'TAMAÑO', width: 54, align: 'right' },
        { label: 'SUBIDO', width: 80, align: 'center' },
      ],
      rows: docs.map((d) => [
        d.name || 'Documento',
        PROJECT_DOC_CAT_PDF[d.category] || 'Otro',
        formatDocBytesPdf(d.size),
        formatEsIsoDate(String(d.uploadedAt || '').slice(0, 10)),
      ]),
    });
  }

  pdf.finalizeFooters(`${workspaceName} · Informe de proyecto (${project?.code || project?.name || ''}) · ${generatedAt}`);
  return {
    blob: pdf.toBlob(),
    filename: `informe-proyecto-${slugifyFilename(project?.code || project?.name || 'proyecto')}-${todayIso}.pdf`,
    pageCount: pdf.pages.length,
  };
}

/**
 * Genera un informe PDF vertical (A4) de la cartera completa de proyectos.
 */
export function buildProjectsPortfolioPdfReport({
  workspaceName = 'TEAMFLOW',
  workspaceTagline = 'GESTIÓN TRIBUTARIA V2.0',
  projects = [],
  items = [],
  orientation = 'portrait',
} = {}) {
  const todayIso = getTodayIsoLocal();
  const generatedAt = formatEsDateTime();
  const runningTitle = 'Informe ejecutivo de cartera de proyectos';

  const pdf = new SimplePdfWriter({
    orientation,
    title: runningTitle,
    author: `${workspaceName} · ${workspaceTagline}`,
  });
  pdf.onNewPage = () => drawRunningHeader(pdf, { workspaceName, runningTitle });

  const enriched = projects.map((p) => {
    const ids = new Set(Array.isArray(p.linkedItemIds) ? p.linkedItemIds : []);
    const linked = items.filter((i) => ids.has(i.id));
    const pct = computeProjectProgressPdf(p, linked);
    return { project: p, linked, pct };
  });

  const total = enriched.length;
  const activeCount = enriched.filter((e) => ['planificacion', 'en_curso'].includes(e.project.status)).length;
  const doneCount = enriched.filter((e) => e.project.status === 'completado').length;
  const avgPct = total > 0 ? Math.round(enriched.reduce((acc, e) => acc + e.pct, 0) / total) : 0;

  pdf.addPage({ runHook: false });
  drawTopBanner(pdf, {
    workspaceName,
    workspaceTagline,
    title: 'Cartera de Proyectos',
    subtitle: `${total} ${total === 1 ? 'proyecto registrado' : 'proyectos registrados'} · Seguimiento ejecutivo de iniciativas y entidades`,
    filterLabel: `Activos: ${activeCount} · Completados: ${doneCount} · Avance medio: ${avgPct}%`,
    generatedAt,
  });

  drawSectionHeading(pdf, 'Resumen de proyectos', `${total} proyectos`);
  const w = pdf.contentWidth;
  if (enriched.length === 0) {
    pdf.ensureSpace(26);
    pdf.text('No hay proyectos registrados con los filtros actuales.', pdf.marginX + 4, pdf.cursorY + 12, {
      size: 8.5,
      font: 'F3',
      color: PDF_COLORS.slate500,
    });
  } else {
    drawSummaryTable(pdf, {
      columns: [
        { label: 'CÓDIGO', width: 50, align: 'left', bold: true },
        { label: 'PROYECTO', width: Math.max(120, w - 356), align: 'left', bold: true },
        { label: 'RESPONSABLE', width: 74, align: 'left' },
        { label: 'ENTIDAD', width: 74, align: 'left' },
        { label: 'ESTADO', width: 60, align: 'center' },
        { label: 'AVANCE', width: 42, align: 'right', bold: true },
        { label: 'FIN', width: 56, align: 'center' },
      ],
      rows: enriched.map(({ project: p, pct }) => {
        const sm = PROJECT_STATUS_META_PDF[p.status] || PROJECT_STATUS_META_PDF.planificacion;
        return [
          p.code || '—',
          p.name || '—',
          p.leadName || '—',
          p.entityName || 'Interno',
          { text: sm.label, color: sm.color, bold: true },
          { text: `${pct}%`, color: pct === 100 ? PDF_COLORS.resuelto : PDF_COLORS.slate900, bold: true },
          formatEsIsoDate(p.targetDate),
        ];
      }),
    });
  }

  pdf.finalizeFooters(`${workspaceName} · Cartera de proyectos · ${generatedAt}`);
  return {
    blob: pdf.toBlob(),
    filename: `informe-cartera-proyectos-${todayIso}.pdf`,
    pageCount: pdf.pages.length,
  };
}

export function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function openPdfPreviewTab(blob) {
  const url = URL.createObjectURL(blob);
  const win = window.open(url, '_blank', 'noopener,noreferrer');
  if (!win) {
    return false;
  }
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return true;
}
