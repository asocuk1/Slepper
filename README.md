# Slepeer

**Slepeer**, bilgisayarınızda süren indirmeler tamamlandığında sistemi otomatik olarak kapatan, uyku moduna alan veya hazırda bekleten; indirme boyunca **kalan süreyi** modern bir arayüzde gösteren ve isteğe bağlı olarak **kaynak tüketimini, RGB aydınlatmayı ve monitör ekranını kapatan** bir masaüstü ve web kontrol uygulamasıdır.

## Hakkında

Bu proje **yapay zeka (AI) desteğiyle** tasarlanmış ve geliştirilmiştir. Amacı; Steam, Epic Games, Google Chrome ve benzeri uygulamalarda büyük dosyalar indirilirken bilgisayarın başında bekleme ihtiyacını ortadan kaldırmak, enerji tüketimini azaltmak ve indirme bittiğinde kullanıcıyı bilgilendirerek sistemi güvenli şekilde kapatmaktır.

> **Hazır Windows Uygulaması:** GitHub deponuzun sağ tarafındaki **Releases** bölümünden doğrudan derlenmiş `Slepeer.exe` dosyasını indirebilirsiniz.

## Özellikler

- **Desteklenen Uygulamalar ve Otomatik Algılama**
  - **Steam** (`steam.exe` · tüm disk kütüphanelerindeki `appmanifest_*.acf` dosyalarından gerçek indirme yüzdesi ve kalan süre okuma)
  - **Epic Games Launcher** (`EpicGamesLauncher.exe` · `.egstore` önbellek ve ağ trafiği takibi)
  - **Google Chrome** (`chrome.exe` · `.crdownload` geçici indirme dosyası izleme)
  - **Battle.net**, **Riot Client**, **EA App**, **Ubisoft Connect**, **Xbox / Microsoft Store**
  - **qBittorrent** (`.!qB` dosya takibi) ve **Internet Download Manager (IDM)**
  - Özel uygulama ve süreç (`.exe`) ekleme desteği
- **Canlı Kalan Süre ve Kuyruk Takibi**
  - Toplam indirme hızı (`MB/s`), kalan veri miktarı (`GB`), ilerleme çubuğu ve tahmini kapanış saati
- **Bildirim ve Güvenli Geri Sayım**
  - İndirme tamamlandığında masaüstü bildirimi ve sesli uyarı
  - Kapatma öncesi iptal edilebilir güvenli geri sayım (`15 sn` – `2 dk`)
- **Güç Tasarrufu, RGB ve Ekran Kontrolü**
  - **Eco Modu:** İşlemci güç limitini düşürme (`powercfg`) ve arka plan uygulamalarının önceliğini azaltma
  - **RGB Kapatma:** OpenRGB CLI entegrasyonu ile kasa, RAM, GPU ve çevre birimi aydınlatmalarını kapatma
  - **Ekran Kapatma:** İndirme sırasında monitör sinyalini kapatma (`SC_MONITORPOWER` / `DPMS`)
- **Doğrudan Windows `.exe` Üretimi**
  - Ek SDK veya üçüncü parti araç gerektirmeden Windows'un yerleşik `.NET Framework` derleyicisiyle tek tıkla derlenen bağımsız `Slepeer.exe` uygulaması

---

## Hızlı Kurulum

### 1. Windows Masaüstü Uygulaması (`Slepeer.exe`)

**Seçenek A — Tek Tıkla Yerel Derleme (Önerilen)**
1. Bu depodaki `desktop/Slepeer-Exe-Olustur.bat` dosyasını indirin (veya web arayüzündeki **EXE İndir** sekmesinden kendi ayarlarınıza özel halini indirin).
2. Dosyaya çift tıklayın. Yerleşik Windows C# derleyicisi (`csc.exe`) ile `Slepeer.exe` otomatik olarak oluşturulup başlatılır.

**Seçenek B — GitHub Actions ile Hazır `.exe` Alma**
- Bu depoyu GitHub'a yüklediğinizde `.github/workflows/ci-and-build.yml` iş akışı otomatik olarak `windows-latest` üzerinde `Slepeer.exe` dosyasını derler ve **Actions -> Slepeer-Windows-EXE** altında indirilebilir hale getirir.

### 2. Web Kontrol Merkezi (Geliştirici Kurulumu)

Gereksinimler: **Node.js 20+**

```bash
# Bağımlılıkları yükleyin
npm install

# Geliştirme sunucusunu başlatın (http://localhost:3000)
npm run dev
```

Diğer komutlar:

```bash
# TypeScript tip kontrolü
npm run lint

# Birim testlerini çalıştır
npm test

# Üretim derlemesi oluştur (dist/)
npm run build
```

---

## Proje Yapısı

```text
.
├── .github/workflows/
│   └── ci-and-build.yml        # Otomatik test ve Windows Slepeer.exe derleme iş akışı
├── desktop/
│   ├── Slepeer.cs              # Otomatik indirme algılayıcılı C# WinForms masaüstü uygulaması
│   ├── Slepeer-Exe-Olustur.bat # Tek tıkla Slepeer.exe oluşturan Windows kurulum betiği
│   ├── slepeer-agent.ps1       # Windows PowerShell arka plan ajanı
│   └── slepeer-agent.sh        # Linux / macOS Bash arka plan ajanı
├── src/
│   ├── components/
│   │   ├── Header.tsx          # Üst gezinme çubuğu ve izleme anahtarı
│   │   ├── OverviewView.tsx    # Kalan süre paneli, aktif indirmeler ve hızlı kontroller
│   │   ├── AppsView.tsx        # Desteklenen uygulamalar ve özel süreç ekleme
│   │   ├── PowerHardwareView.tsx # Eco modu, RGB bölgeleri ve monitör kapatma ayarları
│   │   ├── AgentExportView.tsx # Özel ayarlarla .exe / .cs / .ps1 / .sh üretici
│   │   ├── ShutdownOverlay.tsx # Kapatma öncesi güvenli geri sayım penceresi
│   │   └── ScreenOffOverlay.tsx# Ekran karartma modu
│   ├── data/
│   │   └── defaultData.ts      # Varsayılan desteklenen uygulamalar ve güç ayarları
│   ├── types/
│   │   └── monitor.ts          # TypeScript veri tipleri
│   ├── utils/
│   │   ├── monitorLogic.ts     # Kalan süre, güç tasarrufu ve betik/EXE üreticileri
│   │   ├── monitorLogic.test.ts# Birim testleri (node:test)
│   │   └── soundAndNotify.ts   # Masaüstü bildirimi ve sesli uyarı yardımcıları
│   ├── App.tsx                 # Ana uygulama durumu ve localStorage kalıcılığı
│   ├── index.css               # Tailwind CSS v4 ve tipografi tanımları
│   └── main.tsx                # React giriş noktası
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## Teknolojiler

- **Web Arayüzü:** React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Vite
- **Masaüstü Uygulaması:** C# (.NET Framework WinForms + System Tray + Win32 `user32.dll` / `powercfg` / OpenRGB CLI)
- **Test:** Node.js yerleşik test runner (`node:test`)

## Lisans

Bu proje [MIT Lisansı](LICENSE) ile lisanslanmıştır.
