import { AlertTriangle, Power, X } from 'lucide-react';
import { CompletionAction } from '../types/monitor';
import { getCompletionActionLabel } from '../utils/monitorLogic';

interface ShutdownOverlayProps {
  open: boolean;
  secondsLeft: number;
  totalGraceSeconds: number;
  action: CompletionAction;
  executed: boolean;
  onCancel: () => void;
  onConfirmNow: () => void;
}

export function ShutdownOverlay({
  open,
  secondsLeft,
  totalGraceSeconds,
  action,
  executed,
  onCancel,
  onConfirmNow,
}: ShutdownOverlayProps) {
  if (!open) return null;

  const actionLabel = getCompletionActionLabel(action);
  const progress =
    totalGraceSeconds > 0
      ? Math.max(0, Math.min(100, (secondsLeft / totalGraceSeconds) * 100))
      : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shutdown-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-800 bg-[#131A26] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-lg border ${
                executed
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-400'
              }`}
            >
              {executed ? <Power className="h-5 w-5" /> : <AlertTriangle className="h-5 w-5" />}
            </div>
            <div>
              <h2 id="shutdown-dialog-title" className="font-display text-lg font-semibold text-slate-50">
                {executed ? `${actionLabel} Uygulandı` : 'İndirmeler Tamamlandı'}
              </h2>
              <p className="text-sm text-slate-400">
                {executed
                  ? 'Seçili sistem güç eylemi başarıyla tetiklendi.'
                  : `${actionLabel} işlemi için güvenli geri sayım başladı.`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            aria-label="Kapatma penceresini kapat"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-blue-500"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {!executed ? (
          <div className="mt-6">
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-slate-400">Kalan süre</span>
              <span className="font-mono text-3xl font-bold text-slate-50 tabular-nums">
                {secondsLeft} sn
              </span>
            </div>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-amber-500 transition-[width] duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-400">
              İndirme işlemi tamamlandı ve masaüstü bildirimi gönderildi. İptal etmezseniz sistem
              otomatik olarak <strong className="text-slate-200">{actionLabel.toLowerCase()}</strong> moduna
              geçecektir.
            </p>
          </div>
        ) : (
          <div className="mt-6 rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-4 text-sm text-emerald-200">
            Tarayıcı güvenlik kısıtlamaları nedeniyle işletim sistemi kapatma komutu doğrudan web
            sayfasından çalıştırılamaz. Gerçek sistem kapatması için EXE İndir sekmesinden
            Slepeer.exe masaüstü uygulamasını kullanın.
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
          {!executed && (
            <button
              type="button"
              onClick={onConfirmNow}
              className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-700 whitespace-nowrap"
            >
              Şimdi Uygula
            </button>
          )}
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 whitespace-nowrap"
          >
            {executed ? 'Kontrol Paneline Dön' : 'Kapatmayı İptal Et'}
          </button>
        </div>
      </div>
    </div>
  );
}
