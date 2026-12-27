# Prints one line of JSON every few seconds, with numbers, true/false and disk letters only.
# The foreground process id is used inside this script to find its GPU use.
# App names, window titles and process ids are never printed.
param([int]$EverySeconds = 3)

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
        for (long turn = 0; ; turn++) {
            string gpuText = "null", netText = "null", battery = "null";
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

[Sensors]::Run($EverySeconds)
