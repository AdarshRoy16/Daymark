#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
export JAVA_HOME="${JAVA_HOME:-$(/usr/libexec/java_home -v 21)}"
export PATH="$JAVA_HOME/bin:$PATH"
sdk="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
tools="$sdk/build-tools/35.0.0"
platform="$sdk/platforms/android-35/android.jar"
test -f dist/index.html
mkdir -p build
tmp=$(mktemp -d "$PWD/build/apk.XXXXXX")
mkdir -p "$tmp/res/drawable" "$tmp/classes"
cp dist/192.png "$tmp/res/drawable/launcher.png"
"$tools/aapt2" compile --dir "$tmp/res" -o "$tmp/res.zip"
"$tools/aapt2" link -I "$platform" --manifest android/AndroidManifest.xml -A dist -o "$tmp/base.apk" "$tmp/res.zip"
javac --release 8 -cp "$platform" -d "$tmp/classes" android/Main.java android/Sync.java
"$tools/d8" --min-api 26 --lib "$platform" --output "$tmp" "$tmp"/classes/com/adarshroy/daymark/*.class
(cd "$tmp" && zip -q base.apk classes.dex)
"$tools/zipalign" -f 4 "$tmp/base.apk" "$tmp/aligned.apk"
key="${DAYMARK_KEY:-build/debug.keystore}"
if [[ ! -e "$key" ]]; then
 keytool -genkeypair -keystore "$key" -storepass android -keypass android -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10000 -dname 'CN=Android Debug,O=Android,C=US'
fi
"$tools/apksigner" sign --ks "$key" --ks-pass pass:android --out build/Daymark.apk "$tmp/aligned.apk"
"$tools/apksigner" verify --verbose build/Daymark.apk
"$tools/aapt" dump badging build/Daymark.apk | head -10 || true
