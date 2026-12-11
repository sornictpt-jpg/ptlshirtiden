import { FormEvent, useState } from 'react';
import Swal from 'sweetalert2';
import { Eye, EyeOff, Lock, Unlock } from 'lucide-react';
import { verifySummaryPassword } from '../services/shirtApi';

interface LoginGateProps {
  onLogin: (password: string) => void;
}

export function LoginGate({ onLogin }: LoginGateProps) {
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!passwordInput.trim() || isVerifying) return;

    setIsVerifying(true);
    try {
      const ok = await verifySummaryPassword(passwordInput);
      if (!ok) {
        await Swal.fire({
          icon: 'error',
          title: 'รหัสผ่านไม่ถูกต้อง',
          text: 'กรุณาตรวจสอบรหัสผ่านสำหรับเข้าสู่ระบบ',
          confirmButtonText: 'ลองอีกครั้ง',
        });
        return;
      }
      onLogin(passwordInput.trim());
      setPasswordInput('');
    } catch {
      await Swal.fire({
        icon: 'error',
        title: 'ไม่สามารถตรวจสอบรหัสผ่านได้',
        text: 'กรุณาลองใหม่อีกครั้ง',
        confirmButtonText: 'ตกลง',
      });
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-[#F0F9FF] via-[#F9FAFB] to-[#FDF2F8] text-slate-800">
      <header className="border-b border-sky-200/70 bg-white/90 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between">
          <span className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            จองเสื้ออัตลักษณ์พัทลุง
          </span>
          <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
            ธนาคารกรุงไทย · 908 0 33691 2
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <section className="w-full max-w-md rounded-2xl border border-sky-200/80 bg-white p-6 sm:p-8 shadow-sm text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-100 to-rose-100 text-sky-700 mb-4">
            <Lock className="h-6 w-6" />
          </div>

          <h1 className="text-xl font-bold text-slate-900">เข้าสู่ระบบ</h1>

          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50/80 px-4 py-3.5">
            <p className="text-base font-bold text-rose-700 leading-snug">
              ปิดการจองเสื้ออัตลักษณ์พัทลุงรอบ2แล้ว
            </p>
          </div>

          <p className="mt-3 text-xs text-slate-500">
            สำหรับผู้ดูแลระบบ กรุณากรอกรหัสผ่านเพื่อเข้าสู่หน้าจัดการและข้อมูลการจอง
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4 text-left">
            <div>
              <label
                htmlFor="login-password"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                รหัสผ่าน
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="กรอกรหัสผ่าน..."
                  autoFocus
                  className="w-full min-h-[44px] rounded-xl border border-sky-200/80 bg-white pl-3.5 pr-11 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-200"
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
              <span>{isVerifying ? 'กำลังตรวจสอบ...' : 'เข้าสู่ระบบ'}</span>
            </button>
          </form>
        </section>
      </main>

      <footer className="border-t border-sky-200/60 bg-white/70 py-5">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 text-center text-xs text-slate-500">
          จองเสื้ออัตลักษณ์พัทลุง · ธนาคารกรุงไทย บัญชีนายอดิศร ชุมคช (908 0 33691 2)
        </div>
      </footer>
    </div>
  );
}
