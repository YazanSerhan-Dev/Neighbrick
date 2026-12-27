# Prints one line of JSON every few seconds: numbers, true/false, disk letters, and which kind
# of room the app in front belongs to, such as "library" for any web browser.
# The app itself is only looked at inside this script. App names, window titles and process ids
# are never printed. -RoomFor is for the tests: it says which room some made-up apps belong to.
param([int]$EverySeconds = 3, [string]$RoomFor = '')

Add-Type -TypeDefinition @'
using System;
using System.Collections;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Net.NetworkInformation;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

public static class Sensors {
    [StructLayout(LayoutKind.Sequential)] struct LASTINPUTINFO { public uint cbSize; public uint dwTime; }
    [DllImport("user32.dll")] static extern bool GetLastInputInfo(ref LASTINPUTINFO info);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window, out uint pid);
    [StructLayout(LayoutKind.Sequential)] struct RECT { public int left, top, right, bottom; }
    [StructLayout(LayoutKind.Sequential)] struct MONITORINFO { public int cbSize; public RECT monitor, work; public uint flags; }
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr window, out RECT rect);
    [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr window);
    [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr window, int index);
    [DllImport("user32.dll")] static extern int GetClassName(IntPtr window, StringBuilder text, int max);
    [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr window, uint flags);
    [DllImport("user32.dll")] static extern bool GetMonitorInfo(IntPtr monitor, ref MONITORINFO info);
    [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr context);
    [DllImport("shell32.dll")] static extern int SHQueryUserNotificationState(out int state);

    static InstanceDataCollection lastGpu;

    static double IdleSeconds() {
        LASTINPUTINFO info = new LASTINPUTINFO();
        info.cbSize = (uint)Marshal.SizeOf(info);
        if (!GetLastInputInfo(ref info)) return 0;
        return unchecked((uint)Environment.TickCount - info.dwTime) / 1000.0;
    }

    static bool FullScreen() {
        int state;
        // 3 = a game that has taken over the screen completely
        if (SHQueryUserNotificationState(out state) == 0 && state == 3) return true;

        // Windows can miss borderless full screen on a second screen, so measure the front window
        IntPtr window = GetForegroundWindow();
        MONITORINFO info = new MONITORINFO();
        info.cbSize = Marshal.SizeOf(info);
        RECT r;
        if (window == IntPtr.Zero || !GetWindowRect(window, out r) || !GetMonitorInfo(MonitorFromWindow(window, 2), ref info)) return false;
        RECT m = info.monitor;
        if (r.left > m.left || r.top > m.top || r.right < m.right || r.bottom < m.bottom) return false;
        // A maximized window also fills a screen that has no taskbar. That isn't full screen.
        const int CAPTION = 0x00C00000;
        if (IsZoomed(window) || (GetWindowLong(window, -16) & CAPTION) == CAPTION) return false;
        // Neither is the desktop itself
        StringBuilder type = new StringBuilder(64);
        GetClassName(window, type, type.Capacity);
        string name = type.ToString();
        return name != "Progman" && name != "WorkerW" && !name.StartsWith("Windows.UI.Core") && !name.StartsWith("XamlExplorerHost");
    }

    // The screen the front window is on, in real pixels
    static string FrontScreen() {
        MONITORINFO info = new MONITORINFO();
        info.cbSize = Marshal.SizeOf(info);
        if (!GetMonitorInfo(MonitorFromWindow(GetForegroundWindow(), 2), ref info)) return "null";
        RECT r = info.monitor;
        return string.Format(CultureInfo.InvariantCulture, "{{\"x\":{0},\"y\":{1},\"width\":{2},\"height\":{3}}}",
            r.left, r.top, r.right - r.left, r.bottom - r.top);
    }

    static double ForegroundGpu(PerformanceCounterCategory category) {
        uint pid;
        GetWindowThreadProcessId(GetForegroundWindow(), out pid);
        InstanceDataCollection now = category.ReadCategory()["Utilization Percentage"];
        double busiest = 0;
        string prefix = "pid_" + pid + "_";
        if (lastGpu != null && now != null) {
            foreach (DictionaryEntry entry in now) {
                string name = (string)entry.Key;
                if (!name.StartsWith(prefix) || !name.EndsWith("engtype_3d", StringComparison.OrdinalIgnoreCase)) continue;
                InstanceData before = lastGpu[name];
                if (before == null) continue;
                double used = CounterSample.Calculate(before.Sample, ((InstanceData)entry.Value).Sample);
                if (used > busiest) busiest = used;
            }
        }
        lastGpu = now;
        return Math.Min(100, busiest);
    }

    // Which apps belong to which room. Apps that are not listed have no room.
    static readonly string[] Lists = {
        "library chrome msedge firefox opera opera_gx brave vivaldi arc zen librewolf waterfox floorp thorium chromium tor duckduckgo sidekick iexplore safari",
        "radio discord discordptb discordcanary vesktop teams ms-teams msteams slack zoom whatsapp whatsapp.root telegram ayugram signal skype viber messenger element wechat weixin line kakaotalk guilded mumble teamspeak ts3client_win64 webex ciscocollabhost phoneexperiencehost",
        "arcade steam steamwebhelper epicgameslauncher riotclientservices riotclientux leagueclientux leagueclient battle.net galaxyclient ubisoftconnect upc eadesktop xboxpcapp robloxplayerbeta minecraft minecraft.windows minecraftlauncher playnite.desktopapp playnite.fullscreenapp itch heroic retroarch dolphin pcsx2-qt rpcs3 ryujinx duckstation-qt ppssppwindows64 cemu geforcenow",
        "band spotify applemusic itunes amazon~music tidal deezer qobuz foobar2000 musicbee winamp aimp mediamonkey clementine strawberry youtube~music youtube~music~desktop~app cider plexamp roon fl64 fl ableton~live reaper studio~one cubase audacity musescore4 musescore3 vcv~rack bandlab",
        "office winword excel powerpnt outlook olk onenote onenotem msaccess mspub visio winproj soffice.bin notion obsidian evernote acrobat acrord32 foxitpdfreader foxitpdfeditor sumatrapdf pdfxedit thunderbird mailspring wps et wpp onlyoffice desktopeditors todoist ticktick anki zotero logseq joplin notepad notes wordpad calculatorapp hxoutlook hxcalendarappimm microsoft.notes",
        "lab code code~-~insiders cursor windsurf devenv zed idea64 pycharm64 webstorm64 rider64 clion64 goland64 phpstorm64 rubymine64 datagrip64 rustrover64 studio64 eclipse netbeans64 sublime_text notepad++ atom windowsterminal wezterm-gui alacritty conemu64 mintty powershell pwsh powershell_ise cmd conhost git-bash githubdesktop gitkraken fork sourcetree docker~desktop postman insomnia dbeaver ssms arduino~ide matlab rstudio spyder unity unityhub unrealeditor godot claude chatgpt vmware virtualboxvm putty",
        "cinema vlc mpc-hc64 mpc-hc mpc-be64 mpv mpvnet potplayermini64 potplayermini kmplayer64 smplayer microsoft.media.player video.ui wmplayer netflix plex plexhtpc jellyfinmediaplayer kodi stremio stremio-shell-ng disneyplus primevideo twitch",
        "art photoshop illustrator lightroom afterfx adobe~premiere~pro adobe~media~encoder indesign adobe~audition affinity photo designer publisher figma blender krita gimp gimp-2.10 gimp-3 gimp-3.0 inkscape mspaint paintstudio.view paintdotnet clipstudiopaint aseprite resolve capcut kdenlive shotcut obs64 streamlabs~obs canva sketchup rhino cinema~4d maya zbrush coreldrw photos microsoft.photos darktable xd fusion360 substance3d~painter"
    };
    // Games have a thousand names, but they are installed in the same few places
    static readonly string[] GameFolders = {
        @"\steamapps\common\", @"\epic games\", @"\riot games\", @"\xboxgames\", @"\gog games\", @"\gog galaxy\games\", @"\ubisoft game launcher\games\",
        @"\ea games\", @"\origin games\", @"\rockstar games\", @"\battle.net\", @"\minecraft launcher\", @"\.minecraft\", @"\roblox\versions\", @"\blizzard\"
    };
    static System.Collections.Generic.Dictionary<string, string> roomOf;

    public static string Room(string path) {
        if (string.IsNullOrEmpty(path)) return null;
        if (roomOf == null) {
            roomOf = new System.Collections.Generic.Dictionary<string, string>();
            foreach (string list in Lists) {
                string[] words = list.Split(' ');
                for (int i = 1; i < words.Length; i++) roomOf[words[i].Replace('~', ' ')] = words[0];
            }
        }
        path = path.ToLowerInvariant();
        string name = path.Substring(path.LastIndexOf('\\') + 1), room;
        if (name.EndsWith(".exe")) name = name.Substring(0, name.Length - 4);
        if (roomOf.TryGetValue(name, out room)) return room;
        foreach (string folder in GameFolders) if (path.Contains(folder)) return "arcade";
        return null;
    }

    [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(uint access, bool inherit, uint pid);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr handle);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool QueryFullProcessImageName(IntPtr process, uint flags, StringBuilder path, ref int size);
    delegate bool EachWindow(IntPtr window, IntPtr extra);
    [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr parent, EachWindow each, IntPtr extra);

    static string PathOf(uint pid) {
        IntPtr process = OpenProcess(0x1000, false, pid); // only allowed to ask which program it is
        if (process == IntPtr.Zero) return null;
        StringBuilder path = new StringBuilder(1024);
        int size = path.Capacity;
        bool ok = QueryFullProcessImageName(process, 0, path, ref size);
        CloseHandle(process);
        return ok ? path.ToString() : null;
    }

    static string RoomOf(IntPtr window) {
        uint pid;
        GetWindowThreadProcessId(window, out pid);
        string path = PathOf(pid);
        if (path != null && path.EndsWith("\\ApplicationFrameHost.exe", StringComparison.OrdinalIgnoreCase)) {
            // Some Store apps live in a frame that belongs to Windows, so look at what is in the frame
            uint inner = 0, frame = pid;
            EnumChildWindows(window, delegate(IntPtr child, IntPtr extra) {
                uint owner;
                GetWindowThreadProcessId(child, out owner);
                if (owner != frame) inner = owner;
                return inner == 0;
            }, IntPtr.Zero);
            path = inner == 0 ? null : PathOf(inner);
        }
        return Room(path);
    }

    // The volume mixer's list says which apps are making sound. Nothing is listened to.
    [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class SoundDevices { }
    [ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface ISoundDevices { void Skip1(); [PreserveSig] int GetDefaultAudioEndpoint(int flow, int role, out ISoundDevice device); }
    [ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface ISoundDevice { [PreserveSig] int Activate(ref Guid id, int context, IntPtr settings, [MarshalAs(UnmanagedType.IUnknown)] out object result); }
    [ComImport, Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IMixer { void Skip1(); void Skip2(); [PreserveSig] int GetSessionEnumerator(out IMixerList list); }
    [ComImport, Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IMixerList { [PreserveSig] int GetCount(out int count); [PreserveSig] int GetSession(int index, [MarshalAs(UnmanagedType.IUnknown)] out object session); }
    [ComImport, Guid("BFB7FF88-7239-4FC9-8FA2-07C950BE9C6D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IMixerLine {
        [PreserveSig] int GetState(out int state);
        void Skip1(); void Skip2(); void Skip3(); void Skip4(); void Skip5(); void Skip6(); void Skip7(); void Skip8(); void Skip9(); void Skip10();
        [PreserveSig] int GetProcessId(out uint pid);
    }

    static bool MusicPlaying() {
        object devices = new SoundDevices(), mixer = null, line = null;
        ISoundDevice speakers = null;
        IMixerList list = null;
        try {
            Guid id = typeof(IMixer).GUID;
            int count;
            if (((ISoundDevices)devices).GetDefaultAudioEndpoint(0, 1, out speakers) != 0) return false; // no speakers
            if (speakers.Activate(ref id, 23, IntPtr.Zero, out mixer) != 0 || ((IMixer)mixer).GetSessionEnumerator(out list) != 0 || list.GetCount(out count) != 0) return false;
            for (int i = 0; i < count; i++) {
                if (list.GetSession(i, out line) != 0) continue;
                int state; uint pid;
                bool playing = ((IMixerLine)line).GetState(out state) == 0 && state == 1 && ((IMixerLine)line).GetProcessId(out pid) == 0 && Room(PathOf(pid)) == "band";
                Marshal.ReleaseComObject(line);
                line = null;
                if (playing) return true;
            }
            return false;
        } finally {
            foreach (object used in new object[] { line, list, mixer, speakers, devices }) if (used != null) Marshal.ReleaseComObject(used);
        }
    }

    static long received;

    static long NetworkBytes() {
        long total = 0;
        received = 0;
        foreach (NetworkInterface card in NetworkInterface.GetAllNetworkInterfaces()) {
            // Only cards with a gateway, so virtual adapters are not counted twice
            if (card.OperationalStatus != OperationalStatus.Up) continue;
            if (card.NetworkInterfaceType == NetworkInterfaceType.Loopback) continue;
            if (card.GetIPProperties().GatewayAddresses.Count == 0) continue;
            IPInterfaceStatistics s = card.GetIPStatistics();
            total += s.BytesReceived + s.BytesSent;
            received += s.BytesReceived;
        }
        return total;
    }

    [StructLayout(LayoutKind.Sequential)] struct POWER { public byte plugged, flag, percent, saver; public int left, full; }
    [DllImport("kernel32.dll")] static extern bool GetSystemPowerStatus(out POWER power);

    static string Battery() {
        POWER p;
        // 128 = this PC has no battery, 255 = unknown
        if (!GetSystemPowerStatus(out p) || (p.flag & 128) != 0 || p.percent > 100 || p.plugged > 1) return "null";
        return "{\"percent\":" + p.percent + ",\"plugged\":" + (p.plugged == 1 ? "true" : "false") + "}";
    }

    static string Disks() {
        StringBuilder text = new StringBuilder("[");
        foreach (DriveInfo disk in DriveInfo.GetDrives()) {
            try {
                if (disk.DriveType != DriveType.Fixed || !disk.IsReady) continue;
                if (text.Length > 1) text.Append(",");
                text.AppendFormat(CultureInfo.InvariantCulture, "{{\"name\":\"{0}\",\"free\":{1},\"size\":{2}}}", disk.Name[0], disk.AvailableFreeSpace, disk.TotalSize);
            } catch (IOException) { } catch (UnauthorizedAccessException) { }
        }
        return text.Append("]").ToString();
    }

    static object networks;

    // What Windows itself shows near the clock. Asking this sends nothing.
    static string Online() {
        try {
            if (networks == null) networks = Activator.CreateInstance(Type.GetTypeFromCLSID(new Guid("DCB00C01-570F-4A9B-8D69-199FDBA5723B")));
            return (bool)networks.GetType().InvokeMember("IsConnectedToInternet", BindingFlags.GetProperty, null, networks, null) ? "true" : "false";
        } catch { networks = null; return "null"; }
    }

    // Is Windows slowing the processor down because a part of the PC is too hot?
    static bool ProcessorSlowed() {
        InstanceDataCollection zones = new PerformanceCounterCategory("Thermal Zone Information").ReadCategory()["% Passive Limit"];
        foreach (DictionaryEntry zone in zones) {
            long limit = ((InstanceData)zone.Value).RawValue;
            if (limit > 0 && limit < 100) return true;
        }
        return false;
    }

    // NVIDIA's own library. Other graphics cards don't tell how warm they are.
    [DllImport("nvml.dll"), DefaultDllImportSearchPaths(DllImportSearchPath.System32)] static extern int nvmlInit_v2();
    [DllImport("nvml.dll"), DefaultDllImportSearchPaths(DllImportSearchPath.System32)] static extern int nvmlShutdown();
    [DllImport("nvml.dll"), DefaultDllImportSearchPaths(DllImportSearchPath.System32)] static extern int nvmlDeviceGetCount_v2(out uint count);
    [DllImport("nvml.dll"), DefaultDllImportSearchPaths(DllImportSearchPath.System32)] static extern int nvmlDeviceGetHandleByIndex_v2(uint index, out IntPtr card);
    [DllImport("nvml.dll"), DefaultDllImportSearchPaths(DllImportSearchPath.System32)] static extern int nvmlDeviceGetTemperature(IntPtr card, int sensor, out uint degrees);
    [DllImport("nvml.dll"), DefaultDllImportSearchPaths(DllImportSearchPath.System32)] static extern int nvmlDeviceGetCurrentClocksThrottleReasons(IntPtr card, out ulong reasons);
    static bool nvidiaMissing, nvidiaOpen;
    static int degrees = -1;
    static bool graphicsSlowed;

    // Only looks while the graphics card is working, so a sleeping one in a laptop isn't woken up
    static void LookAtGraphics(bool working) {
        bool look = !nvidiaMissing && (working || degrees >= 70);
        degrees = -1;
        graphicsSlowed = false;
        try {
            if (look && !nvidiaOpen) { nvidiaOpen = nvmlInit_v2() == 0; nvidiaMissing = !nvidiaOpen; }
            if (!look && nvidiaOpen) { nvmlShutdown(); nvidiaOpen = false; }
            uint count;
            if (!nvidiaOpen || nvmlDeviceGetCount_v2(out count) != 0) return;
            for (uint i = 0; i < count; i++) {
                IntPtr card; uint warm; ulong reasons;
                if (nvmlDeviceGetHandleByIndex_v2(i, out card) != 0) continue;
                if (nvmlDeviceGetTemperature(card, 0, out warm) == 0 && warm < 150) degrees = Math.Max(degrees, (int)warm);
                // 0x20 and 0x40 = slowed down because of heat
                if (nvmlDeviceGetCurrentClocksThrottleReasons(card, out reasons) == 0 && (reasons & 0x60) != 0) graphicsSlowed = true;
            }
        } catch { nvidiaMissing = true; nvidiaOpen = false; }
    }

    public static void Run(int everySeconds) {
        try { SetThreadDpiAwarenessContext(new IntPtr(-4)); } catch { }
        PerformanceCounterCategory gpu = null;
        try { gpu = new PerformanceCounterCategory("GPU Engine"); } catch { }
        string disks = "[]", online = "null";
        bool slowed = false, noZones = false;
        double busiest = 0;
        bool music = false;
        for (long turn = 0; ; turn++) {
            string gpuText = "null", netText = "null", battery = "null", room = null;
            try { room = RoomOf(GetForegroundWindow()); } catch { }
            if (turn % 2 == 0) try { music = MusicPlaying(); } catch { music = false; }
            try { double used = ForegroundGpu(gpu); busiest = Math.Max(busiest, used); gpuText = used.ToString("0.0", CultureInfo.InvariantCulture); } catch { }
            // Some things change slowly, so they are not looked at every time
            if (turn % 3 == 0) online = Online();
            if (turn % 5 == 0) {
                if (!noZones) try { slowed = ProcessorSlowed(); } catch { noZones = true; slowed = false; }
                LookAtGraphics(busiest >= 25);
                busiest = 0;
            }
            if (turn % 20 == 0) try { disks = Disks(); } catch { }
            try { battery = Battery(); } catch { }
            try { netText = NetworkBytes().ToString(CultureInfo.InvariantCulture); } catch { }
            // Writing fails once the app is gone, which ends this script
            Console.Out.WriteLine("{\"idleSeconds\":" + IdleSeconds().ToString("0", CultureInfo.InvariantCulture)
                + ",\"fullScreen\":" + (FullScreen() ? "true" : "false")
                + ",\"frontScreen\":" + FrontScreen()
                + ",\"room\":" + (room == null ? "null" : "\"" + room + "\"") + ",\"music\":" + (music ? "true" : "false")
                + ",\"foregroundGpu\":" + gpuText + ",\"networkBytes\":" + netText + ",\"received\":" + (netText == "null" ? "null" : received.ToString(CultureInfo.InvariantCulture))
                + ",\"online\":" + online + ",\"battery\":" + battery + ",\"disks\":" + disks
                + ",\"heat\":{\"graphics\":" + (degrees < 0 ? "null" : degrees.ToString(CultureInfo.InvariantCulture))
                + ",\"graphicsSlowed\":" + (graphicsSlowed ? "true" : "false") + ",\"processorSlowed\":" + (slowed ? "true" : "false") + "}}");
            Console.Out.Flush();
            Thread.Sleep(everySeconds * 1000);
        }
    }
}
'@

if ($RoomFor) { $RoomFor.Split('|') | ForEach-Object { $room = [Sensors]::Room($_); if ($room) { $room } else { '-' } } }
else { [Sensors]::Run($EverySeconds) }
