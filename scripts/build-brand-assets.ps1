#        assets/logo.png.
#  Windows PowerShell / PowerShell 7  System.Drawing (  ).
#
#   powershell -ExecutionPolicy Bypass -File scripts\build-brand-assets.ps1

Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot
$assets = Join-Path $root 'assets'
$source = Join-Path $assets 'logo.png'

#    -       (2048x2048,  ).
$pin = New-Object System.Drawing.Rectangle 108, 616, 591, 751
$full = New-Object System.Drawing.Rectangle 108, 616, 1845, 753

function Get-Crop([System.Drawing.Bitmap]$src, [System.Drawing.Rectangle]$rect) {
    $bmp = New-Object System.Drawing.Bitmap $rect.Width, $rect.Height, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.Clear([System.Drawing.Color]::Transparent)
    $g.DrawImage($src, (New-Object System.Drawing.Rectangle 0, 0, $rect.Width, $rect.Height), $rect, [System.Drawing.GraphicsUnit]::Pixel)
    $g.Dispose()
    return $bmp
}

#     sizesize, ,    (margin 0..0.5).
function New-Square([System.Drawing.Bitmap]$src, [int]$size, [double]$margin, [System.Drawing.Color]$background) {
    $canvas = New-Object System.Drawing.Bitmap $size, $size, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($canvas)
    $g.Clear($background)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $inner = $size * (1 - 2 * $margin)
    $scale = [Math]::Min($inner / $src.Width, $inner / $src.Height)
    $w = [int]($src.Width * $scale)
    $h = [int]($src.Height * $scale)
    $x = [int](($size - $w) / 2)
    $y = [int](($size - $h) / 2)
    $g.DrawImage($src, $x, $y, $w, $h)
    $g.Dispose()
    return $canvas
}

function Save-Png([System.Drawing.Bitmap]$bmp, [string]$name) {
    $path = Join-Path $assets $name
    $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    Write-Output "assets/$name"
}

function Set-Monochrome([System.Drawing.Bitmap]$src) {
    #       (    Android).
    for ($y = 0; $y -lt $src.Height; $y++) {
        for ($x = 0; $x -lt $src.Width; $x++) {
            $c = $src.GetPixel($x, $y)
            if ($c.A -gt 0) { $src.SetPixel($x, $y, [System.Drawing.Color]::FromArgb($c.A, 0, 0, 0)) }
        }
    }
    return $src
}

$logo = [System.Drawing.Bitmap]::FromFile($source)
$white = [System.Drawing.Color]::White
$transparent = [System.Drawing.Color]::Transparent

$pinImg = Get-Crop $logo $pin
$fullImg = Get-Crop $logo $full
$logo.Dispose()

# 1)   :     (iOS   ).
Save-Png (New-Square $pinImg 1024 0.14 $white) 'icon.png'

# 2) Favicon 6464  4848 (, PWA).
Save-Png (New-Square $pinImg 64 0.06 $white) 'favicon.png'

# 3) Android adaptive foreground:  ,     (66%).
Save-Png (New-Square $pinImg 1024 0.22 $transparent) 'android-icon-foreground.png'

# 4) Android monochrome:  , .
$mono = New-Square $pinImg 1024 0.22 $transparent
Save-Png (Set-Monochrome $mono) 'android-icon-monochrome.png'

# 5) Splash:   -  ,   (    app.json).
Save-Png (New-Square $fullImg 1284 0.08 $transparent) 'splash-icon.png'

# 6)     (, ).
Save-Png $fullImg 'logo-horizontal.png'

$pinImg.Dispose()
Write-Output '.'
