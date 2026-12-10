import {
  CompletionAction,
  DownloadItem,
  NotificationSettings,
  PowerHardwareSettings,
  SupportedApp,
} from '../types/monitor';

export interface QueueSummary {
  activeDownloadsCount: number;
  pausedDownloadsCount: number;
  completedDownloadsCount: number;
  totalEnabledItems: number;
  totalGB: number;
  downloadedGB: number;
  remainingGB: number;
  combinedSpeedMBps: number;
  overallProgressPercent: number;
  maxRemainingSeconds: number;
  allCompleted: boolean;
}

export interface PowerSavingsSummary {
  estimatedWattsSaved: number;
  cpuLimitPercent: number;
  estimatedRamFreedMB: number;
  rgbZonesTurnedOff: number;
  screenOffActive: boolean;
}

/**
 * Calculates remaining seconds for a single download item.
 * 1 GB = 1024 MB.
 */
export function calculateRemainingSeconds(
  totalGB: number,
  downloadedGB: number,
  speedMBps: number
): number {
  const remainingGB = Math.max(0, totalGB - downloadedGB);
  if (remainingGB <= 0) return 0;
  if (speedMBps <= 0) return Infinity;
  const remainingMB = remainingGB * 1024;
  return Math.ceil(remainingMB / speedMBps);
}

/**
 * Formats seconds into HH:MM:SS tabular string, or '--:--:--' when infinite.
 */
export function formatDuration(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) {
    return '--:--:--';
  }
  const rounded = Math.ceil(totalSeconds);
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor((rounded % 3600) / 60);
  const seconds = rounded % 60;

  return [
    String(hours).padStart(2, '0'),
    String(minutes).padStart(2, '0'),
    String(seconds).padStart(2, '0'),
  ].join(':');
}

/**
 * Formats seconds into human-friendly Turkish ETA text.
 */
export function formatTurkishEta(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds)) return 'Hız bekleniyor';
  if (totalSeconds <= 0) return 'Tamamlandı';
  const rounded = Math.ceil(totalSeconds);
  const h = Math.floor(rounded / 3600);
  const m = Math.floor((rounded % 3600) / 60);
  const s = rounded % 60;
  if (h > 0) return `${h} sa ${m} dk`;
  if (m > 0) return `${m} dk ${s} sn`;
  return `${s} saniye`;
}

/**
 * Aggregates queue metrics across downloads belonging to enabled apps.
 * Note: Because downloads run concurrently, the PC shuts down when the LAST
 * active download finishes, so maxRemainingSeconds determines total wait time.
 */
export function calculateQueueSummary(
  downloads: DownloadItem[],
  enabledAppIds: Set<string>
): QueueSummary {
  const tracked = downloads.filter((d) => enabledAppIds.has(d.appId));

  let activeDownloadsCount = 0;
  let pausedDownloadsCount = 0;
  let completedDownloadsCount = 0;
  let totalGB = 0;
  let downloadedGB = 0;
  let combinedSpeedMBps = 0;
  let maxRemainingSeconds = 0;
  let hasInfiniteWait = false;

  for (const item of tracked) {
    totalGB += item.totalGB;
    const clampedDownloaded = Math.min(item.totalGB, Math.max(0, item.downloadedGB));
    downloadedGB += clampedDownloaded;

    if (item.status === 'completed' || clampedDownloaded >= item.totalGB) {
      completedDownloadsCount += 1;
    } else if (item.status === 'paused') {
      pausedDownloadsCount += 1;
      hasInfiniteWait = true;
    } else {
      activeDownloadsCount += 1;
      combinedSpeedMBps += Math.max(0, item.speedMBps);
      const itemEta = calculateRemainingSeconds(item.totalGB, clampedDownloaded, item.speedMBps);
      if (!Number.isFinite(itemEta)) {
        hasInfiniteWait = true;
      } else if (itemEta > maxRemainingSeconds) {
        maxRemainingSeconds = itemEta;
      }
    }
  }

  const remainingGB = Math.max(0, totalGB - downloadedGB);
  const overallProgressPercent =
    totalGB > 0 ? Math.min(100, Math.round((downloadedGB / totalGB) * 1000) / 10) : 0;

  const allCompleted =
    tracked.length > 0 &&
    activeDownloadsCount === 0 &&
    pausedDownloadsCount === 0 &&
    completedDownloadsCount === tracked.length;

  return {
    activeDownloadsCount,
    pausedDownloadsCount,
    completedDownloadsCount,
    totalEnabledItems: tracked.length,
    totalGB: Math.round(totalGB * 10) / 10,
    downloadedGB: Math.round(downloadedGB * 10) / 10,
    remainingGB: Math.round(remainingGB * 10) / 10,
    combinedSpeedMBps: Math.round(combinedSpeedMBps * 10) / 10,
    overallProgressPercent,
    maxRemainingSeconds: hasInfiniteWait ? Infinity : maxRemainingSeconds,
    allCompleted,
  };
}

/**
 * Advances active downloads by `deltaSeconds` * `speedMultiplier`.
 */
export function advanceDownloadsTick(
  downloads: DownloadItem[],
  enabledAppIds: Set<string>,
  deltaSeconds: number,
  speedMultiplier = 1
): { nextDownloads: DownloadItem[]; newlyCompleted: DownloadItem[] } {
  const newlyCompleted: DownloadItem[] = [];

  const nextDownloads = downloads.map((item) => {
    if (!enabledAppIds.has(item.appId) || item.status !== 'downloading') {
      return item;
    }

    const addedGB = ((item.speedMBps * speedMultiplier) / 1024) * deltaSeconds;
    const nextDownloaded = Math.min(item.totalGB, item.downloadedGB + addedGB);
    const isNowComplete = nextDownloaded >= item.totalGB - 0.0001;

    if (isNowComplete) {
      const completedItem: DownloadItem = {
        ...item,
        downloadedGB: item.totalGB,
        status: 'completed',
      };
      newlyCompleted.push(completedItem);
      return completedItem;
    }

    return {
      ...item,
      downloadedGB: nextDownloaded,
    };
  });

  return { nextDownloads, newlyCompleted };
}

/**
 * Calculates hardware & energy savings based on user's optional power toggles.
 */
export function calculatePowerSavings(settings: PowerHardwareSettings): PowerSavingsSummary {
  let estimatedWattsSaved = 0;
  let estimatedRamFreedMB = 0;

  if (settings.ecoModeEnabled) {
    const throttleSavings = Math.round(((100 - settings.cpuThrottlePercent) / 50) * 35);
    estimatedWattsSaved += Math.max(12, throttleSavings);
    estimatedRamFreedMB += 420;
    if (settings.suspendBackgroundApps) {
      estimatedWattsSaved += 14;
      estimatedRamFreedMB += 1180;
    }
  }

  const rgbZonesTurnedOff = settings.rgbOffEnabled
    ? settings.rgbZones.filter((z) => !z.enabled).length
    : 0;

  if (settings.rgbOffEnabled) {
    estimatedWattsSaved += rgbZonesTurnedOff * 3;
  }

  if (settings.screenOffEnabled) {
    estimatedWattsSaved += 38;
  }

  return {
    estimatedWattsSaved,
    cpuLimitPercent: settings.ecoModeEnabled ? settings.cpuThrottlePercent : 100,
    estimatedRamFreedMB,
    rgbZonesTurnedOff,
    screenOffActive: settings.screenOffEnabled,
  };
}

export function getCompletionActionLabel(action: CompletionAction): string {
  switch (action) {
    case 'shutdown':
      return 'Bilgisayarı Kapat';
    case 'sleep':
      return 'Uyku Moduna Al';
    case 'hibernate':
      return 'Hazırda Beklet';
    case 'notify-only':
      return 'Yalnızca Bildirim Gönder';
  }
}

export interface AgentScriptConfig {
  apps: SupportedApp[];
  power: PowerHardwareSettings;
  notifications: NotificationSettings;
  idleThresholdKbps: number;
  idleConfirmSeconds: number;
}

/**
 * Generates a working Windows PowerShell agent script configured with the user's
 * selected apps, power throttling, OpenRGB control, Monitor Off API, Toast Notification,
 * and system shutdown/sleep command.
 */
export function generateWindowsAgentScript(config: AgentScriptConfig): string {
  const enabledApps = config.apps.filter((a) => a.enabled);
  const processList = enabledApps.map((a) => `"${a.processName.replace(/\.exe$/i, '')}"`).join(', ');

  const shutdownCmd = (() => {
    switch (config.notifications.completionAction) {
      case 'shutdown':
        return `shutdown.exe /s /t ${config.notifications.gracePeriodSeconds} /c "Slepeer: Tüm indirmeler tamamlandı. Bilgisayar kapatılıyor."`;
      case 'sleep':
        return `rundll32.exe powrprof.dll,SetSuspendState 0,1,0`;
      case 'hibernate':
        return `shutdown.exe /h`;
      case 'notify-only':
        return `Write-Host "İndirmeler tamamlandı (yalnızca bildirim modu)." -ForegroundColor Green`;
    }
  })();

  const ecoBlock = config.power.ecoModeEnabled
    ? `# 1. Kaynak Azaltma (Güç Tasarrufu & CPU Limiti %${config.power.cpuThrottlePercent})
Write-Host "[Eco] Güç tasarrufu planı uygulanıyor..." -ForegroundColor Cyan
powercfg /setactive a1841308-3541-4fab-bc81-f71556f20b4a
powercfg /setacvalueindex SCHEME_CURRENT SUB_PROCESSOR PROCTHROTTLEMAX ${config.power.cpuThrottlePercent}
powercfg /setactive SCHEME_CURRENT
${
  config.power.suspendBackgroundApps
    ? `# Arka plan tarayıcı/uygulama önceliğini düşür
Get-Process | Where-Object { $_.ProcessName -match "Discord|Spotify|OneDrive|Teams" } | ForEach-Object {
    try { $_.PriorityClass = "Idle" } catch {}
}`
    : ''
}`
    : `# Kaynak azaltma (Eco Modu) devre dışı bırakıldı.`;

  const rgbBlock = config.power.rgbOffEnabled
    ? `# 2. RGB Aydınlatmayı Kapat (OpenRGB CLI varsa otomatik çalıştırılır)
$openRgbPath = "$env:ProgramFiles\\OpenRGB\\OpenRGB.exe"
if (Test-Path $openRgbPath) {
    Write-Host "[RGB] Tüm cihaz LED'leri kapatılıyor..." -ForegroundColor Cyan
    & $openRgbPath --mode off --color 000000 | Out-Null
} else {
    Write-Host "[RGB] OpenRGB bulunamadı (opsiyonel: openrgb.org)." -ForegroundColor DarkGray
}`
    : `# RGB kapatma devre dışı.`;

  const screenBlock = config.power.screenOffEnabled
    ? `# 3. Monitörü Kapat (${config.power.screenOffDelaySeconds} sn sonra)
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class MonitorControl {
    [DllImport("user32.dll")]
    public static extern int SendMessage(int hWnd, int hMsg, int wParam, int lParam);
}
"@
Write-Host "[Ekran] ${config.power.screenOffDelaySeconds} saniye içinde ekran kapatılacak..." -ForegroundColor Cyan
Start-Sleep -Seconds ${config.power.screenOffDelaySeconds}
[MonitorControl]::SendMessage(-1, 0x0112, 0xF170, 2) | Out-Null`
    : `# Ekran kapatma devre dışı.`;

  return `# ============================================================================
# Slepeer — Windows İndirme Tamamlama ve Otomatik Kapatma Ajanı
# Desteklenen Uygulamalar: ${enabledApps.map((a) => a.name).join(', ') || 'Genel Ağ Akışı'}
# Çalıştırmak için: Sağ Tık -> PowerShell ile Çalıştır
# ============================================================================

$ErrorActionPreference = "SilentlyContinue"
$WatchedProcesses = @(${processList})
$IdleThresholdBytesPerSec = ${config.idleThresholdKbps * 1024}
$RequiredIdleSeconds = ${config.idleConfirmSeconds}

function Show-SlepeerToast($Title, $Message) {
    [Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null
    $template = [Windows.UI.Notifications.ToastNotificationManager]::GetTemplateContent([Windows.UI.Notifications.ToastTemplateType]::ToastText02)
    $textNodes = $template.GetElementsByTagName("text")
    $textNodes.Item(0).AppendChild($template.CreateTextNode($Title)) | Out-Null
    $textNodes.Item(1).AppendChild($template.CreateTextNode($Message)) | Out-Null
    $toast = [Windows.UI.Notifications.ToastNotification]::new($template)
    [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier("Slepeer").Show($toast)
}

Write-Host "Slepeer başlatıldı. İzlenen uygulamalar: $($WatchedProcesses -join ', ')" -ForegroundColor Green

${ecoBlock}

${rgbBlock}

${screenBlock}

# 4. Aktif İndirme & Ağ / Disk Trafiği İzleme Döngüsü
$idleCounter = 0
while ($true) {
    $running = Get-Process | Where-Object { $WatchedProcesses -contains $_.ProcessName }
    $netStats = Get-NetAdapterStatistics | Measure-Object -Property ReceivedBytes -Sum
    $bytesBefore = $netStats.Sum
    Start-Sleep -Seconds 2
    $netStatsAfter = Get-NetAdapterStatistics | Measure-Object -Property ReceivedBytes -Sum
    $bytesPerSec = ($netStatsAfter.Sum - $bytesBefore) / 2

    # Chrome .crdownload / qBittorrent .!qB geçici dosya kontrolü
    $downloadsDir = "$env:USERPROFILE\\Downloads"
    $tempFiles = Get-ChildItem -Path $downloadsDir -Include *.crdownload,*.part,*.!qB -Recurse -ErrorAction SilentlyContinue

    $isDownloading = ($bytesPerSec -gt $IdleThresholdBytesPerSec) -or ($tempFiles.Count -gt 0)

    if ($isDownloading) {
        $idleCounter = 0
        $mbps = [math]::Round(($bytesPerSec / 1MB), 2)
        Write-Host "[İzleniyor] Hız: $mbps MB/s | Aktif Süreçler: $($running.Count) | Geçici Dosya: $($tempFiles.Count)"
    } else {
        $idleCounter += 2
        Write-Host "[Beklemede] Trafik düşük ($idleCounter / $RequiredIdleSeconds sn)..." -ForegroundColor Yellow
    }

    if ($idleCounter -ge $RequiredIdleSeconds) {
        Show-SlepeerToast "Slepeer — İndirmeler Tamamlandı" "Tüm indirmeler bitti. Seçili işlem başlatılıyor."
        Write-Host "İndirmeler tamamlandı! İşlem uygulanıyor..." -ForegroundColor Green
        ${shutdownCmd}
        break
    }
}
`;
}

/**
 * Generates a working Linux / macOS Bash agent script with the user's configuration.
 */
export function generateUnixAgentScript(config: AgentScriptConfig): string {
  const enabledApps = config.apps.filter((a) => a.enabled);
  const processRegex = enabledApps.map((a) => a.processName.replace(/\.exe$/i, '')).join('|') || 'steam|chrome';

  const actionCmd = (() => {
    switch (config.notifications.completionAction) {
      case 'shutdown':
        return `sudo shutdown -h +1 "Slepeer: İndirmeler tamamlandı."`;
      case 'sleep':
        return `if command -v pmset >/dev/null; then pmset sleepnow; else systemctl suspend; fi`;
      case 'hibernate':
        return `systemctl hibernate`;
      case 'notify-only':
        return `echo "İndirmeler tamamlandı (yalnızca bildirim)."`;
    }
  })();

  return `#!/usr/bin/env bash
# ============================================================================
# Slepeer — Linux / macOS İndirme İzleme ve Otomatik Kapatma Ajanı
# İzlenenler: ${enabledApps.map((a) => a.name).join(', ')}
# Çalıştırmak için: chmod +x slepeer-agent.sh && ./slepeer-agent.sh
# ============================================================================

THRESHOLD_BPS=${config.idleThresholdKbps * 1024}
REQUIRED_IDLE=${config.idleConfirmSeconds}
WATCH_REGEX="${processRegex}"

${
  config.power.rgbOffEnabled
    ? `# RGB Aydınlatmayı Kapat (OpenRGB)
if command -v openrgb >/dev/null 2>&1; then
  openrgb --mode off --color 000000 >/dev/null 2>&1 || true
fi`
    : '# RGB kapatma kapalı'
}

${
  config.power.screenOffEnabled
    ? `# Ekranı Kapat (${config.power.screenOffDelaySeconds} sn sonra)
(sleep ${config.power.screenOffDelaySeconds} && if command -v pmset >/dev/null; then pmset displaysleepnow; elif command -v xset >/dev/null; then xset dpms force off; fi) &`
    : '# Ekran kapatma kapalı'
}

IDLE=0
echo "Slepeer aktif. İzlenen uygulamalar: $WATCH_REGEX"

while true; do
  RX1=$(cat /sys/class/net/*/statistics/rx_bytes 2>/dev/null | awk '{s+=$1} END {print s+0}')
  sleep 2
  RX2=$(cat /sys/class/net/*/statistics/rx_bytes 2>/dev/null | awk '{s+=$1} END {print s+0}')
  BPS=$(( (RX2 - RX1) / 2 ))
  TEMP_FILES=$(find "$HOME/Downloads" -maxdepth 2 \\( -name "*.crdownload" -o -name "*.part" -o -name "*.!qB" \\) 2>/dev/null | wc -l)

  if [ "$BPS" -gt "$THRESHOLD_BPS" ] || [ "$TEMP_FILES" -gt 0 ]; then
    IDLE=0
    echo "[İndiriliyor] Hız: $((BPS / 1024)) KB/s | Geçici dosya: $TEMP_FILES"
  else
    IDLE=$((IDLE + 2))
    echo "[Beklemede] $IDLE / $REQUIRED_IDLE sn"
  fi

  if [ "$IDLE" -ge "$REQUIRED_IDLE" ]; then
    if command -v notify-send >/dev/null; then
      notify-send "Slepeer" "İndirmeler tamamlandı!"
    elif command -v osascript >/dev/null; then
      osascript -e 'display notification "İndirmeler tamamlandı!" with title "Slepeer"'
    fi
    ${actionCmd}
    break
  fi
done
`;
}

function encodeUtf8Base64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Generates strict C# 5 compatible WinForms + System Tray source code that compiles
 * cleanly with Windows' built-in .NET Framework 4.x csc.exe into a standalone Slepeer.exe.
 * Automatically detects live network throughput, Steam appmanifest_*.acf progress & ETA,
 * Epic .egstore / Chrome .crdownload / qBittorrent .!qB temp files, and running processes.
 */
export function generateWindowsExeCSharp(config: AgentScriptConfig): string {
  const enabledApps = config.apps.filter((a) => a.enabled);
  const processArrayItems = enabledApps
    .map((a) => `"${a.processName.replace(/\.exe$/i, '').replace(/"/g, '')}"`)
    .join(', ');

  const defaultActionIndex = (() => {
    switch (config.notifications.completionAction) {
      case 'shutdown':
        return 0;
      case 'sleep':
        return 1;
      case 'hibernate':
        return 2;
      case 'notify-only':
        return 3;
    }
  })();

  return `using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Media;
using System.Net.NetworkInformation;
using System.Runtime.InteropServices;
using System.Text.RegularExpressions;
using System.Windows.Forms;

namespace SlepeerApp
{
    public class SlepeerForm : Form
    {
        [DllImport("user32.dll")]
        private static extern int SendMessage(int hWnd, int hMsg, int wParam, int lParam);

        private readonly string[] watchedProcesses = new string[] { ${processArrayItems || '"steam", "EpicGamesLauncher", "chrome"'} };
        private readonly int idleThresholdBps = ${config.idleThresholdKbps * 1024};
        private readonly int requiredIdleSeconds = ${config.idleConfirmSeconds};
        private readonly int gracePeriodSeconds = ${config.notifications.gracePeriodSeconds};
        private readonly int cpuLimitPercent = ${config.power.cpuThrottlePercent};
        private readonly bool suspendBackgroundApps = ${config.power.suspendBackgroundApps ? 'true' : 'false'};

        private Timer pollTimer;
        private Timer graceTimer;
        private NotifyIcon trayIcon;

        private Label lblStatus;
        private Label lblEta;
        private Label lblSpeed;
        private Label lblDetected;
        private ProgressBar progressBar;
        private CheckBox chkEco;
        private CheckBox chkRgb;
        private CheckBox chkScreenOff;
        private ComboBox cmbAction;
        private Button btnToggleWatch;
        private Button btnScreenTest;
        private Button btnCancelShutdown;

        private long lastBytesReceived = -1;
        private bool isWatching = true;
        private bool hasSeenActiveDownload = false;
        private int idleCounter = 0;
        private int graceCountdown = 0;
        private bool inGraceMode = false;

        public SlepeerForm()
        {
            Text = "Slepeer — Otomatik İndirme İzleyici";
            Size = new Size(640, 520);
            MinimumSize = new Size(580, 480);
            StartPosition = FormStartPosition.CenterScreen;
            BackColor = Color.FromArgb(11, 15, 23);
            ForeColor = Color.FromArgb(241, 245, 249);
            Font = new Font("Segoe UI", 9.5f);

            BuildUi();
            SetupTray();

            if (chkEco.Checked) ApplyEcoMode();
            if (chkRgb.Checked) TurnOffRgb();

            pollTimer = new Timer();
            pollTimer.Interval = 1000;
            pollTimer.Tick += new EventHandler(OnPollTick);
            pollTimer.Start();

            graceTimer = new Timer();
            graceTimer.Interval = 1000;
            graceTimer.Tick += new EventHandler(OnGraceTick);
        }

        private void BuildUi()
        {
            Panel hero = new Panel();
            hero.Location = new Point(20, 18);
            hero.Size = new Size(584, 175);
            hero.BackColor = Color.FromArgb(19, 26, 38);
            hero.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            Controls.Add(hero);

            lblStatus = new Label();
            lblStatus.Location = new Point(18, 14);
            lblStatus.Size = new Size(548, 22);
            lblStatus.ForeColor = Color.FromArgb(148, 163, 184);
            lblStatus.Text = "Otomatik algılama aktif · Steam, Epic, Chrome ve ağ akışı izleniyor";
            hero.Controls.Add(lblStatus);

            lblEta = new Label();
            lblEta.Location = new Point(16, 40);
            lblEta.Size = new Size(340, 52);
            lblEta.Font = new Font("Consolas", 28f, FontStyle.Bold);
            lblEta.ForeColor = Color.White;
            lblEta.Text = "--:--:--";
            hero.Controls.Add(lblEta);

            lblSpeed = new Label();
            lblSpeed.Location = new Point(365, 52);
            lblSpeed.Size = new Size(200, 32);
            lblSpeed.Font = new Font("Consolas", 14f, FontStyle.Bold);
            lblSpeed.ForeColor = Color.FromArgb(96, 165, 250);
            lblSpeed.TextAlign = ContentAlignment.MiddleRight;
            lblSpeed.Text = "0.0 MB/s";
            hero.Controls.Add(lblSpeed);

            progressBar = new ProgressBar();
            progressBar.Location = new Point(18, 102);
            progressBar.Size = new Size(548, 16);
            progressBar.Minimum = 0;
            progressBar.Maximum = 100;
            hero.Controls.Add(progressBar);

            lblDetected = new Label();
            lblDetected.Location = new Point(18, 128);
            lblDetected.Size = new Size(548, 36);
            lblDetected.ForeColor = Color.FromArgb(203, 213, 225);
            lblDetected.Text = "Aktif indirme bekleniyor (ağ hızı veya geçici dosyalar otomatik algılanır)...";
            hero.Controls.Add(lblDetected);

            Panel options = new Panel();
            options.Location = new Point(20, 210);
            options.Size = new Size(584, 180);
            options.BackColor = Color.FromArgb(19, 26, 38);
            options.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            Controls.Add(options);

            chkEco = new CheckBox();
            chkEco.Location = new Point(18, 16);
            chkEco.Size = new Size(540, 24);
            chkEco.Checked = ${config.power.ecoModeEnabled ? 'true' : 'false'};
            chkEco.Text = string.Format("Bilgisayar kaynaklarını azalt (Güç Tasarrufu & CPU %{0} sınırı)", cpuLimitPercent);
            chkEco.CheckedChanged += new EventHandler(delegate {
                if (chkEco.Checked) ApplyEcoMode();
            });
            options.Controls.Add(chkEco);

            chkRgb = new CheckBox();
            chkRgb.Location = new Point(18, 48);
            chkRgb.Size = new Size(540, 24);
            chkRgb.Checked = ${config.power.rgbOffEnabled ? 'true' : 'false'};
            chkRgb.Text = "RGB aydınlatmayı kapat (OpenRGB yüklüyse otomatik kapatır)";
            chkRgb.CheckedChanged += new EventHandler(delegate {
                if (chkRgb.Checked) TurnOffRgb();
            });
            options.Controls.Add(chkRgb);

            chkScreenOff = new CheckBox();
            chkScreenOff.Location = new Point(18, 80);
            chkScreenOff.Size = new Size(340, 24);
            chkScreenOff.Checked = ${config.power.screenOffEnabled ? 'true' : 'false'};
            chkScreenOff.Text = "İndirme sırasında monitör ekranını kapat";
            options.Controls.Add(chkScreenOff);

            btnScreenTest = new Button();
            btnScreenTest.Location = new Point(380, 76);
            btnScreenTest.Size = new Size(184, 30);
            btnScreenTest.FlatStyle = FlatStyle.Flat;
            btnScreenTest.BackColor = Color.FromArgb(30, 41, 59);
            btnScreenTest.ForeColor = Color.White;
            btnScreenTest.Text = "Ekranı Şimdi Kapat";
            btnScreenTest.Click += new EventHandler(delegate { TurnOffScreen(); });
            options.Controls.Add(btnScreenTest);

            Label lblAct = new Label();
            lblAct.Location = new Point(18, 126);
            lblAct.Size = new Size(165, 24);
            lblAct.Text = "İndirme bittiğinde eylem:";
            options.Controls.Add(lblAct);

            cmbAction = new ComboBox();
            cmbAction.Location = new Point(190, 122);
            cmbAction.Size = new Size(210, 28);
            cmbAction.DropDownStyle = ComboBoxStyle.DropDownList;
            cmbAction.Items.AddRange(new object[] {
                "Bilgisayarı Kapat",
                "Uyku Moduna Al",
                "Hazırda Beklet",
                "Yalnızca Bildirim Gönder"
            });
            cmbAction.SelectedIndex = ${defaultActionIndex};
            options.Controls.Add(cmbAction);

            btnToggleWatch = new Button();
            btnToggleWatch.Location = new Point(20, 412);
            btnToggleWatch.Size = new Size(200, 38);
            btnToggleWatch.FlatStyle = FlatStyle.Flat;
            btnToggleWatch.BackColor = Color.FromArgb(37, 99, 235);
            btnToggleWatch.ForeColor = Color.White;
            btnToggleWatch.Font = new Font("Segoe UI", 9.5f, FontStyle.Bold);
            btnToggleWatch.Text = "İzlemeyi Durdur";
            btnToggleWatch.Click += new EventHandler(OnToggleWatchClick);
            Controls.Add(btnToggleWatch);

            btnCancelShutdown = new Button();
            btnCancelShutdown.Location = new Point(236, 412);
            btnCancelShutdown.Size = new Size(220, 38);
            btnCancelShutdown.FlatStyle = FlatStyle.Flat;
            btnCancelShutdown.BackColor = Color.FromArgb(180, 83, 9);
            btnCancelShutdown.ForeColor = Color.White;
            btnCancelShutdown.Font = new Font("Segoe UI", 9.5f, FontStyle.Bold);
            btnCancelShutdown.Text = "Kapatmayı İptal Et";
            btnCancelShutdown.Visible = false;
            btnCancelShutdown.Click += new EventHandler(OnCancelShutdownClick);
            Controls.Add(btnCancelShutdown);
        }

        private void SetupTray()
        {
            trayIcon = new NotifyIcon();
            trayIcon.Icon = SystemIcons.Shield;
            trayIcon.Text = "Slepeer — İndirme İzleyici";
            trayIcon.Visible = true;
            trayIcon.DoubleClick += new EventHandler(delegate {
                Show();
                WindowState = FormWindowState.Normal;
            });
        }

        private void OnToggleWatchClick(object sender, EventArgs e)
        {
            isWatching = !isWatching;
            if (isWatching)
            {
                idleCounter = 0;
                btnToggleWatch.Text = "İzlemeyi Durdur";
                btnToggleWatch.BackColor = Color.FromArgb(37, 99, 235);
                lblStatus.Text = "Otomatik algılama aktif · İndirmeler izleniyor";
                if (chkScreenOff.Checked) TurnOffScreen();
            }
            else
            {
                btnToggleWatch.Text = "İzlemeyi Başlat";
                btnToggleWatch.BackColor = Color.FromArgb(22, 163, 74);
                lblStatus.Text = "İzleme kullanıcı tarafından duraklatıldı.";
            }
        }

        private void OnCancelShutdownClick(object sender, EventArgs e)
        {
            inGraceMode = false;
            graceTimer.Stop();
            btnCancelShutdown.Visible = false;
            isWatching = false;
            btnToggleWatch.Text = "İzlemeyi Başlat";
            btnToggleWatch.BackColor = Color.FromArgb(22, 163, 74);
            try { Process.Start("shutdown.exe", "/a"); } catch { }
            lblStatus.Text = "Kapatma iptal edildi. Sistem açık kalacak.";
        }

        private long GetTotalBytesReceived()
        {
            long sum = 0;
            try
            {
                NetworkInterface[] interfaces = NetworkInterface.GetAllNetworkInterfaces();
                for (int i = 0; i < interfaces.Length; i++)
                {
                    if (interfaces[i].OperationalStatus == OperationalStatus.Up &&
                        interfaces[i].NetworkInterfaceType != NetworkInterfaceType.Loopback)
                    {
                        sum += interfaces[i].GetIPv4Statistics().BytesReceived;
                    }
                }
            }
            catch { }
            return sum;
        }

        private int CountRunningWatchedApps(out string names)
        {
            List<string> found = new List<string>();
            try
            {
                Process[] procs = Process.GetProcesses();
                for (int i = 0; i < procs.Length; i++)
                {
                    string pname = procs[i].ProcessName;
                    for (int j = 0; j < watchedProcesses.Length; j++)
                    {
                        if (string.Equals(pname, watchedProcesses[j], StringComparison.OrdinalIgnoreCase))
                        {
                            if (!found.Contains(pname)) found.Add(pname);
                        }
                    }
                }
            }
            catch { }
            names = string.Join(", ", found.ToArray());
            return found.Count;
        }

        private int CountTempDownloadFiles()
        {
            int count = 0;
            try
            {
                string downloads = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "Downloads");
                if (Directory.Exists(downloads))
                {
                    count += Directory.GetFiles(downloads, "*.crdownload", SearchOption.TopDirectoryOnly).Length;
                    count += Directory.GetFiles(downloads, "*.part", SearchOption.TopDirectoryOnly).Length;
                    count += Directory.GetFiles(downloads, "*.!qB", SearchOption.TopDirectoryOnly).Length;
                }
                string epicManifests = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData), @"Epic\\EpicGamesLauncher\\Data\\Manifests");
                if (Directory.Exists(epicManifests))
                {
                    count += Directory.GetFiles(epicManifests, "*.egstore", SearchOption.AllDirectories).Length;
                }
            }
            catch { }
            return count;
        }

        private List<string> GetSteamLibraryPaths()
        {
            List<string> paths = new List<string>();
            try
            {
                string defaultSteam = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), @"Steam\\steamapps");
                if (Directory.Exists(defaultSteam)) paths.Add(defaultSteam);

                string vdf = Path.Combine(defaultSteam, "libraryfolders.vdf");
                if (File.Exists(vdf))
                {
                    string vdfText = File.ReadAllText(vdf);
                    MatchCollection matches = Regex.Matches(vdfText, @"""path""\\s+""([^""]+)""");
                    for (int i = 0; i < matches.Count; i++)
                    {
                        string libRoot = matches[i].Groups[1].Value.Replace(@"\\\\", @"\\");
                        string steamApps = Path.Combine(libRoot, "steamapps");
                        if (Directory.Exists(steamApps) && !paths.Contains(steamApps))
                        {
                            paths.Add(steamApps);
                        }
                    }
                }
            }
            catch { }
            return paths;
        }

        private bool TryReadSteamProgress(out string gameName, out long bytesDownloaded, out long bytesToDownload)
        {
            gameName = "";
            bytesDownloaded = 0;
            bytesToDownload = 0;
            try
            {
                List<string> steamPaths = GetSteamLibraryPaths();
                for (int p = 0; p < steamPaths.Count; p++)
                {
                    string[] manifests = Directory.GetFiles(steamPaths[p], "appmanifest_*.acf");
                    for (int i = 0; i < manifests.Length; i++)
                    {
                        string content = File.ReadAllText(manifests[i]);
                        Match mTotal = Regex.Match(content, @"""BytesToDownload""\\s+""(\\d+)""");
                        Match mDone = Regex.Match(content, @"""BytesDownloaded""\\s+""(\\d+)""");
                        Match mName = Regex.Match(content, @"""name""\\s+""([^""]+)""");
                        Match mState = Regex.Match(content, @"""StateFlags""\\s+""(\\d+)""");

                        long totalVal = 0;
                        long doneVal = 0;
                        int stateVal = 0;
                        if (mTotal.Success) long.TryParse(mTotal.Groups[1].Value, out totalVal);
                        if (mDone.Success) long.TryParse(mDone.Groups[1].Value, out doneVal);
                        if (mState.Success) int.TryParse(mState.Groups[1].Value, out stateVal);

                        // StateFlags != 4 with remaining bytes indicates active update/download
                        if (totalVal > 0 && doneVal < totalVal && stateVal != 4)
                        {
                            gameName = mName.Success ? mName.Groups[1].Value : "Steam İndirmesi";
                            bytesDownloaded = doneVal;
                            bytesToDownload = totalVal;
                            return true;
                        }
                    }
                }
            }
            catch { }
            return false;
        }

        private void OnPollTick(object sender, EventArgs e)
        {
            long currentBytes = GetTotalBytesReceived();
            long bytesPerSec = 0;
            if (lastBytesReceived >= 0 && currentBytes >= lastBytesReceived)
            {
                bytesPerSec = currentBytes - lastBytesReceived;
            }
            lastBytesReceived = currentBytes;

            double mbps = bytesPerSec / (1024.0 * 1024.0);
            lblSpeed.Text = string.Format("{0:F2} MB/s", mbps);

            string runningNames;
            int runningCount = CountRunningWatchedApps(out runningNames);
            int tempFiles = CountTempDownloadFiles();

            string steamGame;
            long steamDone;
            long steamTotal;
            bool steamActive = TryReadSteamProgress(out steamGame, out steamDone, out steamTotal);

            if (steamActive && steamTotal > 0)
            {
                int pct = (int)Math.Min(100, (steamDone * 100L) / steamTotal);
                progressBar.Value = pct;
                long remainingBytes = Math.Max(0L, steamTotal - steamDone);
                if (bytesPerSec > 1024)
                {
                    int secLeft = (int)Math.Min(359999, remainingBytes / bytesPerSec);
                    TimeSpan ts = TimeSpan.FromSeconds(secLeft);
                    lblEta.Text = string.Format("{0:D2}:{1:D2}:{2:D2}", (int)ts.TotalHours, ts.Minutes, ts.Seconds);
                }
                else
                {
                    lblEta.Text = "--:--:--";
                }
                lblDetected.Text = string.Format("Steam: {0} (%{1}) · Açık uygulamalar: {2}", steamGame, pct, runningNames);
            }
            else
            {
                lblDetected.Text = string.Format(
                    "Açık uygulamalar ({0}): {1} · Geçici indirme dosyası: {2}",
                    runningCount,
                    string.IsNullOrEmpty(runningNames) ? "Yok" : runningNames,
                    tempFiles
                );
            }

            if (!isWatching || inGraceMode) return;

            bool isDownloading = (bytesPerSec > idleThresholdBps) || (tempFiles > 0) || steamActive;
            if (isDownloading)
            {
                hasSeenActiveDownload = true;
                idleCounter = 0;
                if (!steamActive)
                {
                    lblEta.Text = "İndiriliyor";
                    progressBar.Style = ProgressBarStyle.Marquee;
                }
                else
                {
                    progressBar.Style = ProgressBarStyle.Blocks;
                }
                lblStatus.Text = "Aktif indirme algılandı · Tamamlanması bekleniyor";
            }
            else
            {
                progressBar.Style = ProgressBarStyle.Blocks;
                if (hasSeenActiveDownload)
                {
                    idleCounter += 1;
                    int remainConfirm = Math.Max(0, requiredIdleSeconds - idleCounter);
                    lblEta.Text = string.Format("00:00:{0:D2}", remainConfirm);
                    lblStatus.Text = string.Format("İndirme trafiği durdu · Doğrulama ({0}/{1} sn)", idleCounter, requiredIdleSeconds);
                    if (idleCounter >= requiredIdleSeconds)
                    {
                        StartGraceShutdown();
                    }
                }
                else
                {
                    lblStatus.Text = "İndirme bekleniyor · Bir indirme başladığında otomatik algılanacak";
                }
            }
        }

        private void StartGraceShutdown()
        {
            inGraceMode = true;
            graceCountdown = gracePeriodSeconds;
            btnCancelShutdown.Visible = true;

            try { SystemSounds.Asterisk.Play(); } catch { }
            trayIcon.ShowBalloonTip(5000, "Slepeer — İndirmeler Tamamlandı", "İndirme sona erdi. Seçili sistem eylemi başlatılıyor.", ToolTipIcon.Info);

            graceTimer.Start();
        }

        private void OnGraceTick(object sender, EventArgs e)
        {
            graceCountdown -= 1;
            lblEta.Text = string.Format("00:00:{0:D2}", Math.Max(0, graceCountdown));
            lblStatus.Text = string.Format("{0} için kalan süre: {1} sn", cmbAction.SelectedItem, Math.Max(0, graceCountdown));

            if (graceCountdown <= 0)
            {
                graceTimer.Stop();
                ExecuteCompletionAction();
            }
        }

        private void ExecuteCompletionAction()
        {
            int idx = cmbAction.SelectedIndex;
            if (idx == 0)
            {
                Process.Start("shutdown.exe", "/s /t 5 /c \\"Slepeer: Indirmeler tamamlandi.\\"");
            }
            else if (idx == 1)
            {
                Application.SetSuspendState(PowerState.Suspend, true, true);
            }
            else if (idx == 2)
            {
                Application.SetSuspendState(PowerState.Hibernate, true, true);
            }
            else
            {
                inGraceMode = false;
                btnCancelShutdown.Visible = false;
                lblStatus.Text = "İndirmeler tamamlandı (yalnızca bildirim gönderildi).";
            }
        }

        private void ApplyEcoMode()
        {
            try
            {
                RunHidden("powercfg", "/setactive a1841308-3541-4fab-bc81-f71556f20b4a");
                RunHidden("powercfg", string.Format("/setacvalueindex SCHEME_CURRENT SUB_PROCESSOR PROCTHROTTLEMAX {0}", cpuLimitPercent));
                RunHidden("powercfg", "/setactive SCHEME_CURRENT");

                if (suspendBackgroundApps)
                {
                    string[] bg = new string[] { "Discord", "Spotify", "OneDrive", "Teams" };
                    Process[] procs = Process.GetProcesses();
                    for (int i = 0; i < procs.Length; i++)
                    {
                        for (int j = 0; j < bg.Length; j++)
                        {
                            if (procs[i].ProcessName.IndexOf(bg[j], StringComparison.OrdinalIgnoreCase) >= 0)
                            {
                                try { procs[i].PriorityClass = ProcessPriorityClass.Idle; } catch { }
                            }
                        }
                    }
                }
            }
            catch { }
        }

        private void TurnOffRgb()
        {
            try
            {
                string openRgb = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"OpenRGB\\OpenRGB.exe");
                if (File.Exists(openRgb))
                {
                    RunHidden(openRgb, "--mode off --color 000000");
                }
            }
            catch { }
        }

        private void TurnOffScreen()
        {
            try { SendMessage(-1, 0x0112, 0xF170, 2); } catch { }
        }

        private void RunHidden(string fileName, string args)
        {
            ProcessStartInfo psi = new ProcessStartInfo(fileName, args);
            psi.CreateNoWindow = true;
            psi.UseShellExecute = false;
            Process.Start(psi);
        }

        protected override void OnFormClosing(FormClosingEventArgs e)
        {
            if (trayIcon != null) trayIcon.Visible = false;
            base.OnFormClosing(e);
        }

        [STAThread]
        public static void Main()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new SlepeerForm());
        }
    }
}
`;
}

/**
 * Generates a self-contained 1-click Windows .bat builder that extracts the UTF-8 C#
 * source cleanly, compiles it into a real standalone Slepeer.exe using Windows' built-in
 * .NET Framework 4 csc.exe compiler, and immediately launches Slepeer.exe.
 */
export function generateWindowsExeBuilderBat(config: AgentScriptConfig): string {
  const csharpSource = generateWindowsExeCSharp(config);
  const b64 = encodeUtf8Base64(csharpSource);
  const wrappedLines = b64.match(/.{1,100}/g)?.join('\r\n') ?? b64;

  return [
    '@echo off',
    'chcp 65001 >nul',
    'title Slepeer.exe Olusturucu',
    'echo =========================================================',
    'echo   Slepeer - Otomatik Indirme Algilayici (.exe) Kurulumu',
    'echo =========================================================',
    'echo.',
    'echo [1/3] Kaynak dosyalar hazirlaniyor...',
    '',
    'set "SCRIPT_PATH=%~f0"',
    'set "OUT_DIR=%~dp0"',
    '',
    'powershell -NoProfile -ExecutionPolicy Bypass -Command ^',
    '  "$lines = Get-Content -LiteralPath $env:SCRIPT_PATH -Encoding UTF8; " ^',
    '  "$start = $lines.IndexOf(\'::B64_START\') + 1; " ^',
    '  "$end = $lines.IndexOf(\'::B64_END\') - 1; " ^',
    '  "$b64 = ($lines[$start..$end] -join \'\').Trim(); " ^',
    '  "$bytes = [Convert]::FromBase64String($b64); " ^',
    '  "[System.IO.File]::WriteAllBytes((Join-Path $env:OUT_DIR \'Slepeer.cs\'), $bytes)"',
    '',
    'if errorlevel 1 (',
    '  echo HATA: Kaynak dosyasi cikarilamadi.',
    '  pause',
    '  exit /b 1',
    ')',
    '',
    'echo [2/3] Slepeer.exe derleniyor...',
    'set "CSC=%WINDIR%\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe"',
    'if not exist "%CSC%" set "CSC=%WINDIR%\\Microsoft.NET\\Framework\\v4.0.30319\\csc.exe"',
    'if not exist "%CSC%" (',
    '  echo HATA: Windows .NET Framework 4 derleyicisi bulunamadi.',
    '  pause',
    '  exit /b 1',
    ')',
    '',
    '"%CSC%" /nologo /utf8output /target:winexe /out:"%OUT_DIR%Slepeer.exe" /r:System.Windows.Forms.dll /r:System.Drawing.dll "%OUT_DIR%Slepeer.cs"',
    'if errorlevel 1 (',
    '  echo HATA: Slepeer.exe derlenemedi.',
    '  pause',
    '  exit /b 1',
    ')',
    '',
    'del "%OUT_DIR%Slepeer.cs" >nul 2>&1',
    'echo [3/3] Tamamlandi! Slepeer.exe baslatiliyor...',
    'start "" "%OUT_DIR%Slepeer.exe"',
    'exit /b 0',
    '',
    '::B64_START',
    wrappedLines,
    '::B64_END',
    '',
  ].join('\r\n');
}

