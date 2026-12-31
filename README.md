# Daymark

Personal daily planner for macOS and Android. Local-first, with direct Mac and Android Wi-Fi sync. No account, trading credentials, hosted server or subscription required.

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

Android: install the personal test APK on Android 8 or later with a current Android System WebView. The app bundles its interface. It uses network permission to reach the paired Mac. Keep the local signing key for updates. The debug-signed package is for testing, not store distribution.

## Pair once

1. Install Daymark 0.2 over the previous Android test APK to preserve local data. Back up both plans in Settings if either already contains personal work.
2. Open Daymark.command on the Mac and keep the terminal running. Allow incoming connections for Python on your trusted private Wi-Fi if asked. Keep using the same browser profile. Reload an older installation twice if the new settings are missing.
3. When Settings → Wi-Fi sync shows Synced on the Mac, choose Save pairing file. Transfer Daymark-pair.json privately, for example via USB. This file gives read and write access. Never commit or share it publicly.
4. On Android choose Settings → Pair with Mac and select that file. When the initial plans differ, choose Use Mac copy to replace the phone plan, or Keep this device to replace the synced Mac plan. Both options apply to the entire plan. Delete both copies of the pairing file afterwards. Revoke phones invalidates every previous file and phone.
5. The launcher must stay running and the Mac awake. Leave the app open on both devices for immediate updates. Changes queue offline and reconcile when the app is visible again. The app checks after edits and every eight seconds. Active countdowns remain local. Completed sessions sync. Edits to different records and most separate fields merge. Incompatible changes pause sync until you choose one complete copy. Export first. Deletes, resets and imports propagate too.

The launcher binds only the dashboard to 127.0.0.1:4173. The separate TLS service uses port 4174 on the first private en0/en1 IPv4 address. Only run on a trusted network. Android pins the certificate from the pairing file and attempts the saved IP followed by the local hostname. If the address changes and name resolution fails, download a fresh file. Guest networks may block device-to-device traffic. No router port forwarding is needed. A lost phone retains its existing offline copy even after revocation.

## Data

Browser local storage is specific to the origin, device and browser profile. Use one tab at a time. Avoid private browsing. Uninstalling or clearing storage can erase the plan. Settings → Export backup saves a plain JSON snapshot containing personal information. Transfer it privately and choose Import backup to restore it on the other device. Import replaces the destination, with confirmation. The Mac also maintains the shared copy, certificate and pairing credentials under ~/Library/Application Support/Daymark. These are local files outside Git. Protect the Mac user account. The service limits a single uploaded snapshot to 3 MiB and browser storage limits also apply. Pause the timer before transferring.

## Building from source

With Node 24 and pnpm 11:

    pnpm install --frozen-lockfile
    pnpm build
    pnpm test
    ./Daymark.command

For development use pnpm dev. Run python3 tests/relay_test.py for the relay tests. Run python3 tests/fixture.py in a separate terminal for a disposable server on port 4192, then node tests/sync.mjs and node tests/browser.mjs with Google Chrome installed. Restart the fixture before repeating the sync test. The test uses disposable profiles. To regenerate the illustration and icons, run node scripts/art.mjs before building.

For the Android test APK, build the web app, then run scripts/android.sh on macOS with a JDK 21, Android SDK platform 35 and build-tools 35.0.0. Set ANDROID_HOME if necessary. The output is build/Daymark.apk. The script creates a local test key in build/debug.keystore on the first run. Keep it private. Back up the plan before changing keys.

The UI uses DM Sans and Lucide icons. See the installed packages for their OFL and ISC licensing terms.
