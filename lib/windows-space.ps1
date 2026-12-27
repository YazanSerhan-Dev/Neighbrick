# Adds up the big places on one disk. Runs only when you press "See what's big".
# Prints one line of JSON per place. The app shows them to you and then forgets them.
param([ValidatePattern('^[A-Z]$')][string]$Disk = 'C', [int]$Seconds = 25)

Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

public static class Space {
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode, Pack = 4)] struct FOUND {
        public uint attributes; public long created, used, written; public uint sizeHigh, sizeLow, tag, other;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)] public string name;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 14)] public string shortName;
    }
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindFirstFileExW(string path, int level, out FOUND found, int search, IntPtr filter, int flags);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool FindNextFileW(IntPtr handle, out FOUND found);
    [DllImport("kernel32.dll")] static extern bool FindClose(IntPtr handle);
    [StructLayout(LayoutKind.Sequential)] struct BIN { public int size; public long bytes, items; }
    [DllImport("shell32.dll", CharSet = CharSet.Unicode)] static extern int SHQueryRecycleBinW(string root, ref BIN info);
    [DllImport("shell32.dll", CharSet = CharSet.Unicode)] static extern int SHGetKnownFolderPath(ref Guid id, uint flags, IntPtr token, out IntPtr path);

    class Place { public string kind, name; public List<string> paths = new List<string>(); }

    static string Downloads() {
        Guid id = new Guid("374DE290-123F-4565-9164-39C4925E467B");
        IntPtr text;
        if (SHGetKnownFolderPath(ref id, 0, IntPtr.Zero, out text) != 0) return null;
        try { return Marshal.PtrToStringUni(text); } finally { Marshal.FreeCoTaskMem(text); }
    }

    static long Measure(string start, DateTime until, ref bool more) {
        long total = 0;
        Stack<string> todo = new Stack<string>();
        todo.Push(start.TrimEnd('\\'));
        while (todo.Count > 0) {
            if (DateTime.UtcNow > until) { more = true; break; }
            string folder = todo.Pop();
            FOUND f;
            IntPtr handle = FindFirstFileExW("\\\\?\\" + folder + "\\*", 1, out f, 0, IntPtr.Zero, 2);
            if (handle == new IntPtr(-1)) continue;
            do {
                bool isFolder = (f.attributes & 0x10) != 0, isLink = (f.attributes & 0x400) != 0 && (f.tag == 0xA0000003 || f.tag == 0xA000000C);
                if (isLink || f.name == "." || f.name == "..") continue;
                if (isFolder) todo.Push(folder + "\\" + f.name);
                // Files that are only in the cloud take up no room here
                else if ((f.attributes & 0x401000) == 0) total += ((long)f.sizeHigh << 32) + f.sizeLow;
            } while (FindNextFileW(handle, out f));
            FindClose(handle);
        }
        return total;
    }

    static string Quote(string text) {
        StringBuilder s = new StringBuilder("\"");
        foreach (char c in text) if (c < 32 || c > 126 || c == '"' || c == '\\') s.AppendFormat("\\u{0:x4}", (int)c); else s.Append(c);
        return s.Append('"').ToString();
    }

    public static void Run(string disk, int seconds) {
        string root = disk + ":\\";
        DateTime until = DateTime.UtcNow.AddSeconds(seconds);
        List<Place> places = new List<Place>();
        HashSet<string> known = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        Action<string, string, string> add = (kind, name, path) => {
            if (string.IsNullOrEmpty(path) || !path.StartsWith(root, StringComparison.OrdinalIgnoreCase) || !known.Add(path.TrimEnd('\\'))) return;
            Place same = places.Find(p => p.kind == kind && kind == "programs");
            if (same == null) { same = new Place { kind = kind, name = name }; places.Add(same); }
            same.paths.Add(path);
        };
        add("folder", "Downloads", Downloads());
        add("folder", "Desktop", Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory));
        add("folder", "Documents", Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments));
        add("folder", "Pictures", Environment.GetFolderPath(Environment.SpecialFolder.MyPictures));
        add("folder", "Videos", Environment.GetFolderPath(Environment.SpecialFolder.MyVideos));
        add("folder", "Music", Environment.GetFolderPath(Environment.SpecialFolder.MyMusic));
        add("temp", "Temporary files", Path.GetTempPath());
        add("programs", "Programs", Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles));
        add("programs", "Programs", Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86));
        HashSet<string> skip = new HashSet<string>(new[] { "Windows", "Users", "ProgramData", "Program Files", "Program Files (x86)", "Recovery", "PerfLogs" }, StringComparer.OrdinalIgnoreCase);
        try {
            foreach (DirectoryInfo folder in new DirectoryInfo(root).GetDirectories()) {
                if (skip.Contains(folder.Name) || folder.Name.StartsWith("$") || (folder.Attributes & (FileAttributes.System | FileAttributes.Hidden)) != 0) continue;
                add("folder", folder.Name, folder.FullName);
            }
        } catch { }

        BIN bin = new BIN();
        bin.size = Marshal.SizeOf(bin);
        if (SHQueryRecycleBinW(root, ref bin) == 0) Console.Out.WriteLine("{\"kind\":\"bin\",\"name\":\"Recycle Bin\",\"path\":null,\"bytes\":" + bin.bytes + ",\"more\":false}");

        int next = -1;
        Thread[] workers = new Thread[3];
        for (int i = 0; i < workers.Length; i++) {
            workers[i] = new Thread(() => {
                int n;
                while ((n = Interlocked.Increment(ref next)) < places.Count) {
                    bool more = false;
                    long bytes = 0;
                    foreach (string path in places[n].paths) bytes += Measure(path, until, ref more);
                    string line = "{\"kind\":\"" + places[n].kind + "\",\"name\":" + Quote(places[n].name) + ",\"path\":" + Quote(places[n].paths[0]) + ",\"bytes\":" + bytes + ",\"more\":" + (more ? "true" : "false") + "}";
                    lock (places) { Console.Out.WriteLine(line); Console.Out.Flush(); }
                }
            });
            workers[i].Start();
        }
        foreach (Thread worker in workers) worker.Join();
    }
}
'@

[Space]::Run($Disk, $Seconds)
