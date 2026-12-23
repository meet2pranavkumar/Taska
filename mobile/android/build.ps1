param([string]$Jdk,[string]$Platform,[string]$BuildTools)
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
Set-Location (Split-Path (Split-Path $PSScriptRoot))
$project=(Get-Location).Path
if(!$Jdk){$Jdk=(Get-ChildItem .mobile-tools -Directory -Filter 'zulu*'|Select-Object -First 1).FullName}
if(!$Platform){$Platform=Join-Path $project '.mobile-tools\sdk\android-36\android.jar'}
if(!$BuildTools){$BuildTools=Join-Path $project '.mobile-tools\build\android-16'}
$env:JAVA_HOME=$Jdk
$java=Join-Path $Jdk 'bin\java.exe'
$stage=Join-Path $project ('.mobile-tools\stage-'+[guid]::NewGuid().ToString('N').Substring(0,8))
$keys=Join-Path $project '.mobile-keys'
New-Item -ItemType Directory -Force -Path "$stage\assets","$stage\res\drawable-nodpi","$stage\classes","$stage\dex",$keys | Out-Null
Copy-Item -LiteralPath Taska.html,NOTICE.md -Destination "$stage\assets"
Copy-Item -LiteralPath 'public\192.png' -Destination "$stage\res\drawable-nodpi\taskalogo.png"
& "$BuildTools\aapt2.exe" compile --dir "$stage\res" -o "$stage\resources.zip"
& "$BuildTools\aapt2.exe" link --manifest "$PSScriptRoot\AndroidManifest.xml" -I $Platform -A "$stage\assets" -o "$stage\app.apk" "$stage\resources.zip"
& "$Jdk\bin\javac.exe" -encoding UTF-8 -source 8 -target 8 -bootclasspath "$Platform;$BuildTools\core-lambda-stubs.jar" -d "$stage\classes" "$PSScriptRoot\TaskaActivity.java"
& "$Jdk\bin\jar.exe" cf "$stage\code.jar" -C "$stage\classes" .
& $java -cp "$BuildTools\lib\d8.jar" com.android.tools.r8.D8 --min-api 26 --release --lib $Platform --output "$stage\dex" "$stage\code.jar"
& "$Jdk\bin\jar.exe" uf "$stage\app.apk" -C "$stage\dex" classes.dex
& "$BuildTools\zipalign.exe" -f 4 "$stage\app.apk" "$stage\aligned.apk"
$keystore="$keys\taska.p12"
$pass="$keys\key.pass"
if(!(Test-Path $keystore)){
    $bytes=New-Object byte[] 36
    [Security.Cryptography.RandomNumberGenerator]::Fill($bytes)
    [IO.File]::WriteAllText($pass,[Convert]::ToBase64String($bytes))
    & "$Jdk\bin\keytool.exe" -genkeypair -keystore $keystore -storetype PKCS12 -storepass:file $pass -keypass:file $pass -alias taska -keyalg RSA -keysize 3072 -validity 10000 -dname 'CN=Taska Local'
}
& $java -jar "$BuildTools\lib\apksigner.jar" sign --ks $keystore --ks-key-alias taska --ks-pass "file:$pass" --v4-signing-enabled false --out "$project\Taska-Android.apk" "$stage\aligned.apk"
& $java -jar "$BuildTools\lib\apksigner.jar" verify --verbose "$project\Taska-Android.apk"
& "$BuildTools\zipalign.exe" -c 4 "$project\Taska-Android.apk"
& "$BuildTools\aapt.exe" dump badging "$project\Taska-Android.apk" | Select-Object -First 16
