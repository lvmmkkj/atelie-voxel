# Gera dist\Instalador-Estudio-de-Cosmeticos.exe usando o compilador que ja vem no Windows.
$ErrorActionPreference = 'Stop'
$raiz = Split-Path $PSScriptRoot -Parent
$csc = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
New-Item -ItemType Directory -Force "$raiz\dist" | Out-Null
$recursos = 'index.html', 'app.js', 'core.js', 'help.js', 'scenes.js', 'icon.ico' | ForEach-Object { "/resource:$raiz\$_,$_" }
$recursos += 1..4 | ForEach-Object { "/resource:$PSScriptRoot\img\foto$_.jpg,foto$_.jpg" }
& $csc /nologo /codepage:65001 /target:winexe /optimize+ "/win32icon:$raiz\icon.ico" /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:Microsoft.CSharp.dll "/out:$raiz\dist\Instalador-Estudio-de-Cosmeticos.exe" $recursos "$PSScriptRoot\Instalador.cs"
if ($LASTEXITCODE) { throw "Falha ao compilar ($LASTEXITCODE)" }
Write-Host "Pronto: $raiz\dist\Instalador-Estudio-de-Cosmeticos.exe"
& "$PSScriptRoot\sign.ps1"
