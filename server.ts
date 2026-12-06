import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const PRICE_PER_SHIRT = 120;
const SUMMARY_PASSWORD = 'health';
const SPREADSHEET_ID = '1oCVHt7v9Rk4v7c3k_FnQxQ6cSolJQYYRQZz4e6SugKo';
const GAS_WEB_APP_URL =
  'https://script.google.com/macros/s/AKfycbyaEk7tgsud08Jz8a6czlj-0DJ3IfPeDiSSU98x_pH42PbXt0e-P3_E1BFC7sTHZjby6A/exec';

const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const UPLOAD_DIR = path.join(__dirname, 'uploads');

interface SizeRow {
  size: string;
  chest: string;
}

interface ShirtRow {
  idshirt: string;
  fullname: string;
  sex: 'ชาย' | 'หญิง';
  mobile: string;
  person: 'บุคลากรโรงพยาบาล' | 'บุคคลภายนอก';
  dept: string;
  size: string;
  numshirt: number;
  money: number;
  status: 'จอง' | 'รอรับเสื้อ';
  notedate: string;
  file: string;
  fileName?: string;
  ect?: string;
}

interface DatabaseSchema {
  tbldept: string[];
  tblsize: SizeRow[];
  tblshirt: ShirtRow[];
}

const CHEST_BY_SIZE: Record<string, string> = {
  XS: 'อก 34"',
  S: 'อก 36"',
  M: 'อก 38"',
  L: 'อก 40"',
  XL: 'อก 42"',
  '2XL': 'อก 44"',
  XXL: 'อก 44"',
  '3XL': 'อก 46"',
  '4XL': 'อก 48"',
  '5XL': 'อก 50"',
};

const DEFAULT_DEPTS: string[] = [
  'กลุ่มงานบริหารทั่วไป',
  'กลุ่มงานการพยาบาล',
  'กลุ่มงานผู้ป่วยนอก (OPD)',
  'กลุ่มงานผู้ป่วยใน (IPD)',
  'กลุ่มงานอุบัติเหตุและฉุกเฉิน (ER)',
  'กลุ่มงานห้องผ่าตัด (OR)',
  'กลุ่มงานเภสัชกรรม',
  'กลุ่มงานเทคนิคการแพทย์',
  'กลุ่มงานรังสีวิทยา',
  'กลุ่มงานทันตกรรม',
  'กลุ่มงานเวชศาสตร์ฟื้นฟู',
  'กลุ่มงานโภชนศาสตร์',
  'กลุ่มงานอายุรกรรม',
  'กลุ่มงานศัลยกรรม',
  'กลุ่มงานกุมารเวชกรรม',
  'กลุ่มงานสูติ-นรีเวชกรรม',
  'กลุ่มงานเวชกรรมสังคม',
  'กลุ่มงานการเงินและบัญชี',
  'กลุ่มงานทรัพยากรบุคคล',
  'กลุ่มงานเทคโนโลยีสารสนเทศ',
  'กลุ่มงานเวชระเบียนและสถิติ',
  'งานควบคุมและป้องกันการติดเชื้อ (IC)',
  'งานจ่ายกลาง (CSSD)',
  'งานซ่อมบำรุงและยานพาหนะ',
];

const DEFAULT_SIZES: SizeRow[] = [
  { size: 'XS', chest: 'อก 34"' },
  { size: 'S', chest: 'อก 36"' },
  { size: 'M', chest: 'อก 38"' },
  { size: 'L', chest: 'อก 40"' },
  { size: 'XL', chest: 'อก 42"' },
  { size: '2XL', chest: 'อก 44"' },
  { size: '3XL', chest: 'อก 46"' },
  { size: '4XL', chest: 'อก 48"' },
  { size: '5XL', chest: 'อก 50"' },
];

function ensureStorage(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const initialData: DatabaseSchema = {
      tbldept: DEFAULT_DEPTS,
      tblsize: DEFAULT_SIZES,
      tblshirt: [],
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(initialData, null, 2), 'utf-8');
  }
}

function readDb(): DatabaseSchema {
  ensureStorage();
  const raw = fs.readFileSync(DB_FILE, 'utf-8');
  return JSON.parse(raw) as DatabaseSchema;
}

function writeDb(db: DatabaseSchema): void {
  ensureStorage();
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
}

function getNextShirtId(rows: ShirtRow[]): string {
  let maxNum = 0;
  for (const row of rows) {
    const match = /^sh-(\d+)$/i.exec(row.idshirt.trim());
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (!Number.isNaN(n) && n > maxNum) {
        maxNum = n;
      }
    }
  }
  const next = maxNum + 1;
  return `sh-${String(next).padStart(3, '0')}`;
}

function formatCurrentDateDDMMYYYY(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function extractBase64Parts(fileData: string, originalName?: string, mimeType?: string) {
  let rawBase64 = fileData;
  let detectedMime = mimeType || 'application/octet-stream';
  const dataUriMatch = /^data:([^;]+);base64,(.+)$/.exec(fileData);
  if (dataUriMatch) {
    detectedMime = dataUriMatch[1];
    rawBase64 = dataUriMatch[2];
  }
  return {
    base64: rawBase64,
    mimeType: detectedMime,
    fileName: originalName || 'slip',
  };
}

function saveBase64Upload(
  idshirt: string,
  fileData: string,
  originalName?: string,
  mimeType?: string
): { url: string; fileName: string } {
  const safeExtMap: Record<string, string> = {
    'image/jpeg': '.jpg',
    'image/jpg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
    'application/pdf': '.pdf',
  };

  const parts = extractBase64Parts(fileData, originalName, mimeType);
  const extFromName = originalName ? path.extname(originalName).toLowerCase() : '';
  const ext =
    safeExtMap[parts.mimeType] ||
    (['.jpg', '.jpeg', '.png', '.webp', '.pdf'].includes(extFromName) ? extFromName : '.bin');
  const cleanFileName = `${idshirt}_${Date.now()}${ext}`;
  const targetPath = path.join(UPLOAD_DIR, cleanFileName);

  const buffer = Buffer.from(parts.base64, 'base64');
  if (buffer.length > 10 * 1024 * 1024) {
    throw new Error('ไฟล์มีขนาดใหญ่เกิน 10 MB');
  }
  fs.writeFileSync(targetPath, buffer);

  return {
    url: `/api/uploads/${cleanFileName}`,
    fileName: originalName || cleanFileName,
  };
}

type GasCallResult =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; isHtml: boolean; error: string };

async function callGasGet(params: Record<string, string>): Promise<GasCallResult> {
  try {
    const query = new URLSearchParams(params).toString();
    const res = await fetch(`${GAS_WEB_APP_URL}?${query}`, {
      method: 'GET',
      redirect: 'follow',
    });
    const text = await res.text();
    const trimmed = text.trim();
    if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
      return {
        ok: false,
        isHtml: true,
        error: 'Apps Script ยังไม่ได้เปิดใช้ JSON API (doGet)',
      };
    }
    return { ok: true, data: JSON.parse(trimmed) as Record<string, unknown> };
  } catch (err) {
    return {
      ok: false,
      isHtml: false,
      error: err instanceof Error ? err.message : 'เชื่อมต่อ Google Apps Script ไม่สำเร็จ',
    };
  }
}

async function callGasPost(payload: Record<string, unknown>): Promise<GasCallResult> {
  try {
    const res = await fetch(GAS_WEB_APP_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      redirect: 'follow',
    });
    const text = await res.text();
    const trimmed = text.trim();
    if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
      return {
        ok: false,
        isHtml: true,
        error: 'Apps Script ยังไม่ได้เปิดใช้ doPost(e) หรือเกิดข้อผิดพลาดในการ Deploy',
      };
    }
    return { ok: true, data: JSON.parse(trimmed) as Record<string, unknown> };
  } catch (err) {
    return {
      ok: false,
      isHtml: false,
      error: err instanceof Error ? err.message : 'ส่งข้อมูลไปยัง Google Apps Script ไม่สำเร็จ',
    };
  }
}

interface GvizResponse {
  table?: {
    cols?: Array<{ label?: string }>;
    rows?: Array<{ c?: Array<{ v?: unknown; f?: string } | null> }>;
  };
}

async function readSheetRowsFromGviz(sheetName: string): Promise<string[][]> {
  try {
    const url = `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(sheetName)}`;
    const res = await fetch(url, { redirect: 'follow' });
    const text = await res.text();
    const match = /setResponse\(([\s\S]+)\);?\s*$/.exec(text);
    if (!match) return [];
    const parsed = JSON.parse(match[1]) as GvizResponse;
    const cols = parsed.table?.cols ?? [];
    const rawRows = parsed.table?.rows ?? [];

    const out: string[][] = [];
    const labels = cols.map((c) => String(c.label ?? '').trim());
    if (labels.some(Boolean)) {
      out.push(labels);
    }
    for (const r of rawRows) {
      const cells = (r.c ?? []).map((cell) => {
        if (!cell) return '';
        if (typeof cell.f === 'string' && cell.f.trim() !== '') return cell.f.trim();
        return cell.v == null ? '' : String(cell.v).trim();
      });
      out.push(cells);
    }
    return out;
  } catch {
    return [];
  }
}

function extractColumnFromGvizRows(rows: string[][], headerName: string): string[] {
  if (rows.length === 0) return [];
  const headerIdx = rows[0].findIndex(
    (h) => h.trim().toLowerCase() === headerName.toLowerCase()
  );
  const colIdx = headerIdx >= 0 ? headerIdx : 0;
  const startRow = headerIdx >= 0 ? 1 : 0;
  const seen = new Set<string>();
  const out: string[] = [];
  for (const r of rows.slice(startRow)) {
    const val = String(r[colIdx] ?? '').trim();
    if (val !== '' && val.toLowerCase() !== headerName.toLowerCase() && !seen.has(val)) {
      seen.add(val);
      out.push(val);
    }
  }
  return out;
}

function normalizeSizes(rawSizes: unknown): SizeRow[] {
  if (!Array.isArray(rawSizes) || rawSizes.length === 0) {
    return DEFAULT_SIZES;
  }
  return rawSizes
    .map((item) => {
      if (typeof item === 'string') {
        const clean = item.trim();
        const hasParen = clean.includes('(');
        return {
          size: clean,
          chest: hasParen ? '' : CHEST_BY_SIZE[clean.toUpperCase()] ?? '',
        };
      }
      if (item && typeof item === 'object' && 'size' in item) {
        const s = String((item as { size: unknown }).size ?? '').trim();
        const c = String((item as { chest?: unknown }).chest ?? '').trim();
        const hasParen = s.includes('(');
        return {
          size: s,
          chest: c || (hasParen ? '' : CHEST_BY_SIZE[s.toUpperCase()] ?? ''),
        };
      }
      return null;
    })
    .filter((v): v is SizeRow => Boolean(v && v.size));
}

async function startServer() {
  ensureStorage();
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/config', async (_req, res) => {
    const [gasRes, gvizDeptsRows, gvizSizesRows, gvizShirtRows] = await Promise.all([
      callGasGet({ action: 'getInitialData' }),
      readSheetRowsFromGviz('tbldept'),
      readSheetRowsFromGviz('tblsize'),
      readSheetRowsFromGviz('tblshirt'),
    ]);

    const gvizDepts = extractColumnFromGvizRows(gvizDeptsRows, 'dept');
    const gvizSizes = extractColumnFromGvizRows(gvizSizesRows, 'size');

    if (gasRes.ok) {
      const gasData = gasRes.data;
      const gasDepts = Array.isArray(gasData.depts)
        ? gasData.depts.map((d) => String(d).trim()).filter(Boolean)
        : [];
      const gasSizes = Array.isArray(gasData.sizes) ? gasData.sizes : [];

      const depts = gvizDepts.length > 0 ? gvizDepts : gasDepts;
      const sizes = normalizeSizes(gvizSizes.length > 0 ? gvizSizes : gasSizes);

      const gvizIds = extractColumnFromGvizRows(gvizShirtRows, 'idshirt').map((id) => ({
        idshirt: id,
      })) as ShirtRow[];
      const nextId =
        gvizShirtRows.length > 0
          ? getNextShirtId(gvizIds)
          : typeof gasData.nextId === 'string' && gasData.nextId
            ? gasData.nextId
            : 'sh-001';

      const deptMessage =
        depts.length === 0 ? 'ไม่พบข้อมูลในชีต tbldept คอลัมน์ dept' : undefined;

      res.json({
        depts,
        sizes,
        nextId,
        pricePerShirt:
          typeof gasData.pricePerShirt === 'number' ? gasData.pricePerShirt : PRICE_PER_SHIRT,
        sourceMode: 'gas',
        gasUrl: GAS_WEB_APP_URL,
        deptMessage,
      });
      return;
    }

    if (gvizDepts.length > 0 || gvizSizes.length > 0) {
      const gvizIds = extractColumnFromGvizRows(gvizShirtRows, 'idshirt').map((id) => ({
        idshirt: id,
      })) as ShirtRow[];
      res.json({
        depts: gvizDepts,
        sizes: normalizeSizes(gvizSizes),
        nextId: getNextShirtId(gvizIds),
        pricePerShirt: PRICE_PER_SHIRT,
        sourceMode: 'local',
        gasUrl: GAS_WEB_APP_URL,
      });
      return;
    }

    const db = readDb();
    res.json({
      depts: db.tbldept,
      sizes: db.tblsize,
      nextId: getNextShirtId(db.tblshirt),
      pricePerShirt: PRICE_PER_SHIRT,
      sourceMode: 'local',
      gasUrl: GAS_WEB_APP_URL,
    });
  });

  app.post('/api/auth/summary', (req, res) => {
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (password === SUMMARY_PASSWORD) {
      res.json({ ok: true });
      return;
    }
    res.status(401).json({ ok: false, error: 'รหัสผ่านไม่ถูกต้อง' });
  });

  app.get('/api/history', async (_req, res) => {
    const [gasRes, gvizRows] = await Promise.all([
      callGasGet({ action: 'getHistory' }),
      readSheetRowsFromGviz('tblshirt'),
    ]);

    if (
      gasRes.ok &&
      gasRes.data.success === true &&
      gasRes.data.spreadsheetId === SPREADSHEET_ID &&
      Array.isArray(gasRes.data.history)
    ) {
      res.json({ history: gasRes.data.history, sourceMode: 'gas' });
      return;
    }

    if (gvizRows.length > 0) {
      const headers = gvizRows[0].map((h) => h.trim().toLowerCase());
      const idIdx = headers.indexOf('idshirt');
      const nameIdx = headers.indexOf('fullname');
      const sizeIdx = headers.indexOf('size');
      const numIdx = headers.indexOf('numshirt');

      const hasHeaderRow = idIdx !== -1;
      const startRow = hasHeaderRow ? 1 : 0;
      const cId = idIdx !== -1 ? idIdx : 0;
      const cName = nameIdx !== -1 ? nameIdx : 1;
      const cSize = sizeIdx !== -1 ? sizeIdx : 6;
      const cNum = numIdx !== -1 ? numIdx : 7;

      const history = [];
      for (let i = startRow; i < gvizRows.length; i++) {
        const r = gvizRows[i];
        const idshirt = String(r[cId] ?? '').trim();
        if (!idshirt || idshirt.toLowerCase() === 'idshirt') continue;
        history.push({
          idshirt,
          fullname: String(r[cName] ?? '').trim(),
          size: String(r[cSize] ?? '').trim(),
          numshirt: Number.parseInt(String(r[cNum] ?? '0'), 10) || 0,
        });
      }
      res.json({ history, sourceMode: 'gas' });
      return;
    }

    const db = readDb();
    const history = db.tblshirt.map((item) => ({
      idshirt: item.idshirt,
      fullname: item.fullname,
      size: item.size,
      numshirt: item.numshirt,
    }));
    res.json({ history, sourceMode: 'local' });
  });

  app.get('/api/bookings', async (req, res) => {
    const pass = req.header('x-summary-password');
    if (pass !== SUMMARY_PASSWORD) {
      res.status(401).json({ error: 'กรุณายืนยันรหัสผ่านก่อนเข้าดูข้อมูลสรุป' });
      return;
    }

    const [gasRes, gvizRows] = await Promise.all([
      callGasGet({ action: 'getSummary', password: pass }),
      readSheetRowsFromGviz('tblshirt'),
    ]);

    if (gasRes.ok) {
      if (gasRes.data.success === false) {
        res.status(400).json({ error: String(gasRes.data.error || 'โหลดข้อมูลจากชีตไม่สำเร็จ') });
        return;
      }
      if (
        gasRes.data.spreadsheetId === SPREADSHEET_ID &&
        Array.isArray(gasRes.data.bookings)
      ) {
        res.json({ bookings: gasRes.data.bookings, sourceMode: 'gas' });
        return;
      }
    }

    if (gvizRows.length > 0) {
      const headers = gvizRows[0].map((h) => h.trim().toLowerCase());
      const col = (name: string, fallback: number) => {
        const idx = headers.indexOf(name);
        return idx !== -1 ? idx : fallback;
      };
      const hasHeaderRow = headers.includes('idshirt');
      const startRow = hasHeaderRow ? 1 : 0;

      const bookings: ShirtRow[] = [];
      for (let i = startRow; i < gvizRows.length; i++) {
        const r = gvizRows[i];
        const idshirt = String(r[col('idshirt', 0)] ?? '').trim();
        if (!idshirt || idshirt.toLowerCase() === 'idshirt') continue;
        const rawSex = String(r[col('sex', 2)] ?? '').trim();
        const rawPerson = String(r[col('person', 4)] ?? '').trim();
        const rawStatus = String(r[col('status', 9)] ?? '').trim();
        const numshirt = Number.parseInt(String(r[col('numshirt', 7)] ?? '1'), 10) || 1;
        const money =
          Number.parseInt(String(r[col('money', 8)] ?? ''), 10) || numshirt * PRICE_PER_SHIRT;
        bookings.push({
          idshirt,
          fullname: String(r[col('fullname', 1)] ?? '').trim(),
          sex: rawSex === 'หญิง' ? 'หญิง' : 'ชาย',
          mobile: String(r[col('mobile', 3)] ?? '').trim(),
          person: rawPerson === 'บุคคลภายนอก' ? 'บุคคลภายนอก' : 'บุคลากรโรงพยาบาล',
          dept: String(r[col('dept', 5)] ?? '').trim(),
          size: String(r[col('size', 6)] ?? '').trim(),
          numshirt,
          money,
          status: rawStatus === 'รอรับเสื้อ' ? 'รอรับเสื้อ' : 'จอง',
          notedate: String(r[col('notedate', 10)] ?? '').trim(),
          file: String(r[col('file', 11)] ?? '').trim(),
          ect: String(r[col('ect', 12)] ?? '').trim(),
        });
      }
      res.json({ bookings, sourceMode: 'gas' });
      return;
    }

    const db = readDb();
    res.json({ bookings: db.tblshirt, sourceMode: 'local' });
  });

  app.post('/api/bookings', async (req, res) => {
    try {
      const body = req.body ?? {};
      const fullname = typeof body.fullname === 'string' ? body.fullname.trim() : '';
      const sex = body.sex === 'ชาย' || body.sex === 'หญิง' ? body.sex : null;
      const mobile = typeof body.mobile === 'string' ? body.mobile.trim() : '';
      const person =
        body.person === 'บุคลากรโรงพยาบาล' || body.person === 'บุคคลภายนอก'
          ? body.person
          : null;
      const rawDept = typeof body.dept === 'string' ? body.dept.trim() : '';
      const dept = person === 'บุคลากรโรงพยาบาล' ? rawDept : '-';
      const rawEct = typeof body.ect === 'string' ? body.ect.trim() : '';
      const ect = person === 'บุคคลภายนอก' ? rawEct || '-' : '-';
      const size = typeof body.size === 'string' ? body.size.trim() : '';
      const numshirt = Number.parseInt(String(body.numshirt ?? ''), 10);

      if (!fullname || !sex || !mobile || !person || !size || Number.isNaN(numshirt) || numshirt < 1) {
        res.status(400).json({ error: 'กรุณากรอกข้อมูลให้ครบถ้วนและถูกต้อง' });
        return;
      }
      if (person === 'บุคลากรโรงพยาบาล' && !rawDept) {
        res.status(400).json({ error: 'กรุณาเลือกหรือระบุหน่วยงานสำหรับบุคลากรโรงพยาบาล' });
        return;
      }

      const fileObj =
        typeof body.fileData === 'string' && body.fileData.length > 0
          ? extractBase64Parts(body.fileData, body.fileName, body.mimeType)
          : undefined;

      const gasCall = await callGasPost({
        action: 'saveBooking',
        fullname,
        sex,
        mobile,
        person,
        dept,
        ect,
        size,
        numshirt,
        fileObj,
      });

      if (gasCall.ok) {
        const gasData = gasCall.data;
        if (gasData.success !== true) {
          res.status(502).json({
            error: String(gasData.error || 'Google Apps Script ไม่สามารถบันทึกลง tblshirt ได้'),
          });
          return;
        }
        const booking = (gasData.booking as ShirtRow | undefined) ?? {
          idshirt: String(gasData.idshirt || 'sh-001'),
          fullname,
          sex,
          mobile,
          person,
          dept,
          ect,
          size,
          numshirt,
          money: typeof gasData.money === 'number' ? gasData.money : numshirt * PRICE_PER_SHIRT,
          status: 'จอง',
          notedate:
            typeof gasData.notedate === 'string' ? gasData.notedate : formatCurrentDateDDMMYYYY(),
          file: '',
        };
        res.status(201).json({
          booking,
          nextId: typeof gasData.nextId === 'string' ? gasData.nextId : 'sh-001',
          sourceMode: 'gas',
        });
        return;
      }

      if (!gasCall.isHtml) {
        res.status(502).json({ error: gasCall.error });
        return;
      }

      // Only fall back locally when the GAS URL has not deployed JSON endpoints yet
      const db = readDb();
      const idshirt = getNextShirtId(db.tblshirt);
      const money = numshirt * PRICE_PER_SHIRT;
      const notedate = formatCurrentDateDDMMYYYY();

      let fileUrl = '';
      let savedFileName = '';
      if (typeof body.fileData === 'string' && body.fileData.length > 0) {
        const saved = saveBase64Upload(idshirt, body.fileData, body.fileName, body.mimeType);
        fileUrl = saved.url;
        savedFileName = saved.fileName;
      }

      const newRow: ShirtRow = {
        idshirt,
        fullname,
        sex,
        mobile,
        person,
        dept,
        ect,
        size,
        numshirt,
        money,
        status: 'จอง',
        notedate,
        file: fileUrl,
        fileName: savedFileName,
      };

      db.tblshirt.push(newRow);
      writeDb(db);

      res.status(201).json({
        booking: newRow,
        nextId: getNextShirtId(db.tblshirt),
        sourceMode: 'local',
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'ไม่สามารถบันทึกข้อมูลได้';
      res.status(500).json({ error: msg });
    }
  });

  app.put('/api/bookings/:idshirt', async (req, res) => {
    const pass = req.header('x-summary-password');
    if (pass !== SUMMARY_PASSWORD) {
      res.status(401).json({ error: 'ไม่มีสิทธิ์แก้ไขข้อมูล' });
      return;
    }

    try {
      const targetId = req.params.idshirt;
      const body = req.body ?? {};
      const fullname = typeof body.fullname === 'string' ? body.fullname.trim() : '';
      const sex = body.sex === 'ชาย' || body.sex === 'หญิง' ? body.sex : 'ชาย';
      const mobile = typeof body.mobile === 'string' ? body.mobile.trim() : '';
      const person =
        body.person === 'บุคลากรโรงพยาบาล' || body.person === 'บุคคลภายนอก'
          ? body.person
          : 'บุคลากรโรงพยาบาล';
      const rawDept = typeof body.dept === 'string' ? body.dept.trim() : '';
      const dept = person === 'บุคลากรโรงพยาบาล' ? rawDept : '-';
      const rawEct = typeof body.ect === 'string' ? body.ect.trim() : '';
      const ect = person === 'บุคคลภายนอก' ? rawEct || '-' : '-';
      const size = typeof body.size === 'string' ? body.size.trim() : '';
      const numshirt = Number.parseInt(String(body.numshirt ?? '1'), 10);
      const status = body.status === 'จอง' || body.status === 'รอรับเสื้อ' ? body.status : 'จอง';
      const notedate =
        typeof body.notedate === 'string' && body.notedate.trim()
          ? body.notedate.trim()
          : formatCurrentDateDDMMYYYY();

      if (!fullname || !mobile || !size || Number.isNaN(numshirt) || numshirt < 1) {
        res.status(400).json({ error: 'ข้อมูลที่แก้ไขไม่ครบถ้วน' });
        return;
      }
      if (person === 'บุคลากรโรงพยาบาล' && (!dept || dept === '-')) {
        res.status(400).json({ error: 'กรุณาเลือกหน่วยงาน' });
        return;
      }

      const fileObj =
        typeof body.fileData === 'string' && body.fileData.length > 0
          ? extractBase64Parts(body.fileData, body.fileName, body.mimeType)
          : undefined;

      const gasCall = await callGasPost({
        action: 'updateBooking',
        password: pass,
        idshirt: targetId,
        fullname,
        sex,
        mobile,
        person,
        dept,
        ect,
        size,
        numshirt,
        status,
        notedate,
        fileObj,
      });

      if (gasCall.ok) {
        const gasData = gasCall.data;
        if (gasData.success !== true) {
          res.status(502).json({
            error: String(gasData.error || 'Google Apps Script ไม่สามารถอัปเดตข้อมูลใน tblshirt ได้'),
          });
          return;
        }

        // Accept success even if deployed GAS returned only { success: true } without booking object
        let updatedBooking = gasData.booking as ShirtRow | undefined;
        if (!updatedBooking) {
          const refreshed = await callGasGet({ action: 'getSummary', password: pass });
          if (refreshed.ok && Array.isArray(refreshed.data.bookings)) {
            updatedBooking = (refreshed.data.bookings as ShirtRow[]).find(
              (b) => b.idshirt === targetId
            );
          }
        }

        res.json({
          booking: updatedBooking ?? {
            idshirt: targetId,
            fullname,
            sex,
            mobile,
            person,
            dept,
            ect,
            size,
            numshirt,
            money: numshirt * PRICE_PER_SHIRT,
            status,
            notedate,
            file: typeof body.existingFile === 'string' ? body.existingFile : '',
          },
          sourceMode: 'gas',
        });
        return;
      }

      if (!gasCall.isHtml) {
        res.status(502).json({ error: gasCall.error });
        return;
      }

      const db = readDb();
      const index = db.tblshirt.findIndex((item) => item.idshirt === targetId);
      if (index === -1) {
        res.status(404).json({ error: 'ไม่พบรหัสการจองที่ต้องการแก้ไข' });
        return;
      }

      const existing = db.tblshirt[index];
      let fileUrl = existing.file;
      let savedFileName = existing.fileName;
      if (typeof body.fileData === 'string' && body.fileData.length > 0) {
        const saved = saveBase64Upload(targetId, body.fileData, body.fileName, body.mimeType);
        fileUrl = saved.url;
        savedFileName = saved.fileName;
      }

      const updated: ShirtRow = {
        ...existing,
        fullname,
        sex,
        mobile,
        person,
        dept,
        ect,
        size,
        numshirt,
        money: numshirt * PRICE_PER_SHIRT,
        status,
        notedate,
        file: fileUrl,
        fileName: savedFileName,
      };

      db.tblshirt[index] = updated;
      writeDb(db);

      res.json({ booking: updated, sourceMode: 'local' });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'ไม่สามารถอัปเดตข้อมูลได้';
      res.status(500).json({ error: msg });
    }
  });

  app.get('/api/uploads/:filename', (req, res) => {
    const safeName = path.basename(req.params.filename);
    const fullPath = path.join(UPLOAD_DIR, safeName);
    if (!fs.existsSync(fullPath)) {
      res.status(404).send('File not found');
      return;
    }
    res.sendFile(fullPath);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
