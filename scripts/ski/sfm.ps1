<#
.SYNOPSIS
  Structure-from-motion for ski footage (T-385d): COLMAP features + matching, GLOMAP mapper,
  COLMAP model_aligner to GPS.

.EXAMPLE
  ./sfm.ps1 -Images D:\ski\soldeu\views -Work D:\ski\soldeu\sfm -RefImages D:\ski\soldeu\ref_images_utm.txt
  ./sfm.ps1 -Images ... -Work ... -Matcher vocab -VocabTree C:\tools\vocab_tree_flickr100K_words256K.bin
  ./sfm.ps1 -Images ... -Work ... -Masks D:\ski\soldeu\views\masks -SingleCamera

.NOTES
  -RefImages with -RefIsGps 0 (default) expects gps.py --utm-out (EPSG:25831 minus origin): the model
  ends in the local East/North/Up frame used by georef.json.  Use -RefIsGps 1 with ref_images.txt
  (lat lon alt) to align in ECEF/ENU instead.
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)][string]$Images,
  [Parameter(Mandatory = $true)][string]$Work,
  [string]$RefImages = "",
  [ValidateSet(0, 1)][int]$RefIsGps = 0,
  [ValidateSet("sequential", "vocab", "exhaustive")][string]$Matcher = "sequential",
  [string]$VocabTree = "",
  [int]$Overlap = 15,
  [string]$Masks = "",
  [ValidateSet("SIMPLE_RADIAL", "OPENCV", "PINHOLE", "SIMPLE_PINHOLE")][string]$CameraModel = "SIMPLE_RADIAL",
  [switch]$SingleCamera,
  [double]$MaxAlignError = 5.0,
  [switch]$NoGpu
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

Require-Tool "colmap" "Download the CUDA build from https://github.com/colmap/colmap/releases and add its folder to PATH."
Require-Tool "glomap" "Download from https://github.com/colmap/glomap/releases and add its folder to PATH."
if (-not (Test-Path $Images)) { Write-Error "Images folder not found: $Images"; exit 1 }
if ($Matcher -eq "vocab" -and -not (Test-Path $VocabTree)) {
  Write-Error "-Matcher vocab needs -VocabTree <file.bin> (https://demuc.de/colmap/#download)"; exit 1
}
if ($RefImages -and -not (Test-Path $RefImages)) { Write-Error "RefImages not found: $RefImages"; exit 1 }

New-Item -ItemType Directory -Force -Path $Work | Out-Null
$db = Join-Path $Work "database.db"
$sparse = Join-Path $Work "sparse"
$aligned = Join-Path $Work "aligned"
New-Item -ItemType Directory -Force -Path $sparse, $aligned | Out-Null
$gpu = if ($NoGpu) { "0" } else { "1" }

# 1. Features
$fe = @("feature_extractor", "--database_path", $db, "--image_path", $Images,
  "--ImageReader.camera_model", $CameraModel,
  "--ImageReader.single_camera", $(if ($SingleCamera) { "1" } else { "0" }),
  "--SiftExtraction.use_gpu", $gpu)
if ($Masks) { $fe += @("--ImageReader.mask_path", $Masks) }
Run "colmap" $fe

# 2. Matching
switch ($Matcher) {
  "sequential" {
    $m = @("sequential_matcher", "--database_path", $db, "--SiftMatching.use_gpu", $gpu,
      "--SequentialMatching.overlap", "$Overlap")
    if ($VocabTree) {
      $m += @("--SequentialMatching.loop_detection", "1", "--SequentialMatching.vocab_tree_path", $VocabTree)
    }
    Run "colmap" $m
  }
  "vocab" {
    Run "colmap" @("vocab_tree_matcher", "--database_path", $db, "--SiftMatching.use_gpu", $gpu,
      "--VocabTreeMatching.vocab_tree_path", $VocabTree)
  }
  "exhaustive" {
    Run "colmap" @("exhaustive_matcher", "--database_path", $db, "--SiftMatching.use_gpu", $gpu)
  }
}

# 3. Global mapping
Run "glomap" @("mapper", "--database_path", $db, "--image_path", $Images, "--output_path", $sparse)
$model = Join-Path $sparse "0"
if (-not (Test-Path $model)) { Write-Error "GLOMAP produced no model in $model"; exit 1 }

# 4. Georeference
if ($RefImages) {
  $al = @("model_aligner", "--input_path", $model, "--output_path", $aligned,
    "--ref_images_path", $RefImages, "--ref_is_gps", "$RefIsGps",
    "--robust_alignment", "1", "--robust_alignment_max_error", "$MaxAlignError")
  if ($RefIsGps -eq 1) { $al += @("--alignment_type", "enu") }
  Run "colmap" $al
  Run "colmap" @("model_converter", "--input_path", $aligned, "--output_path", $aligned, "--output_type", "TXT")
  Write-Host "Aligned model: $aligned (points3D.txt feeds icp_dem.py)" -ForegroundColor Green
} else {
  Run "colmap" @("model_converter", "--input_path", $model, "--output_path", $model, "--output_type", "TXT")
  Write-Warning "No -RefImages: model is NOT georeferenced (Osmo footage: use control points or co-register)."
  Write-Host "Model: $model" -ForegroundColor Green
}
