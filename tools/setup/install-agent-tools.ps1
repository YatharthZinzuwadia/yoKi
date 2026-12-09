# yoKi - agent tooling installer (Windows PowerShell). Safe to re-run.
# Run from the repo root:
#   powershell -ExecutionPolicy Bypass -File tools\setup\install-agent-tools.ps1
$ErrorActionPreference = "Continue"
$results = @()

function Step($name, [scriptblock]$block) {
  Write-Host "`n=== $name ===" -ForegroundColor Cyan
  try {
    & $block
    if ($LASTEXITCODE -and $LASTEXITCODE -ne 0) { throw "exit code $LASTEXITCODE" }
    $script:results += "OK    $name"
  } catch {
    Write-Host "FAILED: $_" -ForegroundColor Red
    $script:results += "FAIL  $name  ($_)"
  }
  $global:LASTEXITCODE = 0
}

if (-not (Test-Path "package.json")) {
  Write-Host "Run this from the yoKi repo root (where package.json is)." -ForegroundColor Red; exit 1
}

# Prerequisites
foreach ($t in "node","npm.cmd","npx.cmd","git") {
  if (-not (Get-Command $t -ErrorAction SilentlyContinue)) { Write-Host "Missing prerequisite: $t" -ForegroundColor Red; exit 1 }
}
$hasClaude = [bool](Get-Command claude -ErrorAction SilentlyContinue)
if (-not $hasClaude) {
  Write-Host "Claude Code CLI not found. Install it first:  irm https://claude.ai/install.ps1 | iex   then open a NEW PowerShell and re-run." -ForegroundColor Yellow
}

# 1. Playwright CLI (official, Microsoft)
Step "Playwright CLI (global)" { npm.cmd install -g "@playwright/cli@latest" }
Step "Playwright browser (chromium)" { playwright-cli install-browser }
Step "Playwright skill (this project)" { playwright-cli install --skills }

# 2. Project skills via the open skills CLI (go to .claude/skills of this repo)
Step "three.js / R3F skills (CloudAI-X)" { npx.cmd -y skills add cloudai-x/threejs-skills -a claude-code -y }
Step "Web Interface Guidelines (Vercel)" { npx.cmd -y skills add vercel-labs/agent-skills --skill web-design-guidelines -a claude-code -y }

# 3. Claude Code side (needs the claude CLI)
if ($hasClaude) {
  Step "Context7 MCP (user scope)" { claude mcp add --scope user context7 -- npx -y "@upstash/context7-mcp" }
  Step "Blender skills marketplace (EL4CTEO)" { claude plugin marketplace add EL4CTEO/blender-skills }
  Step "Blender skills plugin" { claude plugin install blender-agent-skills@blender-agent-skills }
}

Write-Host "`n===== SUMMARY =====" -ForegroundColor Green
$results | ForEach-Object { Write-Host $_ }
Write-Host "`nInstalled skills are in .claude\skills (review before committing). Start a NEW Claude Code session so everything loads." -ForegroundColor Green
