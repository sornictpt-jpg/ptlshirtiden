export const GAS_WEB_APP_URL =
  'https://script.google.com/macros/s/AKfycbyaEk7tgsud08Jz8a6czlj-0DJ3IfPeDiSSU98x_pH42PbXt0e-P3_E1BFC7sTHZjby6A/exec';

export const CODE_GS_TEMPLATE = `const SPREADSHEET_ID = '1oCVHt7v9Rk4v7c3k_FnQxQ6cSolJQYYRQZz4e6SugKo';
const FOLDER_ID = '184_y35yNlHhlaj410PLtNpQSO_dRnNv2';
const SUMMARY_PASSWORD = 'health';
const PRICE_PER_SHIRT = 120;

const DEFAULT_DEPTS = [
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
  'งานซ่อมบำรุงและยานพาหนะ'
];

const DEFAULT_SIZES = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL'];

function jsonOutput_(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  const action = e && e.parameter ? e.parameter.action : '';

  if (action === 'getInitialData') {
    try {
      return jsonOutput_(getInitialData());
    } catch (err) {
      return jsonOutput_({ success: false, error: err.message });
    }
  }

  if (action === 'getSummary') {
    try {
      const password = e && e.parameter ? e.parameter.password : '';
      const bookings = getSummaryBookings(password);
      return jsonOutput_({ success: true, spreadsheetId: SPREADSHEET_ID, bookings: bookings });
    } catch (err) {
      return jsonOutput_({ success: false, error: err.message });
    }
  }

  if (action === 'getHistory') {
    try {
      const history = getPublicHistory_();
      return jsonOutput_({ success: true, spreadsheetId: SPREADSHEET_ID, history: history });
    } catch (err) {
      return jsonOutput_({ success: false, error: err.message });
    }
  }

  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('จองเสื้ออัตลักษณ์พัทลุง')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function doPost(e) {
  try {
    const raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    const payload = JSON.parse(raw);

    if (payload.action === 'saveBooking') {
      return jsonOutput_(saveShirtBooking(payload));
    }

    if (payload.action === 'updateBooking') {
      return jsonOutput_(updateShirtBooking(payload.password, payload));
    }

    return jsonOutput_({ success: false, error: 'Unknown action: ' + payload.action });
  } catch (err) {
    return jsonOutput_({ success: false, error: err.message });
  }
}

function getSpreadsheet_() {
  return SpreadsheetApp.openById(SPREADSHEET_ID);
}

function findSheetInsensitive_(ss, targetName) {
  const target = String(targetName).trim().toLowerCase();
  const sheets = ss.getSheets();
  for (let i = 0; i < sheets.length; i++) {
    if (sheets[i].getName().trim().toLowerCase() === target) {
      return sheets[i];
    }
  }
  return null;
}

function ensureTblShirtHeader_(sheet) {
  if (sheet.getLastRow() === 0) {
    sheet.appendRow([
      'idshirt',
      'fullname',
      'sex',
      'mobile',
      'person',
      'dept',
      'size',
      'numshirt',
      'money',
      'status',
      'notedate',
      'file',
      'ect'
    ]);
  }
}

function readSingleColumnValues_(sheet, expectedHeader) {
  if (!sheet || sheet.getLastRow() === 0) return [];
  const lastRow = sheet.getLastRow();
  const lastCol = Math.max(1, sheet.getLastColumn());
  const allRows = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  if (allRows.length === 0) return [];

  const headerRow = allRows[0];
  let colIdx = -1;
  for (let c = 0; c < headerRow.length; c++) {
    if (String(headerRow[c] || '').trim().toLowerCase() === expectedHeader.toLowerCase()) {
      colIdx = c;
      break;
    }
  }

  const startRow = colIdx !== -1 ? 1 : 0;
  const targetCol = colIdx !== -1 ? colIdx : 0;
  const items = [];
  const seen = {};
  for (let r = startRow; r < allRows.length; r++) {
    const val = String(allRows[r][targetCol] || '').trim();
    if (val && val.toLowerCase() !== expectedHeader.toLowerCase() && !seen[val]) {
      seen[val] = true;
      items.push(val);
    }
  }
  return items;
}

function getInitialData() {
  const ss = getSpreadsheet_();

  let deptSheet = findSheetInsensitive_(ss, 'tbldept');
  if (!deptSheet) {
    deptSheet = ss.insertSheet('tbldept');
    const deptRows = [['dept']].concat(DEFAULT_DEPTS.map(function (d) { return [d]; }));
    deptSheet.getRange(1, 1, deptRows.length, 1).setValues(deptRows);
  }

  let sizeSheet = findSheetInsensitive_(ss, 'tblsize');
  if (!sizeSheet) {
    sizeSheet = ss.insertSheet('tblsize');
    const sizeRows = [['size']].concat(DEFAULT_SIZES.map(function (s) { return [s]; }));
    sizeSheet.getRange(1, 1, sizeRows.length, 1).setValues(sizeRows);
  }

  let shirtSheet = findSheetInsensitive_(ss, 'tblshirt');
  if (!shirtSheet) {
    shirtSheet = ss.insertSheet('tblshirt');
    ensureTblShirtHeader_(shirtSheet);
  }

  const depts = readSingleColumnValues_(deptSheet, 'dept');
  const sizes = readSingleColumnValues_(sizeSheet, 'size');
  const nextId = generateNextId_(shirtSheet);

  return {
    success: true,
    spreadsheetId: SPREADSHEET_ID,
    depts: depts,
    sizes: sizes,
    nextId: nextId,
    pricePerShirt: PRICE_PER_SHIRT
  };
}

function getPublicHistory() {
  return getPublicHistory_();
}

function getPublicHistory_() {
  const ss = getSpreadsheet_();
  const sheet = findSheetInsensitive_(ss, 'tblshirt');
  if (!sheet || sheet.getLastRow() <= 1) {
    return [];
  }
  const data = sheet.getRange(2, 1, sheet.getLastRow() - 1, 12).getValues();
  const out = [];
  for (let i = 0; i < data.length; i++) {
    const row = data[i];
    const idshirt = String(row[0] || '').trim();
    if (!idshirt) continue;
    out.push({
      idshirt: idshirt,
      fullname: String(row[1] || '').trim(),
      size: String(row[6] || '').trim(),
      numshirt: Number(row[7] || 0)
    });
  }
  return out;
}

function generateNextId_(sheet) {
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return 'sh-001';

  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  let maxNum = 0;
  ids.forEach(function (row) {
    const val = String(row[0] || '').trim();
    const match = /^sh-(\\d+)$/i.exec(val);
    if (match) {
      const n = parseInt(match[1], 10);
      if (!isNaN(n) && n > maxNum) maxNum = n;
    }
  });
  const next = String(maxNum + 1).padStart(3, '0');
  return 'sh-' + next;
}

function formatDateDDMMYYYY_(dateObj) {
  return Utilities.formatDate(dateObj || new Date(), 'Asia/Bangkok', 'dd/MM/yyyy');
}

function uploadFileToDrive_(idshirt, fileObj) {
  if (!fileObj || !fileObj.base64) return '';
  const folder = DriveApp.getFolderById(FOLDER_ID);
  const bytes = Utilities.base64Decode(fileObj.base64);
  const blob = Utilities.newBlob(
    bytes,
    fileObj.mimeType || 'application/octet-stream',
    idshirt + '_' + (fileObj.fileName || 'slip')
  );
  const createdFile = folder.createFile(blob);
  try {
    createdFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e) {
    // Ignore if domain sharing policy prevents public links
  }
  return createdFile.getUrl();
}

function saveShirtBooking(payload) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = getSpreadsheet_();
    let sheet = findSheetInsensitive_(ss, 'tblshirt');
    if (!sheet) {
      sheet = ss.insertSheet('tblshirt');
    }
    ensureTblShirtHeader_(sheet);

    const idshirt = generateNextId_(sheet);
    const numshirt = parseInt(payload.numshirt, 10) || 1;
    const money = numshirt * PRICE_PER_SHIRT;
    const status = 'จอง';
    const notedate = formatDateDDMMYYYY_(new Date());
    const dept = payload.person === 'บุคลากรโรงพยาบาล' ? String(payload.dept || '').trim() : '-';
    const ect = payload.person === 'บุคคลภายนอก' ? (String(payload.ect || '').trim() || '-') : '-';
    const mobile = String(payload.mobile || '').trim();
    const fileUrl = payload.fileObj ? uploadFileToDrive_(idshirt, payload.fileObj) : '';

    const targetRow = sheet.getLastRow() + 1;
    sheet.getRange(targetRow, 4).setNumberFormat('@');
    sheet.getRange(targetRow, 11).setNumberFormat('@');
    sheet.getRange(targetRow, 1, 1, 13).setValues([[
      idshirt,
      String(payload.fullname || '').trim(),
      payload.sex,
      mobile,
      payload.person,
      dept,
      payload.size,
      numshirt,
      money,
      status,
      notedate,
      fileUrl,
      ect
    ]]);

    return {
      success: true,
      booking: {
        idshirt: idshirt,
        fullname: String(payload.fullname || '').trim(),
        sex: payload.sex,
        mobile: mobile,
        person: payload.person,
        dept: dept,
        ect: ect,
        size: payload.size,
        numshirt: numshirt,
        money: money,
        status: status,
        notedate: notedate,
        file: fileUrl
      },
      idshirt: idshirt,
      money: money,
      notedate: notedate,
      nextId: generateNextId_(sheet)
    };
  } finally {
    lock.releaseLock();
  }
}

function verifySummaryPassword(password) {
  return String(password || '').trim() === SUMMARY_PASSWORD;
}

function getSummaryBookings(password) {
  if (!verifySummaryPassword(password)) {
    throw new Error('รหัสผ่านไม่ถูกต้อง');
  }
  const ss = getSpreadsheet_();
  const sheet = findSheetInsensitive_(ss, 'tblshirt');
  if (!sheet || sheet.getLastRow() <= 1) {
    return [];
  }
  const data = sheet.getRange(2, 1, sheet.getLastRow() - 1, 13).getValues();
  const rows = [];
  for (let idx = 0; idx < data.length; idx++) {
    const row = data[idx];
    const idshirt = String(row[0] || '').trim();
    if (!idshirt) continue;
    const rawDate = row[10];
    const notedate = rawDate instanceof Date
      ? formatDateDDMMYYYY_(rawDate)
      : String(rawDate || '').trim();
    rows.push({
      rowNumber: idx + 2,
      idshirt: idshirt,
      fullname: String(row[1] || '').trim(),
      sex: String(row[2] || '').trim(),
      mobile: String(row[3] || '').trim(),
      person: String(row[4] || '').trim(),
      dept: String(row[5] || '').trim(),
      size: String(row[6] || '').trim(),
      numshirt: Number(row[7] || 0),
      money: Number(row[8] || 0),
      status: String(row[9] || 'จอง').trim(),
      notedate: notedate,
      file: String(row[11] || '').trim(),
      ect: String(row[12] || '').trim()
    });
  }
  return rows;
}

function updateShirtBooking(password, payload) {
  if (!verifySummaryPassword(password)) {
    throw new Error('ไม่มีสิทธิ์แก้ไขข้อมูล');
  }
  const ss = getSpreadsheet_();
  const sheet = findSheetInsensitive_(ss, 'tblshirt');
  if (!sheet) throw new Error('ไม่พบชีต tblshirt');

  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) throw new Error('ยังไม่มีข้อมูลในชีต tblshirt');

  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  let targetRow = -1;
  const searchId = String(payload.idshirt || '').trim().toLowerCase();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0] || '').trim().toLowerCase() === searchId) {
      targetRow = i + 2;
      break;
    }
  }
  if (targetRow === -1) throw new Error('ไม่พบรหัสการจอง ' + payload.idshirt);

  const numshirt = parseInt(payload.numshirt, 10) || 1;
  const money = numshirt * PRICE_PER_SHIRT;
  const dept = payload.person === 'บุคลากรโรงพยาบาล' ? String(payload.dept || '').trim() : '-';
  const ect = payload.person === 'บุคคลภายนอก' ? (String(payload.ect || '').trim() || '-') : '-';
  const mobile = String(payload.mobile || '').trim();
  const notedate = String(payload.notedate || '').trim() || formatDateDDMMYYYY_(new Date());

  let fileUrl = String(sheet.getRange(targetRow, 12).getValue() || '');
  if (payload.fileObj && payload.fileObj.base64) {
    fileUrl = uploadFileToDrive_(payload.idshirt, payload.fileObj);
  }

  sheet.getRange(targetRow, 4).setNumberFormat('@');
  sheet.getRange(targetRow, 11).setNumberFormat('@');
  sheet.getRange(targetRow, 2, 1, 12).setValues([[
    String(payload.fullname || '').trim(),
    payload.sex,
    mobile,
    payload.person,
    dept,
    payload.size,
    numshirt,
    money,
    payload.status,
    notedate,
    fileUrl,
    ect
  ]]);

  return {
    success: true,
    booking: {
      idshirt: String(payload.idshirt || '').trim(),
      fullname: String(payload.fullname || '').trim(),
      sex: payload.sex,
      mobile: mobile,
      person: payload.person,
      dept: dept,
      ect: ect,
      size: payload.size,
      numshirt: numshirt,
      money: money,
      status: payload.status,
      notedate: notedate,
      file: fileUrl
    }
  };
}
`;

export const INDEX_HTML_TEMPLATE = `<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="UTF-8" />
  <title>จองเสื้ออัตลักษณ์พัทลุง</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <script src="https://cdn.jsdelivr.net/npm/sweetalert2@11"></script>
  <link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@300;400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    body { font-family: 'Sarabun', sans-serif; background: linear-gradient(135deg, #f0f9ff 0%, #fdf2f8 100%); min-height: 100vh; }
  </style>
</head>
<body class="text-slate-800 p-4 sm:p-6">
  <!-- Login Screen -->
  <section id="view-login" class="max-w-md mx-auto mt-10 bg-white border border-sky-200 rounded-2xl p-6 sm:p-8 shadow-sm text-center space-y-4">
    <h1 class="text-xl font-bold text-slate-900">จองเสื้ออัตลักษณ์พัทลุง</h1>
    <div class="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3">
      <p class="text-base font-bold text-rose-700">ปิดการจองเสื้ออัตลักษณ์พัทลุงรอบ2แล้ว</p>
    </div>
    <p class="text-xs text-slate-500">กรุณากรอกรหัสผ่านเพื่อเข้าสู่ระบบ</p>
    <form onsubmit="submitLogin(event)" class="space-y-3 text-left">
      <input type="password" id="login-password" required placeholder="กรอกรหัสผ่าน..." class="w-full border border-sky-200 rounded-xl px-3.5 py-2.5 text-sm" />
      <button type="submit" class="w-full px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-600 to-rose-500 text-white font-semibold text-sm">
        เข้าสู่ระบบ
      </button>
    </form>
  </section>

  <div id="app-shell" class="hidden max-w-5xl mx-auto space-y-6">
    <!-- Header -->
    <header class="bg-white/90 border border-sky-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
      <div>
        <h1 class="text-xl sm:text-2xl font-bold text-slate-900">จองเสื้ออัตลักษณ์พัทลุง</h1>
        <p class="text-sm text-rose-600 font-medium mt-0.5">
          ธนาคารกรุงไทย · บัญชีนายอดิศร ชุมคช · เลขบัญชี 908 0 33691 2
        </p>
      </div>
      <div class="flex gap-2">
        <button onclick="switchTab('booking')" id="tab-booking" class="px-4 py-2 rounded-xl text-sm font-semibold bg-sky-600 text-white">จองเสื้อ</button>
        <button onclick="switchTab('summary')" id="tab-summary" class="px-4 py-2 rounded-xl text-sm font-semibold bg-rose-100 text-rose-700">สรุปการจอง</button>
      </div>
    </header>

    <!-- Booking Section -->
    <section id="view-booking" class="bg-white border border-sky-200 rounded-2xl p-6 shadow-sm">
      <div class="flex items-center justify-between border-b border-slate-100 pb-4 mb-5">
        <h2 class="text-lg font-bold text-slate-900">แบบฟอร์มจองเสื้อ (tblshirt)</h2>
        <span class="text-xs text-slate-500">รหัสถัดไป: <strong id="next-id" class="text-sky-700">sh-001</strong></span>
      </div>

      <form id="booking-form" onsubmit="submitBooking(event)" class="space-y-4">
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label class="block text-sm font-semibold mb-1">ชื่อ-นามสกุล</label>
            <input type="text" id="fullname" required class="w-full border border-sky-200 rounded-xl px-3 py-2 text-sm" />
          </div>
          <div>
            <label class="block text-sm font-semibold mb-1">เพศ</label>
            <select id="sex" class="w-full border border-sky-200 rounded-xl px-3 py-2 text-sm">
              <option value="ชาย">ชาย</option>
              <option value="หญิง">หญิง</option>
            </select>
          </div>
          <div>
            <label class="block text-sm font-semibold mb-1">เบอร์ติดต่อ</label>
            <input type="tel" id="mobile" required class="w-full border border-sky-200 rounded-xl px-3 py-2 text-sm" />
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label class="block text-sm font-semibold mb-1">ประเภท</label>
            <select id="person" onchange="toggleDeptField()" class="w-full border border-sky-200 rounded-xl px-3 py-2 text-sm">
              <option value="บุคลากรโรงพยาบาล">บุคลากรโรงพยาบาล</option>
              <option value="บุคคลภายนอก">บุคคลภายนอก</option>
            </select>
          </div>
          <div id="dept-wrapper">
            <label class="block text-sm font-semibold mb-1">หน่วยงาน (ค้นหาจาก tbldept)</label>
            <input type="text" id="dept-search" oninput="filterDeptOptions()" placeholder="พิมพ์ค้นหาหน่วยงาน..." class="w-full border border-sky-200 rounded-t-xl px-3 py-1.5 text-xs bg-sky-50/50" />
            <select id="dept" class="w-full border border-t-0 border-sky-200 rounded-b-xl px-3 py-2 text-sm"></select>
          </div>
          <div id="ect-wrapper" style="display:none">
            <label class="block text-sm font-semibold mb-1">ระบุชื่อหน่วยงาน</label>
            <input type="text" id="ect" placeholder="ระบุชื่อหน่วยงาน หรือสังกัด (ถ้ามี)" class="w-full border border-sky-200 rounded-xl px-3 py-2 text-sm" />
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label class="block text-sm font-semibold mb-1">ไซส์เสื้อ (tblsize)</label>
            <select id="size" class="w-full border border-sky-200 rounded-xl px-3 py-2 text-sm"></select>
          </div>
          <div>
            <label class="block text-sm font-semibold mb-1">จำนวน</label>
            <input type="number" id="numshirt" min="1" value="1" oninput="updateMoney()" class="w-full border border-sky-200 rounded-xl px-3 py-2 text-sm" />
          </div>
          <div>
            <label class="block text-sm font-semibold mb-1">เป็นเงิน (120 บาท/ตัว)</label>
            <input type="text" id="money" readonly value="120 บาท" class="w-full border border-rose-200 bg-rose-50 text-rose-700 font-bold rounded-xl px-3 py-2 text-sm" />
          </div>
        </div>

        <div>
          <label class="block text-sm font-semibold mb-1">แนบไฟล์สลิปการโอนเงิน ธนาคารกรุงไทย · บัญชีนายอดิศร ชุมคช 908 0 33691 2</label>
          <input type="file" id="slipFile" accept="image/*,application/pdf" required class="w-full border border-dashed border-sky-300 rounded-xl p-3 text-sm bg-sky-50/30" />
        </div>

        <div class="pt-3 flex justify-end">
          <button type="submit" class="px-6 py-2.5 rounded-xl bg-gradient-to-r from-sky-600 to-rose-500 text-white font-semibold text-sm">
            บันทึกการจอง
          </button>
        </div>
      </form>

      <!-- Searchable tblshirt History -->
      <div class="mt-8 pt-6 border-t border-slate-100 space-y-3">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 class="text-base font-bold text-slate-900">ประวัติการบันทึก (tblshirt)</h3>
          <input type="text" id="history-search" oninput="renderHistoryTable()" placeholder="ค้นหา idshirt, fullname, size, numshirt..." class="border border-sky-200 rounded-xl px-3 py-1.5 text-sm w-full sm:w-64" />
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-sm text-left border-collapse">
            <thead>
              <tr class="bg-sky-50 text-slate-700 border-b">
                <th class="p-2.5">idshirt</th>
                <th class="p-2.5">fullname</th>
                <th class="p-2.5">size</th>
                <th class="p-2.5 text-right">numshirt</th>
              </tr>
            </thead>
            <tbody id="history-tbody" class="divide-y"></tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- Summary Section -->
    <section id="view-summary" class="hidden bg-white border border-rose-200 rounded-2xl p-6 shadow-sm space-y-4">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 class="text-lg font-bold text-slate-900">สรุปการจอง (tblshirt)</h2>
          <p id="summary-totals" class="text-sm text-rose-600 font-semibold"></p>
        </div>
        <input type="text" id="summary-search" oninput="renderSummaryTable()" placeholder="ค้นหารหัส, ชื่อ, หน่วยงาน..." class="border border-sky-200 rounded-xl px-3 py-2 text-sm w-full sm:w-64" />
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-sm text-left border-collapse">
          <thead>
            <tr class="bg-sky-50 text-slate-700 border-b">
              <th class="p-2.5">รหัส</th>
              <th class="p-2.5">ชื่อ-นามสกุล</th>
              <th class="p-2.5">หน่วยงาน</th>
              <th class="p-2.5">ไซส์</th>
              <th class="p-2.5 text-right">จำนวน</th>
              <th class="p-2.5 text-right">เป็นเงิน</th>
              <th class="p-2.5">สถานะ</th>
              <th class="p-2.5">จัดการ</th>
            </tr>
          </thead>
          <tbody id="summary-tbody" class="divide-y"></tbody>
        </table>
      </div>
    </section>
  </div>

  <script>
    let allDepts = [];
    let allSizes = [];
    let historyRows = [];
    let summaryRows = [];
    let unlockedPassword = null;

    window.onload = function () {
      document.getElementById('login-password').focus();
    };

    function submitLogin(e) {
      e.preventDefault();
      const pwd = (document.getElementById('login-password').value || '').trim();
      google.script.run.withSuccessHandler(function (ok) {
        if (!ok) {
          Swal.fire({ icon: 'error', title: 'รหัสผ่านไม่ถูกต้อง' });
          return;
        }
        unlockedPassword = pwd;
        document.getElementById('view-login').classList.add('hidden');
        document.getElementById('app-shell').classList.remove('hidden');
        google.script.run.withSuccessHandler(function (data) {
          allDepts = data.depts || [];
          allSizes = data.sizes || [];
          document.getElementById('next-id').textContent = data.nextId || 'sh-001';
          renderDeptOptions(allDepts);
          const sizeSel = document.getElementById('size');
          sizeSel.innerHTML = allSizes.map(s => '<option value="' + s + '">' + s + '</option>').join('');
        }).getInitialData();
        loadHistoryRows();
      }).verifySummaryPassword(pwd);
    }

    function loadHistoryRows() {
      google.script.run.withSuccessHandler(function (rows) {
        historyRows = rows || [];
        renderHistoryTable();
      }).getPublicHistory();
    }

    function renderHistoryTable() {
      const q = (document.getElementById('history-search').value || '').toLowerCase();
      const filtered = historyRows.slice().reverse().filter(r =>
        r.idshirt.toLowerCase().includes(q) ||
        r.fullname.toLowerCase().includes(q) ||
        r.size.toLowerCase().includes(q) ||
        String(r.numshirt).includes(q)
      );
      document.getElementById('history-tbody').innerHTML = filtered.length === 0
        ? '<tr><td colspan="4" class="p-4 text-center text-slate-400">ไม่พบข้อมูล</td></tr>'
        : filtered.map(r => \`
          <tr>
            <td class="p-2.5 font-mono text-sky-700">\${r.idshirt}</td>
            <td class="p-2.5">\${r.fullname}</td>
            <td class="p-2.5">\${r.size}</td>
            <td class="p-2.5 text-right font-semibold text-rose-600">\${r.numshirt}</td>
          </tr>
        \`).join('');
    }

    function renderDeptOptions(list) {
      const sel = document.getElementById('dept');
      sel.innerHTML = '<option value="">-- เลือกหน่วยงาน --</option>' +
        list.map(d => '<option value="' + d + '">' + d + '</option>').join('');
    }

    function filterDeptOptions() {
      const q = document.getElementById('dept-search').value.toLowerCase();
      renderDeptOptions(allDepts.filter(d => d.toLowerCase().includes(q)));
    }

    function toggleDeptField() {
      const person = document.getElementById('person').value;
      document.getElementById('dept-wrapper').style.display = person === 'บุคลากรโรงพยาบาล' ? 'block' : 'none';
      document.getElementById('ect-wrapper').style.display = person === 'บุคคลภายนอก' ? 'block' : 'none';
    }

    function updateMoney() {
      const n = parseInt(document.getElementById('numshirt').value, 10) || 1;
      document.getElementById('money').value = (n * 120).toLocaleString() + ' บาท';
    }

    function readFileAsBase64(file) {
      return new Promise(function (resolve, reject) {
        const reader = new FileReader();
        reader.onload = function () {
          const base64 = String(reader.result).split(',')[1];
          resolve({ base64: base64, fileName: file.name, mimeType: file.type });
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
    }

    async function submitBooking(e) {
      e.preventDefault();
      const fileInput = document.getElementById('slipFile');
      const file = fileInput.files[0];
      if (!file) return;

      Swal.fire({ title: 'กำลังบันทึกข้อมูล...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });

      const fileObj = await readFileAsBase64(file);
      const personVal = document.getElementById('person').value;
      const payload = {
        fullname: document.getElementById('fullname').value.trim(),
        sex: document.getElementById('sex').value,
        mobile: document.getElementById('mobile').value.trim(),
        person: personVal,
        dept: personVal === 'บุคลากรโรงพยาบาล' ? document.getElementById('dept').value : '-',
        ect: personVal === 'บุคคลภายนอก' ? (document.getElementById('ect').value.trim() || '-') : '-',
        size: document.getElementById('size').value,
        numshirt: parseInt(document.getElementById('numshirt').value, 10) || 1,
        fileObj: fileObj
      };

      google.script.run
        .withSuccessHandler(function (res) {
          document.getElementById('booking-form').reset();
          updateMoney();
          toggleDeptField();
          document.getElementById('next-id').textContent = res.nextId;
          loadHistoryRows();
          Swal.fire({ icon: 'success', title: 'บันทึกเรียบร้อย', text: 'รหัสการจอง: ' + res.idshirt + ' เป็นเงิน ' + res.money + ' บาท' });
        })
        .withFailureHandler(function (err) {
          Swal.fire({ icon: 'error', title: 'เกิดข้อผิดพลาด', text: err.message });
        })
        .saveShirtBooking(payload);
    }

    async function switchTab(tab) {
      if (tab === 'booking') {
        document.getElementById('view-booking').classList.remove('hidden');
        document.getElementById('view-summary').classList.add('hidden');
        return;
      }

      if (!unlockedPassword) {
        const { value: pwd } = await Swal.fire({
          title: 'กรอกรหัสผ่านเมนูสรุปการจอง',
          input: 'password',
          inputPlaceholder: 'รหัสผ่าน...',
          showCancelButton: true,
          confirmButtonText: 'ยืนยัน',
          cancelButtonText: 'ยกเลิก'
        });
        if (!pwd) return;
        unlockedPassword = pwd;
      }

      Swal.fire({ title: 'กำลังโหลดข้อมูล...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
      google.script.run
        .withSuccessHandler(function (rows) {
          Swal.close();
          summaryRows = rows || [];
          document.getElementById('view-booking').classList.add('hidden');
          document.getElementById('view-summary').classList.remove('hidden');
          renderSummaryTable();
        })
        .withFailureHandler(function (err) {
          unlockedPassword = null;
          Swal.fire({ icon: 'error', title: 'ไม่สำเร็จ', text: err.message });
        })
        .getSummaryBookings(unlockedPassword);
    }

    function renderSummaryTable() {
      const q = document.getElementById('summary-search').value.toLowerCase();
      const filtered = summaryRows.filter(r =>
        r.idshirt.toLowerCase().includes(q) ||
        r.fullname.toLowerCase().includes(q) ||
        r.dept.toLowerCase().includes(q) ||
        (r.ect || '').toLowerCase().includes(q)
      );
      const totalShirts = filtered.reduce((s, r) => s + r.numshirt, 0);
      const totalMoney = filtered.reduce((s, r) => s + r.money, 0);
      document.getElementById('summary-totals').textContent =
        'ทั้งหมด ' + filtered.length + ' รายการ · ' + totalShirts + ' ตัว · รวม ' + totalMoney.toLocaleString() + ' บาท';

      document.getElementById('summary-tbody').innerHTML = filtered.map(r => \`
        <tr>
          <td class="p-2.5 font-mono text-sky-700">\${r.idshirt}</td>
          <td class="p-2.5">\${r.fullname}</td>
          <td class="p-2.5">\${r.person === 'บุคคลภายนอก' && r.ect && r.ect !== '-' ? r.ect : r.dept}</td>
          <td class="p-2.5">\${r.size}</td>
          <td class="p-2.5 text-right">\${r.numshirt}</td>
          <td class="p-2.5 text-right text-rose-600 font-semibold">\${r.money.toLocaleString()}</td>
          <td class="p-2.5">\${r.status}</td>
          <td class="p-2.5">
            <button onclick="editStatus('\${r.idshirt}')" class="px-2.5 py-1 rounded-lg bg-sky-100 text-sky-800 text-xs font-semibold">แก้ไข</button>
          </td>
        </tr>
      \`).join('');
    }

    async function editStatus(idshirt) {
      const row = summaryRows.find(r => r.idshirt === idshirt);
      if (!row) return;
      const { value: status } = await Swal.fire({
        title: 'แก้ไขสถานะ ' + row.idshirt,
        input: 'select',
        inputOptions: { 'จอง': 'จอง', 'รอรับเสื้อ': 'รอรับเสื้อ' },
        inputValue: row.status,
        showCancelButton: true,
        confirmButtonText: 'บันทึก',
        cancelButtonText: 'ยกเลิก'
      });
      if (!status) return;
      Swal.fire({ title: 'กำลังบันทึก...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
      google.script.run
        .withSuccessHandler(function () {
          Swal.fire({ icon: 'success', title: 'อัปเดตเรียบร้อย' });
          switchTab('summary');
        })
        .updateShirtBooking(unlockedPassword, { ...row, status: status });
    }
  </script>
</body>
</html>
`;
