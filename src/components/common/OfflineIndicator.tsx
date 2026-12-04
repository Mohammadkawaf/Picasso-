import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export const OfflineIndicator: React.FC = () => {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:right-4 z-[60] max-w-md mx-auto sm:mx-0 flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[#1A1412] border border-[#C88E2B]/50 text-[#FAF8F5] shadow-2xl text-xs"
    >
      <WifiOff size={16} className="text-[#E0A94F] shrink-0" />
      <span>أنتِ تتصفحين حالياً بدون اتصال بالإنترنت — ستعود الطلبات للعمل فور عودة الشبكة.</span>
    </div>
  );
};
