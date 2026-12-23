# Taska on phones

These editions run on the device. They do not connect to a hosted Taska service. Use a USB cable or another private transfer method. Keep any personal backups separate from the installation files.

## Android

Copy Taska-Android.apk to your phone. Open it in Files and follow the Android installer. This is a locally signed package outside Google Play. Only install your own trusted copy. Android may ask you to authorize your file manager as an installation source. Do not disable Play Protect. The package requires Android 8 or later with an up-to-date Android System WebView.

The APK does not request internet permission. Tapping an external link uses the phone browser. Open resources with the app's file chooser. Use Settings → Back up to write a copy to a local folder.

## iPhone without a Mac

Copy Taska-iPhone.html to local storage in Files. Open it with a compatible offline HTML app such as Frama, which lists JavaScript and IndexedDB support. Use the local import option and reopen the same saved file in the viewer. Avoid iCloud Backup or external AI tools for private use. A regular file preview is insufficient.

Third-party viewers control their storage, file chooser and export support. Test with one sample record, close and reopen, and verify you can back up before storing important data. Do not import sensitive records into a viewer you do not trust. Deleting or replacing the imported file can clear its storage. This edition is a single self-contained HTML file, not an Apple-signed installation.

## iPhone standalone app

For an independently installed iPhone app, follow the [Xcode project guide](ios/README.md) on a Mac. This version uses its own WebKit data store, native file export and print dialogs. You need Xcode and your Apple signing account. The project was assembled on Windows and has not been compiled or tested on iOS.

## Using Taska

- Each install starts with removable sample learning data and no money records.
- Settings → Back up creates a private JSON file. Restore replaces local data. Backups include unencrypted financial records and attachments.
- To copy Windows data to a phone, make a fresh Windows backup, privately transfer it and restore it on the phone before creating new entries. Devices do not sync.
- Reminders run while the app is active. Use Planner → Export calendar to move alerts to a device calendar if you need reminders after closing the app.
- Neither mobile package was run on a physical device here. Automated tests used an offline Chromium mobile viewport with simulated native file interfaces.

## Rebuilding

Use the source project README for the web build. Run pnpm build with Node 24. This generates Taska.html. Copy it to mobile/ios/Taska.html and Taska-iPhone.html as needed.

For Android, run mobile/android/build.ps1 with PowerShell 7.4+, passing absolute paths to a Java 17 JDK using -Jdk, Android 36 android.jar using -Platform, and SDK build tools 36.0.0 using -BuildTools. The script uses the existing .mobile-keys folder or creates a signing key on the first build. Keep .mobile-keys private and backed up separately for future updates. It is deliberately excluded from the distributed files.

For iOS, keep the Xcode project files together. Use a stable identifier and team on future installs. The shared HTML is embedded in the app bundle.

