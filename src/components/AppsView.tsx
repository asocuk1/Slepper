import { useState } from 'react';
import { Plus, Search, Trash2 } from 'lucide-react';
import type { AppCategory, SupportedApp } from '../types/monitor';

interface AppsViewProps {
  apps: SupportedApp[];
  onToggleApp: (id: string) => void;
  onAddCustomApp: (app: Omit<SupportedApp, 'id' | 'enabled' | 'isCustom'>) => void;
  onDeleteCustomApp: (id: string) => void;
}

const CATEGORY_LABELS: { id: 'all' | AppCategory; label: string }[] = [
  { id: 'all', label: 'Tümü' },
  { id: 'game-launcher', label: 'Oyun Başlatıcılar' },
  { id: 'browser', label: 'Tarayıcılar' },
  { id: 'download-manager', label: 'İndirme Yöneticileri' },
  { id: 'custom', label: 'Özel' },
];

export function AppsView({
  apps,
  onToggleApp,
  onAddCustomApp,
  onDeleteCustomApp,
}: AppsViewProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'all' | AppCategory>('all');
  const [showCustomForm, setShowCustomForm] = useState(false);

  const [name, setName] = useState('');
  const [processName, setProcessName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');

  const filtered = apps.filter((app) => {
    const matchesCategory = category === 'all' || app.category === category;
    const q = search.trim().toLowerCase();
    const matchesQuery =
      !q ||
      app.name.toLowerCase().includes(q) ||
      app.processName.toLowerCase().includes(q) ||
      app.description.toLowerCase().includes(q);
    return matchesCategory && matchesQuery;
  });

  const enabledCount = apps.filter((a) => a.enabled).length;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanProc = processName.trim();
    if (!cleanName || !cleanProc) {
      setError('Uygulama adı ve süreç (.exe) adı zorunludur.');
      return;
    }

    onAddCustomApp({
      name: cleanName,
      processName: cleanProc,
      category: 'custom',
      description: description.trim() || 'Özel kullanıcı indirme veya işlem takibi',
      detectionMethod: 'Süreç ağ ve disk etkinliği izleme',
    });

    setName('');
    setProcessName('');
    setDescription('');
    setError('');
    setShowCustomForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-50">
            Desteklenen Uygulamalar
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Şu anda <span className="font-mono text-slate-200 tabular-nums">{enabledCount}</span> /{' '}
            <span className="font-mono text-slate-200 tabular-nums">{apps.length}</span> uygulama
            indirme bitişi için izleniyor.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCustomForm((prev) => !prev)}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 whitespace-nowrap shrink-0 self-start"
        >
          <Plus className="h-4 w-4" />
          Özel Uygulama Ekle
        </button>
      </div>

      {showCustomForm && (
        <form
          onSubmit={handleAdd}
          className="rounded-xl border border-slate-800 bg-[#131A26] p-5 space-y-4"
        >
          <h2 className="font-display text-base font-semibold text-slate-100">
            Yeni İzlenecek Uygulama Tanımla
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label htmlFor="custom-app-name" className="block text-xs font-medium text-slate-300">
                Uygulama Adı
              </label>
              <input
                id="custom-app-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Örn: JDownloader 2"
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="custom-proc-name" className="block text-xs font-medium text-slate-300">
                Süreç (Process) Adı
              </label>
              <input
                id="custom-proc-name"
                type="text"
                value={processName}
                onChange={(e) => setProcessName(e.target.value)}
                placeholder="Örn: JDownloader2.exe"
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-3 py-2 font-mono text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="custom-app-desc" className="block text-xs font-medium text-slate-300">
                Açıklama (İsteğe Bağlı)
              </label>
              <input
                id="custom-app-desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Örn: Büyük arşiv indirmeleri"
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          {error && <p className="text-xs text-rose-400">{error}</p>}

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => {
                setShowCustomForm(false);
                setError('');
              }}
              className="rounded-lg px-4 py-2 text-xs font-medium text-slate-400 hover:text-slate-200"
            >
              İptal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
            >
              Listeye Ekle
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter Row */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-[#131A26] p-1">
          {CATEGORY_LABELS.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                category === cat.id
                  ? 'bg-slate-800 text-slate-50'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            aria-label="Uygulama ara"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Steam, Epic, Chrome ara..."
            className="w-full rounded-lg border border-slate-800 bg-[#131A26] py-2 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Applications Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-[#131A26] p-8 text-center">
          <p className="text-sm font-medium text-slate-200">Aramanızla eşleşen uygulama yok.</p>
          <p className="mt-1 text-xs text-slate-400">
            Farklı bir kategori seçin veya özel bir uygulama tanımlayın.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((app) => (
            <div
              key={app.id}
              className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#131A26] p-5"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span className="font-mono text-slate-300">{app.processName}</span>
                    <span aria-hidden="true">·</span>
                    <span className={app.enabled ? 'text-emerald-400' : 'text-slate-500'}>
                      {app.enabled ? 'İzleniyor' : 'Devre dışı'}
                    </span>
                  </div>
                  <h3 className="mt-1 font-display text-base font-semibold text-slate-50">
                    {app.name}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">{app.description}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {app.isCustom && (
                    <button
                      type="button"
                      onClick={() => onDeleteCustomApp(app.id)}
                      aria-label={`${app.name} uygulamasını sil`}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={app.enabled}
                    aria-label={`${app.name} izlemesini aç veya kapat`}
                    onClick={() => onToggleApp(app.id)}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors ${
                      app.enabled
                        ? 'bg-blue-600'
                        : 'bg-slate-800 ring-1 ring-inset ring-slate-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        app.enabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>

              <div className="mt-4 border-t border-slate-800/80 pt-3 text-xs text-slate-500">
                Algılama yöntemi: <span className="text-slate-400">{app.detectionMethod}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
