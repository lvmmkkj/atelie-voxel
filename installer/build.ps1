$ErrorActionPreference = 'Stop'
$raiz = Split-Path $PSScriptRoot -Parent
$csc = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
New-Item -ItemType Directory -Force "$raiz\dist" | Out-Null
$lib = "$PSScriptRoot\lib"
$dlls = 'Microsoft.Web.WebView2.Core.dll', 'Microsoft.Web.WebView2.WinForms.dll', 'WebView2Loader.dll'
if ($dlls | Where-Object { -not (Test-Path "$lib\$_") }) {
    New-Item -ItemType Directory -Force $lib | Out-Null
    Invoke-WebRequest 'https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.4443.33/microsoft.web.webview2.1.0.4443.33.nupkg' -OutFile "$lib\webview2.zip" -UseBasicParsing
    if ((Get-FileHash "$lib\webview2.zip").Hash -ne 'A570CB0767DB31C525040C4F889AA32CEDBD71FF92D5FC2E0E98B85F9530D44B') { throw 'Kit WebView2 diferente do esperado' }
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $zip = [IO.Compression.ZipFile]::OpenRead("$lib\webview2.zip")
    foreach ($e in $zip.Entries) { if ($dlls -contains $e.Name -and $e.FullName -match '^(lib/net462|runtimes/win-x64/native)/') { [IO.Compression.ZipFileExtensions]::ExtractToFile($e, "$lib\$($e.Name)", $true) } }
    $zip.Dispose()
    Remove-Item "$lib\webview2.zip"
}
& $csc /nologo /codepage:65001 /target:winexe /platform:x64 /optimize+ "/win32icon:$raiz\icon.ico" /r:System.Windows.Forms.dll /r:System.Drawing.dll "/r:$lib\Microsoft.Web.WebView2.Core.dll" "/r:$lib\Microsoft.Web.WebView2.WinForms.dll" "/out:$raiz\dist\AtelieVoxel.exe" "$PSScriptRoot\Atelie.cs"
if ($LASTEXITCODE) { throw "Falha ao compilar o programa ($LASTEXITCODE)" }
$recursos = 'index.html', 'app.js', 'core.js', 'shapes.js', 'models.js', 'view.js', 'tools.js', 'extras.js', 'icon.ico' | ForEach-Object { "/resource:$raiz\$_,$_" }
$recursos += @("$raiz\dist\AtelieVoxel.exe") + ($dlls | ForEach-Object { "$lib\$_" }) | ForEach-Object { "/resource:$_,$(Split-Path $_ -Leaf)" }
$recursos += 1..4 | ForEach-Object { "/resource:$PSScriptRoot\img\foto$_.jpg,foto$_.jpg" }
& $csc /nologo /codepage:65001 /target:winexe /optimize+ "/win32icon:$raiz\icon.ico" /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:Microsoft.CSharp.dll "/out:$raiz\dist\Instalador-Atelie-Voxel.exe" $recursos "$PSScriptRoot\Instalador.cs"
if ($LASTEXITCODE) { throw "Falha ao compilar ($LASTEXITCODE)" }
Write-Host "Pronto: $raiz\dist\Instalador-Atelie-Voxel.exe"
& "$PSScriptRoot\sign.ps1"
