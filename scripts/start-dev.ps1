# #BAGIAN_FILE - Skrip PowerShell untuk memulai lingkungan pengembangan lokal.
# Run from PowerShell: powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\start-dev.ps1
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$secure = Read-Host 'Masukkan SUBMIT_TEST_KEY (bukan Publishable Key)' -AsSecureString
try {
    $env:HELPDESK_DEV_TEST_KEY = [System.Net.NetworkCredential]::new('', $secure).Password
    & node (Join-Path $root 'scripts\dev-server.cjs')
} finally {
    Remove-Item Env:HELPDESK_DEV_TEST_KEY -ErrorAction SilentlyContinue
    Remove-Variable secure -ErrorAction SilentlyContinue
}
