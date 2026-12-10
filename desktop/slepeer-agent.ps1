# ============================================================================
# Slepeer — Windows İndirme Tamamlama ve Otomatik Kapatma Ajanı
# Desteklenen Uygulamalar: Steam, Epic Games Launcher, Google Chrome, Battle.net, qBittorrent
# Çalıştırmak için: Sağ Tık -> PowerShell ile Çalıştır
# ============================================================================

$ErrorActionPreference = "SilentlyContinue"
$WatchedProcesses = @("steam", "EpicGamesLauncher", "chrome", "Battle.net", "qbittorrent")
$IdleThresholdBytesPerSec = 153600
$RequiredIdleSeconds = 45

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

# 1. Kaynak Azaltma (Güç Tasarrufu & CPU Limiti %60)
Write-Host "[Eco] Güç tasarrufu planı uygulanıyor..." -ForegroundColor Cyan
powercfg /setactive a1841308-3541-4fab-bc81-f71556f20b4a
powercfg /setacvalueindex SCHEME_CURRENT SUB_PROCESSOR PROCTHROTTLEMAX 60
powercfg /setactive SCHEME_CURRENT
# Arka plan tarayıcı/uygulama önceliğini düşür
Get-Process | Where-Object { $_.ProcessName -match "Discord|Spotify|OneDrive|Teams" } | ForEach-Object {
    try { $_.PriorityClass = "Idle" } catch {}
}

# 2. RGB Aydınlatmayı Kapat (OpenRGB CLI varsa otomatik çalıştırılır)
$openRgbPath = "$env:ProgramFiles\OpenRGB\OpenRGB.exe"
if (Test-Path $openRgbPath) {
    Write-Host "[RGB] Tüm cihaz LED'leri kapatılıyor..." -ForegroundColor Cyan
    & $openRgbPath --mode off --color 000000 | Out-Null
} else {
    Write-Host "[RGB] OpenRGB bulunamadı (opsiyonel: openrgb.org)." -ForegroundColor DarkGray
}

# 3. Monitörü Kapat (30 sn sonra)
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class MonitorControl {
    [DllImport("user32.dll")]
    public static extern int SendMessage(int hWnd, int hMsg, int wParam, int lParam);
}
"@
Write-Host "[Ekran] 30 saniye içinde ekran kapatılacak..." -ForegroundColor Cyan
Start-Sleep -Seconds 30
[MonitorControl]::SendMessage(-1, 0x0112, 0xF170, 2) | Out-Null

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
    $downloadsDir = "$env:USERPROFILE\Downloads"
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
        shutdown.exe /s /t 30 /c "Slepeer: Tüm indirmeler tamamlandı. Bilgisayar kapatılıyor."
        break
    }
}
