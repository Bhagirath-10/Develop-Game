using System;
using System.Collections.Generic;
using System.IO;

namespace Rathayuga.Save
{
    /// <summary>
    /// The small file system the save service uses: one flat folder of files with simple names
    /// ("manual_03.rysave", "auto_1.rysave.bak"). Behind an interface so tests use memory,
    /// the PC and phones use a folder on disk, and a console or cloud store can be added later.
    /// Implementations must be safe to call from a worker thread.
    /// </summary>
    public interface IFileStore
    {
        bool Exists(string name);

        /// <summary>The whole file, or null if there is no such file.</summary>
        byte[] Read(string name);

        /// <summary>Writes the whole file (replacing it) and flushes it to the disk before returning.</summary>
        void Write(string name, byte[] data);

        /// <summary>Renames a file. If "to" already exists it is replaced. False if "from" does not exist.</summary>
        bool Move(string from, string to);

        /// <summary>Deletes a file. False if it was not there.</summary>
        bool Delete(string name);

        /// <summary>All file names, sorted.</summary>
        IReadOnlyList<string> List();
    }

    /// <summary>Checks file names: plain names only, no folders.</summary>
    public static class FileNames
    {
        public static void Check(string name)
        {
            if (string.IsNullOrEmpty(name)) throw new ArgumentException("Empty file name.");
            if (name.IndexOf('/') >= 0 || name.IndexOf('\\') >= 0 || name.IndexOf(':') >= 0 || name == "." || name == "..")
                throw new ArgumentException("A save file name must be a plain name without folders: " + name);
        }
    }

    /// <summary>Files kept in memory. For tests (and a "no disk" fallback).</summary>
    public sealed class MemoryFileStore : IFileStore
    {
        private readonly Dictionary<string, byte[]> _files = new Dictionary<string, byte[]>(StringComparer.Ordinal);
        private readonly object _lock = new object();

        /// <summary>
        /// Test hook: called before every Move with (from, to). Throw from it to act like the game
        /// was stopped in the middle of a save (power cut, app killed).
        /// </summary>
        public Action<string, string> BeforeMove;

        public bool Exists(string name)
        {
            FileNames.Check(name);
            lock (_lock) return _files.ContainsKey(name);
        }

        public byte[] Read(string name)
        {
            FileNames.Check(name);
            lock (_lock) return _files.TryGetValue(name, out byte[] d) ? (byte[])d.Clone() : null;
        }

        public void Write(string name, byte[] data)
        {
            FileNames.Check(name);
            if (data == null) throw new ArgumentNullException(nameof(data));
            lock (_lock) _files[name] = (byte[])data.Clone();
        }

        public bool Move(string from, string to)
        {
            FileNames.Check(from);
            FileNames.Check(to);
            BeforeMove?.Invoke(from, to);
            lock (_lock)
            {
                if (!_files.TryGetValue(from, out byte[] d)) return false;
                _files.Remove(from);
                _files[to] = d;
                return true;
            }
        }

        public bool Delete(string name)
        {
            FileNames.Check(name);
            lock (_lock) return _files.Remove(name);
        }

        public IReadOnlyList<string> List()
        {
            lock (_lock)
            {
                var names = new List<string>(_files.Keys);
                names.Sort(StringComparer.Ordinal);
                return names;
            }
        }
    }

    /// <summary>
    /// Files in a folder on disk. In Unity the glue passes Application.persistentDataPath + "/saves".
    /// The folder is made if it is missing.
    /// </summary>
    public sealed class FolderFileStore : IFileStore
    {
        private readonly object _lock = new object();

        public string Folder { get; }

        public FolderFileStore(string folder)
        {
            if (string.IsNullOrEmpty(folder)) throw new ArgumentException("No save folder given.");
            Folder = Path.GetFullPath(folder);
            Directory.CreateDirectory(Folder);
        }

        private string Full(string name)
        {
            FileNames.Check(name);
            return Path.Combine(Folder, name);
        }

        public bool Exists(string name) => File.Exists(Full(name));

        public byte[] Read(string name)
        {
            string path = Full(name);
            lock (_lock) return File.Exists(path) ? File.ReadAllBytes(path) : null;
        }

        public void Write(string name, byte[] data)
        {
            if (data == null) throw new ArgumentNullException(nameof(data));
            string path = Full(name);
            lock (_lock)
            {
                using (var fs = new FileStream(path, FileMode.Create, FileAccess.Write, FileShare.None))
                {
                    fs.Write(data, 0, data.Length);
                    fs.Flush(true); // really on the disk, not only in the OS cache
                }
            }
        }

        public bool Move(string from, string to)
        {
            string a = Full(from), b = Full(to);
            lock (_lock)
            {
                if (!File.Exists(a)) return false;
                if (File.Exists(b)) File.Delete(b);
                File.Move(a, b);
                return true;
            }
        }

        public bool Delete(string name)
        {
            string path = Full(name);
            lock (_lock)
            {
                if (!File.Exists(path)) return false;
                File.Delete(path);
                return true;
            }
        }

        public IReadOnlyList<string> List()
        {
            var names = new List<string>();
            foreach (string f in Directory.GetFiles(Folder)) names.Add(Path.GetFileName(f));
            names.Sort(StringComparer.Ordinal);
            return names;
        }
    }
}
