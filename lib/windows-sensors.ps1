# Prints one line of JSON every few seconds, with numbers and true/false only.
# The foreground process id is used inside this script to find its GPU use.
# App names, window titles and process ids are never printed.
param([int]$EverySeconds = 3)

Add-Type -TypeDefinition @'
using System;
using System.Collections;
using System.Diagnostics;
using System.Globalization;
using System.Net.NetworkInformation;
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

    static long NetworkBytes() {
        long total = 0;
        foreach (NetworkInterface card in NetworkInterface.GetAllNetworkInterfaces()) {
            // Only cards with a gateway, so virtual adapters are not counted twice
            if (card.OperationalStatus != OperationalStatus.Up) continue;
            if (card.NetworkInterfaceType == NetworkInterfaceType.Loopback) continue;
            if (card.GetIPProperties().GatewayAddresses.Count == 0) continue;
            IPInterfaceStatistics s = card.GetIPStatistics();
            total += s.BytesReceived + s.BytesSent;
        }
        return total;
    }

    public static void Run(int everySeconds) {
        try { SetThreadDpiAwarenessContext(new IntPtr(-4)); } catch { }
        PerformanceCounterCategory gpu = null;
        try { gpu = new PerformanceCounterCategory("GPU Engine"); } catch { }
        while (true) {
            string gpuText = "null", netText = "null";
            try { gpuText = ForegroundGpu(gpu).ToString("0.0", CultureInfo.InvariantCulture); } catch { }
            try { netText = NetworkBytes().ToString(CultureInfo.InvariantCulture); } catch { }
            // Writing fails once the app is gone, which ends this script
            Console.Out.WriteLine("{\"idleSeconds\":" + IdleSeconds().ToString("0", CultureInfo.InvariantCulture)
                + ",\"fullScreen\":" + (FullScreen() ? "true" : "false")
                + ",\"frontScreen\":" + FrontScreen()
                + ",\"foregroundGpu\":" + gpuText + ",\"networkBytes\":" + netText + "}");
            Console.Out.Flush();
            Thread.Sleep(everySeconds * 1000);
        }
    }
}
'@

[Sensors]::Run($EverySeconds)
