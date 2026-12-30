$ErrorActionPreference = 'Stop'
$cert = Get-ChildItem Cert:\CurrentUser\My -CodeSigningCert | Where-Object Subject -eq 'CN=lvmmkkj' | Sort-Object NotAfter -Descending | Select-Object -First 1
if (-not $cert) { throw 'Certificado CN=lvmmkkj nao encontrado.' }
$senha = [guid]::NewGuid().ToString('N')
$pfx = Join-Path $env:TEMP "$([guid]::NewGuid()).pfx"
try {
    Export-PfxCertificate $cert -FilePath $pfx -Password (ConvertTo-SecureString $senha -AsPlainText -Force) | Out-Null
    [Convert]::ToBase64String([IO.File]::ReadAllBytes($pfx)) | gh secret set CERT_PFX --repo lvmmkkj/atelie-voxel
    if ($LASTEXITCODE) { throw 'Falha ao gravar CERT_PFX.' }
    $senha | gh secret set CERT_SENHA --repo lvmmkkj/atelie-voxel
    if ($LASTEXITCODE) { throw 'Falha ao gravar CERT_SENHA.' }
    "Pronto. Impressao digital: $($cert.Thumbprint)"
} finally {
    Remove-Item $pfx -ErrorAction SilentlyContinue
}
