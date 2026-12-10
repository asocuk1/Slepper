import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceDownloadsTick,
  calculatePowerSavings,
  calculateQueueSummary,
  calculateRemainingSeconds,
  formatDuration,
  generateUnixAgentScript,
  generateWindowsAgentScript,
  generateWindowsExeBuilderBat,
  generateWindowsExeCSharp,
} from './monitorLogic';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  DEFAULT_POWER_SETTINGS,
  DEFAULT_SUPPORTED_APPS,
} from '../data/defaultData';
import type { DownloadItem } from '../types/monitor';

test('calculateRemainingSeconds computes exact ceiling seconds for MB/s', () => {
  // 1 GB remaining = 1024 MB at 51.2 MB/s => 20 seconds
  assert.equal(calculateRemainingSeconds(10, 9, 51.2), 20);
  assert.equal(calculateRemainingSeconds(10, 10, 50), 0);
  assert.equal(calculateRemainingSeconds(10, 5, 0), Infinity);
});

test('formatDuration formats HH:MM:SS and handles non-finite values', () => {
  assert.equal(formatDuration(0), '00:00:00');
  assert.equal(formatDuration(3665), '01:01:05');
  assert.equal(formatDuration(Infinity), '--:--:--');
});

test('calculateQueueSummary aggregates only enabled apps and detects completion', () => {
  const downloads: DownloadItem[] = [
    {
      id: '1',
      appId: 'steam',
      title: 'Steam Game',
      totalGB: 10,
      downloadedGB: 8,
      speedMBps: 102.4, // 2 GB = 2048 MB => 20s
      status: 'downloading',
    },
    {
      id: '2',
      appId: 'epic',
      title: 'Epic Game',
      totalGB: 10,
      downloadedGB: 6,
      speedMBps: 102.4, // 4 GB = 4096 MB => 40s
      status: 'downloading',
    },
    {
      id: '3',
      appId: 'ubisoft',
      title: 'Ubisoft Ignored',
      totalGB: 20,
      downloadedGB: 0,
      speedMBps: 10,
      status: 'downloading',
    },
  ];

  const enabled = new Set(['steam', 'epic']);
  const summary = calculateQueueSummary(downloads, enabled);
  assert.equal(summary.activeDownloadsCount, 2);
  assert.equal(summary.totalEnabledItems, 2);
  assert.equal(summary.maxRemainingSeconds, 40);
  assert.equal(summary.allCompleted, false);

  const completedDownloads = downloads.map((d) => ({
    ...d,
    downloadedGB: d.totalGB,
    status: 'completed' as const,
  }));
  const doneSummary = calculateQueueSummary(completedDownloads, enabled);
  assert.equal(doneSummary.allCompleted, true);
  assert.equal(doneSummary.maxRemainingSeconds, 0);
});

test('advanceDownloadsTick marks downloads completed when reaching totalGB', () => {
  const downloads: DownloadItem[] = [
    {
      id: '1',
      appId: 'steam',
      title: 'Quick Patch',
      totalGB: 1,
      downloadedGB: 0.9, // 102.4 MB left
      speedMBps: 102.4,
      status: 'downloading',
    },
  ];
  const { nextDownloads, newlyCompleted } = advanceDownloadsTick(
    downloads,
    new Set(['steam']),
    1,
    1
  );
  assert.equal(newlyCompleted.length, 1);
  assert.equal(nextDownloads[0].status, 'completed');
  assert.equal(nextDownloads[0].downloadedGB, 1);
});

test('calculatePowerSavings reflects eco mode, rgb off, and screen off', () => {
  const fullSavings = calculatePowerSavings(DEFAULT_POWER_SETTINGS);
  assert.ok(fullSavings.estimatedWattsSaved > 50);
  assert.equal(fullSavings.rgbZonesTurnedOff, 4);
  assert.equal(fullSavings.screenOffActive, true);

  const noSavings = calculatePowerSavings({
    ...DEFAULT_POWER_SETTINGS,
    ecoModeEnabled: false,
    rgbOffEnabled: false,
    screenOffEnabled: false,
  });
  assert.equal(noSavings.estimatedWattsSaved, 0);
  assert.equal(noSavings.cpuLimitPercent, 100);
});

test('generateWindowsAgentScript includes enabled apps, RGB, screen off, and shutdown command', () => {
  const script = generateWindowsAgentScript({
    apps: DEFAULT_SUPPORTED_APPS,
    power: DEFAULT_POWER_SETTINGS,
    notifications: DEFAULT_NOTIFICATION_SETTINGS,
    idleThresholdKbps: 120,
    idleConfirmSeconds: 45,
  });

  assert.match(script, /steam/);
  assert.match(script, /EpicGamesLauncher/);
  assert.match(script, /chrome/);
  assert.match(script, /\$openRgbPath --mode off/);
  assert.match(script, /SendMessage\(-1, 0x0112, 0xF170, 2\)/);
  assert.match(script, /shutdown\.exe \/s \/t 30/);
});

test('generateUnixAgentScript includes openrgb and display sleep commands', () => {
  const script = generateUnixAgentScript({
    apps: DEFAULT_SUPPORTED_APPS,
    power: DEFAULT_POWER_SETTINGS,
    notifications: DEFAULT_NOTIFICATION_SETTINGS,
    idleThresholdKbps: 120,
    idleConfirmSeconds: 45,
  });

  assert.match(script, /openrgb --mode off/);
  assert.match(script, /xset dpms force off/);
  assert.match(script, /shutdown -h/);
});

test('generateWindowsExeCSharp produces strict C# 5 auto-detecting source without C# 6+ syntax', () => {
  const cs = generateWindowsExeCSharp({
    apps: DEFAULT_SUPPORTED_APPS,
    power: DEFAULT_POWER_SETTINGS,
    notifications: DEFAULT_NOTIFICATION_SETTINGS,
    idleThresholdKbps: 150,
    idleConfirmSeconds: 45,
  });

  assert.match(cs, /GetIPv4Statistics\(\)\.BytesReceived/);
  assert.match(cs, /appmanifest_\*\.acf/);
  assert.match(cs, /libraryfolders\.vdf/);
  assert.match(cs, /OpenRGB/);
  assert.match(cs, /SendMessage\(-1, 0x0112, 0xF170, 2\)/);
  assert.match(cs, /shutdown\.exe/);
  // Must not contain C# 6+ interpolated strings ($"...") or null-conditional (?.)
  assert.equal(cs.includes('$"'), false);
  assert.equal(cs.includes('?.'), false);
  assert.match(cs, /@"""BytesToDownload""\\s\+""\(\\d\+\)"""/);
});

test('generateWindowsExeBuilderBat round-trips embedded C# UTF-8 Base64 cleanly', () => {
  const config = {
    apps: DEFAULT_SUPPORTED_APPS,
    power: DEFAULT_POWER_SETTINGS,
    notifications: DEFAULT_NOTIFICATION_SETTINGS,
    idleThresholdKbps: 150,
    idleConfirmSeconds: 45,
  };
  const expectedCs = generateWindowsExeCSharp(config);
  const bat = generateWindowsExeBuilderBat(config);

  assert.match(bat, /csc\.exe/);
  assert.match(bat, /Slepeer\.exe/);
  const match = bat.match(/::B64_START\r\n([\s\S]+?)\r\n::B64_END/);
  assert.ok(match && match[1]);
  const b64 = match[1].replace(/\r?\n/g, '');
  const decoded = Buffer.from(b64, 'base64').toString('utf8');
  assert.equal(decoded, expectedCs);
});
