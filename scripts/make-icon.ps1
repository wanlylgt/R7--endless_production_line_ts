# 从 build/icon-1024.png 生成多尺寸 Windows 图标 build/icon.ico
$ErrorAnimal = $null
Add-Type -AssemblyName System.Drawing

$root = "C:\Users\25161\Desktop\workbuddy\R7"
$srcPath = Join-Path $root "build\icon-1024.png"
$tmpDir = Join-Path $root "build\_tmp_sizes"
if (Test-Path $tmpDir) { Remove-Item $tmpDir -Recurse -Force }
New-Item -ItemType Directory -Path $tmpDir | Out-Null

$sizes = 256,128,64,48,32,24,16
$pngs = @()

$src = [System.Drawing.Image]::FromFile($srcPath)
foreach ($s in $sizes) {
  $bmp = New-Object System.Drawing.Bitmap($s, $s, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
  $g.DrawImage($src, 0, 0, $s, $s)
  $g.Dispose()
  $p = Join-Path $tmpDir ("icon_{0}.png" -f $s)
  $bmp.Save($p, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
  $pngs += ,@($s, $p)
}
$src.Dispose()

# 组装 ICO（PNG 压缩条目）
$count = $pngs.Count
$headerSize = 6 + 16 * $count
$ms = New-Object System.IO.MemoryStream
$bw = New-Object System.IO.BinaryWriter($ms)

$bw.Write([UInt16]0)      # reserved
$bw.Write([UInt16]1)      # type = icon
$bw.Write([UInt16]$count) # count

$offset = $headerSize
$datas = @()
foreach ($item in $pngs) {
  $s = [int]$item[0]
  $bytes = [System.IO.File]::ReadAllBytes($item[1])
  $datas += ,@($s, $bytes)
  $bw.Write([Byte]$(if ($s -ge 256) { 0 } else { $s }))
  $bw.Write([Byte]$(if ($s -ge 256) { 0 } else { $s }))
  $bw.Write([Byte]0)   # palette
  $bw.Write([Byte]0)   # reserved
  $bw.Write([UInt16]1) # planes
  $bw.Write([UInt16]32) # bpp
  $bw.Write([UInt32]$bytes.Length)
  $bw.Write([UInt32]$offset)
  $offset += $bytes.Length
}
foreach ($item in $datas) { $bw.Write([byte[]]$item[1]) }
$bw.Flush()

$icoPath = Join-Path $root "build\icon.ico"
[System.IO.File]::WriteAllBytes($icoPath, $ms.ToArray())
$bw.Dispose(); $ms.Dispose()

Remove-Item $tmpDir -Recurse -Force
"icon.ico 生成: {0} 字节, 尺寸: {1}" -f (Get-Item $icoPath).Length, ($sizes -join "/")
