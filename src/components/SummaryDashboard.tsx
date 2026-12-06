import { ChangeEvent, FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import Swal from 'sweetalert2';
import {
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Lock,
  Pencil,
  RefreshCw,
  Search,
  Unlock,
  X,
} from 'lucide-react';
import type {
  AppConfigResponse,
  PersonOption,
  SexOption,
  ShirtBooking,
  StatusOption,
} from '../types';
import { SearchableDeptSelect } from './SearchableDeptSelect';
import {
  fetchSummaryBookings,
  UnauthorizedSummaryError,
  updateShirtBooking,
  verifySummaryPassword,
} from '../services/shirtApi';

interface SummaryDashboardProps {
  config: AppConfigResponse;
  unlockedPassword: string | null;
  onUnlock: (password: string) => void;
  onLock: () => void;
}

export function SummaryDashboard({
  config,
  unlockedPassword,
  onUnlock,
  onLock,
}: SummaryDashboardProps) {
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);

  const [bookings, setBookings] = useState<ShirtBooking[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | StatusOption>('ALL');
  const [personFilter, setPersonFilter] = useState<'ALL' | PersonOption>('ALL');

  const [editingRow, setEditingRow] = useState<ShirtBooking | null>(null);
  const [editFullname, setEditFullname] = useState('');
  const [editSex, setEditSex] = useState<SexOption>('ชาย');
  const [editMobile, setEditMobile] = useState('');
  const [editPerson, setEditPerson] = useState<PersonOption>('บุคลากรโรงพยาบาล');
  const [editDept, setEditDept] = useState('');
  const [editEct, setEditEct] = useState('');
  const [editSize, setEditSize] = useState('M');
  const [editNumshirt, setEditNumshirt] = useState(1);
  const [editStatus, setEditStatus] = useState<StatusOption>('จอง');
  const [editNotedate, setEditNotedate] = useState('');
  const [editFileData, setEditFileData] = useState('');
  const [editFileName, setEditFileName] = useState('');
  const [editMimeType, setEditMimeType] = useState('');

  const fetchBookings = useCallback(
    async (pwd: string) => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const list = await fetchSummaryBookings(pwd);
        setBookings(list);
      } catch (err) {
        if (err instanceof UnauthorizedSummaryError) {
          onLock();
          return;
        }
        setLoadError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการโหลดข้อมูล');
      } finally {
        setIsLoading(false);
      }
    },
    [onLock]
  );

  useEffect(() => {
    if (unlockedPassword) {
      fetchBookings(unlockedPassword);
    }
  }, [unlockedPassword, fetchBookings]);

  const handleUnlockSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!passwordInput.trim() || isVerifying) return;
    setIsVerifying(true);
    try {
      const ok = await verifySummaryPassword(passwordInput);
      if (!ok) {
        await Swal.fire({
          icon: 'error',
          title: 'รหัสผ่านไม่ถูกต้อง',
          text: 'กรุณาตรวจสอบรหัสผ่านสำหรับเข้าดูเมนูสรุปการจอง',
          confirmButtonText: 'ลองอีกครั้ง',
        });
        return;
      }
      onUnlock(passwordInput.trim());
      setPasswordInput('');
    } catch {
      await Swal.fire({
        icon: 'error',
        title: 'ไม่สามารถตรวจสอบรหัสผ่านได้',
        text: 'กรุณาลองใหม่อีกครั้ง',
      });
    } finally {
      setIsVerifying(false);
    }
  };

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookings.filter((row) => {
      if (statusFilter !== 'ALL' && row.status !== statusFilter) return false;
      if (personFilter !== 'ALL' && row.person !== personFilter) return false;
      if (!q) return true;
      return (
        row.idshirt.toLowerCase().includes(q) ||
        row.fullname.toLowerCase().includes(q) ||
        row.mobile.toLowerCase().includes(q) ||
        row.dept.toLowerCase().includes(q) ||
        (row.ect || '').toLowerCase().includes(q) ||
        row.size.toLowerCase().includes(q) ||
        row.status.toLowerCase().includes(q) ||
        row.notedate.toLowerCase().includes(q)
      );
    });
  }, [bookings, searchQuery, statusFilter, personFilter]);

  const metrics = useMemo(() => {
    const totalOrders = filteredBookings.length;
    const totalShirts = filteredBookings.reduce((sum, item) => sum + item.numshirt, 0);
    const totalMoney = filteredBookings.reduce((sum, item) => sum + item.money, 0);
    const readyCount = filteredBookings.filter((item) => item.status === 'รอรับเสื้อ').length;
    const bookedCount = filteredBookings.filter((item) => item.status === 'จอง').length;

    const bySize = config.sizes.map((s) => {
      const matching = filteredBookings.filter((item) => item.size === s.size);
      const count = matching.reduce((sum, item) => sum + item.numshirt, 0);
      const amount = matching.reduce((sum, item) => sum + item.money, 0);
      return { size: s.size, count, amount };
    });

    return { totalOrders, totalShirts, totalMoney, readyCount, bookedCount, bySize };
  }, [filteredBookings, config.sizes]);

  const openEditModal = (row: ShirtBooking) => {
    setEditingRow(row);
    setEditFullname(row.fullname);
    setEditSex(row.sex);
    setEditMobile(row.mobile);
    setEditPerson(row.person);
    setEditDept(row.person === 'บุคลากรโรงพยาบาล' && row.dept !== '-' ? row.dept : '');
    setEditEct(row.person === 'บุคคลภายนอก' && row.ect && row.ect !== '-' ? row.ect : '');
    setEditSize(row.size);
    setEditNumshirt(row.numshirt);
    setEditStatus(row.status);
    setEditNotedate(row.notedate);
    setEditFileData('');
    setEditFileName('');
    setEditMimeType('');
  };

  const handleEditFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      Swal.fire({
        icon: 'warning',
        title: 'ไฟล์มีขนาดใหญ่เกิน 10 MB',
        confirmButtonText: 'ตกลง',
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setEditFileData(typeof reader.result === 'string' ? reader.result : '');
      setEditFileName(file.name);
      setEditMimeType(file.type);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingRow || !unlockedPassword) return;

    if (!editFullname.trim() || !editMobile.trim()) {
      await Swal.fire({
        icon: 'warning',
        title: 'กรุณากรอกชื่อ-นามสกุล และเบอร์ติดต่อให้ครบถ้วน',
      });
      return;
    }
    if (editPerson === 'บุคลากรโรงพยาบาล' && !editDept.trim()) {
      await Swal.fire({
        icon: 'warning',
        title: 'กรุณาเลือกหน่วยงาน',
      });
      return;
    }

    Swal.fire({
      title: 'กำลังอัปเดตข้อมูล...',
      text: `กำลังบันทึกรายการ ${editingRow.idshirt}`,
      allowOutsideClick: false,
      didOpen: () => Swal.showLoading(),
    });

    try {
      const updated = await updateShirtBooking(unlockedPassword, editingRow.idshirt, {
        fullname: editFullname.trim(),
        sex: editSex,
        mobile: editMobile.trim(),
        person: editPerson,
        dept: editPerson === 'บุคลากรโรงพยาบาล' ? editDept : '-',
        ect: editPerson === 'บุคคลภายนอก' ? editEct.trim() || '-' : '-',
        size: editSize,
        numshirt: editNumshirt,
        status: editStatus,
        notedate: editNotedate.trim(),
        existingFile: editingRow.file,
        ...(editFileData
          ? { fileData: editFileData, fileName: editFileName, mimeType: editMimeType }
          : {}),
      });

      setBookings((prev) => prev.map((item) => (item.idshirt === updated.idshirt ? updated : item)));
      setEditingRow(null);
      await fetchBookings(unlockedPassword);

      await Swal.fire({
        icon: 'success',
        title: 'แก้ไขข้อมูลเรียบร้อยแล้ว',
        text: `อัปเดตรายการ ${updated.idshirt} (${updated.fullname}) สำเร็จ`,
        confirmButtonText: 'ตกลง',
      });
    } catch (err) {
      await Swal.fire({
        icon: 'error',
        title: 'แก้ไขข้อมูลไม่สำเร็จ',
        text: err instanceof Error ? err.message : 'เกิดข้อผิดพลาด',
      });
    }
  };

  const handleDownloadCsv = () => {
    if (filteredBookings.length === 0) return;
    const headers = [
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
      'ect',
    ];
    const escapeCsv = (val: string | number) => {
      const str = String(val ?? '');
      return `"${str.replace(/"/g, '""')}"`;
    };
    const rows = filteredBookings.map((r) =>
      [
        r.idshirt,
        r.fullname,
        r.sex,
        r.mobile,
        r.person,
        r.dept,
        r.size,
        r.numshirt,
        r.money,
        r.status,
        r.notedate,
        r.file,
        r.ect || '-',
      ]
        .map(escapeCsv)
        .join(',')
    );
    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `tblshirt_summary_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!unlockedPassword) {
    return (
      <section className="mx-auto max-w-md py-10">
        <div className="rounded-2xl border border-sky-200/80 bg-white p-6 sm:p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-100 to-rose-100 text-sky-700 mb-4">
            <Lock className="h-6 w-6" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">เมนูสรุปการจอง</h2>
          <p className="mt-1.5 text-sm text-slate-500">
            กรุณากรอกรหัสผ่านเพื่อเข้าดูยอดรวม ค้นหา และแก้ไขข้อมูลจากตาราง{' '}
            <span className="font-mono text-slate-700">tblshirt</span>
          </p>

          <form onSubmit={handleUnlockSubmit} className="mt-6 space-y-4 text-left">
            <div>
              <label htmlFor="summary-password" className="block text-sm font-semibold text-slate-700 mb-1.5">
                รหัสผ่านผู้ดูแล
              </label>
              <div className="relative">
                <input
                  id="summary-password"
                  type={showPassword ? 'text' : 'password'}
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="กรอกรหัสผ่าน..."
                  autoFocus
                  className="w-full min-h-[44px] rounded-xl border border-sky-200/80 bg-white pl-3.5 pr-11 py-2.5 text-sm text-slate-900 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-200"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isVerifying}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-600 to-rose-500 px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-60"
            >
              <Unlock className="h-4 w-4" />
              <span>{isVerifying ? 'กำลังตรวจสอบ...' : 'เข้าสู่หน้าสรุปการจอง'}</span>
            </button>
          </form>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">สรุปรายการจองเสื้ออัตลักษณ์พัทลุง</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            ข้อมูลจากตาราง <span className="font-mono text-slate-700">tblshirt</span> · ค้นหาและแก้ไขสถานะการจองได้ทันที
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => unlockedPassword && fetchBookings(unlockedPassword)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-sky-50 transition-colors whitespace-nowrap min-h-[40px]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>รีเฟรช</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            disabled={filteredBookings.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-white px-3.5 py-2 text-xs font-semibold text-sky-700 hover:bg-sky-50 disabled:opacity-50 transition-colors whitespace-nowrap min-h-[40px]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>ส่งออก CSV</span>
          </button>
          <button
            type="button"
            onClick={onLock}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition-colors whitespace-nowrap min-h-[40px]"
          >
            <Lock className="h-3.5 w-3.5" />
            <span>ล็อกสิทธิ์ผู้ดูแล</span>
          </button>
        </div>
      </div>

      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-sky-200/80 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">รายการจอง (ตามตัวกรอง)</p>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {metrics.totalOrders.toLocaleString()} <span className="text-sm font-medium text-slate-500">รายการ</span>
          </p>
        </div>

        <div className="rounded-2xl border border-sky-200/80 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">จำนวนเสื้อรวม</p>
          <p className="mt-2 text-2xl font-bold text-sky-700 tabular-nums">
            {metrics.totalShirts.toLocaleString()} <span className="text-sm font-medium text-slate-500">ตัว</span>
          </p>
        </div>

        <div className="rounded-2xl border border-rose-200/80 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">ยอดเงินรวมทั้งหมด</p>
          <p className="mt-2 text-2xl font-bold text-rose-600 tabular-nums">
            {metrics.totalMoney.toLocaleString()} <span className="text-sm font-medium text-slate-500">บาท</span>
          </p>
        </div>

        <div className="rounded-2xl border border-sky-200/80 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">สถานะการดำเนินการ</p>
          <div className="mt-2 flex items-baseline gap-3 text-sm tabular-nums">
            <span className="font-bold text-slate-900">จอง {metrics.bookedCount}</span>
            <span className="text-slate-300">/</span>
            <span className="font-bold text-emerald-700">รอรับเสื้อ {metrics.readyCount}</span>
          </div>
        </div>
      </section>

      {/* Breakdown by Size */}
      <section className="rounded-2xl border border-sky-200/80 bg-white p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold text-slate-800">สรุปจำนวนเสื้อแยกตามไซส์</h2>
          <span className="text-xs text-slate-500 tabular-nums">ราคาตัวละ {config.pricePerShirt} บาท</span>
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2.5">
          {metrics.bySize.map((item) => (
            <div
              key={item.size}
              className="rounded-xl border border-slate-100 bg-gradient-to-b from-sky-50/40 to-rose-50/30 px-3 py-2.5 text-center"
            >
              <div className="text-xs font-bold text-slate-700">{item.size}</div>
              <div className="mt-1 text-base font-bold text-sky-700 tabular-nums">{item.count}</div>
              <div className="text-[11px] text-slate-500 tabular-nums">{item.amount.toLocaleString()} ฿</div>
            </div>
          ))}
        </div>
      </section>

      {/* Search & Filters + Table */}
      <section className="rounded-2xl border border-sky-200/80 bg-white overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหา รหัส sh-, ชื่อ-นามสกุล, เบอร์โทร, หน่วยงาน..."
              className="w-full min-h-[42px] rounded-xl border border-sky-200/80 bg-sky-50/30 pl-10 pr-9 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-200"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="ล้างคำค้นหา"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-sky-50/70 border border-sky-100">
              {(['ALL', 'จอง', 'รอรับเสื้อ'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    statusFilter === st
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st === 'ALL' ? 'ทุกสถานะ' : st}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-rose-50/70 border border-rose-100">
              {(['ALL', 'บุคลากรโรงพยาบาล', 'บุคคลภายนอก'] as const).map((pt) => (
                <button
                  key={pt}
                  type="button"
                  onClick={() => setPersonFilter(pt)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    personFilter === pt
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {pt === 'ALL' ? 'ทุกประเภท' : pt}
                </button>
              ))}
            </div>
          </div>
        </div>

        {loadError ? (
          <div className="p-8 text-center text-sm text-rose-600">{loadError}</div>
        ) : isLoading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-10 rounded-lg bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : filteredBookings.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-semibold text-slate-700">
              {bookings.length === 0
                ? 'ยังไม่มีรายการจองในตาราง tblshirt'
                : 'ไม่พบรายการที่ตรงกับเงื่อนไขการค้นหา'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {bookings.length === 0
                ? 'เมื่อมีการบันทึกการจองจากหน้าเมนูจองเสื้อ ข้อมูลจะแสดงที่นี่'
                : 'ลองเปลี่ยนคำค้นหาหรือตัวกรองสถานะ'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-sky-50/50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 whitespace-nowrap">รหัส</th>
                  <th className="py-3 px-4 whitespace-nowrap">ชื่อ-นามสกุล</th>
                  <th className="py-3 px-3 whitespace-nowrap">เพศ</th>
                  <th className="py-3 px-4 whitespace-nowrap">เบอร์ติดต่อ</th>
                  <th className="py-3 px-4 whitespace-nowrap">ประเภท / หน่วยงาน</th>
                  <th className="py-3 px-3 whitespace-nowrap">ไซส์</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">จำนวน</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">เป็นเงิน</th>
                  <th className="py-3 px-4 whitespace-nowrap">สถานะ</th>
                  <th className="py-3 px-3 whitespace-nowrap">วันที่</th>
                  <th className="py-3 px-3 whitespace-nowrap">สลิป</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredBookings.map((row) => (
                  <tr key={row.idshirt} className="hover:bg-rose-50/30 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-sky-700 whitespace-nowrap tabular-nums">
                      {row.idshirt}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                      {row.fullname}
                    </td>
                    <td className="py-3 px-3 text-slate-600 whitespace-nowrap">{row.sex}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap tabular-nums">
                      {row.mobile}
                    </td>
                    <td className="py-3 px-4 text-slate-700 max-w-[240px]">
                      <div className="text-xs font-medium text-slate-800 truncate">{row.person}</div>
                      {row.person === 'บุคลากรโรงพยาบาล' && row.dept && row.dept !== '-' && (
                        <div className="text-xs text-slate-500 truncate">{row.dept}</div>
                      )}
                      {row.person === 'บุคคลภายนอก' && row.ect && row.ect !== '-' && (
                        <div className="text-xs text-slate-500 truncate">{row.ect}</div>
                      )}
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-800 whitespace-nowrap">{row.size}</td>
                    <td className="py-3 px-3 text-right font-semibold text-slate-800 tabular-nums whitespace-nowrap">
                      {row.numshirt}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-rose-600 tabular-nums whitespace-nowrap">
                      {row.money.toLocaleString()} ฿
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                          row.status === 'รอรับเสื้อ' ? 'text-emerald-700' : 'text-sky-700'
                        }`}
                      >
                        {row.status === 'รอรับเสื้อ' ? (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        ) : (
                          <Clock className="h-3.5 w-3.5 shrink-0" />
                        )}
                        <span>{row.status}</span>
                      </span>
                    </td>
                    <td className="py-3 px-3 font-mono text-xs text-slate-500 whitespace-nowrap tabular-nums">
                      {row.notedate}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      {row.file ? (
                        <a
                          href={row.file}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:underline"
                        >
                          <span>ดูไฟล์</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <span className="text-xs text-slate-400">-</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditModal(row)}
                        className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-100 transition-colors"
                      >
                        <Pencil className="h-3 w-3" />
                        <span>แก้ไข</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Edit Modal */}
      {editingRow && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[2px] p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-modal-title"
        >
          <div className="w-full max-w-2xl rounded-2xl border border-sky-200 bg-white p-6 shadow-xl my-8">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <h3 id="edit-modal-title" className="text-lg font-bold text-slate-900">
                  แก้ไขข้อมูลการจอง <span className="font-mono text-sky-700">{editingRow.idshirt}</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  อัปเดตข้อมูลหรือเปลี่ยนสถานะการจองในตาราง tblshirt
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingRow(null)}
                aria-label="ปิดหน้าต่างแก้ไข"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ชื่อ-นามสกุล</label>
                  <input
                    type="text"
                    required
                    value={editFullname}
                    onChange={(e) => setEditFullname(e.target.value)}
                    className="w-full min-h-[40px] rounded-xl border border-sky-200 px-3 py-2 text-sm text-slate-900 focus:border-sky-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">เบอร์ติดต่อ</label>
                  <input
                    type="tel"
                    required
                    value={editMobile}
                    onChange={(e) => setEditMobile(e.target.value)}
                    className="w-full min-h-[40px] rounded-xl border border-sky-200 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-sky-400 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">เพศ</label>
                  <select
                    value={editSex}
                    onChange={(e) => setEditSex(e.target.value as SexOption)}
                    className="w-full min-h-[40px] rounded-xl border border-sky-200 px-3 py-2 text-sm text-slate-900 focus:border-sky-400 focus:outline-none"
                  >
                    <option value="ชาย">ชาย</option>
                    <option value="หญิง">หญิง</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">สถานะ</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as StatusOption)}
                    className="w-full min-h-[40px] rounded-xl border border-sky-200 px-3 py-2 text-sm font-semibold text-slate-900 focus:border-sky-400 focus:outline-none"
                  >
                    <option value="จอง">จอง</option>
                    <option value="รอรับเสื้อ">รอรับเสื้อ</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ประเภท</label>
                  <select
                    value={editPerson}
                    onChange={(e) => {
                      const val = e.target.value as PersonOption;
                      setEditPerson(val);
                      if (val === 'บุคคลภายนอก') {
                        setEditDept('');
                      } else {
                        setEditEct('');
                      }
                    }}
                    className="w-full min-h-[40px] rounded-xl border border-sky-200 px-3 py-2 text-sm text-slate-900 focus:border-sky-400 focus:outline-none"
                  >
                    <option value="บุคลากรโรงพยาบาล">บุคลากรโรงพยาบาล</option>
                    <option value="บุคคลภายนอก">บุคคลภายนอก</option>
                  </select>
                </div>

                {editPerson === 'บุคลากรโรงพยาบาล' ? (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">หน่วยงาน</label>
                    <SearchableDeptSelect
                      depts={config.depts}
                      value={editDept}
                      onChange={setEditDept}
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">ระบุชื่อหน่วยงาน</label>
                    <input
                      type="text"
                      value={editEct}
                      onChange={(e) => setEditEct(e.target.value)}
                      placeholder="ระบุชื่อหน่วยงาน หรือสังกัด (ถ้ามี)"
                      className="w-full min-h-[40px] rounded-xl border border-sky-200 px-3 py-2 text-sm text-slate-900 focus:border-sky-400 focus:outline-none"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ไซส์เสื้อ</label>
                  <select
                    value={editSize}
                    onChange={(e) => setEditSize(e.target.value)}
                    className="w-full min-h-[40px] rounded-xl border border-sky-200 px-3 py-2 text-sm text-slate-900 focus:border-sky-400 focus:outline-none"
                  >
                    {config.sizes.map((item) => (
                      <option key={item.size} value={item.size}>
                        {item.size} {item.chest ? `(${item.chest})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">จำนวน</label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={editNumshirt}
                    onChange={(e) => {
                      const v = Number.parseInt(e.target.value, 10);
                      setEditNumshirt(Number.isNaN(v) || v < 1 ? 1 : v);
                    }}
                    className="w-full min-h-[40px] rounded-xl border border-sky-200 px-3 py-2 text-sm font-semibold tabular-nums text-slate-900 focus:border-sky-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">เป็นเงิน (อัตโนมัติ)</label>
                  <div className="min-h-[40px] flex items-center rounded-xl border border-rose-200 bg-rose-50/60 px-3 py-2 text-sm font-bold text-rose-600 tabular-nums">
                    {(editNumshirt * config.pricePerShirt).toLocaleString()} บาท
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">วันที่บันทึก (dd/mm/yyyy)</label>
                  <input
                    type="text"
                    value={editNotedate}
                    onChange={(e) => setEditNotedate(e.target.value)}
                    className="w-full min-h-[40px] rounded-xl border border-sky-200 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-sky-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">เปลี่ยนไฟล์แนบ (ถ้าต้องการ)</label>
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={handleEditFileChange}
                    className="w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-sky-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-sky-700 hover:file:bg-sky-100"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditingRow(null)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-gradient-to-r from-sky-600 to-rose-500 px-5 py-2 text-sm font-semibold text-white hover:opacity-95 transition-opacity"
                >
                  บันทึกการแก้ไข
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
