# Builds a lean, share-ready zip of Mythic Forge (about 3 MB instead of ~150 MB).
# Excludes reference material and dev leftovers that the running app never needs:
#   - "D&D 5e docs"  (133 MB of source PDFs; the fillable sheet is already embedded in js/data/pdfTemplateBase64.js)
#   - "dice-models"  (16 MB of Blender source models used to build the 3D dice renderer)
#   - "OpenCode LAB 4" and _check*.py (dev experiments / debug scripts)
# The friend unzips it and double-clicks start.bat. Nothing else is required.

$ErrorActionPreference = 'Stop'

$root        = $PSScriptRoot
$excludeDirs = @('D&D 5e docs', 'dice-models', 'OpenCode LAB 4')
$zipPath     = Join-Path $root 'MythicForge-share.zip'

# Stage everything into a folder named "Mythic Forge" so unzipping is tidy.
$stagingParent = Join-Path $env:TEMP ('mythicforge-' + [guid]::NewGuid().ToString('N'))
$staging       = Join-Path $stagingParent 'Mythic Forge'
New-Item -ItemType Directory -Path $staging -Force | Out-Null

Get-ChildItem -LiteralPath $root -Force | Where-Object {
  -not ($_.PSIsContainer -and $excludeDirs -contains $_.Name) -and
  $_.Name -notlike '_check*'          -and
  $_.Name -notlike 'make-share-zip*'  -and
  $_.Name -ne '.git'                 -and
  $_.Extension -ne '.zip'             -and
  $_.Name -ne 'node_modules'
} | ForEach-Object {
  Copy-Item -LiteralPath $_.FullName -Destination $staging -Recurse -Force
}

if (Test-Path -LiteralPath $zipPath) { Remove-Item -LiteralPath $zipPath -Force }
Compress-Archive -Path (Join-Path $stagingParent '*') -DestinationPath $zipPath -CompressionLevel Optimal
Remove-Item -LiteralPath $stagingParent -Recurse -Force

$sizeMB = [math]::Round((Get-Item -LiteralPath $zipPath).Length / 1MB, 1)
Write-Host ''
Write-Host ("Done! Created {0} ({1} MB)" -f $zipPath, $sizeMB) -ForegroundColor Green
Write-Host 'Send that file to your friend (email, Discord, Drive — it is small enough for all of them).'
Write-Host 'They unzip it and double-click start.bat. Have them install Node.js first if they do not have it: https://nodejs.org'
