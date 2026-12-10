import { useState } from 'react';
import { Check, Copy, Download, FileCode2, Terminal } from 'lucide-react';
import type {
  NotificationSettings,
  PowerHardwareSettings,
  SupportedApp,
} from '../types/monitor';
import {
  generateUnixAgentScript,
  generateWindowsAgentScript,
  generateWindowsExeBuilderBat,
  generateWindowsExeCSharp,
} from '../utils/monitorLogic';

interface AgentExportViewProps {
  apps: SupportedApp[];
  power: PowerHardwareSettings;
  notifications: NotificationSettings;
}

type ExportTarget = 'win-exe-builder' | 'win-cs' | 'win-ps1' | 'unix-sh';

export function AgentExportView({ apps, power, notifications }: AgentExportViewProps) {
  const [target, setTarget] = useState<ExportTarget>('win-exe-builder');
  const [idleThresholdKbps, setIdleThresholdKbps] = useState(150);
  const [idleConfirmSeconds, setIdleConfirmSeconds] = useState(45);
  const [copied, setCopied] = useState(false);

  const config = {
    apps,
    power,
    notifications,
    idleThresholdKbps,
    idleConfirmSeconds,
  };

  const csharpPreview = generateWindowsExeCSharp(config);
  const batContent = generateWindowsExeBuilderBat(config);
  const ps1Content = generateWindowsAgentScript(config);
  const shContent = generateUnixAgentScript(config);

  const downloadContent = (() => {
    switch (target) {
      case 'win-exe-builder':
        return batContent;
      case 'win-cs':
        return csharpPreview;
      case 'win-ps1':
        return ps1Content;
      case 'unix-sh':
        return shContent;
    }
  })();

  const previewContent = target === 'win-exe-builder' ? csharpPreview : downloadContent;

  const filename = (() => {
    switch (target) {
      case 'win-exe-builder':
        return 'Slepeer-Exe-Olustur.bat';
      case 'win-cs':
        return 'Slepeer.cs';
      case 'win-ps1':
        return 'slepeer-agent.ps1';
      case 'unix-sh':
        return 'slepeer-agent.sh';
    }
  })();

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(downloadContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const handleDownload = () => {
    const blob = new Blob([downloadContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  const enabledAppsCount = apps.filter((a) => a.enabled).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-50">
            Windows .exe Uygulaması ve Masaüstü Ajanı
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Bilgisayarınızdaki ağ hızını, Steam manifest dosyalarını, Epic önbelleğini ve Chrome /
            qBittorrent indirmelerini kendi başına otomatik algılayan yerel masaüstü uygulamasını
            indirin.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-700 whitespace-nowrap"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Kopyalandı' : 'Kodu Kopyala'}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            {target === 'win-exe-builder' ? 'Slepeer.exe Oluşturucu İndir' : `${filename} İndir`}
          </button>
        </div>
      </div>

      {/* Automatic Detection Summary */}
      <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-800 bg-[#131A26] p-5 md:grid-cols-3">
        <div>
          <p className="text-xs font-medium text-slate-400">1. Otomatik Algılama Motoru</p>
          <p className="mt-1 text-sm text-slate-200">
            Steam <span className="font-mono text-xs text-slate-300">appmanifest_*.acf</span> (tüm
            diskler), Epic <span className="font-mono text-xs text-slate-300">.egstore</span>, Chrome{' '}
            <span className="font-mono text-xs text-slate-300">.crdownload</span>, qBittorrent{' '}
            <span className="font-mono text-xs text-slate-300">.!qB</span> ve canlı ağ hızını izler.
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-slate-400">2. Tek Tıkla .EXE Derleme</p>
          <p className="mt-1 text-sm text-slate-200">
            İnen <span className="font-mono text-xs text-slate-300">Slepeer-Exe-Olustur.bat</span>{' '}
            dosyasına çift tıkladığınızda Windows'un yerleşik derleyicisiyle bağımsız{' '}
            <strong className="text-slate-100">Slepeer.exe</strong> dosyasını oluşturup açar.
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-slate-400">3. Ek Kurulum Gerektirmez</p>
          <p className="mt-1 text-sm text-slate-200">
            Windows 10 ve 11'de yerleşik .NET Framework ile çalışır; harici program veya yönetici
            paketi indirmenize gerek kalmaz.
          </p>
        </div>
      </div>

      {/* Configuration Controls */}
      <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-800 bg-[#131A26] p-5 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <span className="block text-xs font-medium text-slate-400">İndirme Formatı</span>
          <div className="mt-2 grid grid-cols-2 gap-1 rounded-lg border border-slate-800 bg-[#0B0F17] p-1 sm:grid-cols-4">
            <button
              type="button"
              onClick={() => setTarget('win-exe-builder')}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                target === 'win-exe-builder'
                  ? 'bg-slate-800 text-slate-50'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Windows .exe
            </button>
            <button
              type="button"
              onClick={() => setTarget('win-cs')}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                target === 'win-cs'
                  ? 'bg-slate-800 text-slate-50'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              C# (.cs)
            </button>
            <button
              type="button"
              onClick={() => setTarget('win-ps1')}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                target === 'win-ps1'
                  ? 'bg-slate-800 text-slate-50'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              PowerShell
            </button>
            <button
              type="button"
              onClick={() => setTarget('unix-sh')}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                target === 'unix-sh'
                  ? 'bg-slate-800 text-slate-50'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Linux / macOS
            </button>
          </div>
        </div>

        <div className="lg:col-span-3">
          <label htmlFor="idle-kbps" className="block text-xs font-medium text-slate-400">
            Boşta Kalma Ağ Eşiği (KB/s)
          </label>
          <input
            id="idle-kbps"
            type="number"
            min={10}
            max={5000}
            step={10}
            value={idleThresholdKbps}
            onChange={(e) => setIdleThresholdKbps(Math.max(10, Number(e.target.value)))}
            className="mt-2 w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-3 py-2 font-mono text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div className="lg:col-span-3">
          <label htmlFor="idle-sec" className="block text-xs font-medium text-slate-400">
            Bitiş Doğrulama Süresi (Saniye)
          </label>
          <input
            id="idle-sec"
            type="number"
            min={10}
            max={600}
            step={5}
            value={idleConfirmSeconds}
            onChange={(e) => setIdleConfirmSeconds(Math.max(10, Number(e.target.value)))}
            className="mt-2 w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-3 py-2 font-mono text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Script / Source Preview */}
      <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#131A26]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 py-3 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            {target === 'win-exe-builder' || target === 'win-cs' ? (
              <FileCode2 className="h-4 w-4 text-slate-400" />
            ) : (
              <Terminal className="h-4 w-4 text-slate-400" />
            )}
            <span className="font-mono text-slate-200">{filename}</span>
            <span aria-hidden="true">·</span>
            <span>
              {target === 'win-exe-builder'
                ? 'İçerdiği C# otomatik algılama kaynak kodu önizlemesi'
                : `${enabledAppsCount} uygulama kuralı dahil`}
            </span>
          </div>
          <span>
            {power.ecoModeEnabled ? 'Eco Aktif' : 'Eco Kapalı'} ·{' '}
            {power.rgbOffEnabled ? 'OpenRGB Kapatma' : 'RGB Dokunma'} ·{' '}
            {power.screenOffEnabled ? 'Ekran Kapatma' : 'Ekran Açık'}
          </span>
        </div>
        <pre className="max-h-[420px] overflow-auto bg-[#080B12] p-4 font-mono text-xs leading-relaxed text-slate-300">
          <code>{previewContent}</code>
        </pre>
      </div>
    </div>
  );
}
