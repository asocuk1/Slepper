import { Cpu, LightbulbOff, MonitorOff } from 'lucide-react';
import type { PowerHardwareSettings, RgbZoneId } from '../types/monitor';
import { calculatePowerSavings } from '../utils/monitorLogic';

interface PowerHardwareViewProps {
  settings: PowerHardwareSettings;
  onUpdate: (patch: Partial<PowerHardwareSettings>) => void;
  onToggleRgbZone: (zoneId: RgbZoneId) => void;
  onTriggerScreenOffPreview: () => void;
}

export function PowerHardwareView({
  settings,
  onUpdate,
  onToggleRgbZone,
  onTriggerScreenOffPreview,
}: PowerHardwareViewProps) {
  const savings = calculatePowerSavings(settings);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-50">
            Güç Tasarrufu, RGB ve Ekran Kontrolü
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            İndirme sürerken sistem gürültüsünü, enerji tüketimini, kasa ışıklarını ve monitörü
            isteğe bağlı olarak kapatın.
          </p>
        </div>

        <div className="flex items-center gap-6 rounded-xl border border-slate-800 bg-[#131A26] px-5 py-3 tabular-nums">
          <div>
            <p className="text-xs text-slate-400">Tahmini Güç Kazanımı</p>
            <p className="font-mono text-lg font-bold text-emerald-400">
              -{savings.estimatedWattsSaved} Watt
            </p>
          </div>
          <div className="h-8 w-px bg-slate-800" />
          <div>
            <p className="text-xs text-slate-400">Serbest Bırakılan RAM</p>
            <p className="font-mono text-lg font-bold text-slate-100">
              {savings.estimatedRamFreedMB} MB
            </p>
          </div>
        </div>
      </div>

      {/* 1. Resource Reduction (Eco Mode) */}
      <section className="rounded-xl border border-slate-800 bg-[#131A26] p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-[#0B0F17] text-blue-400 shrink-0">
              <Cpu className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-50">
                Bilgisayar Kaynaklarını Azalt (Gece Eco Modu)
              </h2>
              <p className="mt-0.5 text-sm text-slate-400">
                Windows Güç Tasarrufu planını etkinleştirir, işlemci frekans tavanını düşürür ve
                gereksiz arka plan süreçlerinin önceliğini azaltır.
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={settings.ecoModeEnabled}
            aria-label="Kaynakları azalt modunu aç veya kapat"
            onClick={() => onUpdate({ ecoModeEnabled: !settings.ecoModeEnabled })}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors ${
              settings.ecoModeEnabled
                ? 'bg-blue-600'
                : 'bg-slate-800 ring-1 ring-inset ring-slate-700'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                settings.ecoModeEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-6 border-t border-slate-800/80 pt-5 md:grid-cols-2">
          <div>
            <div className="flex items-center justify-between text-sm">
              <label htmlFor="cpu-limit-slider" className="font-medium text-slate-200">
                Maksimum İşlemci Kullanım Limiti
              </label>
              <span className="font-mono font-semibold text-blue-400 tabular-nums">
                %{settings.cpuThrottlePercent}
              </span>
            </div>
            <input
              id="cpu-limit-slider"
              type="range"
              min={40}
              max={100}
              step={5}
              disabled={!settings.ecoModeEnabled}
              value={settings.cpuThrottlePercent}
              onChange={(e) => onUpdate({ cpuThrottlePercent: Number(e.target.value) })}
              className="mt-3 w-full accent-blue-500 disabled:opacity-40"
            />
            <div className="mt-1 flex justify-between text-xs text-slate-500 tabular-nums">
              <span>%40 (Sessiz / Düşük Fan)</span>
              <span>%100 (Tam Güç)</span>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#0B0F17] p-4">
            <div>
              <p className="text-sm font-medium text-slate-100">
                Arka Plan Uygulamalarını Askıya Al
              </p>
              <p className="mt-0.5 text-xs text-slate-400">
                Discord, Spotify, OneDrive gibi uygulamaları düşük önceliğe alır
              </p>
            </div>
            <input
              type="checkbox"
              aria-label="Arka plan uygulamalarını askıya al"
              disabled={!settings.ecoModeEnabled}
              checked={settings.suspendBackgroundApps}
              onChange={(e) => onUpdate({ suspendBackgroundApps: e.target.checked })}
              className="h-4 w-4 rounded border-slate-700 bg-slate-900 text-blue-600 focus:ring-blue-500"
            />
          </div>
        </div>
      </section>

      {/* 2. RGB Off Control */}
      <section className="rounded-xl border border-slate-800 bg-[#131A26] p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-[#0B0F17] text-blue-400 shrink-0">
              <LightbulbOff className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-50">
                RGB Aydınlatmayı Kapat
              </h2>
              <p className="mt-0.5 text-sm text-slate-400">
                OpenRGB CLI ve üretici profilleri aracılığıyla gece indirmelerinde kasa içi ve çevre
                birimi LED aydınlatmalarını kapatır.
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={settings.rgbOffEnabled}
            aria-label="RGB aydınlatma kapatmayı etkinleştir"
            onClick={() => onUpdate({ rgbOffEnabled: !settings.rgbOffEnabled })}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors ${
              settings.rgbOffEnabled
                ? 'bg-blue-600'
                : 'bg-slate-800 ring-1 ring-inset ring-slate-700'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                settings.rgbOffEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 border-t border-slate-800/80 pt-5 sm:grid-cols-2">
          {settings.rgbZones.map((zone) => {
            const isZoneLit = !settings.rgbOffEnabled || zone.enabled;
            return (
              <div
                key={zone.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#0B0F17] px-4 py-3"
              >
                <div>
                  <p className="text-sm font-medium text-slate-100">{zone.label}</p>
                  <p className="text-xs text-slate-400">
                    {zone.vendor} ·{' '}
                    <span className={isZoneLit ? 'text-amber-400' : 'text-emerald-400'}>
                      {isZoneLit ? 'LED Açık' : 'LED Kapalı'}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!settings.rgbOffEnabled}
                  onClick={() => onToggleRgbZone(zone.id)}
                  className="rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  {zone.enabled ? 'Kapat' : 'Açık Bırak'}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Monitor / Screen Off */}
      <section className="rounded-xl border border-slate-800 bg-[#131A26] p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-[#0B0F17] text-blue-400 shrink-0">
              <MonitorOff className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-50">
                Monitör Ekranını Kapat
              </h2>
              <p className="mt-0.5 text-sm text-slate-400">
                Bilgisayar açık kalıp indirmeye devam ederken ekran sinyalini (DPMS / Windows
                WM_SYSCOMMAND) keserek OLED yanmasını ve enerji kaybını önler.
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={settings.screenOffEnabled}
            aria-label="Ekranı kapatmayı etkinleştir"
            onClick={() => onUpdate({ screenOffEnabled: !settings.screenOffEnabled })}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors ${
              settings.screenOffEnabled
                ? 'bg-blue-600'
                : 'bg-slate-800 ring-1 ring-inset ring-slate-700'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                settings.screenOffEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="flex flex-col gap-4 border-t border-slate-800/80 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <label htmlFor="screen-delay" className="text-sm font-medium text-slate-200">
              İzleme başladığında bekleme süresi:
            </label>
            <select
              id="screen-delay"
              disabled={!settings.screenOffEnabled}
              value={settings.screenOffDelaySeconds}
              onChange={(e) => onUpdate({ screenOffDelaySeconds: Number(e.target.value) })}
              className="rounded-lg border border-slate-700 bg-[#0B0F17] px-3 py-1.5 text-sm text-slate-100 disabled:opacity-40 focus:border-blue-500 focus:outline-none"
            >
              <option value={0}>Hemen (0 sn)</option>
              <option value={15}>15 saniye</option>
              <option value={30}>30 saniye</option>
              <option value={60}>1 dakika</option>
              <option value={180}>3 dakika</option>
            </select>
          </div>

          <button
            type="button"
            onClick={onTriggerScreenOffPreview}
            className="rounded-lg bg-slate-800 border border-slate-700 px-4 py-2 text-sm font-medium text-slate-100 hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            Ekranı Şimdi Karart
          </button>
        </div>
      </section>
    </div>
  );
}
