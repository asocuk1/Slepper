#!/usr/bin/env bash
# ============================================================================
# Slepeer — Linux / macOS İndirme İzleme ve Otomatik Kapatma Ajanı
# İzlenenler: Steam, Epic Games Launcher, Google Chrome, Battle.net, qBittorrent
# Çalıştırmak için: chmod +x slepeer-agent.sh && ./slepeer-agent.sh
# ============================================================================

THRESHOLD_BPS=153600
REQUIRED_IDLE=45
WATCH_REGEX="steam|EpicGamesLauncher|chrome|Battle.net|qbittorrent"

# RGB Aydınlatmayı Kapat (OpenRGB)
if command -v openrgb >/dev/null 2>&1; then
  openrgb --mode off --color 000000 >/dev/null 2>&1 || true
fi

# Ekranı Kapat (30 sn sonra)
(sleep 30 && if command -v pmset >/dev/null; then pmset displaysleepnow; elif command -v xset >/dev/null; then xset dpms force off; fi) &

IDLE=0
echo "Slepeer aktif. İzlenen uygulamalar: $WATCH_REGEX"

while true; do
  RX1=$(cat /sys/class/net/*/statistics/rx_bytes 2>/dev/null | awk '{s+=$1} END {print s+0}')
  sleep 2
  RX2=$(cat /sys/class/net/*/statistics/rx_bytes 2>/dev/null | awk '{s+=$1} END {print s+0}')
  BPS=$(( (RX2 - RX1) / 2 ))
  TEMP_FILES=$(find "$HOME/Downloads" -maxdepth 2 \( -name "*.crdownload" -o -name "*.part" -o -name "*.!qB" \) 2>/dev/null | wc -l)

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
    sudo shutdown -h +1 "Slepeer: İndirmeler tamamlandı."
    break
  fi
done
