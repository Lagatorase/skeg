// writes a small .xlsx by hand: an Excel file is a zip of plain XML
import { zipSync, strToU8 } from "fflate";
const esc = (s) => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
export const col = (n) => (n > 25 ? col(Math.floor(n / 26) - 1) : "") + String.fromCharCode(65 + n % 26);
export const serial = (iso) => Math.round(Date.parse(iso + "T00:00:00Z") / 864e5) + 25569;
// style numbers, in the order of cellXfs below
export const S = { plain: 0, title: 1, head: 2, money: 3, date: 4, month: 5, total: 6, totalMoney: 7, quiet: 8, percent: 9, headRight: 10 };
const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="3"><numFmt numFmtId="164" formatCode="#,##0.00;-#,##0.00;&quot;-&quot;"/><numFmt numFmtId="165" formatCode="d mmm yyyy"/><numFmt numFmtId="166" formatCode="mmm yyyy"/></numFmts><fonts count="5"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="16"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><sz val="10"/><color rgb="FF6B7471"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1E2A27"/></patternFill></fill></fills><borders count="2"><border/><border><left/><right/><top style="thin"><color rgb="FF1E2A27"/></top><bottom/></border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="11">${[[0, 0, 0, 0], [0, 1, 0, 0], [0, 2, 2, 0], [164, 0, 0, 0], [165, 0, 0, 0, "left"], [166, 2, 2, 0, "right"], [0, 3, 0, 1], [164, 3, 0, 1], [0, 4, 0, 0], [9, 0, 0, 0], [0, 2, 2, 0, "right"]].map(([n, f, l, b, a]) => `<xf numFmtId="${n}" fontId="${f}" fillId="${l}" borderId="${b}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"${a ? ` applyAlignment="1"><alignment horizontal="${a}"/></xf>` : "/>"}`).join("")}</cellXfs></styleSheet>`;
// a cell is { v, s, f }: value, style, and a formula whose answer is v
function cell(c, x, y) {
  if (c == null) return "";
  const at = `r="${col(x)}${y + 1}" s="${c.s ?? 0}"`;
  if (c.f) return `<c ${at}><f>${esc(c.f)}</f><v>${c.v}</v></c>`;
  return typeof c.v === "number" ? `<c ${at}><v>${c.v}</v></c>` : `<c ${at} t="inlineStr"><is><t xml:space="preserve">${esc(c.v ?? "")}</t></is></c>`;
}
// sheets: [{ name, rows, widths, freeze: [cols, rows], filter: "A1:H9" }]
export function workbook(sheets) {
  const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', M = "http://schemas.openxmlformats.org/spreadsheetml/2006/main", R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", P = "http://schemas.openxmlformats.org/package/2006", files = {};
  sheets.forEach((s, i) => {
    const [fx, fy] = s.freeze ?? [0, 0], pane = fx || fy ? `<pane${fx ? ` xSplit="${fx}"` : ""}${fy ? ` ySplit="${fy}"` : ""} topLeftCell="${col(fx)}${fy + 1}" activePane="${fx && fy ? "bottomRight" : fy ? "bottomLeft" : "topRight"}" state="frozen"/>` : "";
    files[`xl/worksheets/sheet${i + 1}.xml`] = `${X}<worksheet xmlns="${M}"><sheetViews><sheetView workbookViewId="0" showGridLines="0"${i ? "" : ' tabSelected="1"'}>${pane}</sheetView></sheetViews><cols>${s.widths.map((w, n) => `<col min="${n + 1}" max="${n + 1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${s.rows.map((r, y) => `<row r="${y + 1}">${r.map((c, x) => cell(c, x, y)).join("")}</row>`).join("")}</sheetData>${s.filter ? `<autoFilter ref="${s.filter}"/>` : ""}</worksheet>`;
  });
  files["xl/workbook.xml"] = `${X}<workbook xmlns="${M}" xmlns:r="${R}"><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets>${sheets.some((s) => s.filter) ? `<definedNames>${sheets.map((s, i) => s.filter ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${s.name}'!${s.filter.replace(/([A-Z]+)(\d+)/g, "$$$1$$$2")}</definedName>` : "").join("")}</definedNames>` : ""}<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`;
  files["xl/_rels/workbook.xml.rels"] = `${X}<Relationships xmlns="${P}/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rIdS" Type="${R}/styles" Target="styles.xml"/></Relationships>`;
  files["xl/styles.xml"] = styles;
  files["_rels/.rels"] = `${X}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
  const T = "application/vnd.openxmlformats-officedocument.spreadsheetml";
  files["[Content_Types].xml"] = `${X}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${T}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${T}.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${T}.worksheet+xml"/>`).join("")}</Types>`;
  return zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)])), { level: 6 });
}
