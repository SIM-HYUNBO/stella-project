$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$taskRoot = Split-Path $PSScriptRoot -Parent
$taskSource = Join-Path $taskRoot 'public/app-icons/duck-cap.png'
$taskTarget = Join-Path $taskRoot 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png'
$taskImage = [System.Drawing.Image]::FromFile($taskSource)
$taskBitmap = New-Object System.Drawing.Bitmap(1024, 1024, ([System.Drawing.Imaging.PixelFormat]::Format24bppRgb))
$taskGraphics = [System.Drawing.Graphics]::FromImage($taskBitmap)
try {
    $taskGraphics.Clear([System.Drawing.Color]::White)
    $taskGraphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $taskGraphics.DrawImage($taskImage, 0, 0, 1024, 1024)
    $taskBitmap.Save($taskTarget, [System.Drawing.Imaging.ImageFormat]::Png)
    Write-Output 'iOS icon updated: 1024px RGB with no alpha channel.'
} finally { $taskGraphics.Dispose(); $taskBitmap.Dispose(); $taskImage.Dispose() }
