import { ChangeEvent, FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Swal from 'sweetalert2';
import {
  Check,
  Copy,
  FileText,
  Landmark,
  Minus,
  Plus,
  RefreshCw,
  Search,
  Shirt,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AppConfigResponse,
  PersonOption,
  SexOption,
  ShirtBooking,
  ShirtHistoryItem,
} from '../types';
import { SearchableDeptSelect } from './SearchableDeptSelect';
import { createShirtBooking, fetchBookingHistory } from '../services/shirtApi';

interface BookingFormProps {
  config: AppConfigResponse;
  onBookingCreated: (booking: ShirtBooking, nextId: string) => void;
}

const SHIRT_IMAGE_SRC = './assets/aistudio/____________________________1__21e136a2.png';

function getTodayDDMMYYYY(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function BookingForm({ config, onBookingCreated }: BookingFormProps) {
  const [fullname, setFullname] = useState('');
  const [sex, setSex] = useState<SexOption>('ชาย');
  const [mobile, setMobile] = useState('');
  const [person, setPerson] = useState<PersonOption>('บุคลากรโรงพยาบาล');
  const [dept, setDept] = useState('');
  const [ect, setEct] = useState('');
  const [size, setSize] = useState(config.sizes[2]?.size ?? config.sizes[0]?.size ?? 'M');
  const [numshirt, setNumshirt] = useState(1);
  const [fileData, setFileData] = useState<string>('');
  const [fileName, setFileName] = useState<string>('');
  const [mimeType, setMimeType] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [copiedAccount, setCopiedAccount] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const [history, setHistory] = useState<ShirtHistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historySearch, setHistorySearch] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadHistory = useCallback(async () => {
    try {
      setHistoryLoading(true);
      setHistoryError(null);
      const list = await fetchBookingHistory();
      setHistory(list);
    } catch (err) {
      setHistoryError(err instanceof Error ? err.message : 'โหลดข้อมูลประวัติไม่สำเร็จ');
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    if (config.sizes.length > 0 && !config.sizes.some((s) => s.size === size)) {
      setSize(config.sizes[0].size);
    }
  }, [config.sizes, size]);

  const notedate = useMemo(() => getTodayDDMMYYYY(), []);
  const money = numshirt * config.pricePerShirt;

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    const sorted = [...history].reverse();
    if (!q) return sorted;
    return sorted.filter(
      (item) =>
        item.idshirt.toLowerCase().includes(q) ||
        item.fullname.toLowerCase().includes(q) ||
        item.size.toLowerCase().includes(q) ||
        String(item.numshirt).includes(q)
    );
  }, [history, historySearch]);

  const totalHistoryShirts = useMemo(
    () => filteredHistory.reduce((sum, item) => sum + item.numshirt, 0),
    [filteredHistory]
  );

  const handleCopyAccount = async () => {
    try {
      await navigator.clipboard.writeText('9080336912');
      setCopiedAccount(true);
      setTimeout(() => setCopiedAccount(false), 2000);
      await Swal.fire({
        toast: true,
        position: 'top-end',
        icon: 'success',
        title: 'คัดลอกเลขบัญชี 908 0 33691 2 แล้ว',
        showConfirmButton: false,
        timer: 2000,
        timerProgressBar: true,
      });
    } catch {
      await Swal.fire({
        icon: 'info',
        title: 'เลขบัญชีธนาคารกรุงไทย',
        text: '908 0 33691 2 (นายอดิศร ชุมคช)',
      });
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;

    if (selected.size > 10 * 1024 * 1024) {
      Swal.fire({
        icon: 'warning',
        title: 'ไฟล์มีขนาดใหญ่เกินไป',
        text: 'กรุณาเลือกไฟล์ขนาดไม่เกิน 10 MB',
        confirmButtonText: 'ตกลง',
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      setFileData(result);
      setFileName(selected.name);
      setMimeType(selected.type);
    };
    reader.readAsDataURL(selected);
  };

  const clearSelectedFile = () => {
    setFileData('');
    setFileName('');
    setMimeType('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!fullname.trim()) {
      await Swal.fire({
        icon: 'warning',
        title: 'กรุณากรอกชื่อ-นามสกุล',
        text: 'ข้อมูลชื่อ-นามสกุลจำเป็นสำหรับการจองเสื้อ',
        confirmButtonText: 'รับทราบ',
      });
      return;
    }

    if (!mobile.trim()) {
      await Swal.fire({
        icon: 'warning',
        title: 'กรุณากรอกเบอร์ติดต่อ',
        text: 'ระบุหมายเลขโทรศัพท์ที่สามารถติดต่อได้',
        confirmButtonText: 'รับทราบ',
      });
      return;
    }

    if (person === 'บุคลากรโรงพยาบาล' && !dept.trim()) {
      await Swal.fire({
        icon: 'warning',
        title: 'กรุณาเลือกหน่วยงาน',
        text: 'สำหรับบุคลากรโรงพยาบาล กรุณาค้นหาและเลือกหน่วยงานของคุณ',
        confirmButtonText: 'รับทราบ',
      });
      return;
    }

    if (!size) {
      await Swal.fire({
        icon: 'warning',
        title: 'กรุณาเลือกไซส์เสื้อ',
        confirmButtonText: 'รับทราบ',
      });
      return;
    }

    if (!fileData) {
      await Swal.fire({
        icon: 'warning',
        title: 'กรุณาแนบหลักฐานการโอนเงิน',
        text: 'อัปโหลดรูปสลิปหรือเอกสารการโอนเงินก่อนกดบันทึก',
        confirmButtonText: 'รับทราบ',
      });
      return;
    }

    setIsSubmitting(true);

    Swal.fire({
      title: 'กำลังบันทึกข้อมูล...',
      html: 'ระบบกำลังอัปโหลดไฟล์และบันทึกรายการจองผ่าน Google Apps Script<br/><span class="text-xs text-slate-500">กรุณารอสักครู่</span>',
      allowOutsideClick: false,
      allowEscapeKey: false,
      didOpen: () => {
        Swal.showLoading();
      },
    });

    try {
      const data = await createShirtBooking({
        fullname: fullname.trim(),
        sex,
        mobile: mobile.trim(),
        person,
        dept: person === 'บุคลากรโรงพยาบาล' ? dept : '-',
        ect: person === 'บุคคลภายนอก' ? ect.trim() || '-' : '-',
        size,
        numshirt,
        status: 'จอง',
        notedate,
        fileData,
        fileName,
        mimeType,
      });

      const savedBooking: ShirtBooking = data.booking;
      onBookingCreated(savedBooking, data.nextId);
      setHistory((prev) => {
        const exists = prev.some((item) => item.idshirt === savedBooking.idshirt);
        if (exists) return prev;
        return [
          ...prev,
          {
            idshirt: savedBooking.idshirt,
            fullname: savedBooking.fullname,
            size: savedBooking.size,
            numshirt: savedBooking.numshirt,
          },
        ];
      });
      void loadHistory();

      // Reset form inputs
      setFullname('');
      setMobile('');
      setDept('');
      setEct('');
      setNumshirt(1);
      clearSelectedFile();

      await Swal.fire({
        icon: 'success',
        title: 'บันทึกข้อมูลเรียบร้อยแล้ว',
        html: `
          <div class="text-sm text-slate-600 space-y-1.5 mt-2">
            <p>รหัสการจอง: <span class="font-mono font-semibold text-sky-700">${savedBooking.idshirt}</span></p>
            <p>ผู้จอง: <span class="font-medium text-slate-900">${savedBooking.fullname}</span></p>
            <p>ไซส์ <span class="font-semibold">${savedBooking.size}</span> · จำนวน <span class="font-semibold tabular-nums">${savedBooking.numshirt}</span> ตัว · เป็นเงิน <span class="font-semibold text-rose-600 tabular-nums">${savedBooking.money.toLocaleString()}</span> บาท</p>
            <p class="text-xs text-slate-500">สถานะ: ${savedBooking.status} · วันที่บันทึก: ${savedBooking.notedate}</p>
          </div>
        `,
        confirmButtonText: 'ตกลง',
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'ไม่สามารถบันทึกข้อมูลได้';
      await Swal.fire({
        icon: 'error',
        title: 'บันทึกข้อมูลไม่สำเร็จ',
        text: msg,
        confirmButtonText: 'ลองอีกครั้ง',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Hero & Payment Showcase Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 rounded-2xl border border-sky-200/70 bg-gradient-to-br from-sky-50/90 via-white to-rose-50/80 p-6 sm:p-8 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
              <span>เสื้ออัตลักษณ์จังหวัดพัทลุง</span>
              <span aria-hidden="true">·</span>
              <span>ราคาตัวละ {config.pricePerShirt} บาท</span>
              <span aria-hidden="true">·</span>
              <span>สถานะเริ่มต้น: จอง</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance] leading-snug">
              จองเสื้ออัตลักษณ์พัทลุง
            </h1>

            <p className="text-base sm:text-lg font-semibold text-rose-600">
              เปิดจองรอบ3 วันที่ 20-30 ธันวาคม 2569
            </p>
          </div>

          {/* Bank Account Card */}
          <div className="mt-6 rounded-xl border border-rose-200/80 bg-white/90 p-4 sm:p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
                  <Landmark className="h-5 w-5" />
                </div>
                <div className="space-y-0.5">
                  <p className="text-xs font-medium text-rose-600">ช่องทางชำระเงิน (โอนเข้าบัญชี)</p>
                  <p className="text-sm sm:text-base font-semibold text-slate-900">
                    ธนาคารกรุงไทย · บัญชีนายอดิศร ชุมคช
                  </p>
                  <p className="font-mono text-base sm:text-lg font-semibold text-sky-700 tracking-wide tabular-nums">
                    908 0 33691 2
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCopyAccount}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs font-semibold text-sky-800 transition-colors hover:bg-sky-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 whitespace-nowrap shrink-0 min-h-[40px]"
              >
                {copiedAccount ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-600" />
                    <span>คัดลอกแล้ว</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    <span>คัดลอกเลขบัญชี</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Product Showcase Image */}
        <div className="lg:col-span-5 rounded-2xl border border-rose-200/70 bg-white overflow-hidden flex flex-col">
          <div className="relative flex-1 min-h-[240px] bg-white flex items-center justify-center p-4">
            {!imgFailed ? (
              <img
                src={SHIRT_IMAGE_SRC}
                alt="แบบเสื้ออัตลักษณ์พัทลุง ด้านหน้าและด้านหลัง"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="max-h-[290px] w-full object-contain"
              />
            ) : (
              <div className="h-full w-full flex flex-col items-center justify-center gap-3 p-8 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-sky-100 text-sky-600">
                  <Shirt className="h-8 w-8" />
                </div>
                <p className="text-sm font-semibold text-slate-700">เสื้ออัตลักษณ์พัทลุง</p>
              </div>
            )}
          </div>
          <div className="px-5 py-3.5 border-t border-slate-100 bg-gradient-to-r from-sky-50/40 to-rose-50/40 flex items-center justify-between text-xs text-slate-600">
            <span>เสื้ออัตลักษณ์พัทลุง (หน้า-หลัง)</span>
            <span className="font-semibold text-slate-900 tabular-nums">
              {config.pricePerShirt} บาท / ตัว
            </span>
          </div>
        </div>
      </section>

      {/* Main Booking Form */}
      <section className="rounded-2xl border border-sky-200/80 bg-white p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-6 border-b border-slate-100">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">แบบฟอร์มลงทะเบียนจองเสื้อ</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              กรอกรายละเอียดผู้จองให้ครบถ้วน ระบบจะสร้างรหัสการจองและคำนวณยอดเงินอัตโนมัติ
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-600 shrink-0">
            <span>
              รหัสถัดไป:{' '}
              <strong className="font-mono text-sky-700 tabular-nums">{config.nextId}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              วันที่บันทึก: <strong className="font-mono text-slate-800 tabular-nums">{notedate}</strong>
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-6">
          {/* Row 1: Fullname, Sex, Mobile */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            <div className="md:col-span-5">
              <label htmlFor="fullname" className="block text-sm font-semibold text-slate-700 mb-1.5">
                ชื่อ-นามสกุล <span className="text-rose-500">*</span>
              </label>
              <input
                id="fullname"
                type="text"
                required
                value={fullname}
                onChange={(e) => setFullname(e.target.value)}
                placeholder="เช่น นางสาวกานดา ใจดี"
                className="w-full min-h-[44px] rounded-xl border border-sky-200/80 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-200"
              />
            </div>

            <div className="md:col-span-3">
              <span className="block text-sm font-semibold text-slate-700 mb-1.5">
                เพศ <span className="text-rose-500">*</span>
              </span>
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-sky-50/70 border border-sky-100">
                {(['ชาย', 'หญิง'] as SexOption[]).map((option) => {
                  const active = sex === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setSex(option)}
                      className={`min-h-[36px] rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                        active
                          ? option === 'ชาย'
                            ? 'bg-sky-600 text-white shadow-sm'
                            : 'bg-rose-500 text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="md:col-span-4">
              <label htmlFor="mobile" className="block text-sm font-semibold text-slate-700 mb-1.5">
                เบอร์ติดต่อ <span className="text-rose-500">*</span>
              </label>
              <input
                id="mobile"
                type="tel"
                required
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="08X-XXX-XXXX"
                className="w-full min-h-[44px] rounded-xl border border-sky-200/80 bg-white px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 placeholder:font-sans placeholder:text-slate-400 transition-colors focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-200"
              />
            </div>
          </div>

          {/* Row 2: Person & Conditional Dept / Ect */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
            <div className="md:col-span-5">
              <span className="block text-sm font-semibold text-slate-700 mb-1.5">
                ประเภท <span className="text-rose-500">*</span>
              </span>
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-rose-50/60 border border-rose-100">
                {(['บุคลากรโรงพยาบาล', 'บุคคลภายนอก'] as PersonOption[]).map((option) => {
                  const active = person === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => {
                        setPerson(option);
                        if (option === 'บุคคลภายนอก') {
                          setDept('');
                        } else {
                          setEct('');
                        }
                      }}
                      className={`min-h-[38px] rounded-lg px-3 text-sm font-medium transition-colors whitespace-nowrap truncate ${
                        active
                          ? 'bg-white text-slate-900 shadow-sm border border-rose-200/80'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            </div>

            {person === 'บุคลากรโรงพยาบาล' ? (
              <div className="md:col-span-7">
                <label htmlFor="dept-select" className="block text-sm font-semibold text-slate-700 mb-1.5">
                  หน่วยงาน <span className="text-rose-500">*</span>
                </label>
                <SearchableDeptSelect
                  id="dept-select"
                  depts={config.depts}
                  value={dept}
                  onChange={setDept}
                  placeholder="พิมพ์ค้นหาหรือเลือกหน่วยงานจาก tbldept..."
                />
                {config.deptMessage && (
                  <p className="mt-1.5 text-xs text-rose-600">{config.deptMessage}</p>
                )}
              </div>
            ) : (
              <div className="md:col-span-7">
                <label htmlFor="ect" className="block text-sm font-semibold text-slate-700 mb-1.5">
                  ระบุชื่อหน่วยงาน
                </label>
                <input
                  id="ect"
                  type="text"
                  value={ect}
                  onChange={(e) => setEct(e.target.value)}
                  placeholder="ระบุชื่อหน่วยงาน หรือสังกัด (ถ้ามี)"
                  className="w-full min-h-[44px] rounded-xl border border-sky-200/80 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-200"
                />
              </div>
            )}
          </div>

          {/* Row 3: Size, Numshirt, Money */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-end">
            <div className="md:col-span-5">
              <label htmlFor="size" className="block text-sm font-semibold text-slate-700 mb-1.5">
                ไซส์เสื้อ <span className="text-rose-500">*</span>
              </label>
              <select
                id="size"
                value={size}
                onChange={(e) => setSize(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-sky-200/80 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition-colors focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-200"
              >
                {config.sizes.map((item) => (
                  <option key={item.size} value={item.size}>
                    {item.size} {item.chest ? `(${item.chest})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label htmlFor="numshirt" className="block text-sm font-semibold text-slate-700 mb-1.5">
                จำนวน (ตัว) <span className="text-rose-500">*</span>
              </label>
              <div className="flex items-center rounded-xl border border-sky-200/80 bg-white overflow-hidden min-h-[44px]">
                <button
                  type="button"
                  onClick={() => setNumshirt((prev) => Math.max(1, prev - 1))}
                  aria-label="ลดจำนวน"
                  className="px-3.5 py-2.5 text-slate-600 hover:bg-sky-50 hover:text-sky-700 transition-colors"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <input
                  id="numshirt"
                  type="number"
                  min={1}
                  max={500}
                  value={numshirt}
                  onChange={(e) => {
                    const val = Number.parseInt(e.target.value, 10);
                    setNumshirt(Number.isNaN(val) || val < 1 ? 1 : val);
                  }}
                  className="w-full text-center text-sm font-semibold tabular-nums text-slate-900 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setNumshirt((prev) => prev + 1)}
                  aria-label="เพิ่มจำนวน"
                  className="px-3.5 py-2.5 text-slate-600 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="md:col-span-4">
              <span className="block text-sm font-semibold text-slate-700 mb-1.5">
                เป็นเงิน (120 บาท × {numshirt} ตัว)
              </span>
              <div className="min-h-[44px] flex items-center justify-between rounded-xl border border-rose-200/80 bg-gradient-to-r from-sky-50/70 to-rose-50/70 px-4 py-2">
                <span className="text-xs font-medium text-slate-500">ยอดที่ต้องชำระ</span>
                <span className="text-lg font-bold text-rose-600 tabular-nums">
                  {money.toLocaleString()} บาท
                </span>
              </div>
            </div>
          </div>

          {/* Row 4: Slip / File Attachment */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              แนบไฟล์สลิปการโอนเงิน ธนาคารกรุงไทย · บัญชีนายอดิศร ชุมคช 908 0 33691 2{' '}
              <span className="text-rose-500">*</span>
            </label>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,application/pdf"
              onChange={handleFileChange}
              className="hidden"
              id="slip-file-input"
            />

            {!fileData ? (
              <label
                htmlFor="slip-file-input"
                className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-sky-300 bg-sky-50/40 px-6 py-7 text-center cursor-pointer transition-colors hover:bg-sky-50/80 hover:border-sky-400"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white border border-sky-100 text-sky-600">
                  <Upload className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-700">
                    คลิกเพื่อเลือกไฟล์สลิปการโอนเงิน ธนาคารกรุงไทย · บัญชีนายอดิศร ชุมคช 908 0 33691 2
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    รองรับไฟล์รูปภาพ (JPG, PNG, WEBP) หรือ PDF ขนาดไม่เกิน 10 MB
                  </p>
                </div>
              </label>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-sky-200 bg-sky-50/40 p-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  {mimeType.startsWith('image/') ? (
                    <img
                      src={fileData}
                      alt="ตัวอย่างสลิปที่แนบ"
                      className="h-16 w-16 rounded-lg object-cover border border-slate-200 shrink-0"
                    />
                  ) : (
                    <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-white border border-slate-200 text-rose-500 shrink-0">
                      <FileText className="h-7 w-7" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-800 truncate">{fileName}</p>
                    <p className="text-xs text-slate-500 mt-0.5">พร้อมอัปโหลดเมื่อกดบันทึก</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <label
                    htmlFor="slip-file-input"
                    className="cursor-pointer rounded-lg border border-sky-200 bg-white px-3 py-2 text-xs font-semibold text-sky-700 hover:bg-sky-50 transition-colors"
                  >
                    เปลี่ยนไฟล์
                  </label>
                  <button
                    type="button"
                    onClick={clearSelectedFile}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>ลบ</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Hidden status notice & Primary Submit */}
          <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-slate-100">
            <p className="text-xs text-slate-500">
              บันทึกข้อมูลเข้าตาราง <span className="font-mono text-slate-700">tblshirt</span> · สถานะเริ่มต้น{' '}
              <span className="font-semibold text-slate-700">&ldquo;จอง&rdquo;</span>
            </p>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-600 to-rose-500 px-7 py-3 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 whitespace-nowrap min-h-[44px]"
            >
              <span>บันทึกการจอง</span>
            </button>
          </div>
        </form>
      </section>

      {/* Searchable tblshirt History */}
      <section className="rounded-2xl border border-rose-200/80 bg-white p-6 sm:p-8 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-bold text-slate-900">ประวัติการบันทึกการจอง</h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              แสดง {filteredHistory.length.toLocaleString()} รายการ · รวม {totalHistoryShirts.toLocaleString()} ตัว
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="ค้นหารหัส ชื่อ-นามสกุล ไซส์ หรือจำนวน..."
                aria-label="ค้นหาประวัติการบันทึกจาก tblshirt"
                className="w-full sm:w-72 min-h-[40px] rounded-xl border border-sky-200/80 bg-sky-50/30 pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-200"
              />
            </div>

            <button
              type="button"
              onClick={loadHistory}
              disabled={historyLoading}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-sky-200 bg-white px-4 py-2 text-xs font-semibold text-sky-700 hover:bg-sky-50 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${historyLoading ? 'animate-spin' : ''}`} />
              <span>รีเฟรช</span>
            </button>
          </div>
        </div>

        {historyError ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-6 text-center space-y-2">
            <p className="text-sm font-medium text-rose-700">{historyError}</p>
            <button
              type="button"
              onClick={loadHistory}
              className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
            >
              ลองโหลดใหม่
            </button>
          </div>
        ) : historyLoading && history.length === 0 ? (
          <div className="space-y-2.5 py-4">
            <div className="h-10 rounded-xl bg-sky-50/70 animate-pulse" />
            <div className="h-10 rounded-xl bg-rose-50/50 animate-pulse" />
            <div className="h-10 rounded-xl bg-sky-50/70 animate-pulse" />
          </div>
        ) : filteredHistory.length === 0 ? (
          <div className="rounded-xl border border-dashed border-sky-200 bg-sky-50/30 py-10 px-4 text-center">
            <p className="text-sm font-medium text-slate-600">
              {historySearch.trim()
                ? 'ไม่พบรายการที่ตรงกับคำค้นหา'
                : 'ยังไม่มีประวัติการบันทึกใน tblshirt'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-sky-100">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="bg-gradient-to-r from-sky-50 to-rose-50/70 border-b border-sky-100 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3 whitespace-nowrap">idshirt</th>
                  <th className="px-4 py-3 whitespace-nowrap">fullname</th>
                  <th className="px-4 py-3 whitespace-nowrap">size</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">numshirt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredHistory.map((item) => (
                  <tr key={item.idshirt} className="hover:bg-sky-50/40 transition-colors">
                    <td className="px-4 py-3 font-mono font-semibold text-sky-700 whitespace-nowrap tabular-nums">
                      {item.idshirt}
                    </td>
                    <td className="px-4 py-3 text-slate-900 font-medium">{item.fullname}</td>
                    <td className="px-4 py-3 text-slate-700 whitespace-nowrap">{item.size}</td>
                    <td className="px-4 py-3 text-right font-semibold text-rose-600 whitespace-nowrap tabular-nums">
                      {item.numshirt.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
