# Taska for iPhone

This Xcode project includes the app and assets. No web hosting, third-party package or server is required. Use a Mac with a recent version of Xcode and a compatible iPhone running iOS 17 or newer.

1. Run `pnpm build` in the repository root and copy the generated `Taska.html` into `mobile/ios/`. Open Taska.xcodeproj in Xcode.
2. Under Settings → Accounts, add your Apple Account. Connect the iPhone and select it as the run destination.
3. Select the Taska target. Under Signing & Capabilities, pick your Team and keep automatic signing enabled. If the identifier is unavailable, enter a unique identifier. Keep the identifier and team the same on subsequent installs.
4. Enable Developer Mode on the iPhone if prompted. Run the app from Xcode. A free Personal Team requires periodic re-signing.
5. Open Settings → Back up before removing the app. Choose On My iPhone for local files. Restore replaces records.

The app stores data in its own WKWebView and opens external links in your browser. Calendar export is available for reminders while closed. This source project was prepared on Windows and has not been built or signed with Xcode.

