# 눈 온나 — Windows 설치 스크립트
# powershell -c "irm https://raw.githubusercontent.com/YOUR-GITHUB-ID/nun-onna/main/install.ps1 | iex"
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'   # 다운로드 속도 개선

$Repo       = 'YOUR-GITHUB-ID/nun-onna'
$AppName    = 'NunOnna'
$InstallDir = Join-Path $env:LOCALAPPDATA $AppName
$Exe        = Join-Path $InstallDir "$AppName.exe"
$Url        = "https://github.com/$Repo/releases/latest/download/nun-onna-win-x64.zip"

Write-Host ''
Write-Host '  ❄  눈 온나 설치를 시작할게요'
Write-Host ''

$Tmp = Join-Path $env:TEMP "nun-onna-$(Get-Random)"
New-Item -ItemType Directory -Path $Tmp | Out-Null
$Zip = Join-Path $Tmp 'app.zip'

Write-Host '  · 내려받는 중...'
Invoke-WebRequest -Uri $Url -OutFile $Zip -UseBasicParsing

# 이미 실행 중이면 끄고 덮어쓰기
Get-Process -Name $AppName -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Milliseconds 500

Write-Host '  · 압축 푸는 중...'
if (Test-Path $InstallDir) { Remove-Item $InstallDir -Recurse -Force }
Expand-Archive -Path $Zip -DestinationPath $InstallDir -Force
Remove-Item $Tmp -Recurse -Force

# 시작 메뉴 바로가기 (검색창에서 '눈 온나'로 찾을 수 있게)
$Shortcut = Join-Path ([Environment]::GetFolderPath('Programs')) '눈 온나.lnk'
$Shell = New-Object -ComObject WScript.Shell
$Link = $Shell.CreateShortcut($Shortcut)
$Link.TargetPath = $Exe
$Link.WorkingDirectory = $InstallDir
$Link.Save()

Write-Host '  · 실행 중...'
Start-Process -FilePath $Exe

Write-Host ''
Write-Host '  ✓ 설치 끝! 바탕화면에 눈이 내리기 시작해요.'
Write-Host '    작업 표시줄 오른쪽 ❄ 아이콘에서 흩날리는 눈 / 일반 눈 / 폭설을 고를 수 있어요.'
Write-Host ''
