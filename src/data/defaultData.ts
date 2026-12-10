import {
  ActivityNotification,
  DownloadItem,
  NotificationSettings,
  PowerHardwareSettings,
  SupportedApp,
} from '../types/monitor';

export const DEFAULT_SUPPORTED_APPS: SupportedApp[] = [
  {
    id: 'steam',
    name: 'Steam',
    processName: 'steam.exe',
    category: 'game-launcher',
    description: 'Oyun indirmeleri, atölye içerikleri ve güncellemeler',
    enabled: true,
    detectionMethod: 'Disk I/O + Ağ Akışı + downloading klasörü',
  },
  {
    id: 'epic',
    name: 'Epic Games Launcher',
    processName: 'EpicGamesLauncher.exe',
    category: 'game-launcher',
    description: 'Unreal ve Epic Store oyun indirmeleri ile doğrulama aşaması',
    enabled: true,
    detectionMethod: 'Ağ Hızı + .egstore geçici önbellek takibi',
  },
  {
    id: 'chrome',
    name: 'Google Chrome',
    processName: 'chrome.exe',
    category: 'browser',
    description: 'Tarayıcı üzerinden indirilen büyük arşiv ve ISO dosyaları',
    enabled: true,
    detectionMethod: '.crdownload uzantılı aktif dosya izleme',
  },
  {
    id: 'battlenet',
    name: 'Battle.net',
    processName: 'Battle.net.exe',
    category: 'game-launcher',
    description: 'Blizzard oyun yamaları ve yüksek boyutlu kurulumlar',
    enabled: true,
    detectionMethod: 'Agent.exe ağ ve disk yazma izleme',
  },
  {
    id: 'riot',
    name: 'Riot Client',
    processName: 'RiotClientServices.exe',
    category: 'game-launcher',
    description: 'Valorant ve League of Legends istemci güncellemeleri',
    enabled: false,
    detectionMethod: 'İstemci ağ etkinliği izleme',
  },
  {
    id: 'ea',
    name: 'EA App',
    processName: 'EADesktop.exe',
    category: 'game-launcher',
    description: 'EA Play ve Electronic Arts oyun indirmeleri',
    enabled: false,
    detectionMethod: 'EABackgroundService ağ akışı',
  },
  {
    id: 'ubisoft',
    name: 'Ubisoft Connect',
    processName: 'upc.exe',
    category: 'game-launcher',
    description: 'Ubisoft oyun kütüphanesi indirme ve dosya doğrulama',
    enabled: false,
    detectionMethod: 'İstemci disk yazma izleme',
  },
  {
    id: 'xbox',
    name: 'Xbox / Microsoft Store',
    processName: 'GamingServices.exe',
    category: 'game-launcher',
    description: 'PC Game Pass indirmeleri ve sistem güncellemeleri',
    enabled: false,
    detectionMethod: 'Delivery Optimization ağ monitörü',
  },
  {
    id: 'qbittorrent',
    name: 'qBittorrent',
    processName: 'qbittorrent.exe',
    category: 'download-manager',
    description: 'Büyük torrent ve açık kaynak imaj indirmeleri',
    enabled: true,
    detectionMethod: '.!qB geçici uzantı + ağ hızı',
  },
  {
    id: 'idm',
    name: 'Internet Download Manager',
    processName: 'IDMan.exe',
    category: 'download-manager',
    description: 'Çok parçalı yüksek hızlı dosya indirmeleri',
    enabled: false,
    detectionMethod: 'Geçici parça birleştirme takibi',
  },
];

export const DEFAULT_DOWNLOADS: DownloadItem[] = [
  {
    id: 'dl-1',
    appId: 'steam',
    title: 'Cyberpunk 2077: Phantom Liberty Güncellemesi',
    totalGB: 68.4,
    downloadedGB: 54.2,
    speedMBps: 42.5,
    status: 'downloading',
  },
  {
    id: 'dl-2',
    appId: 'epic',
    title: 'Alan Wake 2 — Tam Sürüm Kurulumu',
    totalGB: 86.0,
    downloadedGB: 61.8,
    speedMBps: 31.2,
    status: 'downloading',
  },
  {
    id: 'dl-3',
    appId: 'chrome',
    title: 'ubuntu-24.04.1-desktop-amd64.iso',
    totalGB: 5.8,
    downloadedGB: 4.1,
    speedMBps: 18.4,
    status: 'downloading',
  },
];

export const DEFAULT_POWER_SETTINGS: PowerHardwareSettings = {
  ecoModeEnabled: true,
  cpuThrottlePercent: 60,
  suspendBackgroundApps: true,
  rgbOffEnabled: true,
  rgbZones: [
    { id: 'fans', label: 'Kasa ve Radyatör Fanları', vendor: 'OpenRGB / PWM', enabled: false },
    { id: 'ram', label: 'Bellek Modülleri (ARGB)', vendor: 'ASUS Aura / Corsair', enabled: false },
    { id: 'gpu', label: 'Ekran Kartı Aydınlatması', vendor: 'MSI Mystic / OpenRGB', enabled: false },
    { id: 'peripherals', label: 'Klavye ve Fare LED', vendor: 'Razer / Logitech HID', enabled: false },
  ],
  screenOffEnabled: true,
  screenOffDelaySeconds: 30,
};

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  browserNotification: true,
  soundChime: true,
  preShutdownAlert: true,
  gracePeriodSeconds: 30,
  completionAction: 'shutdown',
};

export const INITIAL_NOTIFICATIONS: ActivityNotification[] = [
  {
    id: 'notif-1',
    timestamp: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
    title: 'Slepeer hazır',
    message: 'Steam, Epic Games, Chrome, Battle.net ve qBittorrent izleme listesinde.',
    kind: 'info',
  },
];
