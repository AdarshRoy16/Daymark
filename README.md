# Daymark

Personal daily planner for macOS and Android. Phase 1 runs entirely on the device. No account, trading credentials, hosted server or subscription required.

## First use

Open the sample plan. Before adding personal entries, choose **Sample plan → Clear all** to start empty. This resets everything, including edits. Change your first name in Settings.

- Add a task with a date, optional time, area and linked goal. Click titles to edit, circles to complete and stars to pick up to three priorities per date.
- Add a goal with one milestone per line. Each milestone and linked task counts equally. A goal with no steps or tasks starts at zero.
- Record daily habits, including earlier dates after the habit start. A streak includes yesterday if today is still open.
- Choose today's unfinished task or open focus. Change the timer duration by tapping the clock. A finished session is logged when the app next runs. No background alarm is scheduled.
- Use Night routine to reflect, move unfinished work forward, mark rest days and plan the next Top 3.
- Year in pixels uses local calendar dates and combines tasks and active habits with equal weight. Rest overrides progress. Previous days with planned items and no completions count as missed.

## Running

Mac distribution: extract the archive, then double-click Daymark.command. It uses Python 3 at /usr/bin/python3 to serve the packaged dist folder only on http://127.0.0.1:4173/. Use the same browser and address each time. On Chrome the app can be installed from the address bar. After initial caching, it can reopen offline. Close all tabs of the old version after an update.

Android: install the personal test APK on Android 8 or later with a current Android System WebView. The app uses bundled files and has no Internet permission. Keep the local signing key for updates. The debug-signed package is for testing, not store distribution.

## Data

Browser local storage is specific to the origin, device and browser profile. Use one tab at a time. Avoid private browsing. Uninstalling or clearing storage can erase the plan. Settings → Export backup saves a plain JSON snapshot containing personal information. Transfer it privately and choose Import backup to restore it on the other device. Import replaces the destination, with confirmation. There is no automatic synchronization or conflict resolution. Pause the timer before transferring.

## Building from source

With Node 24 and pnpm 11:

    pnpm install --frozen-lockfile
    pnpm build
    pnpm test
    ./Daymark.command

For development use pnpm dev. For production browser tests, start the built app on port 4173 and run node tests/browser.mjs with Google Chrome installed. The test uses disposable profiles. To regenerate the illustration and icons, run node scripts/art.mjs before building.

For the Android test APK, build the web app, then run scripts/android.sh on macOS with a JDK 21, Android SDK platform 35 and build-tools 35.0.0. Set ANDROID_HOME if necessary. The output is build/Daymark.apk. The script creates a local test key in build/debug.keystore on the first run. Keep it private. Back up the plan before changing keys.

The UI uses DM Sans and Lucide icons. See the installed packages for their OFL and ISC licensing terms.
