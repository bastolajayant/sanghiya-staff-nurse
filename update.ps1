param(
  [string]$Message = "",
  [switch]$NoPush
)

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

Write-Host "[1/5] Validating question bank & rebuilding bundle.js..."
python check_bank.py --self-test
if ($LASTEXITCODE -ne 0) { throw "check_bank.py --self-test failed" }
python check_bank.py
if ($LASTEXITCODE -ne 0) { throw "check_bank.py failed" }

Write-Host "[2/5] Checking JS syntax..."
foreach ($f in @("app.js", "lab.js", "sw.js", "bank/bundle.js")) {
  node --check $f
  if ($LASTEXITCODE -ne 0) { throw "JS syntax error in $f" }
}

$stamp = Get-Date -Format "yyyyMMdd-HHmm"
Write-Host "[3/5] Bumping cache version to $stamp..."
$html = Get-Content "index.html" -Raw -Encoding UTF8
$html = [regex]::Replace($html, '\?v=[0-9A-Za-z-]+', "?v=$stamp")
[System.IO.File]::WriteAllText((Join-Path $PSScriptRoot "index.html"), $html, (New-Object System.Text.UTF8Encoding($false)))

$sw = Get-Content "sw.js" -Raw -Encoding UTF8
$sw = [regex]::Replace($sw, 'const CACHE_NAME = "nurse5th-[^"]+";', "const CACHE_NAME = `"nurse5th-$stamp`";")
[System.IO.File]::WriteAllText((Join-Path $PSScriptRoot "sw.js"), $sw, (New-Object System.Text.UTF8Encoding($false)))

Write-Host "[4/5] Rebuilding public-only publish/ folder..."
if (Test-Path "publish") { Remove-Item "publish" -Recurse -Force }
New-Item -ItemType Directory -Force -Path "publish\bank" | Out-Null
foreach ($f in @("index.html", "style.css", "app.js", "lab.js", "sw.js", "manifest.webmanifest")) {
  Copy-Item $f "publish\" -Force
}
Copy-Item "bank\bundle.js" "publish\bank\bundle.js" -Force

# Hard safety guard: never allow private/extra/backup files inside publish/
$leaks = Get-ChildItem "publish" -Recurse -File | Where-Object { $_.FullName -match '\\(private|all extra|backups)\\' }
if ($leaks) { throw "ABORT: private file detected in publish/" }

Write-Host "[5/5] Git sync..."
if (-not (Test-Path ".git")) {
  Write-Host "No git repository initialized yet. Run setup commands or drag publish/ to Netlify Drop / Cloudflare Pages."
  exit 0
}

git add -A
$forbidden = git diff --cached --name-only | Where-Object { $_ -match '^(all extra/|notes/all-extra-index\.md$|private/(?!\.gitkeep$)|backups/(?!\.gitkeep$)|publish/)' }
if ($forbidden) {
  git reset | Out-Null
  throw "ABORT: Forbidden private files staged: $($forbidden -join ', ')"
}

$status = git status --porcelain
if (-not $status) {
  Write-Host "Nothing changed to commit."
  exit 0
}

if (-not $Message) { $Message = "Update bank & app ($stamp)" }
git commit -m $Message
if ($LASTEXITCODE -ne 0) { throw "git commit failed" }

if ($NoPush) {
  Write-Host "Committed locally (-NoPush set)."
  exit 0
}

$remote = git remote 2>$null
if (-not $remote) {
  Write-Host "Committed locally. Add GitHub remote 'origin' to auto-deploy Pages."
  exit 0
}

git push origin main
if ($LASTEXITCODE -ne 0) { throw "git push failed" }
Write-Host "Done! Pushed to GitHub — Pages will update in ~30-60 seconds."
