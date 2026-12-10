import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, X } from 'lucide-react';
import { AgentExportView } from './components/AgentExportView';
import { AppsView } from './components/AppsView';
import { Header } from './components/Header';
import { OverviewView } from './components/OverviewView';
import { PowerHardwareView } from './components/PowerHardwareView';
import { ScreenOffOverlay } from './components/ScreenOffOverlay';
import { ShutdownOverlay } from './components/ShutdownOverlay';
import {
  DEFAULT_DOWNLOADS,
  DEFAULT_NOTIFICATION_SETTINGS,
  DEFAULT_POWER_SETTINGS,
  DEFAULT_SUPPORTED_APPS,
  INITIAL_NOTIFICATIONS,
} from './data/defaultData';
import type {
  ActivityNotification,
  DownloadItem,
  NavTab,
  NotificationSettings,
  PowerHardwareSettings,
  RgbZoneId,
  SupportedApp,
  WatchState,
} from './types/monitor';
import {
  advanceDownloadsTick,
  calculateQueueSummary,
  formatDuration,
  getCompletionActionLabel,
} from './utils/monitorLogic';
import {
  playCompletionChime,
  requestBrowserNotificationPermission,
  sendDesktopNotification,
} from './utils/soundAndNotify';

const STORAGE_KEYS = {
  apps: 'slepeer_apps_v1',
  power: 'slepeer_power_v1',
  notifications: 'slepeer_notif_settings_v1',
};

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [apps, setApps] = useState<SupportedApp[]>(() =>
    loadStored(STORAGE_KEYS.apps, DEFAULT_SUPPORTED_APPS)
  );
  const [downloads, setDownloads] = useState<DownloadItem[]>(DEFAULT_DOWNLOADS);
  const [powerSettings, setPowerSettings] = useState<PowerHardwareSettings>(() =>
    loadStored(STORAGE_KEYS.power, DEFAULT_POWER_SETTINGS)
  );
  const [notificationSettings, setNotificationSettings] = useState<NotificationSettings>(() =>
    loadStored(STORAGE_KEYS.notifications, DEFAULT_NOTIFICATION_SETTINGS)
  );
  const [notifications, setNotifications] =
    useState<ActivityNotification[]>(INITIAL_NOTIFICATIONS);

  const [watchState, setWatchState] = useState<WatchState>('watching');
  const [graceSecondsLeft, setGraceSecondsLeft] = useState<number>(
    DEFAULT_NOTIFICATION_SETTINGS.gracePeriodSeconds
  );
  const [screenOffPreview, setScreenOffPreview] = useState(false);
  const [toastBanner, setToastBanner] = useState<{ title: string; message: string } | null>(null);

  const toastTimerRef = useRef<number | null>(null);

  // Persist user preferences in localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.apps, JSON.stringify(apps));
    } catch {
      // Ignore storage quota errors
    }
  }, [apps]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.power, JSON.stringify(powerSettings));
    } catch {
      // Ignore storage quota errors
    }
  }, [powerSettings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.notifications, JSON.stringify(notificationSettings));
    } catch {
      // Ignore storage quota errors
    }
  }, [notificationSettings]);

  const pushNotification = useCallback(
    (title: string, message: string, kind: ActivityNotification['kind'] = 'info', withAlert = false) => {
      const now = new Date();
      const timestamp = now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
      setNotifications((prev) => [
        { id: `notif-${Date.now()}-${Math.random()}`, timestamp, title, message, kind },
        ...prev.slice(0, 19),
      ]);

      setToastBanner({ title, message });
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => setToastBanner(null), 6000);

      if (withAlert) {
        if (notificationSettings.soundChime) {
          playCompletionChime();
        }
        if (notificationSettings.browserNotification) {
          sendDesktopNotification(title, message);
        }
      }
    },
    [notificationSettings.browserNotification, notificationSettings.soundChime]
  );

  // Main 1-second download watcher loop
  useEffect(() => {
    if (watchState !== 'watching') return;

    const interval = window.setInterval(() => {
      const enabledSet = new Set(apps.filter((a) => a.enabled).map((a) => a.id));
      setDownloads((prev) => {
        const { nextDownloads, newlyCompleted } = advanceDownloadsTick(
          prev,
          enabledSet,
          1
        );

        for (const item of newlyCompleted) {
          pushNotification(
            'İndirme Tamamlandı',
            `${item.title} (%100) başarıyla indirildi.`,
            'success',
            true
          );
        }

        const nextSummary = calculateQueueSummary(nextDownloads, enabledSet);
        if (nextSummary.allCompleted) {
          const actionLabel = getCompletionActionLabel(notificationSettings.completionAction);
          pushNotification(
            'Tüm Kuyruk Tamamlandı',
            `${actionLabel} işlemi için ${notificationSettings.gracePeriodSeconds} saniyelik geri sayım başladı.`,
            'warning',
            true
          );
          setGraceSecondsLeft(notificationSettings.gracePeriodSeconds);
          setWatchState('grace-countdown');
        }

        return nextDownloads;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [
    apps,
    notificationSettings.completionAction,
    notificationSettings.gracePeriodSeconds,
    pushNotification,
    watchState,
  ]);

  // Grace period countdown before shutdown/sleep
  useEffect(() => {
    if (watchState !== 'grace-countdown') return;

    const timer = window.setInterval(() => {
      setGraceSecondsLeft((prev) => {
        if (prev <= 1) {
          setWatchState('action-executed');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [watchState]);

  const handleToggleWatch = async () => {
    if (watchState === 'watching' || watchState === 'grace-countdown') {
      setWatchState('idle');
      pushNotification('İzleme durduruldu', 'Otomatik kapatma izlemesi kullanıcı tarafından duraklatıldı.');
      return;
    }

    if (notificationSettings.browserNotification) {
      await requestBrowserNotificationPermission();
    }

    const enabledSet = new Set(apps.filter((a) => a.enabled).map((a) => a.id));
    const summary = calculateQueueSummary(downloads, enabledSet);
    if (summary.allCompleted) {
      setDownloads(DEFAULT_DOWNLOADS);
    }

    setWatchState('watching');
    pushNotification(
      'İzleme başlatıldı',
      `${enabledSet.size} uygulama ve aktif indirme kuyruğu izleniyor.`,
      'info'
    );
  };

  const handleCancelShutdown = () => {
    setWatchState('idle');
    pushNotification('Kapatma iptal edildi', 'Sistem açık kalmaya devam edecek.', 'info');
  };

  const handleConfirmShutdownNow = () => {
    setGraceSecondsLeft(0);
    setWatchState('action-executed');
  };

  const handleToggleDownloadStatus = (id: string) => {
    setDownloads((prev) =>
      prev.map((item) => {
        if (item.id !== id || item.status === 'completed') return item;
        return {
          ...item,
          status: item.status === 'downloading' ? 'paused' : 'downloading',
        };
      })
    );
  };

  const handleRemoveDownload = (id: string) => {
    setDownloads((prev) => prev.filter((item) => item.id !== id));
  };

  const handleAddDownload = (item: Omit<DownloadItem, 'id' | 'downloadedGB' | 'status'>) => {
    setDownloads((prev) => [
      {
        ...item,
        id: `dl-${Date.now()}`,
        downloadedGB: 0,
        status: 'downloading',
      },
      ...prev,
    ]);
    pushNotification('Kuyruğa eklendi', `${item.title} (${item.totalGB} GB) izlenmeye başlandı.`);
  };

  const handleToggleApp = (id: string) => {
    setApps((prev) =>
      prev.map((app) => (app.id === id ? { ...app, enabled: !app.enabled } : app))
    );
  };

  const handleAddCustomApp = (newApp: Omit<SupportedApp, 'id' | 'enabled' | 'isCustom'>) => {
    setApps((prev) => [
      {
        ...newApp,
        id: `custom-${Date.now()}`,
        enabled: true,
        isCustom: true,
      },
      ...prev,
    ]);
    pushNotification('Özel uygulama eklendi', `${newApp.name} (${newApp.processName}) listeye alındı.`);
  };

  const handleDeleteCustomApp = (id: string) => {
    setApps((prev) => prev.filter((app) => app.id !== id));
  };

  const handleUpdatePowerSettings = (patch: Partial<PowerHardwareSettings>) => {
    setPowerSettings((prev) => ({ ...prev, ...patch }));
  };

  const handleToggleRgbZone = (zoneId: RgbZoneId) => {
    setPowerSettings((prev) => ({
      ...prev,
      rgbZones: prev.rgbZones.map((zone) =>
        zone.id === zoneId ? { ...zone, enabled: !zone.enabled } : zone
      ),
    }));
  };

  const handleUpdateNotificationSettings = (patch: Partial<NotificationSettings>) => {
    setNotificationSettings((prev) => ({ ...prev, ...patch }));
  };

  const handleTestNotification = async () => {
    await requestBrowserNotificationPermission();
    pushNotification(
      'Test Bildirimi',
      'İndirme tamamlandığında masaüstü bildirimi ve sesli uyarı bu şekilde gönderilir.',
      'success',
      true
    );
  };

  const enabledAppIds = new Set(apps.filter((a) => a.enabled).map((a) => a.id));
  const summary = calculateQueueSummary(downloads, enabledAppIds);

  return (
    <div id="top" className="min-h-screen bg-[#0B0F17] text-slate-100 flex flex-col">
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        watchState={watchState}
        onToggleWatch={handleToggleWatch}
      />

      {/* In-app Notification Toast */}
      {toastBanner && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-40 flex max-w-sm items-start gap-3 rounded-xl border border-slate-700 bg-[#131A26] p-4 shadow-xl"
        >
          <Bell className="mt-0.5 h-4 w-4 text-blue-400 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-50">{toastBanner.title}</p>
            <p className="mt-0.5 text-xs text-slate-300">{toastBanner.message}</p>
          </div>
          <button
            type="button"
            onClick={() => setToastBanner(null)}
            aria-label="Bildirimi kapat"
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">
        {activeTab === 'overview' && (
          <OverviewView
            apps={apps}
            downloads={downloads}
            powerSettings={powerSettings}
            notificationSettings={notificationSettings}
            notifications={notifications}
            watchState={watchState}
            onToggleDownloadStatus={handleToggleDownloadStatus}
            onRemoveDownload={handleRemoveDownload}
            onAddDownload={handleAddDownload}
            onUpdatePowerSettings={handleUpdatePowerSettings}
            onUpdateNotificationSettings={handleUpdateNotificationSettings}
            onTestNotification={handleTestNotification}
            onTriggerScreenOffPreview={() => setScreenOffPreview(true)}
            onNavigateTab={setActiveTab}
          />
        )}

        {activeTab === 'apps' && (
          <AppsView
            apps={apps}
            onToggleApp={handleToggleApp}
            onAddCustomApp={handleAddCustomApp}
            onDeleteCustomApp={handleDeleteCustomApp}
          />
        )}

        {activeTab === 'hardware' && (
          <PowerHardwareView
            settings={powerSettings}
            onUpdate={handleUpdatePowerSettings}
            onToggleRgbZone={handleToggleRgbZone}
            onTriggerScreenOffPreview={() => setScreenOffPreview(true)}
          />
        )}

        {activeTab === 'agent' && (
          <AgentExportView
            apps={apps}
            power={powerSettings}
            notifications={notificationSettings}
          />
        )}
      </main>

      <footer className="border-t border-slate-800/70 py-5">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-6 text-xs text-slate-500 sm:flex-row">
          <span>Slepeer · İndirme Sonrası Otomatik Güç Yönetimi</span>
          <button
            type="button"
            onClick={() => setActiveTab('agent')}
            className="text-slate-400 hover:text-slate-200"
          >
            Windows için otomatik algılamalı .exe uygulamasını indir
          </button>
        </div>
      </footer>

      <ShutdownOverlay
        open={watchState === 'grace-countdown' || watchState === 'action-executed'}
        secondsLeft={graceSecondsLeft}
        totalGraceSeconds={notificationSettings.gracePeriodSeconds}
        action={notificationSettings.completionAction}
        executed={watchState === 'action-executed'}
        onCancel={handleCancelShutdown}
        onConfirmNow={handleConfirmShutdownNow}
      />

      <ScreenOffOverlay
        active={screenOffPreview}
        remainingText={formatDuration(summary.maxRemainingSeconds)}
        onWake={() => setScreenOffPreview(false)}
      />
    </div>
  );
}
