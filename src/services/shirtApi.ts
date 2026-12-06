import { GAS_WEB_APP_URL } from '../data/appsScriptTemplates';
import type {
  AppConfigResponse,
  BookingPayload,
  PersonOption,
  SexOption,
  ShirtBooking,
  ShirtHistoryItem,
  SizeOptionItem,
  StatusOption,
} from '../types';

const SPREADSHEET_ID = '1oCVHt7v9Rk4v7c3k_FnQxQ6cSolJQYYRQZz4e6SugKo';
const PRICE_PER_SHIRT = 120;
const SUMMARY_PASSWORD = 'health';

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

const DEFAULT_SIZES: SizeOptionItem[] = [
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

export class UnauthorizedSummaryError extends Error {
  constructor(message = 'กรุณายืนยันรหัสผ่านก่อนเข้าดูข้อมูลสรุป') {
    super(message);
    this.name = 'UnauthorizedSummaryError';
  }
}

interface GvizResponse {
  table?: {
    cols?: Array<{ label?: string }>;
    rows?: Array<{ c?: Array<{ v?: unknown; f?: string } | null> }>;
  };
}

type GasCallResult =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; isHtml: boolean; error: string };

function isJsonResponse(res: Response): boolean {
  const ct = res.headers.get('content-type') || '';
  return ct.toLowerCase().includes('application/json');
}

function getTodayDDMMYYYY(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function getNextShirtId(ids: string[]): string {
  let maxNum = 0;
  for (const id of ids) {
    const match = /^sh-(\d+)$/i.exec(id.trim());
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (!Number.isNaN(n) && n > maxNum) {
        maxNum = n;
      }
    }
  }
  return `sh-${String(maxNum + 1).padStart(3, '0')}`;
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

async function readSheetRowsFromGviz(sheetName: string): Promise<string[][]> {
  try {
    const url = `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(sheetName)}`;
    const res = await fetch(url, { redirect: 'follow' });
    if (!res.ok) return [];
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

function normalizeSizes(rawSizes: unknown): SizeOptionItem[] {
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
    .filter((v): v is SizeOptionItem => Boolean(v && v.size));
}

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

function parseGvizHistoryRows(gvizRows: string[][]): ShirtHistoryItem[] {
  if (gvizRows.length === 0) return [];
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

  const history: ShirtHistoryItem[] = [];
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
  return history;
}

function parseGvizBookingRows(gvizRows: string[][]): ShirtBooking[] {
  if (gvizRows.length === 0) return [];
  const headers = gvizRows[0].map((h) => h.trim().toLowerCase());
  const col = (name: string, fallback: number) => {
    const idx = headers.indexOf(name);
    return idx !== -1 ? idx : fallback;
  };
  const hasHeaderRow = headers.includes('idshirt');
  const startRow = hasHeaderRow ? 1 : 0;

  const bookings: ShirtBooking[] = [];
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
  return bookings;
}

export async function fetchAppConfig(): Promise<AppConfigResponse> {
  try {
    const res = await fetch('/api/config');
    if (res.ok && isJsonResponse(res)) {
      return (await res.json()) as AppConfigResponse;
    }
  } catch {
    // Fall back to direct Google Sheets + Apps Script when static-hosted (e.g. GitHub Pages)
  }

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
      ? Array.from(new Set(gasData.depts.map((d) => String(d).trim()).filter(Boolean)))
      : [];
    const gasSizes = Array.isArray(gasData.sizes) ? gasData.sizes : [];

    const depts = gvizDepts.length > 0 ? gvizDepts : gasDepts;
    const sizes = normalizeSizes(gvizSizes.length > 0 ? gvizSizes : gasSizes);
    const gvizIds = extractColumnFromGvizRows(gvizShirtRows, 'idshirt');
    const nextId =
      gvizShirtRows.length > 0
        ? getNextShirtId(gvizIds)
        : typeof gasData.nextId === 'string' && gasData.nextId
          ? gasData.nextId
          : 'sh-001';

    return {
      depts,
      sizes,
      nextId,
      pricePerShirt:
        typeof gasData.pricePerShirt === 'number' ? gasData.pricePerShirt : PRICE_PER_SHIRT,
      sourceMode: 'gas',
      gasUrl: GAS_WEB_APP_URL,
      deptMessage: depts.length === 0 ? 'ไม่พบข้อมูลในชีต tbldept คอลัมน์ dept' : undefined,
    };
  }

  if (gvizDepts.length > 0 || gvizSizes.length > 0 || gvizShirtRows.length > 0) {
    const gvizIds = extractColumnFromGvizRows(gvizShirtRows, 'idshirt');
    return {
      depts: gvizDepts,
      sizes: normalizeSizes(gvizSizes),
      nextId: getNextShirtId(gvizIds),
      pricePerShirt: PRICE_PER_SHIRT,
      sourceMode: 'gas',
      gasUrl: GAS_WEB_APP_URL,
      deptMessage: gvizDepts.length === 0 ? 'ไม่พบข้อมูลในชีต tbldept คอลัมน์ dept' : undefined,
    };
  }

  throw new Error('ไม่สามารถโหลดข้อมูลตั้งค่าจากระบบได้ กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ต');
}

export async function fetchBookingHistory(): Promise<ShirtHistoryItem[]> {
  try {
    const res = await fetch('/api/history');
    if (res.ok && isJsonResponse(res)) {
      const data = (await res.json()) as { history?: ShirtHistoryItem[] };
      return Array.isArray(data.history) ? data.history : [];
    }
  } catch {
    // Fall back to direct GAS / gviz
  }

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
    return gasRes.data.history as ShirtHistoryItem[];
  }

  if (gvizRows.length > 0) {
    return parseGvizHistoryRows(gvizRows);
  }

  return [];
}

export async function verifySummaryPassword(password: string): Promise<boolean> {
  const trimmed = password.trim();
  if (!trimmed) return false;

  try {
    const res = await fetch('/api/auth/summary', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: trimmed }),
    });
    if (isJsonResponse(res)) {
      return res.ok;
    }
  } catch {
    // Static host fallback below
  }

  return trimmed === SUMMARY_PASSWORD;
}

export async function fetchSummaryBookings(password: string): Promise<ShirtBooking[]> {
  try {
    const res = await fetch('/api/bookings', {
      headers: { 'x-summary-password': password },
    });
    if (res.status === 401) {
      throw new UnauthorizedSummaryError();
    }
    if (isJsonResponse(res)) {
      const data = (await res.json()) as { bookings?: ShirtBooking[]; error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'ไม่สามารถโหลดข้อมูลการจองได้');
      }
      return Array.isArray(data.bookings) ? data.bookings : [];
    }
  } catch (err) {
    if (err instanceof UnauthorizedSummaryError) throw err;
    // Static host fallback below
  }

  if (password.trim() !== SUMMARY_PASSWORD) {
    throw new UnauthorizedSummaryError();
  }

  const [gasRes, gvizRows] = await Promise.all([
    callGasGet({ action: 'getSummary', password }),
    readSheetRowsFromGviz('tblshirt'),
  ]);

  if (gasRes.ok) {
    if (gasRes.data.success === false) {
      throw new Error(String(gasRes.data.error || 'โหลดข้อมูลจากชีตไม่สำเร็จ'));
    }
    if (
      gasRes.data.spreadsheetId === SPREADSHEET_ID &&
      Array.isArray(gasRes.data.bookings)
    ) {
      return gasRes.data.bookings as ShirtBooking[];
    }
  }

  if (gvizRows.length > 0) {
    return parseGvizBookingRows(gvizRows);
  }

  return [];
}

export async function createShirtBooking(
  payload: BookingPayload
): Promise<{ booking: ShirtBooking; nextId: string }> {
  let apiError: Error | null = null;
  try {
    const res = await fetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (isJsonResponse(res)) {
      const data = (await res.json()) as {
        booking?: ShirtBooking;
        nextId?: string;
        error?: string;
      };
      if (!res.ok || !data.booking) {
        apiError = new Error(data.error || 'เกิดข้อผิดพลาดในการบันทึกข้อมูล');
      } else {
        return { booking: data.booking, nextId: data.nextId || 'sh-001' };
      }
    }
  } catch {
    // Fall through to direct GAS POST on static hosting
  }
  if (apiError) throw apiError;

  const fileObj =
    typeof payload.fileData === 'string' && payload.fileData.length > 0
      ? extractBase64Parts(payload.fileData, payload.fileName, payload.mimeType)
      : undefined;

  const gasCall = await callGasPost({
    action: 'saveBooking',
    fullname: payload.fullname,
    sex: payload.sex,
    mobile: payload.mobile,
    person: payload.person,
    dept: payload.dept,
    ect: payload.ect ?? '-',
    size: payload.size,
    numshirt: payload.numshirt,
    fileObj,
  });

  if (!gasCall.ok) {
    throw new Error(gasCall.error);
  }

  const gasData = gasCall.data;
  if (gasData.success !== true) {
    throw new Error(
      String(gasData.error || 'Google Apps Script ไม่สามารถบันทึกลง tblshirt ได้')
    );
  }

  const booking = (gasData.booking as ShirtBooking | undefined) ?? {
    idshirt: String(gasData.idshirt || 'sh-001'),
    fullname: payload.fullname,
    sex: payload.sex,
    mobile: payload.mobile,
    person: payload.person,
    dept: payload.dept,
    ect: payload.ect ?? '-',
    size: payload.size,
    numshirt: payload.numshirt,
    money:
      typeof gasData.money === 'number' ? gasData.money : payload.numshirt * PRICE_PER_SHIRT,
    status: 'จอง',
    notedate:
      typeof gasData.notedate === 'string' ? gasData.notedate : getTodayDDMMYYYY(),
    file: '',
  };

  return {
    booking,
    nextId: typeof gasData.nextId === 'string' ? gasData.nextId : 'sh-001',
  };
}

export async function updateShirtBooking(
  password: string,
  idshirt: string,
  payload: {
    fullname: string;
    sex: SexOption;
    mobile: string;
    person: PersonOption;
    dept: string;
    ect?: string;
    size: string;
    numshirt: number;
    status: StatusOption;
    notedate: string;
    existingFile?: string;
    fileData?: string;
    fileName?: string;
    mimeType?: string;
  }
): Promise<ShirtBooking> {
  let apiError: Error | null = null;
  try {
    const res = await fetch(`/api/bookings/${encodeURIComponent(idshirt)}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'x-summary-password': password,
      },
      body: JSON.stringify(payload),
    });
    if (isJsonResponse(res)) {
      const data = (await res.json()) as { booking?: ShirtBooking; error?: string };
      if (!res.ok || !data.booking) {
        apiError = new Error(data.error || 'ไม่สามารถแก้ไขข้อมูลได้');
      } else {
        return data.booking;
      }
    }
  } catch {
    // Fall through to direct GAS POST on static hosting
  }
  if (apiError) throw apiError;

  const fileObj =
    typeof payload.fileData === 'string' && payload.fileData.length > 0
      ? extractBase64Parts(payload.fileData, payload.fileName, payload.mimeType)
      : undefined;

  const gasCall = await callGasPost({
    action: 'updateBooking',
    password,
    idshirt,
    fullname: payload.fullname,
    sex: payload.sex,
    mobile: payload.mobile,
    person: payload.person,
    dept: payload.dept,
    ect: payload.ect ?? '-',
    size: payload.size,
    numshirt: payload.numshirt,
    status: payload.status,
    notedate: payload.notedate,
    fileObj,
  });

  if (!gasCall.ok) {
    throw new Error(gasCall.error);
  }

  const gasData = gasCall.data;
  if (gasData.success !== true) {
    throw new Error(
      String(gasData.error || 'Google Apps Script ไม่สามารถอัปเดตข้อมูลใน tblshirt ได้')
    );
  }

  const updated = gasData.booking as ShirtBooking | undefined;
  if (updated) return updated;

  return {
    idshirt,
    fullname: payload.fullname,
    sex: payload.sex,
    mobile: payload.mobile,
    person: payload.person,
    dept: payload.dept,
    ect: payload.ect ?? '-',
    size: payload.size,
    numshirt: payload.numshirt,
    money: payload.numshirt * PRICE_PER_SHIRT,
    status: payload.status,
    notedate: payload.notedate,
    file: payload.existingFile || '',
  };
}
