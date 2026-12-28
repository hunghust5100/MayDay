#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

# Ưu tiên JDK 17 (Gradle/React Native 0.88 không tương thích JDK 25 mặc định trên máy).
if [ -z "${JAVA_HOME:-}" ]; then
  if [ -d "/usr/lib/jvm/jdk-17.0.12-oracle-x64" ]; then
    export JAVA_HOME="/usr/lib/jvm/jdk-17.0.12-oracle-x64"
  else
    echo "Lỗi: chưa đặt JAVA_HOME (cần JDK 17 hoặc JDK 21)." >&2
    exit 1
  fi
fi

if [ ! -x "$JAVA_HOME/bin/java" ]; then
  echo "Lỗi: không tìm thấy java tại $JAVA_HOME/bin/java (cần JDK 17 hoặc JDK 21)." >&2
  exit 1
fi

export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$PATH"

export EXPO_PUBLIC_API_URL="${EXPO_PUBLIC_API_URL:-http://160.191.46.107:8090/api/v1}"
export MAYDAY_FCM_ENABLED="${MAYDAY_FCM_ENABLED:-false}"

CLEAN_FLAG=false
for arg in "$@"; do
  if [ "$arg" = "--clean" ]; then
    CLEAN_FLAG=true
  fi
done

echo "=== Môi trường build APK local ==="
echo "JAVA_HOME          = $JAVA_HOME"
echo "ANDROID_HOME       = $ANDROID_HOME"
echo "EXPO_PUBLIC_API_URL= $EXPO_PUBLIC_API_URL"
echo "MAYDAY_FCM_ENABLED = $MAYDAY_FCM_ENABLED"

if [ ! -d "android" ] || [ "$CLEAN_FLAG" = true ]; then
  echo "=== Chạy expo prebuild (android) ==="
  npx expo prebuild --platform android --clean
fi

echo "sdk.dir=$ANDROID_HOME" > android/local.properties

echo "=== Build release APK ==="
(cd android && ./gradlew assembleRelease)

APK_PATH="$ROOT_DIR/android/app/build/outputs/apk/release/app-release.apk"
if [ -f "$APK_PATH" ]; then
  echo "=== Hoàn tất ==="
  echo "APK: $APK_PATH"
  echo "Cài nhanh qua ADB: adb install -r \"$APK_PATH\""
else
  echo "Cảnh báo: không tìm thấy APK tại $APK_PATH" >&2
  exit 1
fi
