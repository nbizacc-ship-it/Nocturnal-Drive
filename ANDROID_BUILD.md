# How to Get the Android APK

## Method 1: Build APK Automatically on GitHub (No Android Studio Needed)
1. Click **Save to GitHub** (or download the project zip and push it to a GitHub repo).
2. Open your repo on GitHub → **Actions** → **Build Android APK**.
3. Run the workflow (or push to `main`/`master`) and download the **`nocturnal-asphalt-debug-apk`** zip containing `app-debug.apk`.
4. Transfer `app-debug.apk` to your Android phone and tap it to install.

## Method 2: Build APK Locally with Android Studio
1. Download the project and install Node.js 22+, JDK 21, and Android Studio (SDK 35).
2. Run:
   ```bash
   npm install
   npm run android:sync
   ```
3. Open the `android` folder in Android Studio and select **Build → Build Bundle(s) / APK(s) → Build APK(s)** (or run `cd android && ./gradlew assembleDebug`).
4. Find your APK at `android/app/build/outputs/apk/debug/app-debug.apk`.
