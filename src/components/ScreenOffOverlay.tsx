import { useEffect } from 'react';
import { MonitorOff } from 'lucide-react';

interface ScreenOffOverlayProps {
  active: boolean;
  remainingText: string;
  onWake: () => void;
}

export function ScreenOffOverlay({ active, remainingText, onWake }: ScreenOffOverlayProps) {
  useEffect(() => {
    if (!active) return;

    const handleKey = () => onWake();
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [active, onWake]);

  if (!active) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Ekran uyku modu önizlemesi"
      onClick={onWake}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black px-6 text-center cursor-pointer select-none"
    >
      <MonitorOff className="h-10 w-10 text-slate-700" />
      <p className="mt-4 font-display text-lg font-medium text-slate-500">
        Ekran Karartıldı
      </p>
      <p className="mt-2 font-mono text-sm text-slate-600 tabular-nums">
        İndirme devam ediyor · Tahmini kalan süre: {remainingText}
      </p>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onWake();
        }}
        className="mt-8 rounded-lg border border-slate-800 bg-slate-950 px-5 py-2.5 text-sm font-medium text-slate-400 hover:border-slate-700 hover:text-slate-200 focus-visible:outline-2 focus-visible:outline-blue-500"
      >
        Ekranı Uyandır (Tıklayın veya Bir Tuşa Basın)
      </button>
    </div>
  );
}
