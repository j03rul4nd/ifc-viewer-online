<#
.SYNOPSIS
  Train a gaussian splat from a COLMAP model (T-385e) with nerfstudio splatfacto (gsplat backend,
  Apache-2.0), export PLY, write georef.json.

.EXAMPLE
  ./train.ps1 -Images D:\ski\soldeu\views -Model D:\ski\soldeu\sfm\aligned -Out D:\ski\soldeu\splat `
              -Origin 402300,4710500,2210 -Camera "Insta360 X4" -GpsSource "insv embedded"

.NOTES
  After training:
    1. Open splat.ply in SuperSplat (https://superspl.at/editor, MIT), crop sky/floaters/operator.
    2. Export .spz (or .sog) -> target <= 1 M splats, SH degree 0-1 for mobile.
    3. Do NOT rotate/move the splat in SuperSplat, or georef.json no longer matches.
  Then run icp_dem.py on <Model>\points3D.txt to refine the height.
  Do not use the Inria gaussian-splatting trainer (non-commercial licence) or OpenSplat (AGPL).
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)][string]$Images,
  [Parameter(Mandatory = $true)][string]$Model,
  [Parameter(Mandatory = $true)][string]$Out,
  [Parameter(Mandatory = $true)][double[]]$Origin,
  [int]$Iterations = 30000,
  [ValidateRange(0, 1)][int]$ShDegree = 1,
  [ValidateSet("splatfacto", "splatfacto-big")][string]$Method = "splatfacto",
  [string]$Camera = "",
  [string]$GpsSource = "",
  [string]$Python = "python"
)

$ErrorActionPreference = "Stop"

function Require-Tool([string]$name, [string]$hint) {
  if (-not (Get-Command $name -ErrorAction SilentlyContinue)) {
    Write-Error "'$name' not found on PATH. $hint"
    exit 1
  }
}

function Run([string]$exe, [string[]]$argv) {
  Write-Host ">> $exe $($argv -join ' ')" -ForegroundColor Cyan
  & $exe @argv
  if ($LASTEXITCODE -ne 0) {
    Write-Error "$exe failed with exit code $LASTEXITCODE"
    exit $LASTEXITCODE
  }
}

if ($Origin.Count -ne 3) { Write-Error "-Origin needs 3 numbers: E,N,H (printed by gps.py)"; exit 1 }
Require-Tool "ns-train" "pip install nerfstudio gsplat (see scripts/ski/README.md)."
Require-Tool "ns-export" "pip install nerfstudio."
foreach ($p in @($Images, $Model)) { if (-not (Test-Path $p)) { Write-Error "Not found: $p"; exit 1 } }

New-Item -ItemType Directory -Force -Path $Out | Out-Null
$runs = Join-Path $Out "runs"

# Keep the COLMAP frame as-is (no auto-orient / recentre / rescale) so georef.json stays valid.
Run "ns-train" @($Method,
  "--output-dir", $runs,
  "--max-num-iterations", "$Iterations",
  "--pipeline.model.sh-degree", "$ShDegree",
  "--viewer.quit-on-train-completion", "True",
  "colmap",
  "--data", $Images,
  "--colmap-path", (Resolve-Path $Model).Path,
  "--images-path", (Resolve-Path $Images).Path,
  "--orientation-method", "none",
  "--center-method", "none",
  "--auto-scale-poses", "False",
  "--assume-colmap-world-coordinate-convention", "False")

$cfg = Get-ChildItem -Path $runs -Recurse -Filter config.yml | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not $cfg) { Write-Error "No config.yml under $runs"; exit 1 }
Run "ns-export" @("gaussian-splat", "--load-config", $cfg.FullName, "--output-dir", $Out)
Write-Host "PLY: $(Join-Path $Out 'splat.ply')" -ForegroundColor Green

$georef = Join-Path $PSScriptRoot "georef.py"
Run $Python @($georef, "--out", (Join-Path $Out "georef.json"),
  "--origin", "$($Origin[0])", "$($Origin[1])", "$($Origin[2])",
  "--camera", $Camera, "--gps-source", $GpsSource,
  "--note", "colmap model_aligner + $Method $Iterations it, SH $ShDegree")

Write-Host "Next: clean in SuperSplat -> export .spz; refine height with icp_dem.py." -ForegroundColor Yellow
