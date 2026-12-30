using System;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("Ateliê Voxel")]
[assembly: AssemblyProduct("Atelie Voxel")]

static class Atelie
{
    [System.Runtime.InteropServices.DllImport("user32.dll")]
    static extern bool SetProcessDPIAware();

    [STAThread]
    static void Main(string[] args)
    {
        SetProcessDPIAware();
        Application.EnableVisualStyles();
        string foto = null;
        foreach (string a in args) if (a.StartsWith("/foto=")) foto = a.Substring(6);
        string pasta = AppDomain.CurrentDomain.BaseDirectory;
        Form f = new Form { Text = "Ateliê Voxel", BackColor = Color.FromArgb(23, 25, 29), Size = new Size(1440, 900),
            Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath) };
        if (foto == null) f.WindowState = FormWindowState.Maximized;
        else { f.StartPosition = FormStartPosition.Manual; f.Location = new Point(-32000, -32000); f.ShowInTaskbar = false; }
        WebView2 web = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = f.BackColor };
        f.Controls.Add(web);
        f.Load += async delegate
        {
            try
            {
                string dados = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"AtelieVoxel\WebView2");
                await web.EnsureCoreWebView2Async(await CoreWebView2Environment.CreateAsync(null, dados));
                web.CoreWebView2.SetVirtualHostNameToFolderMapping("atelie.local", pasta, CoreWebView2HostResourceAccessKind.Allow);
                web.CoreWebView2.Settings.IsStatusBarEnabled = false;
                web.CoreWebView2.NewWindowRequested += (s, e) => { e.Handled = true; if (e.Uri.StartsWith("https://")) System.Diagnostics.Process.Start(e.Uri); };
                if (foto != null) web.NavigationCompleted += async delegate
                {
                    await System.Threading.Tasks.Task.Delay(2500);
                    try { using (FileStream s = File.Create(foto)) await web.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png, s); }
                    catch (Exception e) { Console.Error.WriteLine(e.Message); }
                    f.Close();
                };
                web.CoreWebView2.Navigate("https://atelie.local/index.html");
            }
            catch (Exception e)
            {
                if (foto == null) MessageBox.Show("Não foi possível abrir o Ateliê. Confira se o \"Microsoft Edge WebView2 Runtime\" está instalado.\n\n" + e.Message, "Ateliê Voxel");
                else File.WriteAllText(foto + ".txt", e.ToString());
                f.Close();
            }
        };
        Application.Run(f);
    }
}
