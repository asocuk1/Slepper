using System;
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

        private readonly string[] watchedProcesses = new string[] { "steam", "EpicGamesLauncher", "chrome", "Battle.net", "qbittorrent" };
        private readonly int idleThresholdBps = 153600;
        private readonly int requiredIdleSeconds = 45;
        private readonly int gracePeriodSeconds = 30;
        private readonly int cpuLimitPercent = 60;
        private readonly bool suspendBackgroundApps = true;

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
            chkEco.Checked = true;
            chkEco.Text = string.Format("Bilgisayar kaynaklarını azalt (Güç Tasarrufu & CPU %{0} sınırı)", cpuLimitPercent);
            chkEco.CheckedChanged += new EventHandler(delegate {
                if (chkEco.Checked) ApplyEcoMode();
            });
            options.Controls.Add(chkEco);

            chkRgb = new CheckBox();
            chkRgb.Location = new Point(18, 48);
            chkRgb.Size = new Size(540, 24);
            chkRgb.Checked = true;
            chkRgb.Text = "RGB aydınlatmayı kapat (OpenRGB yüklüyse otomatik kapatır)";
            chkRgb.CheckedChanged += new EventHandler(delegate {
                if (chkRgb.Checked) TurnOffRgb();
            });
            options.Controls.Add(chkRgb);

            chkScreenOff = new CheckBox();
            chkScreenOff.Location = new Point(18, 80);
            chkScreenOff.Size = new Size(340, 24);
            chkScreenOff.Checked = true;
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
            cmbAction.SelectedIndex = 0;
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
                string epicManifests = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData), @"Epic\EpicGamesLauncher\Data\Manifests");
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
                string defaultSteam = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), @"Steam\steamapps");
                if (Directory.Exists(defaultSteam)) paths.Add(defaultSteam);

                string vdf = Path.Combine(defaultSteam, "libraryfolders.vdf");
                if (File.Exists(vdf))
                {
                    string vdfText = File.ReadAllText(vdf);
                    MatchCollection matches = Regex.Matches(vdfText, @"""path""\s+""([^""]+)""");
                    for (int i = 0; i < matches.Count; i++)
                    {
                        string libRoot = matches[i].Groups[1].Value.Replace(@"\\", @"\");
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
                        Match mTotal = Regex.Match(content, @"""BytesToDownload""\s+""(\d+)""");
                        Match mDone = Regex.Match(content, @"""BytesDownloaded""\s+""(\d+)""");
                        Match mName = Regex.Match(content, @"""name""\s+""([^""]+)""");
                        Match mState = Regex.Match(content, @"""StateFlags""\s+""(\d+)""");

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
                Process.Start("shutdown.exe", "/s /t 5 /c \"Slepeer: Indirmeler tamamlandi.\"");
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
                string openRgb = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"OpenRGB\OpenRGB.exe");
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
