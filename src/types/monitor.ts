export type AppCategory = 'game-launcher' | 'browser' | 'download-manager' | 'custom';

export interface SupportedApp {
  id: string;
  name: string;
  processName: string;
  category: AppCategory;
  description: string;
  enabled: boolean;
  isCustom?: boolean;
  detectionMethod: string;
}

export type DownloadStatus = 'downloading' | 'paused' | 'completed';

export interface DownloadItem {
  id: string;
  appId: string;
  title: string;
  totalGB: number;
  downloadedGB: number;
  speedMBps: number;
  status: DownloadStatus;
}

export type CompletionAction = 'shutdown' | 'sleep' | 'hibernate' | 'notify-only';

export type RgbZoneId = 'fans' | 'ram' | 'gpu' | 'peripherals';

export interface RgbZoneState {
  id: RgbZoneId;
  label: string;
  vendor: string;
  enabled: boolean;
}

export interface PowerHardwareSettings {
  ecoModeEnabled: boolean;
  cpuThrottlePercent: number; // e.g., 50-100
  suspendBackgroundApps: boolean;
  rgbOffEnabled: boolean;
  rgbZones: RgbZoneState[];
  screenOffEnabled: boolean;
  screenOffDelaySeconds: number;
}

export interface NotificationSettings {
  browserNotification: boolean;
  soundChime: boolean;
  preShutdownAlert: boolean;
  gracePeriodSeconds: number;
  completionAction: CompletionAction;
}

export interface ActivityNotification {
  id: string;
  timestamp: string;
  title: string;
  message: string;
  kind: 'info' | 'success' | 'warning';
}

export type WatchState = 'idle' | 'watching' | 'grace-countdown' | 'action-executed';

export type NavTab = 'overview' | 'apps' | 'hardware' | 'agent';
