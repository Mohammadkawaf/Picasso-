import React, { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { useStore } from '../../context/StoreContext';

interface ReservationCountdownProps {
  expiresAtUtc?: string;
  compact?: boolean;
}

function formatRemaining(ms: number): string {
  if (ms <= 0) return '00:00:00';
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds].map((n) => String(n).padStart(2, '0')).join(':');
}

export const ReservationCountdown: React.FC<ReservationCountdownProps> = ({
  expiresAtUtc,
  compact = false,
}) => {
  const { serverClockOffsetMs } = useStore();
  const [nowMs, setNowMs] = useState(() => Date.now() + serverClockOffsetMs);

  useEffect(() => {
    setNowMs(Date.now() + serverClockOffsetMs);
    const timer = window.setInterval(() => {
      setNowMs(Date.now() + serverClockOffsetMs);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [serverClockOffsetMs]);

  if (!expiresAtUtc) return null;

  const expiresMs = new Date(expiresAtUtc).getTime();
  if (Number.isNaN(expiresMs)) return null;

  const remainingMs = Math.max(0, expiresMs - nowMs);
  const isExpired = remainingMs <= 0;

  if (compact) {
    return (
      <span
        dir="ltr"
        className={`inline-flex items-center gap-1.5 text-xs font-bold tabular-nums ${
          isExpired ? 'text-red-400' : 'text-[#D4AF37]'
        }`}
      >
        <Clock className="w-3.5 h-3.5 shrink-0" />
        <span>{isExpired ? 'انتهت المهلة' : formatRemaining(remainingMs)}</span>
      </span>
    );
  }

  return (
    <div
      className={`inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl border ${
        isExpired
          ? 'bg-red-500/10 border-red-500/30 text-red-300'
          : 'bg-[#19191F] border-[#D4AF37]/30 text-[#D4AF37]'
      }`}
    >
      <Clock className="w-4 h-4 shrink-0" />
      <div className="flex items-center gap-2">
        <span className="text-[11px] text-[#B5B0A6]">الوقت المتبقي للحجز:</span>
        <span dir="ltr" className="text-sm font-bold tabular-nums tracking-wider">
          {isExpired ? '00:00:00 (منتهي)' : formatRemaining(remainingMs)}
        </span>
      </div>
    </div>
  );
};
