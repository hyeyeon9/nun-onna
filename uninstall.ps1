# 눈 온나 — Windows 삭제 스크립트
# powershell -c "irm https://raw.githubusercontent.com/YOUR-GITHUB-ID/nun-onna/main/uninstall.ps1 | iex"
$ErrorActionPreference = 'SilentlyContinue'

$AppName    = 'NunOnna'
$InstallDir = Join-Path $env:LOCALAPPDATA $AppName
$Exe        = Join-Path $InstallDir "$AppName.exe"

if (Test-Path $Exe) {
  # 로그인 자동 실행 해제
  Start-Process -FilePath $Exe -ArgumentList '--uninstall' -Wait
}
Get-Process -Name $AppName | Stop-Process -Force
Start-Sleep -Milliseconds 500

Remove-Item $InstallDir -Recurse -Force
Remove-Item (Join-Path ([Environment]::GetFolderPath('Programs')) '눈 온나.lnk') -Force
Remove-Item (Join-Path $env:APPDATA $AppName) -Recurse -Force

Write-Host ''
Write-Host '  ✓ 눈 온나를 지웠어요. 다음 겨울에 또 만나요 ❄'
Write-Host ''
