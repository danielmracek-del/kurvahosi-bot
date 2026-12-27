Add-Type -AssemblyName System.Drawing

$outputDir = Join-Path (Get-Location) 'assets/profession-emojis'
New-Item -ItemType Directory -Force -Path $outputDir | Out-Null

function New-Pen([string]$color, [float]$width = 4) {
  $pen = [System.Drawing.Pen]::new([System.Drawing.ColorTranslator]::FromHtml($color), $width)
  $pen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
  $pen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  return $pen
}

function Fill-Polygon($graphics, [string]$color, [int[]]$xy) {
  $points = for ($i = 0; $i -lt $xy.Length; $i += 2) { [System.Drawing.Point]::new($xy[$i], $xy[$i + 1]) }
  $brush = [System.Drawing.SolidBrush]::new([System.Drawing.ColorTranslator]::FromHtml($color))
  $graphics.FillPolygon($brush, [System.Drawing.Point[]]$points)
  $brush.Dispose()
}

function Draw-Path($graphics, [string]$color, [float]$width, [int[]]$xy) {
  $pen = New-Pen $color $width
  for ($i = 0; $i -lt $xy.Length - 2; $i += 2) { $graphics.DrawLine($pen, $xy[$i], $xy[$i + 1], $xy[$i + 2], $xy[$i + 3]) }
  $pen.Dispose()
}

function New-RoundedPath([System.Drawing.Rectangle]$rectangle, [int]$diameter) {
  $path = [System.Drawing.Drawing2D.GraphicsPath]::new()
  $path.AddArc($rectangle.X, $rectangle.Y, $diameter, $diameter, 180, 90)
  $path.AddArc($rectangle.Right - $diameter, $rectangle.Y, $diameter, $diameter, 270, 90)
  $path.AddArc($rectangle.Right - $diameter, $rectangle.Bottom - $diameter, $diameter, $diameter, 0, 90)
  $path.AddArc($rectangle.X, $rectangle.Bottom - $diameter, $diameter, $diameter, 90, 90)
  $path.CloseFigure()
  return $path
}

function New-Canvas([string]$name) {
  $bmp = [System.Drawing.Bitmap]::new(128, 128, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.Clear([System.Drawing.Color]::Transparent)
  $outerPath = New-RoundedPath ([System.Drawing.Rectangle]::new(3, 3, 122, 122)) 23
  $bg = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(255, 24, 27, 38))
  $g.FillPath($bg, $outerPath)
  $bg.Dispose()
  $outerPath.Dispose()
  $framePath = New-RoundedPath ([System.Drawing.Rectangle]::new(4, 4, 120, 120)) 22
  $frame = New-Pen '#C99A45' 3
  $g.DrawPath($frame, $framePath)
  $frame.Dispose()
  $framePath.Dispose()
  $innerPath = New-RoundedPath ([System.Drawing.Rectangle]::new(10, 10, 108, 108)) 18
  $inner = New-Pen '#665333' 1.4
  $g.DrawPath($inner, $innerPath)
  $inner.Dispose()
  $innerPath.Dispose()
  return @{ Bitmap = $bmp; Graphics = $g; Name = $name }
}

function Save-Canvas($canvas) {
  $path = Join-Path $outputDir ($canvas.Name + '.png')
  $canvas.Graphics.Dispose()
  $canvas.Bitmap.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $canvas.Bitmap.Dispose()
}

# Alchemy: potion flask
$c = New-Canvas 'alchemy'; $g = $c.Graphics
Fill-Polygon $g '#78D9D0' @(51,55,77,55,75,91,68,101,49,101,42,91)
Fill-Polygon $g '#E6C76B' @(51,56,77,56,75,71,45,71)
Draw-Path $g '#DCE8F2' 5 @(54,35,74,35,74,51,81,57,79,91,70,105,47,105,38,91,38,58,54,51,54,35)
$glow = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(230,255,255,255)); $g.FillEllipse($glow, 50, 77, 7, 7); $glow.Dispose(); Save-Canvas $c

# Blacksmithing: anvil
$c = New-Canvas 'blacksmithing'; $g = $c.Graphics
Fill-Polygon $g '#69788B' @(27,49,47,49,57,40,74,40,83,48,105,48,98,63,79,66,74,82,91,91,96,103,34,103,39,89,52,81,48,66,30,63)
Draw-Path $g '#E5C36F' 4 @(27,49,47,49,57,40,74,40,83,48,105,48,98,63,79,66,74,82,91,91,96,103,34,103,39,89,52,81,48,66,30,63,27,49)
Draw-Path $g '#AAB6C5' 3 @(42,96,84,96); Save-Canvas $c

# Enchanting: arcane crystal
$c = New-Canvas 'enchanting'; $g = $c.Graphics
Fill-Polygon $g '#68DDF5' @(63,25,83,47,78,79,63,103,46,79,43,48)
Fill-Polygon $g '#B7F4FF' @(63,25,63,93,46,79,43,48)
Draw-Path $g '#E6D7FF' 4 @(63,25,83,47,78,79,63,103,46,79,43,48,63,25)
Draw-Path $g '#A990FF' 3 @(43,48,63,59,83,47,63,93,46,79); $g.FillEllipse([System.Drawing.Brushes]::White, 28, 29, 8, 8); $g.FillEllipse([System.Drawing.Brushes]::White, 91, 77, 7, 7); Save-Canvas $c

# Engineering: gear
$c = New-Canvas 'engineering'; $g = $c.Graphics
$gear = @(); for ($i=0; $i -lt 24; $i++) { $a=(-[Math]::PI/2)+$i*[Math]::PI/12; $r=if ($i%2 -eq 0) {43} else {34}; $gear += [int](64+$r*[Math]::Cos($a)); $gear += [int](64+$r*[Math]::Sin($a)) }
Fill-Polygon $g '#D39A42' $gear
$pen=New-Pen '#F1D38A' 3; $g.DrawPolygon($pen, [System.Drawing.Point[]]@(for($i=0;$i -lt $gear.Length;$i+=2){[System.Drawing.Point]::new($gear[$i],$gear[$i+1])})); $pen.Dispose()
$g.FillEllipse([System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(255,24,27,38)), 48,48,32,32)
$g.FillEllipse([System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(255,109,203,220)), 56,56,16,16); Save-Canvas $c

# Herbalism: bright leaf and stem
$c = New-Canvas 'herbalism'; $g = $c.Graphics
$leaf = [System.Drawing.Drawing2D.GraphicsPath]::new(); $leaf.AddBezier(62,101,25,83,31,42,82,27); $leaf.AddBezier(82,27,99,63,87,91,62,101); $leaf.CloseFigure()
$brush=[System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(255,85,183,94)); $g.FillPath($brush,$leaf); $brush.Dispose()
$pen=New-Pen '#B6E783' 4; $g.DrawPath($pen,$leaf); $pen.Dispose(); $leaf.Dispose()
Draw-Path $g '#E5F4A8' 4 @(41,82,78,45,51,62,74,65,58,79,78,84); Save-Canvas $c

# Leatherworking: hide with stitch marks
$c = New-Canvas 'leatherworking'; $g = $c.Graphics
Fill-Polygon $g '#A96636' @(41,30,57,36,68,28,84,40,97,46,88,60,95,78,84,98,65,92,51,101,37,86,31,67,39,54)
Draw-Path $g '#E8C18B' 4 @(41,30,57,36,68,28,84,40,97,46,88,60,95,78,84,98,65,92,51,101,37,86,31,67,39,54,41,30)
Draw-Path $g '#F0D5A9' 2 @(44,43,55,47,64,40,77,49,86,52); Draw-Path $g '#F0D5A9' 2 @(43,66,50,73,53,88); Save-Canvas $c

# Mining: pickaxe
$c = New-Canvas 'mining'; $g = $c.Graphics
Draw-Path $g '#A96B37' 12 @(45,91,80,48,91,35)
Draw-Path $g '#D5A858' 10 @(28,43,48,30,65,30,78,40,99,42,91,53,70,48,60,41,48,45,37,58)
Draw-Path $g '#E7D29A' 3 @(30,42,49,34,64,34); Save-Canvas $c

# Skinning: pelt
$c = New-Canvas 'skinning'; $g = $c.Graphics
Fill-Polygon $g '#7B8C69' @(39,36,50,42,58,32,68,40,79,33,86,47,98,50,91,65,97,77,84,86,78,101,64,93,51,101,43,88,30,83,37,68,29,55)
Draw-Path $g '#C8D2A0' 4 @(39,36,50,42,58,32,68,40,79,33,86,47,98,50,91,65,97,77,84,86,78,101,64,93,51,101,43,88,30,83,37,68,29,55,39,36)
Draw-Path $g '#D8C7A1' 2 @(47,53,56,58,50,66,62,70,56,79,69,82,67,91); Save-Canvas $c

# Tailoring: spool of thread and needle
$c = New-Canvas 'tailoring'; $g = $c.Graphics
Fill-Polygon $g '#D08BC7' @(46,36,82,36,76,45,76,84,84,94,42,94,50,84,50,45)
Draw-Path $g '#F2D7EE' 4 @(46,36,82,36,76,45,76,84,84,94,42,94,50,84,50,45,46,36)
Draw-Path $g '#8B5C9B' 3 @(51,52,75,52,51,62,75,62,51,72,75,72,51,82,75,82)
Draw-Path $g '#D9E7F5' 3 @(87,26,68,49,90,35); $g.FillEllipse([System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(255,24,27,38)), 86,28,6,6); Save-Canvas $c

$readme = @'
WoW-inspired Discord profession emoji pack

Nine original fantasy-style icons for the profession choices currently used by Kurvahosi Guild Manager:
alchemy, blacksmithing, enchanting, engineering, herbalism, leatherworking, mining, skinning, tailoring.

Upload the PNG files in Server Settings > Emoji. Then use /seticon, choose the matching Profession target, and enter the emoji by selecting it from Discord's emoji picker (type : to search). The names match the bot's target slugs.

These are original illustrations inspired by classic fantasy game iconography, not extracted World of Warcraft artwork. PNGs are 128 x 128 and suitable for Discord custom emoji.
'@
Set-Content -Path (Join-Path $outputDir 'README.txt') -Value $readme -Encoding utf8
$zipPath = Join-Path (Get-Location) 'assets/wow-profession-emojis.zip'
Compress-Archive -Path (Join-Path $outputDir '*') -DestinationPath $zipPath -Force
Write-Output "Created $zipPath"
