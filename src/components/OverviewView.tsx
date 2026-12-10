import { useState } from 'react';
import {
  Bell,
  CheckCircle2,
  Cpu,
  Download,
  LightbulbOff,
  MonitorOff,
  Pause,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  ActivityNotification,
  CompletionAction,
  DownloadItem,
  NotificationSettings,
  PowerHardwareSettings,
  SupportedApp,
  WatchState,
} from '../types/monitor';
import {
  calculatePowerSavings,
  calculateQueueSummary,
  calculateRemainingSeconds,
  formatDuration,
  formatTurkishEta,
  getCompletionActionLabel,
} from '../utils/monitorLogic';

interface OverviewViewProps {
  apps: SupportedApp[];
  downloads: DownloadItem[];
  powerSettings: PowerHardwareSettings;
  notificationSettings: NotificationSettings;
  notifications: ActivityNotification[];
  watchState: WatchState;
  onToggleDownloadStatus: (id: string) => void;
  onRemoveDownload: (id: string) => void;
  onAddDownload: (item: Omit<DownloadItem, 'id' | 'downloadedGB' | 'status'>) => void;
  onUpdatePowerSettings: (patch: Partial<PowerHardwareSettings>) => void;
  onUpdateNotificationSettings: (patch: Partial<NotificationSettings>) => void;
  onTestNotification: () => void;
  onTriggerScreenOffPreview: () => void;
  onNavigateTab: (tab: 'apps' | 'hardware' | 'agent') => void;
}

export function OverviewView({
  apps,
  downloads,
  powerSettings,
  notificationSettings,
  notifications,
  watchState,
  onToggleDownloadStatus,
  onRemoveDownload,
  onAddDownload,
  onUpdatePowerSettings,
  onUpdateNotificationSettings,
  onTestNotification,
  onTriggerScreenOffPreview,
  onNavigateTab,
}: OverviewViewProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newAppId, setNewAppId] = useState('steam');
  const [newSizeGB, setNewSizeGB] = useState('24');
  const [newSpeedMBps, setNewSpeedMBps] = useState('45');
  const [formError, setFormError] = useState('');

  const enabledApps = apps.filter((a) => a.enabled);
  const enabledAppIds = new Set(enabledApps.map((a) => a.id));
  const summary = calculateQueueSummary(downloads, enabledAppIds);
  const powerSavings = calculatePowerSavings(powerSettings);

  const isWatching = watchState === 'watching' || watchState === 'grace-countdown';
  const trackedDownloads = downloads.filter((d) => enabledAppIds.has(d.appId));

  const getAppName = (appId: string) => apps.find((a) => a.id === appId)?.name ?? appId;

  const estimatedCompletionTime = (() => {
    if (!Number.isFinite(summary.maxRemainingSeconds) || summary.maxRemainingSeconds <= 0) {
      return summary.allCompleted ? 'Tamamlandı' : 'Bekleniyor';
    }
    const target = new Date(Date.now() + summary.maxRemainingSeconds * 1000);
    return target.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  })();

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTitle.trim();
    const parsedSize = Number(newSizeGB);
    const parsedSpeed = Number(newSpeedMBps);

    if (!trimmed) {
      setFormError('Lütfen bir indirme adı girin.');
      return;
    }
    if (!Number.isFinite(parsedSize) || parsedSize <= 0 || parsedSize > 1000) {
      setFormError('Boyut 0 ile 1000 GB arasında olmalıdır.');
      return;
    }
    if (!Number.isFinite(parsedSpeed) || parsedSpeed <= 0 || parsedSpeed > 2000) {
      setFormError('İndirme hızı 0 ile 2000 MB/s arasında olmalıdır.');
      return;
    }

    onAddDownload({
      appId: newAppId,
      title: trimmed,
      totalGB: parsedSize,
      speedMBps: parsedSpeed,
    });
    setNewTitle('');
    setFormError('');
    setShowAddForm(false);
  };

  return (
    <div className="space-y-8">
      {/* Focal Hero: Remaining Time & Active Watch Status */}
      <section
        aria-label="Kalan süre ve nöbet özeti"
        className="rounded-xl border border-slate-800 bg-[#131A26] p-6 md:p-8"
      >
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-400">
              <span>{isWatching ? 'İzleme aktif' : 'Beklemede'}</span>
              <span aria-hidden="true">·</span>
              <span>{enabledApps.length} uygulama izleniyor</span>
              <span aria-hidden="true">·</span>
              <span>Bitiş eylemi: {getCompletionActionLabel(notificationSettings.completionAction)}</span>
            </div>

            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-50 md:text-3xl text-balance">
              {summary.allCompleted
                ? 'Tüm izlenen indirmeler tamamlandı'
                : 'Tahmini kapanışa kalan süre'}
            </h1>

            <div className="flex flex-wrap items-baseline gap-4 pt-1">
              <span
                data-testid="remaining-countdown"
                className="font-mono text-4xl font-bold tracking-tight text-slate-50 tabular-nums md:text-5xl"
              >
                {formatDuration(summary.maxRemainingSeconds)}
              </span>
              <span className="text-sm text-slate-400 tabular-nums">
                {formatTurkishEta(summary.maxRemainingSeconds)}
                {estimatedCompletionTime !== 'Tamamlandı' && estimatedCompletionTime !== 'Bekleniyor'
                  ? ` · Saat ${estimatedCompletionTime} civarı`
                  : ''}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigateTab('agent')}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800/80 px-4 py-2 text-sm font-medium text-slate-100 transition-colors hover:bg-slate-700 whitespace-nowrap shrink-0"
            >
              <Download className="h-4 w-4" />
              Slepeer.exe İndir
            </button>
          </div>
        </div>

        {/* Overall Progress Bar */}
        <div className="mt-6 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400 tabular-nums">
            <span>
              Genel ilerleme: {summary.downloadedGB.toFixed(1)} / {summary.totalGB.toFixed(1)} GB
            </span>
            <span>%{summary.overallProgressPercent.toFixed(1)}</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[#0B0F17]">
            <div
              className={`h-full transition-[width] duration-300 ${
                summary.allCompleted ? 'bg-emerald-500' : 'bg-blue-500'
              }`}
              style={{ width: `${summary.overallProgressPercent}%` }}
            />
          </div>
        </div>

        {/* 4-column Key Metrics Strip */}
        <div className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-800/80 pt-6 md:grid-cols-4">
          <div>
            <p className="text-xs text-slate-400">Toplam İndirme Hızı</p>
            <p className="mt-1 font-mono text-xl font-semibold text-slate-50 tabular-nums">
              {summary.combinedSpeedMBps.toFixed(1)} MB/s
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Aktif İndirme Sayısı</p>
            <p className="mt-1 font-mono text-xl font-semibold text-slate-50 tabular-nums">
              {summary.activeDownloadsCount} / {summary.totalEnabledItems}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Kalan Veri Miktarı</p>
            <p className="mt-1 font-mono text-xl font-semibold text-slate-50 tabular-nums">
              {summary.remainingGB.toFixed(1)} GB
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Tahmini Güç Tasarrufu</p>
            <p className="mt-1 font-mono text-xl font-semibold text-emerald-400 tabular-nums">
              -{powerSavings.estimatedWattsSaved} W
            </p>
          </div>
        </div>
      </section>

      {/* Main 2-column grid: Active Downloads (left) + Quick Controls & Notifications (right) */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left 7 cols: Download Queue */}
        <section aria-label="İzlenen indirme kuyruğu" className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-50">
                Aktif İndirmeler
              </h2>
              <p className="text-xs text-slate-400">
                Steam, Epic Games, Chrome ve diğer seçili uygulamaların anlık durumu
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-slate-700 whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                İndirme Ekle
              </button>
            </div>
          </div>

          {showAddForm && (
            <form
              onSubmit={handleAddSubmit}
              className="rounded-xl border border-slate-800 bg-[#131A26] p-4 space-y-4"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="dl-title" className="block text-xs font-medium text-slate-300">
                    Dosya veya Oyun Adı
                  </label>
                  <input
                    id="dl-title"
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Örn: Red Dead Redemption 2"
                    className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="dl-app" className="block text-xs font-medium text-slate-300">
                    Uygulama
                  </label>
                  <select
                    id="dl-app"
                    value={newAppId}
                    onChange={(e) => setNewAppId(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-3 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
                  >
                    {enabledApps.map((app) => (
                      <option key={app.id} value={app.id}>
                        {app.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="dl-size" className="block text-xs font-medium text-slate-300">
                    Toplam Boyut (GB)
                  </label>
                  <input
                    id="dl-size"
                    type="number"
                    min="0.5"
                    step="0.5"
                    value={newSizeGB}
                    onChange={(e) => setNewSizeGB(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-3 py-2 font-mono text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="dl-speed" className="block text-xs font-medium text-slate-300">
                    İndirme Hızı (MB/s)
                  </label>
                  <input
                    id="dl-speed"
                    type="number"
                    min="1"
                    step="1"
                    value={newSpeedMBps}
                    onChange={(e) => setNewSpeedMBps(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-3 py-2 font-mono text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              {formError && <p className="text-xs text-rose-400">{formError}</p>}

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddForm(false);
                    setFormError('');
                  }}
                  className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-400 hover:text-slate-200"
                >
                  Vazgeç
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
                >
                  Kuyruğa Ekle
                </button>
              </div>
            </form>
          )}

          {trackedDownloads.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#131A26] p-8 text-center">
              <Download className="mx-auto h-8 w-8 text-slate-500" />
              <h3 className="mt-3 font-display text-base font-semibold text-slate-200">
                İzlenen aktif indirme bulunmuyor
              </h3>
              <p className="mt-1 text-sm text-slate-400">
                Uygulamalar sekmesinden izlenen istemcileri etkinleştirebilir veya yeni bir test
                indirmesi ekleyebilirsiniz.
              </p>
              <div className="mt-4 flex justify-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigateTab('apps')}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
                >
                  Uygulamaları Yönet
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddForm(true)}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
                >
                  İndirme Ekle
                </button>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-slate-800/80 overflow-hidden rounded-xl border border-slate-800 bg-[#131A26]">
              {trackedDownloads.map((item) => {
                const percent = Math.min(100, Math.round((item.downloadedGB / item.totalGB) * 100));
                const etaSeconds =
                  item.status === 'completed'
                    ? 0
                    : item.status === 'paused'
                    ? Infinity
                    : calculateRemainingSeconds(item.totalGB, item.downloadedGB, item.speedMBps);

                return (
                  <div key={item.id} className="p-4 transition-colors hover:bg-slate-800/30">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-xs text-slate-400">
                          <span className="font-medium text-slate-300">{getAppName(item.appId)}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              item.status === 'completed'
                                ? 'text-emerald-400'
                                : item.status === 'paused'
                                ? 'text-amber-400'
                                : 'text-blue-400'
                            }
                          >
                            {item.status === 'completed'
                              ? 'Tamamlandı'
                              : item.status === 'paused'
                              ? 'Duraklatıldı'
                              : 'İndiriliyor'}
                          </span>
                        </div>
                        <h3 className="mt-1 truncate font-display text-sm font-semibold text-slate-100">
                          {item.title}
                        </h3>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {item.status !== 'completed' && (
                          <button
                            type="button"
                            onClick={() => onToggleDownloadStatus(item.id)}
                            aria-label={
                              item.status === 'downloading'
                                ? `${item.title} indirmesini duraklat`
                                : `${item.title} indirmesini devam ettir`
                            }
                            className="rounded-lg border border-slate-800 bg-[#0B0F17] p-2 text-slate-300 hover:border-slate-700 hover:text-white"
                          >
                            {item.status === 'downloading' ? (
                              <Pause className="h-3.5 w-3.5" />
                            ) : (
                              <Play className="h-3.5 w-3.5" />
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onRemoveDownload(item.id)}
                          aria-label={`${item.title} indirmesini kaldır`}
                          className="rounded-lg border border-slate-800 bg-[#0B0F17] p-2 text-slate-400 hover:border-rose-500/40 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#0B0F17]">
                      <div
                        className={`h-full transition-[width] duration-300 ${
                          item.status === 'completed'
                            ? 'bg-emerald-500'
                            : item.status === 'paused'
                            ? 'bg-amber-500'
                            : 'bg-blue-500'
                        }`}
                        style={{ width: `${percent}%` }}
                      />
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 tabular-nums">
                      <span>
                        {item.downloadedGB.toFixed(1)} / {item.totalGB.toFixed(1)} GB (%{percent})
                      </span>
                      <div className="flex items-center gap-3">
                        <span>
                          {item.status === 'downloading' ? `${item.speedMBps.toFixed(1)} MB/s` : '0.0 MB/s'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-slate-200">
                          {item.status === 'completed' ? (
                            <span className="inline-flex items-center gap-1 text-emerald-400">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Bitti
                            </span>
                          ) : (
                            formatDuration(etaSeconds)
                          )}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right 5 cols: Quick Hardware Actions + Completion Settings + Notification History */}
        <aside className="lg:col-span-5 space-y-6">
          {/* Quick Hardware & Power Toggles */}
          <section className="rounded-xl border border-slate-800 bg-[#131A26] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-slate-50">
                Güç ve Ortam Kontrolleri
              </h2>
              <button
                type="button"
                onClick={() => onNavigateTab('hardware')}
                className="text-xs font-medium text-blue-400 hover:text-blue-300"
              >
                Detaylı Ayarlar
              </button>
            </div>

            <div className="divide-y divide-slate-800/80">
              <div className="flex items-center justify-between gap-4 py-3 first:pt-0">
                <div className="flex items-start gap-3">
                  <Cpu className="mt-0.5 h-4 w-4 text-slate-400 shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-slate-100">Kaynakları Azalt (Eco Modu)</p>
                    <p className="text-xs text-slate-400">
                      İşlemci gücü %{powerSettings.cpuThrottlePercent} ile sınırlandırılır
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={powerSettings.ecoModeEnabled}
                  aria-label="Kaynakları azalt eco modunu aç veya kapat"
                  onClick={() =>
                    onUpdatePowerSettings({ ecoModeEnabled: !powerSettings.ecoModeEnabled })
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors ${
                    powerSettings.ecoModeEnabled
                      ? 'bg-blue-600'
                      : 'bg-slate-800 ring-1 ring-inset ring-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      powerSettings.ecoModeEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between gap-4 py-3">
                <div className="flex items-start gap-3">
                  <LightbulbOff className="mt-0.5 h-4 w-4 text-slate-400 shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-slate-100">RGB Aydınlatmayı Kapat</p>
                    <p className="text-xs text-slate-400">
                      {powerSettings.rgbOffEnabled
                        ? `${powerSavings.rgbZonesTurnedOff} donanım bölgesi kapalı`
                        : 'Aydınlatmalar normal modda'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={powerSettings.rgbOffEnabled}
                  aria-label="RGB aydınlatmayı kapat seçeneğini değiştir"
                  onClick={() =>
                    onUpdatePowerSettings({ rgbOffEnabled: !powerSettings.rgbOffEnabled })
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors ${
                    powerSettings.rgbOffEnabled
                      ? 'bg-blue-600'
                      : 'bg-slate-800 ring-1 ring-inset ring-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      powerSettings.rgbOffEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between gap-4 py-3 last:pb-0">
                <div className="flex items-start gap-3">
                  <MonitorOff className="mt-0.5 h-4 w-4 text-slate-400 shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-slate-100">Ekranı Kapat</p>
                    <p className="text-xs text-slate-400">
                      {powerSettings.screenOffDelaySeconds} sn sonra monitör uyku moduna geçer
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={powerSettings.screenOffEnabled}
                  aria-label="Ekranı kapat seçeneğini değiştir"
                  onClick={() =>
                    onUpdatePowerSettings({ screenOffEnabled: !powerSettings.screenOffEnabled })
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors ${
                    powerSettings.screenOffEnabled
                      ? 'bg-blue-600'
                      : 'bg-slate-800 ring-1 ring-inset ring-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      powerSettings.screenOffEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={onTriggerScreenOffPreview}
              className="w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              Ekranı Şimdi Karart
            </button>
          </section>

          {/* Completion Action & Notification Settings */}
          <section className="rounded-xl border border-slate-800 bg-[#131A26] p-5 space-y-4">
            <h2 className="font-display text-base font-semibold text-slate-50">
              Tamamlanma Eylemi ve Bildirim
            </h2>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="completion-action"
                  className="block text-xs font-medium text-slate-400"
                >
                  Bitiş Eylemi
                </label>
                <select
                  id="completion-action"
                  value={notificationSettings.completionAction}
                  onChange={(e) =>
                    onUpdateNotificationSettings({
                      completionAction: e.target.value as CompletionAction,
                    })
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-3 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
                >
                  <option value="shutdown">Bilgisayarı Kapat</option>
                  <option value="sleep">Uyku Moduna Al</option>
                  <option value="hibernate">Hazırda Beklet</option>
                  <option value="notify-only">Yalnızca Bildirim Gönder</option>
                </select>
              </div>
              <div>
                <label htmlFor="grace-seconds" className="block text-xs font-medium text-slate-400">
                  Güvenli Geri Sayım
                </label>
                <select
                  id="grace-seconds"
                  value={notificationSettings.gracePeriodSeconds}
                  onChange={(e) =>
                    onUpdateNotificationSettings({ gracePeriodSeconds: Number(e.target.value) })
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-3 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
                >
                  <option value={15}>15 saniye</option>
                  <option value={30}>30 saniye</option>
                  <option value={60}>60 saniye</option>
                  <option value={120}>2 dakika</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notificationSettings.browserNotification}
                  onChange={(e) =>
                    onUpdateNotificationSettings({ browserNotification: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-slate-700 bg-[#0B0F17] text-blue-600 focus:ring-blue-500"
                />
                Masaüstü bildirimi ve sesli uyarı
              </label>

              <button
                type="button"
                onClick={onTestNotification}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 whitespace-nowrap shrink-0"
              >
                <Bell className="h-3.5 w-3.5" />
                Bildirimi Test Et
              </button>
            </div>
          </section>

          {/* Notification Log */}
          <section className="rounded-xl border border-slate-800 bg-[#131A26] p-5 space-y-3">
            <h2 className="font-display text-base font-semibold text-slate-50">
              Bildirim Geçmişi
            </h2>

            {notifications.length === 0 ? (
              <p className="text-xs text-slate-400">Henüz bir bildirim kaydı bulunmuyor.</p>
            ) : (
              <ul className="divide-y divide-slate-800/80">
                {notifications.slice(0, 5).map((item) => (
                  <li key={item.id} className="py-2.5 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-xs font-semibold ${
                          item.kind === 'success'
                            ? 'text-emerald-400'
                            : item.kind === 'warning'
                            ? 'text-amber-400'
                            : 'text-slate-200'
                        }`}
                      >
                        {item.title}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {item.timestamp}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-400">{item.message}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
