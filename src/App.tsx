import { useCallback, useEffect, useState } from 'react';
import { BookingForm } from './components/BookingForm';
import { SummaryDashboard } from './components/SummaryDashboard';
import { AppsScriptExport } from './components/AppsScriptExport';
import { LoginGate } from './components/LoginGate';
import { fetchAppConfig } from './services/shirtApi';
import type { AppConfigResponse, ShirtBooking } from './types';

type ActiveTab = 'booking' | 'summary' | 'script';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('booking');
  const [config, setConfig] = useState<AppConfigResponse | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [unlockedPassword, setUnlockedPassword] = useState<string | null>(null);

  const loadConfig = useCallback(async () => {
    try {
      setLoadError(null);
      const data = await fetchAppConfig();
      setConfig(data);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์');
    }
  }, []);

  useEffect(() => {
    if (unlockedPassword) {
      loadConfig();
    }
  }, [unlockedPassword, loadConfig]);

  const handleBookingCreated = (_booking: ShirtBooking, nextId: string) => {
    setConfig((prev) => (prev ? { ...prev, nextId } : prev));
  };

  if (!unlockedPassword) {
    return <LoginGate onLogin={(pwd) => setUnlockedPassword(pwd)} />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-[#F0F9FF] via-[#F9FAFB] to-[#FDF2F8] text-slate-800">
      {/* Three-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-sky-200/70 bg-white/90 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Title */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('booking');
            }}
            className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            จองเสื้ออัตลักษณ์พัทลุง
          </a>

          {/* Zone 2: Clean Typography Navigation Links */}
          <nav className="flex items-center gap-4 sm:gap-6 text-sm font-medium text-slate-600 overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveTab('booking')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                activeTab === 'booking'
                  ? 'border-sky-500 text-sky-700 font-semibold'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              จองเสื้อ
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('summary')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                activeTab === 'summary'
                  ? 'border-rose-500 text-rose-600 font-semibold'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              สรุปการจอง
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('script')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                activeTab === 'script'
                  ? 'border-sky-500 text-sky-700 font-semibold'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              โค้ด Apps Script
            </button>
          </nav>

          {/* Zone 3: 1 Primary CTA */}
          <div className="hidden sm:flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab(activeTab === 'booking' ? 'summary' : 'booking')}
              className="rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700 transition-colors whitespace-nowrap shrink-0"
            >
              {activeTab === 'booking' ? 'ดูสรุปยอดจอง' : 'กลับหน้าจองเสื้อ'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="top" className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 py-8">
        {loadError ? (
          <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center space-y-3">
            <p className="text-sm font-semibold text-rose-600">{loadError}</p>
            <button
              type="button"
              onClick={loadConfig}
              className="rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700"
            >
              โหลดใหม่
            </button>
          </div>
        ) : !config ? (
          <div className="space-y-6">
            <div className="h-56 rounded-2xl bg-white/80 border border-sky-100 animate-pulse" />
            <div className="h-96 rounded-2xl bg-white/80 border border-sky-100 animate-pulse" />
          </div>
        ) : (
          <>
            {activeTab === 'booking' && (
              <BookingForm config={config} onBookingCreated={handleBookingCreated} />
            )}
            {activeTab === 'summary' && (
              <SummaryDashboard
                config={config}
                unlockedPassword={unlockedPassword}
                onUnlock={(pwd) => setUnlockedPassword(pwd)}
                onLock={() => setUnlockedPassword(null)}
              />
            )}
            {activeTab === 'script' && (
              <AppsScriptExport
                config={config}
                unlockedPassword={unlockedPassword}
                onUnlock={(pwd) => setUnlockedPassword(pwd)}
                onLock={() => setUnlockedPassword(null)}
              />
            )}
          </>
        )}
      </main>

      {/* Clean Minimal Footer */}
      <footer className="border-t border-sky-200/60 bg-white/70 py-5 mt-8">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>จองเสื้ออัตลักษณ์พัทลุง · ธนาคารกรุงไทย บัญชีนายอดิศร ชุมคช (908 0 33691 2)</span>
          <div className="flex items-center gap-4">
            <span>ราคาตัวละ 120 บาท</span>
            <button
              type="button"
              onClick={() => setUnlockedPassword(null)}
              className="font-semibold text-rose-600 hover:text-rose-700 hover:underline"
            >
              ออกจากระบบ
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
