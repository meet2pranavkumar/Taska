<div align="center">
  <img src="public/192.png" width="80" alt="Taska icon">
  <h1>Taska</h1>
  <p>Plan your studies, keep your resources together and track everyday spending.</p>
  <p><a href="https://github.com/meet2pranavkumar/Taska/releases/latest/download/Taska-Windows-x64.zip"><strong>Download for Windows x64</strong></a> · <a href="https://github.com/meet2pranavkumar/Taska/releases/download/android-v1.1.1/Taska-Android.apk"><strong>Download for Android (APK)</strong></a></p>
  <p><a href="#try-the-tour">Interactive tour</a> · <a href="#build-and-verify">Build from source</a> · <a href="mobile/README.md">Mobile guide</a></p>
</div>

Taska runs locally without a sign-in. Save a lesson, schedule time to study it, then see how much time you spent and what you finished. The Money section keeps a separate record of your accounts, purchases and monthly budgets.

- **Original idea and development** — Taska is my original idea, and I built it through vibe coding with AI assistance. — [Pranav Kumar](https://github.com/meet2pranavkumar)

![Taska dashboard showing example learning spaces, tasks and resources](docs/dashboard.png)

## Get started on Android

1. On a phone running Android 8.0 or newer with an up-to-date Android System WebView, [download Taska 1.1.1 for Android](https://github.com/meet2pranavkumar/Taska/releases/download/android-v1.1.1/Taska-Android.apk).
2. Open **Files → Downloads → Taska-Android.apk** and follow the installer. This signed APK is distributed outside Google Play. Android may ask for permission to install apps from Files.
3. Open Taska. Your records stay on the phone. To move existing data from another device, see [Storage and backup](#storage-and-backup).

## Get started on Windows

1. Download **Taska-Windows-x64.zip** from [Releases](https://github.com/meet2pranavkumar/Taska/releases/latest). The GitHub source archives contain the development files.
2. Extract the entire ZIP and open **Taska → Taska.exe**. Keep the app folder and DLLs together. The executable is unsigned.
3. Open **Settings** to change the default name and remove the example data when you are ready.
4. To add a desktop shortcut, right-click **Taska.exe**, choose **Show more options** if needed, then **Send to → Desktop (create shortcut)**.

## Try the tour

On first launch, the Windows app takes you through 12 stops. Select **Next** to open each section and highlight the control being explained. Use **Back** to revisit a step. Finish or skip once to dismiss automatic playback.

![Taska highlighting the New space button during the interactive walkthrough](docs/tour.png)

| Shortcut | Action |
| --- | --- |
| F1 | Replay the Windows tour from the workspace |
| ← / → | Move between tour steps |
| Esc | Skip the tour |
| Ctrl+K | Search the workspace outside the tour |

## What you can do

| Area | Features |
| --- | --- |
| Dashboard | Check today’s tasks, open a pinned space and start a focus timer. |
| Learning spaces | Organize subjects with colors, icons and target dates. Archive finished spaces. |
| Resource library | Collect links, notes, PDFs and screenshots. Filter by status, type or favorites. |
| Planner | Schedule tasks, link resources, snooze reminders and export a calendar. |
| Progress | Log study time, compare 7 or 30 days of activity and print a report. |
| Money | Track balances, transactions, transfers and spending limits. Export filtered transactions as CSV. |
| Settings | Personalize your workspace, manage alerts and move data with backups. |

**Your records stay on your device.** Each app or browser profile has its own storage. There is no automatic sync. Backups are unencrypted and restoring replaces existing records. See [Storage and backup](#storage-and-backup) before switching devices.

## Project structure

| Path | Purpose |
| --- | --- |
| [src](src/) | React and TypeScript interface, Dexie storage for IndexedDB, validation and ledger calculations |
| [public](public/) | Icons, artwork and web app manifest |
| [windows](windows/) | C# WinForms host, WebView2 integration, interactive tour and packaging script |
| [mobile](mobile/) | Android and iOS wrappers, platform instructions and build files |
| [tests](tests/) | Node tests and Playwright browser checks |
| [NOTICE.md](NOTICE.md) | Third-party credits and notices |

## Phones and tablets

See [the local phone guide](mobile/README.md) for the Android APK, iPhone file and Xcode project. These packages work independently of web hosting.

The bottom bar opens Home, Spaces, Library, Planner and Money. Use the menu in the top left for Progress, Settings and pinned spaces. On Home, swipe sideways through your learning spaces. A new quote appears each time you open or return to Taska. Use the refresh icon to change it or the X to hide it for this visit.

- **Single file** — Open Taska.html in a browser that allows local HTML, JavaScript and IndexedDB. A file previewer may show a blank page. Local file storage depends on the browser. Verify a test entry survives a reload before entering real data. Moving the file may disconnect it from the original storage. This edition does not register a service worker.
- **Installable web edition** — The build creates a static site in `dist/`. For phone access, serve the contents at the root of a dedicated HTTPS origin. Visit the site on your phone and use the install or Add to Home Screen option in the browser. An internet connection is needed for the first visit. No public URL, shared database or automatic sync is included.
- **Moving between devices** — Use Settings → Back up on the original device, transfer the file privately, then use Settings → Restore on the destination. A restore replaces existing records.

## Money

1. Open **Money → Add account**. Choose a nickname, type and opening balance. The first account sets the currency for all accounts, with INR as the default. Start a credit card account with a negative balance if you already owe money.
2. Choose **Add transaction**. A debit decreases the balance and a credit increases it. Add an amount, name, category, date and optional notes. Enter amounts without commas and use at most two decimal places.
3. Choose **Transfer** to move money between accounts. Both balances change. Transfers are excluded from monthly credits, debits and spending limits. Credit card repayments can be recorded as transfers when you already recorded the original purchases.
4. The top balance and account cards always show current balances. The month selector controls monthly credits, debits, spending and the default transaction list. **Set budget** sets a spending limit for the selected month across all accounts.
5. Tap an account to filter transactions and see the running balance after each record. Same-day records are ordered by creation time. Search names, amounts, categories or notes and use **CSV** to export all matching rows. Tap a transaction to edit or delete it. Use the pencil on an account to correct its opening balance or name.
6. Use the eye icon to mask displayed amounts. This is a display preference. Editing, exporting or opening backup files still reveals values. There is no bank connection. Do not enter PINs, passwords or full card details.

## Open Taska

On Windows, open the Taska folder and double-click **Taska.exe**. If you received a ZIP, extract the whole folder first. Keep the app directory and DLL files beside Taska.exe. The desktop app uses Microsoft Edge WebView2 Runtime and .NET Framework 4.8. It does not need Node, a running server, or an internet connection to access saved work. External links still need connectivity.

The Windows build is unsigned. Review the supplied source or build it locally if you need to verify the publisher. No sign-in, background startup registration, cloud sync or telemetry is configured by Taska.

## Your first session

1. Open **Settings**. Change your name and remove example data if you want an empty workspace. Removing examples preserves edited items and any spaces needed by your work.
2. In **Learning spaces**, choose **New space**. Pick a name, icon, color and optional target date.
3. Open that space and choose **Add resource**. Save one link and any number of screenshots or PDFs per entry. You can paste an image from the clipboard or drag files into the upload box. Each file must be a PNG, JPEG, WebP, GIF or PDF up to 20 MB. The global capture button saves to Inbox by default outside a space.
4. Choose **Schedule a study task** to link a dated activity to the resource. You can add more tasks from its detail view. Moving a resource to another space moves its linked tasks too.
5. Check off tasks in **Planner** or on the dashboard. Click a task to change its date, reminder, linked resource or space. Use the bell to see reminders and snooze due items.
6. Use **Start focus** for a countdown, or **Progress → Log time** for a session you already finished. Closing the focus panel keeps the countdown running. A finished countdown is recorded on its scheduled end date, including when Taska reopens after the timer expired. Discard a running session to cancel it.
7. **Progress** measures completed tasks as a percentage of planned tasks. Studied resources have Completed or Revised status. The selected 7- or 30-day period filters the activity chart and time log. Overall task and resource counts cover all dates. Choose **Print report** to print or save a PDF through the print dialog.

Use Ctrl+K to search. Search includes archived spaces. Archived spaces are hidden from the dashboard, reports and planner until restored from Learning spaces. Their reminders are suspended while archived.

## Reminders

Enable **Settings → Enable notifications** for desktop alerts. On Windows, closing the window then leaves Taska in the notification area. Use the tray menu to reopen or quit. Reopen Taska after signing into Windows. Notifications depend on OS settings, device sleep and browser scheduling. When no notification permission is active, due items are still visible inside Taska.

For alerts when Taska is fully closed, export the scheduled open tasks from **Planner → Export calendar**. Import the .ics file into a calendar app with alarms enabled. The export uses the current filters. Untimed tasks default to 9 AM. Events are 30 minutes long and only tasks marked for reminders include alarms. This is a snapshot. Updates in Taska do not sync to an imported calendar.

## Storage and backup

Desktop work is stored in the Windows user's local WebView2 profile under %LOCALAPPDATA%\Taska\Profile. Browser work is stored separately in IndexedDB for the exact origin and browser profile. The desktop and browser editions do not share storage. For a transfer use **Settings → Back up** and **Settings → Restore**.

Back up regularly, especially before changing browsers, clearing app data or replacing a machine. Version 2 JSON backups contain your display name, learning data, attachments, completed study sessions, accounts, transactions and budgets. A version 1 backup replaces learning records and leaves the current money records untouched. They do not include a running timer or the notification preference. A restore replaces the current workspace after validation. Backups are unencrypted. Keep them private and only import trusted files. Very large backups need enough free memory to encode or restore attachments. Storage limits depend on the device. Avoid using private browsing for permanent work.

## Browser edition and development

The browser build outputs a static site in dist and a portable Taska.html. Run `node server.mjs` from the project root with Node 24, then open http://127.0.0.1:4173. The local server only listens on this computer. A browser supporting installed web apps can install Taska after the first load. A supported share menu can send links and text into the capture form. The service worker caches the web app. Close all its tabs and reopen to switch to a newly installed build.

For a private HTTPS deployment, publish the contents of dist at the root of a dedicated origin. Serve sw.js without long-term caching and use the headers in server.mjs. Each visitor gets a separate local workspace. Review the personalized defaults in src/db.ts and src/seed.ts before distribution.

### Build and verify

Use Node 24 and pnpm 11. Run these commands from the source folder.

```text
pnpm install --frozen-lockfile
pnpm build
pnpm test
pnpm run test:browser
```

Browser tests launch an isolated Chromium profile and a test server on port 4188. Set BROWSER to a Chromium executable path if Chrome or Edge is in a nonstandard location.

For the Windows build run `./windows/build.ps1` in PowerShell after building the site. It uses the Windows .NET Framework compiler and the pinned Microsoft WebView2 NuGet package. Run the desktop smoke test only in a disposable copy of the app folder with `Taska.exe --smoke`. It writes a test profile and smoke.txt beside the test executable.

See NOTICE.md for bundled open source credits and LICENSE.txt and NOTICE.txt in the desktop folder for Microsoft WebView2 notices.

