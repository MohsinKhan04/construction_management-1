/* ================= Built-in Excel writer: used when the Excel library cannot be loaded from the internet =================
   Writes real .xlsx files (sheets, formulas, number formats, column widths, merged cells). Reading Excel still needs the library. */
const MINI_XLSX = (() => {
  const enc = new TextEncoder();
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = t[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }; })();
  function zip(files) { // store-only zip
    const parts = [], cen = []; let off = 0;
    files.forEach(([name, text]) => { const nb = enc.encode(name), data = typeof text === 'string' ? enc.encode(text) : text, crc = CRC(data);
      const h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nb.length, true);
      parts.push(new Uint8Array(h.buffer), nb, data);
      const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nb.length, true); c.setUint32(42, off, true);
      cen.push(new Uint8Array(c.buffer), nb); off += 30 + nb.length + data.length; });
    const csize = cen.reduce((s, x) => s + x.length, 0); const end = new DataView(new ArrayBuffer(22)); end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, csize, true); end.setUint32(16, off, true);
    const all = [...parts, ...cen, new Uint8Array(end.buffer)]; const out = new Uint8Array(all.reduce((s, x) => s + x.length, 0)); let p = 0; all.forEach(x => { out.set(x, p); p += x.length; }); return out;
  }
  const x = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  const col = n => { let s = ''; n++; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
  const decode = r => { const m = /^([A-Z]+)(\d+)$/.exec(r); let c = 0; for (const ch of m[1]) c = c * 26 + ch.charCodeAt(0) - 64; return { c: c - 1, r: +m[2] - 1 }; };
  const utils = {
    book_new: () => ({ SheetNames: [], Sheets: {} }),
    book_append_sheet: (wb, ws, name) => { let n = String(name || 'Sheet' + (wb.SheetNames.length + 1)).replace(/[\\\/\?\*\[\]:]/g, '-').slice(0, 31); while (wb.SheetNames.includes(n)) n = n.slice(0, 29) + '_' + wb.SheetNames.length; wb.SheetNames.push(n); wb.Sheets[n] = ws; },
    aoa_to_sheet: aoa => { const ws = {}; let mr = 0, mc = 0; aoa.forEach((row, r) => (row || []).forEach((v, c) => { if (v == null || v === '') return; const ref = col(c) + (r + 1); ws[ref] = v && typeof v === 'object' ? { t: v.t || 'n', f: v.f, v: v.v, z: v.z } : typeof v === 'number' ? { t: 'n', v } : typeof v === 'boolean' ? { t: 'b', v } : { t: 's', v: String(v) }; mr = Math.max(mr, r); mc = Math.max(mc, c); })); ws['!ref'] = 'A1:' + col(mc) + (mr + 1); return ws; },
    sheet_to_json: () => { throw new Error('load'); },
  };
  function write(wb) {
    const fmts = []; const fmtId = z => { if (!z) return 0; let i = fmts.indexOf(z); if (i < 0) { fmts.push(z); i = fmts.length - 1; } return i + 1; };
    const sheets = wb.SheetNames.map((name, si) => { const ws = wb.Sheets[name]; const rows = {};
      Object.keys(ws).filter(k => k[0] !== '!').forEach(ref => { const { r, c } = decode(ref); (rows[r] = rows[r] || []).push([c, ref, ws[ref]]); });
      const body = Object.keys(rows).map(Number).sort((a, b) => a - b).map(r => `<row r="${r + 1}">${rows[r].sort((a, b) => a[0] - b[0]).map(([, ref, cell]) => { const s = fmtId(cell.z); const sa = s ? ` s="${s}"` : '';
        if (cell.f) return `<c r="${ref}"${sa}><f>${x(String(cell.f).replace(/^=/, ''))}</f></c>`;
        if (cell.t === 'n') return `<c r="${ref}"${sa}><v>${+cell.v || 0}</v></c>`; if (cell.t === 'b') return `<c r="${ref}" t="b"${sa}><v>${cell.v ? 1 : 0}</v></c>`;
        return `<c r="${ref}" t="inlineStr"${sa}><is><t xml:space="preserve">${x(cell.v)}</t></is></c>`; }).join('')}</row>`).join('');
      const cols = (ws['!cols'] || []).map((c, i) => c && (c.wch || c.width) ? `<col min="${i + 1}" max="${i + 1}" width="${(c.wch || c.width) + 0.7}" customWidth="1"/>` : '').join('');
      const merges = (ws['!merges'] || []).map(m => `<mergeCell ref="${col(m.s.c)}${m.s.r + 1}:${col(m.e.c)}${m.e.r + 1}"/>`).join('');
      return [`xl/worksheets/sheet${si + 1}.xml`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="${ws['!ref'] || 'A1'}"/>${cols ? `<cols>${cols}</cols>` : ''}<sheetData>${body}</sheetData>${merges ? `<mergeCells count="${(ws['!merges'] || []).length}">${merges}</mergeCells>` : ''}</worksheet>`]; });
    const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${fmts.length ? `<numFmts count="${fmts.length}">${fmts.map((z, i) => `<numFmt numFmtId="${164 + i}" formatCode="${x(z)}"/>`).join('')}</numFmts>` : ''}<fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${fmts.length + 1}"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>${fmts.map((z, i) => `<xf numFmtId="${164 + i}" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>`).join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
    const n = wb.SheetNames.length;
    const files = [
      ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${wb.SheetNames.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
      ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${wb.SheetNames.map((s, i) => `<sheet name="${x(s)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`],
      ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${wb.SheetNames.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${n + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', styles], ...sheets];
    return zip(files);
  }
  return { utils, write: (wb) => write(wb), read: () => { throw new Error('load'); }, mini: true };
})();
/* the Excel library from the internet first (needed for reading BOQ files); if it cannot load, write with the built-in writer */
loadXLSX = (orig => () => orig().catch(() => MINI_XLSX))(loadXLSX);
