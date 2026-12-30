using System;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Reflection;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Instalador do Atelie Voxel")]
[assembly: AssemblyProduct("Atelie Voxel")]
[assembly: AssemblyVersion("2.0.0.0")]

static class Instalador
{
    [System.Runtime.InteropServices.DllImport("user32.dll")]
    static extern bool SetProcessDPIAware();

    const string Nome = "Ateliê Voxel";
    const string Versao = "2.0.0";
    const string Chave = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\AtelieVoxel";
    const string Desinstalador = "Desinstalar.exe";
    const string Programa = "AtelieVoxel.exe";
    static readonly string[] Arquivos = { "index.html", "app.js", "core.js", "shapes.js", "models.js", "view.js", "tools.js", "extras.js", "icon.ico",
        Programa, "Microsoft.Web.WebView2.Core.dll", "Microsoft.Web.WebView2.WinForms.dll", "WebView2Loader.dll" };

    static string PastaPadrao
    {
        get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"Programs\Atelie Voxel"); }
    }

    [STAThread]
    static int Main(string[] args)
    {
        bool silencioso = false, atalhos = true, remover = Path.GetFileName(Application.ExecutablePath).Equals(Desinstalador, StringComparison.OrdinalIgnoreCase);
        string pasta = null;
        foreach (string a in args)
        {
            if (a == "/S") silencioso = true;
            else if (a == "/noshortcuts") atalhos = false;
            else if (a == "/uninstall") remover = true;
            else if (a.StartsWith("/D=")) pasta = a.Substring(3);
        }
        SetProcessDPIAware();
        Application.EnableVisualStyles();
        try
        {
            if (remover) return Remover(Path.GetDirectoryName(Application.ExecutablePath), silencioso);
            if (silencioso) { Console.Error.WriteLine(Instalar(pasta ?? PastaPadrao, atalhos, atalhos)); return 0; }
            Application.Run(Janela(pasta ?? PastaPadrao));
            return 0;
        }
        catch (Exception e)
        {
            Console.Error.WriteLine(e);
            if (!silencioso) MessageBox.Show(e.Message, Nome, MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
    }

    static string Instalar(string pasta, bool registrar, bool areaDeTrabalho, Action<int, string> progresso = null)
    {
        Directory.CreateDirectory(pasta);
        for (int i = 0; i < Arquivos.Length; i++)
        {
            if (progresso != null) progresso(i * 70 / Arquivos.Length, "Copiando " + Arquivos[i]);
            using (Stream origem = Assembly.GetExecutingAssembly().GetManifestResourceStream(Arquivos[i]))
            using (FileStream destino = File.Create(Path.Combine(pasta, Arquivos[i])))
                origem.CopyTo(destino);
        }
        if (!registrar) return null;

        string desinstalador = Path.Combine(pasta, Desinstalador);
        File.Copy(Application.ExecutablePath, desinstalador, true);
        string aviso = null;
        if (progresso != null) progresso(75, "Criando atalhos");
        foreach (string atalho in areaDeTrabalho ? new[] { AtalhoMenu, AtalhoArea } : new[] { AtalhoMenu })
            try { Atalho(atalho, pasta); }
            catch (Exception e) { aviso = "Um atalho não pôde ser criado: " + e.Message; }
        if (progresso != null) progresso(90, "Registrando o programa");
        try
        {
            using (RegistryKey k = Registry.CurrentUser.CreateSubKey(Chave))
            {
                k.SetValue("DisplayName", Nome);
                k.SetValue("DisplayVersion", Versao);
                k.SetValue("DisplayIcon", Path.Combine(pasta, "icon.ico"));
                k.SetValue("Publisher", "yngs.dev");
                k.SetValue("InstallLocation", pasta);
                k.SetValue("UninstallString", "\"" + desinstalador + "\"");
                k.SetValue("QuietUninstallString", "\"" + desinstalador + "\" /S");
                k.SetValue("NoModify", 1, RegistryValueKind.DWord);
                k.SetValue("NoRepair", 1, RegistryValueKind.DWord);
            }
        }
        catch (Exception e) { Console.Error.WriteLine(e.Message); aviso = (aviso + " O programa não entrou na lista de aplicativos do Windows; para remover, use o Desinstalar.exe.").Trim(); }
        if (progresso != null) progresso(100, "Concluído");
        return aviso;
    }

    static string AtalhoMenu { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), Nome + ".lnk"); } }
    static string AtalhoArea { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), Nome + ".lnk"); } }

    static void Atalho(string caminho, string pasta)
    {
        dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
        dynamic atalho = shell.CreateShortcut(caminho);
        atalho.TargetPath = Path.Combine(pasta, Programa);
        atalho.Arguments = "";
        atalho.WorkingDirectory = pasta;
        atalho.Description = "Crie cosméticos para Minecraft";
        atalho.Save();
    }

    static int Remover(string pasta, bool silencioso)
    {
        if (!silencioso && MessageBox.Show("Remover o " + Nome + " deste computador?\n\nOs projetos que você salvou continuam onde estão.", Nome,
            MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes) return 0;
        foreach (string nome in Arquivos) File.Delete(Path.Combine(pasta, nome));
        try { File.Delete(AtalhoMenu); File.Delete(AtalhoArea); } catch (Exception) { }
        try { Registry.CurrentUser.DeleteSubKeyTree(Chave, false); } catch (Exception) { }
        if (!silencioso) MessageBox.Show("Removido.", Nome);
        Process.Start(new ProcessStartInfo("cmd.exe", "/c ping -n 3 127.0.0.1 >nul & del \"" + Application.ExecutablePath + "\" & rmdir \"" + pasta + "\"")
        { WindowStyle = ProcessWindowStyle.Hidden, CreateNoWindow = true, UseShellExecute = false, WorkingDirectory = Path.GetTempPath() });
        return 0;
    }

    static readonly Color Fundo = Color.FromArgb(23, 24, 29), Painel = Color.FromArgb(31, 33, 40), Texto = Color.FromArgb(232, 233, 238),
        Suave = Color.FromArgb(150, 155, 172), Destaque = Color.FromArgb(99, 102, 241);

    static readonly string[,] Fotos = {
        { "foto1.jpg", "Monte o seu cosmético", "Modelos prontos ou cubo por cubo." },
        { "foto2.jpg", "Pinte no 3D", "Ou direto na textura, com pincel espelhado." },
        { "foto3.jpg", "Anime", "Quadros-chave, poses e gravação de vídeo." },
        { "foto4.jpg", "Do tamanho que quiser", "Asas gigantes, pets, auras e mais." } };

    static Label Rotulo(string texto, int x, int y, int largura, float tamanho, Color cor, string fonte = "Segoe UI")
    {
        return new Label { Text = texto, Location = new Point(x, y), MaximumSize = new Size(largura, 0), AutoSize = true,
            Font = new Font(fonte, tamanho), ForeColor = cor, BackColor = Color.Transparent, UseMnemonic = false };
    }

    static Button Botao(string nome, string texto, int x, bool principal)
    {
        Button b = new Button { Name = nome, Text = texto, Location = new Point(x, 450), Size = new Size(120, 36), FlatStyle = FlatStyle.Flat,
            BackColor = principal ? Destaque : Painel, ForeColor = Color.White, Cursor = Cursors.Hand };
        b.FlatAppearance.BorderSize = 0;
        b.FlatAppearance.MouseOverBackColor = principal ? Color.FromArgb(124, 127, 255) : Color.FromArgb(45, 48, 58);
        return b;
    }

    static CheckBox Opcao(string texto, int y)
    {
        return new CheckBox { Text = texto, Checked = true, AutoSize = true, Location = new Point(34, y), Cursor = Cursors.Hand };
    }

    static Form Janela(string padrao)
    {
        Form f = new Form { Text = "Instalação do " + Nome, FormBorderStyle = FormBorderStyle.FixedSingle, MaximizeBox = false,
            StartPosition = FormStartPosition.CenterScreen, BackColor = Fundo, ForeColor = Texto, Font = new Font("Segoe UI", 10f) };
        f.SuspendLayout();
        f.AutoScaleDimensions = new SizeF(96f, 96f);
        f.AutoScaleMode = AutoScaleMode.Dpi;
        f.ClientSize = new Size(820, 510);
        f.Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);

        Image[] imagens = new Image[Fotos.GetLength(0)];
        for (int i = 0; i < imagens.Length; i++) imagens[i] = Image.FromStream(Assembly.GetExecutingAssembly().GetManifestResourceStream(Fotos[i, 0]));
        int atual = 0;
        PictureBox foto = new PictureBox { Location = new Point(0, 0), Size = new Size(330, 510) };
        foto.Paint += delegate(object s, PaintEventArgs e)
        {
            Graphics g = e.Graphics;
            float w = foto.Width, h = foto.Height, k = w / 330f;
            Image img = imagens[atual];
            float escala = Math.Max(w / img.Width, h / img.Height);
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            g.DrawImage(img, (w - img.Width * escala) / 2, (h - img.Height * escala) / 2, img.Width * escala, img.Height * escala);
            using (LinearGradientBrush sombra = new LinearGradientBrush(new RectangleF(0, h * 0.6f - 1, w, h * 0.4f + 2), Color.Transparent, Color.FromArgb(235, 10, 11, 16), 90f))
                g.FillRectangle(sombra, 0, h * 0.6f, w, h * 0.4f);
            g.TextRenderingHint = System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;
            using (Font t1 = new Font("Segoe UI Semibold", 13f)) using (Font t2 = new Font("Segoe UI", 9.5f)) using (Brush cinza = new SolidBrush(Color.FromArgb(205, 208, 220)))
            {
                g.DrawString(Fotos[atual, 1], t1, Brushes.White, new RectangleF(18 * k, h - 106 * k, w - 30 * k, 30 * k));
                g.DrawString(Fotos[atual, 2], t2, cinza, new RectangleF(19 * k, h - 74 * k, w - 30 * k, 36 * k));
            }
            for (int i = 0; i < imagens.Length; i++)
                using (Brush b = new SolidBrush(i == atual ? Destaque : Color.FromArgb(110, 255, 255, 255)))
                    g.FillRectangle(b, (20 + i * 26) * k, h - 26 * k, 20 * k, 4 * k);
        };
        Timer relogio = new Timer { Interval = 3500 };
        relogio.Tick += delegate { atual = (atual + 1) % imagens.Length; foto.Invalidate(); };
        relogio.Start();
        f.FormClosed += delegate { relogio.Dispose(); };

        Panel[] paginas = new Panel[4];
        for (int i = 0; i < paginas.Length; i++) paginas[i] = new Panel { Location = new Point(330, 0), Size = new Size(490, 436), Visible = i == 0 };

        paginas[0].Controls.Add(Rotulo("Bem-vindo ao", 32, 36, 430, 12f, Suave));
        paginas[0].Controls.Add(Rotulo(Nome, 28, 60, 450, 22f, Color.White, "Segoe UI Semibold"));
        paginas[0].Controls.Add(Rotulo("Crie cosméticos para Minecraft com prévia 3D em tempo real, sem precisar saber modelagem.", 32, 120, 420, 10.5f, Suave));
        string[,] itens = { { "Construa", "Modelos prontos ou bloco por bloco." }, { "Pinte e anime", "Direto no modelo ou na textura." },
            { "Fotografe", "Foto e vídeo da sua criação." }, { "Exporte", "Blockbench, Bedrock, Java, OBJ e PNG." } };
        for (int i = 0; i < 4; i++)
        {
            paginas[0].Controls.Add(new Panel { Location = new Point(34, 190 + i * 56), Size = new Size(4, 38), BackColor = Destaque });
            paginas[0].Controls.Add(Rotulo(itens[i, 0], 48, 188 + i * 56, 400, 10.5f, Texto, "Segoe UI Semibold"));
            paginas[0].Controls.Add(Rotulo(itens[i, 1], 48, 209 + i * 56, 400, 9.5f, Suave));
        }

        paginas[1].Controls.Add(Rotulo("Opções de instalação", 28, 36, 450, 18f, Color.White, "Segoe UI Semibold"));
        paginas[1].Controls.Add(Rotulo("Instala só para o seu usuário, sem pedir administrador.", 32, 80, 420, 10f, Suave));
        paginas[1].Controls.Add(Rotulo("Pasta de instalação", 32, 134, 420, 10f, Texto, "Segoe UI Semibold"));
        TextBox caixa = new TextBox { Name = "pasta", Text = padrao, Location = new Point(34, 162), Width = 330, BackColor = Painel, ForeColor = Texto, BorderStyle = BorderStyle.FixedSingle };
        Button procurar = Botao("procurar", "Procurar", 374, false);
        procurar.Location = new Point(374, 159);
        procurar.Size = new Size(84, 30);
        procurar.Click += delegate
        {
            using (FolderBrowserDialog d = new FolderBrowserDialog())
                if (d.ShowDialog(f) == DialogResult.OK) caixa.Text = Path.Combine(d.SelectedPath, "Atelie Voxel");
        };
        CheckBox area = Opcao("Criar atalho na área de trabalho", 228);
        paginas[1].Controls.AddRange(new Control[] { caixa, procurar, area, Rotulo("Um atalho no menu Iniciar também é criado.", 34, 262, 420, 9.5f, Suave),
            Rotulo("Espaço necessário: cerca de 1 MB", 34, 390, 420, 9.5f, Suave) });

        paginas[2].Controls.Add(Rotulo("Instalando…", 28, 140, 450, 18f, Color.White, "Segoe UI Semibold"));
        Label etapa = Rotulo("Preparando", 32, 188, 420, 10f, Suave);
        Panel trilho = new Panel { Location = new Point(34, 222), Size = new Size(424, 8), BackColor = Painel };
        Panel cheio = new Panel { Location = new Point(0, 0), Size = new Size(0, 8), BackColor = Destaque };
        trilho.Controls.Add(cheio);
        paginas[2].Controls.AddRange(new Control[] { etapa, trilho });

        paginas[3].Controls.Add(Rotulo("✓", 26, 50, 100, 40f, Destaque, "Segoe UI Semibold"));
        paginas[3].Controls.Add(Rotulo("Tudo pronto!", 28, 138, 450, 22f, Color.White, "Segoe UI Semibold"));
        paginas[3].Controls.Add(Rotulo("O " + Nome + " foi instalado. Escolha um modelo, mude as cores e comece a criar.", 32, 192, 420, 10.5f, Suave));
        CheckBox abrir = Opcao("Abrir o " + Nome + " agora", 270);
        Label alerta = Rotulo("", 32, 320, 420, 9.5f, Color.FromArgb(251, 191, 36));
        paginas[3].Controls.AddRange(new Control[] { abrir, alerta });

        Button voltar = Botao("voltar", "Voltar", 424, false), avancar = Botao("avancar", "Avançar", 552, true), cancelar = Botao("cancelar", "Cancelar", 680, false);
        voltar.Visible = false;
        int pagina = 0;
        Action<int> mostrar = delegate(int n)
        {
            pagina = n;
            for (int i = 0; i < paginas.Length; i++) paginas[i].Visible = i == n;
            voltar.Visible = n == 1;
            avancar.Text = n == 1 ? "Instalar" : n == 3 ? "Concluir" : "Avançar";
            avancar.Enabled = n != 2;
            cancelar.Visible = n < 2;
            if (n == 3) avancar.Location = cancelar.Location;
        };
        voltar.Click += delegate { mostrar(0); };
        cancelar.Click += delegate { f.Close(); };
        avancar.Click += delegate
        {
            if (pagina == 0) { mostrar(1); return; }
            if (pagina == 3)
            {
                if (abrir.Checked)
                    try { Process.Start(File.Exists(AtalhoMenu) ? AtalhoMenu : Path.Combine(caixa.Text.Trim(), Programa)); }
                    catch (Exception e) { MessageBox.Show("Instalado, mas não foi possível abrir: " + e.Message, Nome); }
                f.Close();
                return;
            }
            mostrar(2);
            try
            {
                string aviso = Instalar(caixa.Text.Trim(), true, area.Checked, delegate(int p, string s)
                {
                    cheio.Width = trilho.Width * p / 100;
                    etapa.Text = s;
                    Application.DoEvents();
                });
                alerta.Text = aviso ?? "";
                mostrar(3);
            }
            catch (Exception e)
            {
                mostrar(1);
                MessageBox.Show(f, "Não foi possível instalar: " + e.Message, Nome, MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        };
        f.AcceptButton = avancar;
        f.Controls.Add(foto);
        f.Controls.AddRange(paginas);
        f.Controls.AddRange(new Control[] { voltar, avancar, cancelar });
        f.ResumeLayout(false);
        return f;
    }
}
