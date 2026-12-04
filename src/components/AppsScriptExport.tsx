import { FormEvent, useState } from 'react';
import Swal from 'sweetalert2';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  FileCode2,
  FolderOpen,
  Link2,
  Lock,
  Table2,
  Unlock,
} from 'lucide-react';
import {
  CODE_GS_TEMPLATE,
  GAS_WEB_APP_URL,
  INDEX_HTML_TEMPLATE,
} from '../data/appsScriptTemplates';
import type { AppConfigResponse } from '../types';

interface AppsScriptExportProps {
  config: AppConfigResponse;
  unlockedPassword: string | null;
  onUnlock: (password: string) => void;
  onLock: () => void;
}

export function AppsScriptExport({
  config,
  unlockedPassword,
  onUnlock,
  onLock,
}: AppsScriptExportProps) {
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);

  const [activeFile, setActiveFile] = useState<'code' | 'html'>('code');
  const [copiedTarget, setCopiedTarget] = useState<'code' | 'html' | null>(null);

  const currentCode = activeFile === 'code' ? CODE_GS_TEMPLATE : INDEX_HTML_TEMPLATE;

  const handleUnlockSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!passwordInput.trim() || isVerifying) return;
    setIsVerifying(true);
    try {
      const res = await fetch('/api/auth/summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      if (!res.ok) {
        await Swal.fire({
          icon: 'error',
          title: 'รหัสผ่านไม่ถูกต้อง',
          text: 'กรุณาตรวจสอบรหัสผ่านสำหรับเข้าดูเมนูโค้ด Apps Script',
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

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(currentCode);
      setCopiedTarget(activeFile);
      setTimeout(() => setCopiedTarget(null), 2000);
      await Swal.fire({
        toast: true,
        position: 'top-end',
        icon: 'success',
        title: `คัดลอกไฟล์ ${activeFile === 'code' ? 'Code.gs' : 'Index.html'} เรียบร้อย`,
        showConfirmButton: false,
        timer: 2000,
      });
    } catch {
      await Swal.fire({
        icon: 'error',
        title: 'คัดลอกอัตโนมัติไม่สำเร็จ',
        text: 'กรุณาคลิกในกล่องโค้ดแล้วกด Ctrl+A / Ctrl+C',
      });
    }
  };

  if (!unlockedPassword) {
    return (
      <section className="mx-auto max-w-md py-10">
        <div className="rounded-2xl border border-sky-200/80 bg-white p-6 sm:p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-100 to-rose-100 text-sky-700 mb-4">
            <Lock className="h-6 w-6" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">เมนูโค้ด Apps Script</h2>
          <p className="mt-1.5 text-sm text-slate-500">
            กรุณากรอกรหัสผ่านผู้ดูแลเพื่อเข้าดูและคัดลอกโค้ดเชื่อมต่อ Google Apps Script
          </p>

          <form onSubmit={handleUnlockSubmit} className="mt-6 space-y-4 text-left">
            <div>
              <label htmlFor="script-password" className="block text-sm font-semibold text-slate-700 mb-1.5">
                รหัสผ่านผู้ดูแล
              </label>
              <div className="relative">
                <input
                  id="script-password"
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
              <span>{isVerifying ? 'กำลังตรวจสอบ...' : 'เข้าสู่หน้าโค้ด Apps Script'}</span>
            </button>
          </form>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & ID Reference */}
      <section className="rounded-2xl border border-sky-200/80 bg-white p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">โค้ด Google Apps Script พร้อมใช้งาน</h1>
            <p className="mt-1 text-sm text-slate-600">
              นำโค้ด <span className="font-mono font-semibold text-sky-700">Code.gs</span> ชุดนี้ไปวางแทนที่ในโปรเจกต์ Apps Script และเผยแพร่ (Deploy) เป็นเวอร์ชันใหม่ เพื่อให้ฟอร์มบนเว็บนี้ส่งข้อมูลตรงถึง Google Sheets และ Google Drive ได้สมบูรณ์
            </p>
          </div>
          <button
            type="button"
            onClick={onLock}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
          >
            <Lock className="h-3.5 w-3.5" />
            <span>ล็อกสิทธิ์ผู้ดูแล</span>
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-xl border border-sky-100 bg-sky-50/50 p-4 flex items-start gap-3">
            <Link2 className="h-5 w-5 text-sky-600 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-500">
                Web App URL ({config.sourceMode === 'gas' ? 'รับส่ง JSON แล้ว' : 'รออัปเดต Code.gs'})
              </p>
              <p className="mt-0.5 font-mono text-[11px] font-semibold text-slate-800 break-all">
                {config.gasUrl || GAS_WEB_APP_URL}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-sky-100 bg-sky-50/50 p-4 flex items-start gap-3">
            <Table2 className="h-5 w-5 text-sky-600 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-500">Google Sheets ID (tblshirt, tbldept, tblsize)</p>
              <p className="mt-0.5 font-mono text-xs font-semibold text-slate-800 break-all">
                1oCVHt7v9Rk4v7c3k_FnQxQ6cSolJQYYRQZz4e6SugKo
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-rose-100 bg-rose-50/50 p-4 flex items-start gap-3">
            <FolderOpen className="h-5 w-5 text-rose-500 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-500">Google Drive Folder ID (เก็บไฟล์สลิป)</p>
              <p className="mt-0.5 font-mono text-xs font-semibold text-slate-800 break-all">
                184_y35yNlHhlaj410PLtNpQSO_dRnNv2
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Code Viewer */}
      <section className="rounded-2xl border border-sky-200/80 bg-white overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 bg-sky-50/40 px-4 py-3">
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-white border border-sky-100 w-fit">
            <button
              type="button"
              onClick={() => setActiveFile('code')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                activeFile === 'code'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileCode2 className="h-3.5 w-3.5" />
              <span>Code.gs</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveFile('html')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                activeFile === 'html'
                  ? 'bg-rose-500 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileCode2 className="h-3.5 w-3.5" />
              <span>Index.html</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-sky-200 bg-white px-4 py-2 text-xs font-semibold text-sky-800 hover:bg-sky-50 transition-colors min-h-[38px]"
          >
            {copiedTarget === activeFile ? (
              <>
                <Check className="h-4 w-4 text-emerald-600" />
                <span>คัดลอกแล้ว</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                <span>คัดลอก {activeFile === 'code' ? 'Code.gs' : 'Index.html'}</span>
              </>
            )}
          </button>
        </div>

        <pre className="p-4 sm:p-6 overflow-x-auto max-h-[540px] bg-slate-900 text-sky-100 text-xs font-mono leading-relaxed">
          <code>{currentCode}</code>
        </pre>
      </section>
    </div>
  );
}
