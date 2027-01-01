using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Windows;
using System.Windows.Interop;
using Microsoft.Web.WebView2.Core;

namespace Skeg;

// a window around the same app as the website, using its own copy of the files so it opens without a connection
public partial class MainWindow : Window
{
    // the app was called Tallion before. This address and the folder below keep that name, because payments saved earlier are tied to them
    const string Site = "https://app.tallion.example";
    // SKEG_HOME lets the tests use a folder of their own
    static readonly string Home = Environment.GetEnvironmentVariable("SKEG_HOME") ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Tallion");
    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr window, int what, ref int value, int size);

    public MainWindow()
    {
        InitializeComponent();
        SourceInitialized += (_, _) => { int on = 1; _ = DwmSetWindowAttribute(new WindowInteropHelper(this).Handle, 20, ref on, 4); };
        Loaded += async (_, _) => { try { await Open(); } catch (WebView2RuntimeNotFoundException) { Tell("SKEG needs Microsoft Edge WebView2, which is missing on this PC. Install the WebView2 Runtime from Microsoft, then open SKEG again."); } catch (Exception e) { Tell("SKEG couldn't start: " + e.Message); } };
    }

    void Tell(string text) { View.Visibility = Visibility.Collapsed; Trouble.Text = text; Trouble.Visibility = Visibility.Visible; }

    // unpacked once per version. The folder is named after the contents, so an update never mixes with old files
    static string Unpack()
    {
        using var zip = typeof(App).Assembly.GetManifestResourceStream("site.zip")!;
        var to = Path.Combine(Home, "site-" + Convert.ToHexString(SHA256.HashData(zip))[..12]);
        if (File.Exists(Path.Combine(to, "index.html"))) return to;
        zip.Position = 0;
        var half = to + "-" + Environment.ProcessId;
        ZipFile.ExtractToDirectory(zip, half, true);
        try { Directory.Move(half, to); } catch (IOException) when (Directory.Exists(to)) { Directory.Delete(half, true); }
        return to;
    }

    async Task Open()
    {
        var files = await Task.Run(Unpack);
        await View.EnsureCoreWebView2Async(await CoreWebView2Environment.CreateAsync(null, Path.Combine(Home, "data")));
        var web = View.CoreWebView2;
        web.SetVirtualHostNameToFolderMapping("app.tallion.example", files, CoreWebView2HostResourceAccessKind.DenyCors);
        web.Settings.AreDevToolsEnabled = false;
        web.Settings.IsStatusBarEnabled = false;
        web.Settings.IsPasswordAutosaveEnabled = false;
        web.Settings.IsGeneralAutofillEnabled = false;
        // the window only ever shows the app. Other links open in the person's browser
        // a folder has no front page of its own, so "/" is sent to the real file
        web.NavigationStarting += (_, e) => { if (Uri.TryCreate(e.Uri, UriKind.Absolute, out var at) && Ours(e.Uri) && at.AbsolutePath == "/") { e.Cancel = true; web.Navigate(Site + "/index.html" + at.Fragment); } else if (!Ours(e.Uri)) { e.Cancel = true; Outside(e.Uri); } };
        web.NewWindowRequested += (_, e) => { e.Handled = true; if (!Ours(e.Uri)) Outside(e.Uri); };
        web.PermissionRequested += (_, e) => { if (e.PermissionKind != CoreWebView2PermissionKind.ClipboardRead) e.State = CoreWebView2PermissionState.Deny; };
        web.ProcessFailed += (_, e) => { if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited) web.Reload(); else if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.BrowserProcessExited) Dispatcher.Invoke(() => Tell("The window stopped working. Close SKEG and open it again. Your payments are saved.")); };
        web.Navigate(Site + "/index.html");
    }

    static bool Ours(string link) => Uri.TryCreate(link, UriKind.Absolute, out var u) && (u.GetLeftPart(UriPartial.Authority) == Site || link == "about:blank" || u.Scheme == "blob");
    static void Outside(string link) { if (Uri.TryCreate(link, UriKind.Absolute, out var u) && u.Scheme == Uri.UriSchemeHttps) Process.Start(new ProcessStartInfo(u.AbsoluteUri) { UseShellExecute = true }); }
}
