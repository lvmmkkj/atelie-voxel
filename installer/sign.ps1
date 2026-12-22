# Assina o instalador com o certificado "lvmmkkj" do usuario atual (cria um na primeira vez).
# shortcut: certificado proprio nao remove o aviso do Windows; para isso, trocar por um certificado de autoridade reconhecida.
$ErrorActionPreference = 'Stop'
$exe = Join-Path (Split-Path $PSScriptRoot -Parent) 'dist\Instalador-Estudio-de-Cosmeticos.exe'
$cert = Get-ChildItem Cert:\CurrentUser\My -CodeSigningCert | Where-Object Subject -eq 'CN=lvmmkkj' | Sort-Object NotAfter -Descending | Select-Object -First 1
if (-not $cert) { $cert = New-SelfSignedCertificate -Type CodeSigningCert -Subject 'CN=lvmmkkj' -FriendlyName 'Estudio de Cosmeticos' -CertStoreLocation Cert:\CurrentUser\My -NotAfter (Get-Date).AddYears(5) }
Set-AuthenticodeSignature $exe $cert -HashAlgorithm SHA256 -TimestampServer 'http://timestamp.digicert.com' | Out-Null
$s = Get-AuthenticodeSignature $exe
if ($s.SignerCertificate.Thumbprint -ne $cert.Thumbprint -or -not $s.TimeStamperCertificate) { throw "Falha ao assinar: $($s.StatusMessage)" }
"Assinado. Impressao digital: $($cert.Thumbprint)" | Tee-Object (Join-Path (Split-Path $exe) 'assinatura.txt')
