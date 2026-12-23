import { todayIso } from "@/lib/invoice-calc";
import { LEAD_FIELDS, LEAD_STATUSES, OLD_STATUSES, type Lead, type LeadDetails } from "@/types/lead";

export const statusLabel = (id: string) => LEAD_STATUSES.find((s) => s.id === id)?.label ?? id;
/** "14:30" to "2:30 pm". */
export const formatTime = (v: string) => {
  const [h, m] = v.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
};

/** Accepts 14:30 or 2:30 pm. Returns null when it is not a time. */
function clockTime(v: string): string | null {
  if (!v) return "";
  const m = v.trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm)?$/i);
  if (!m) return null;
  let h = Number(m[1]);
  if (m[3]) {
    if (h < 1 || h > 12) return null;
    h = (h % 12) + (m[3].toLowerCase() === "pm" ? 12 : 0);
  }
  return h < 24 && Number(m[2]) < 60 ? `${String(h).padStart(2, "0")}:${m[2]}` : null;
}

export const phoneKey = (p: string) => p.replace(/\D/g, "").slice(-10);
export const toRows = (leads: Lead[]) => [
  [...LEAD_FIELDS.map((f) => f.label), "Status"],
  ...leads.map((l) => [...LEAD_FIELDS.map((f) => l[f.key]), statusLabel(l.status)]),
];

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  const s = text.replace(/^\uFEFF/, "") + "\n";
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (s[i + 1] === '"') { cell += c; i++; }
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === "," || c === "\n") {
      // Drop the apostrophe that export adds in front of = + - @.
      row.push(cell.trim().replace(/^'(?=[=+\-@])/, "")); cell = "";
      if (c === "\n") { if (row.some(Boolean)) rows.push(row); row = []; }
    } else cell += c;
  }
  return rows;
}

/** Accepts yyyy-mm-dd or dd/mm/yyyy (also with dashes). Returns null when it is not a real date. */
function isoDate(v: string): string | null {
  if (!v) return "";
  const m = v.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  const iso = m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : v;
  const t = Date.parse(`${iso}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) && !Number.isNaN(t) && new Date(t).toISOString().startsWith(iso) ? iso : null;
}

export interface ImportRow { lead: LeadDetails; problem: string }

export function readImport(text: string, existing: Lead[]): ImportRow[] {
  const [head, ...body] = parseCsv(text);
  const norm = (v: string) => v.toLowerCase().replace(/[^a-z]/g, "");
  const names = head?.map(norm) ?? [];
  if (!names.includes("customername") && !names.includes("name")) throw new Error("The file needs a header row with a “Customer name” column.");
  const seen = new Set(existing.map((l) => phoneKey(l.phone)));
  return body.map((r) => {
    const get = (label: string) => r[names.indexOf(norm(label))] ?? "";
    const lead = { status: "new" } as LeadDetails;
    for (const f of LEAD_FIELDS) lead[f.key] = get(f.label);
    lead.name ||= get("name");
    lead.location ||= get("Location");
    const date = isoDate(lead.date), followUp = isoDate(lead.followUp);
    const siteDate = isoDate(lead.siteDate), siteTime = clockTime(lead.siteTime);
    const wanted = norm(get("Status") || "New");
    const status = LEAD_STATUSES.find((s) => norm(s.label) === wanted)?.id ?? OLD_STATUSES[wanted];
    lead.value = lead.value.replace(/[₹,\s]/g, "");
    const key = phoneKey(lead.phone);
    const problem = !lead.name ? "Name missing" : !key ? "Phone missing" : seen.has(key) ? "Duplicate phone"
      : date === null || followUp === null || siteDate === null ? "Bad date" : siteTime === null ? "Bad time" : !status ? "Unknown status"
      : lead.value && !(Number(lead.value) >= 0) ? "Bad value" : "";
    if (!problem) seen.add(key);
    lead.date = date || todayIso();
    lead.followUp = followUp ?? "";
    lead.siteDate = siteDate ?? "";
    lead.siteTime = siteTime ?? "";
    lead.status = status ?? "new";
    return { lead, problem };
  });
}

const crcTable = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc32 = (b: Uint8Array) => (b.reduce((c, x) => crcTable[(c ^ x) & 255] ^ (c >>> 8), 0xffffffff) ^ 0xffffffff) >>> 0;

/** A real one-sheet .xlsx (an uncompressed zip of XML), so no extra package is needed. All cells are text. */
export function downloadXlsx(name: string, rows: string[][]) {
  const esc = (v: string) => v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const rel = (type: string, target: string) => `${xml}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${target}"/></Relationships>`;
  const main = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
  const kind = "application/vnd.openxmlformats-officedocument.spreadsheetml";
  const files: [string, string][] = [
    ["[Content_Types].xml", `${xml}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="${kind}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${kind}.worksheet+xml"/></Types>`],
    ["_rels/.rels", rel("officeDocument", "xl/workbook.xml")],
    ["xl/workbook.xml", `${xml}<workbook ${main} xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Leads" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels", rel("worksheet", "worksheets/sheet1.xml")],
    ["xl/worksheets/sheet1.xml", `${xml}<worksheet ${main}><sheetData>${rows.map((r) => `<row>${r.map((v) => `<c t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`).join("")}</row>`).join("")}</sheetData></worksheet>`],
  ];
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [], dir: Uint8Array[] = [];
  let offset = 0;
  const header = (size: number, fields: [number, number, number][]) => {
    const v = new DataView(new ArrayBuffer(size));
    for (const [at, value, bytes] of fields) bytes === 4 ? v.setUint32(at, value, true) : v.setUint16(at, value, true);
    return new Uint8Array(v.buffer);
  };
  for (const [path, content] of files) {
    const n = enc.encode(path), d = enc.encode(content), crc = crc32(d);
    const local = header(30, [[0, 0x04034b50, 4], [4, 20, 2], [12, 33, 2], [14, crc, 4], [18, d.length, 4], [22, d.length, 4], [26, n.length, 2]]);
    dir.push(header(46, [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [14, 33, 2], [16, crc, 4], [20, d.length, 4], [24, d.length, 4], [28, n.length, 2], [42, offset, 4]]), n);
    parts.push(local, n, d);
    offset += 30 + n.length + d.length;
  }
  const dirSize = dir.reduce((s, b) => s + b.length, 0);
  const end = header(22, [[0, 0x06054b50, 4], [8, files.length, 2], [10, files.length, 2], [12, dirSize, 4], [16, offset, 4]]);
  const url = URL.createObjectURL(new Blob([...parts, ...dir, end] as BlobPart[], { type: `${kind}.sheet` }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
