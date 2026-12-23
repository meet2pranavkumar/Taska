$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot)
$package = 'windows\packages\WebView2'
if (!(Test-Path "$package\lib\net462")) {
    New-Item -ItemType Directory -Force -Path 'windows\packages' | Out-Null
    $version = '1.0.3537.50'
    Invoke-WebRequest -Uri "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$version/microsoft.web.webview2.$version.nupkg" -OutFile 'windows\packages\WebView2.zip'
    Expand-Archive -LiteralPath 'windows\packages\WebView2.zip' -DestinationPath $package -Force
}
$lib = "$package\lib\net462"
$target = 'Taska'
New-Item -ItemType Directory -Force -Path "$target\app" | Out-Null
Copy-Item -Path 'dist\*' -Destination "$target\app" -Recurse -Force
Copy-Item windows\tour.js -Destination "$target\app"
$index = (Resolve-Path "$target\app\index.html").Path
$html = [IO.File]::ReadAllText($index).Replace('</body>', '<script defer src="/tour.js"></script></body>')
[IO.File]::WriteAllText($index, $html)
Copy-Item -Path "$lib\Microsoft.Web.WebView2.Core.dll","$lib\Microsoft.Web.WebView2.WinForms.dll","$package\runtimes\win-x64\native\WebView2Loader.dll","$package\LICENSE.txt","$package\NOTICE.txt" -Destination $target -Force
$ico = [IO.File]::ReadAllBytes((Resolve-Path 'public\192.png'))
$header = [byte[]](0,0,1,0,1,0,192,192,0,0,1,0,32,0) + [BitConverter]::GetBytes([int]$ico.Length) + [byte[]](22,0,0,0)
[IO.File]::WriteAllBytes((Join-Path $PSScriptRoot 'taska.ico'), [byte[]]($header + $ico))
& "$env:SystemRoot\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ /out:Taska\Taska.exe /win32icon:windows\taska.ico /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:Taska\Microsoft.Web.WebView2.Core.dll /r:Taska\Microsoft.Web.WebView2.WinForms.dll windows\Taska.cs
if ($LASTEXITCODE -ne 0) { throw 'Windows compilation failed' }
if (Test-Path 'README.md') {Copy-Item README.md -Destination $target}
if (Test-Path 'NOTICE.md') {Copy-Item NOTICE.md -Destination $target}
