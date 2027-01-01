# OnTrack

A local-first React Native timetable and attendance app built with Expo SDK 58 and TypeScript. The separate OnTrack-Preview.html file opens directly in a browser.

## Run

Use Node.js 22.13+ on the Node 22 line or Node 24.3+. In this folder run

```sh
npm ci
npm start
```

Open the QR code in a compatible Expo Go client, or use a configured development build. For browser development run `npm run web`. The workspace copy already has dependencies installed. The ZIP excludes them.

## Try it

- Select **Try a sample timetable** on Home or Profile. Changes in sample mode disappear when you exit. Your own data stays separate.
- Select a weekday in Schedule and tap **+** to add a weekly class. Tap a class to locate its room. Tap **⋮** to edit or remove it. The curved arrow switches between the Cooper and Bhagubhai viewpoints while keeping text upright. Fit map resets zoom.
- In **Attendance → Map course hours**, choose a subject and enter the planned total. Matching subject names share one mapping across all dates. Two hours present and two absent give 4/45 hours done and 50% attendance. Unmapped subjects count classes. Choose **Count classes instead** to remove a mapping.
- Open **Export → Show QR + code**. On the receiving phone choose **Import → Scan QR** and scan every numbered QR, or choose **Import → Enter code** and paste the full shared text. Review the classes before saving. Both options work offline and share class details only. **Export as JSON** is also available.
- Search for **CR 604** or tap a lecture on Home to see its location. Use the floor arrows, floor label, zoom controls and scroll gestures to explore.
- The attendance tab lets you select a date and mark a class once its start time has passed. The heatmap counts classes marked present each day. The card percentage spans all recorded dates for that subject. The document icon opens the weekly or monthly breakdown.
- Tap the profile icon for theme, target percentage and mobile reminders. The bell opens the upcoming class list. Use **Mark today’s attendance** on Home to log the day’s classes and open the updated Attendance tab.

## GitHub Android updates

Open **Profile → Check for updates**. The Android beta checks public GitHub releases including prereleases. The web preview checks the same list but cannot install APKs. Build 3 predates the updater, so install build 4 manually over it once.

For each future beta, increment the Android version code and version name in app.json and the local android/app/build.gradle if present. Sign with the same certificate. Upload the ARM64 APK to a published release at https://github.com/CriticalMalwareHacker/Ontrack-V2/releases using the exact filename pattern `OnTrack-1.0.3-build4-arm64.apk`, changing both numbers. Use a simple tag such as `v1.0.3-beta.1`. The updater compares the build number, verifies the GitHub SHA-256 digest, app ID, certificate and newer APK version code, then opens Android's installer. If Android requests permission, allow OnTrack as an installation source and tap **Install update** again.

This channel is for direct APK distribution. The beta uses a debug certificate. Set up a private release key before public production distribution. Changing keys breaks in-place upgrades for existing beta installs. Do not ship this APK installer module in a Play Store build.

## Import a timetable PDF

The Android APK can render and read a PDF entirely on the phone using Android's PDF renderer and the bundled ML Kit Latin text model. Open **Schedule → Import → Choose a PDF**, then choose a batch and review the recognized classes.

To import through the desktop web preview or a mobile build without the Android PDF module, use the OCR server.

1. Run `npm run ocr:setup` once to install the CPU OCR runtime and its bundled models in a Python virtual environment. Use Python 3.11–3.13. After setup, the local importer works offline.
2. Run `npm run ocr` in the project folder. With the browser preview beside the project, open [OnTrack on the local OCR server](http://127.0.0.1:8787/) so the preview can reach it.
3. Open **Schedule → Import → Choose a PDF**. Choose your batch if the timetable lists groups. Review the classes and confirm the import. Shared classes are included in every batch.

The importer takes PDFs up to 10 MB and four pages. It looks for a weekly grid with readable weekday headers and time ranges. For layouts like the BTI IT timetable, it pairs a split subject cell with its batch and room in the following row. Unreadable slots or split cells without a batch may be omitted. Edit any needed corrections from the Schedule tab.

By default the server runs PP-OCRv4 through RapidOCR and ONNX Runtime. OnTrack uses the printed table lines to keep batch columns separate. If you prefer hosted OCR, set `OCR_PROVIDER=nvidia` and `NVIDIA_API_KEY` in `.env.ocr` and restart the server. In hosted mode, rendered PDF pages are sent to NVIDIA. [NVIDIA PaddleOCR API reference](https://build.nvidia.com/baidu/paddleocr/apireference)

The Windows CPU setup occupies about 278 MiB, including roughly 15 MiB of model weights. The Android APK contains its own OCR model. It can import PDFs without the Windows setup.

For Expo on a physical phone, bind `OCR_HOST` in `.env.ocr` to your computer’s LAN address and set `EXPO_PUBLIC_OCR_API_URL` in `.env.local` to that address with port 8787, then restart Expo and the server. Use the server on your own machine or a trusted development network.

## Data and scope

AsyncStorage holds profile details, events, weekly classes, preferences and attendance on this installation. Storage is local and unencrypted. The browser preview uses its own storage. Clearing app data or browser storage removes the corresponding records.

**Export** creates an OnTrack JSON timetable. **Import** merges that format, skips exact duplicates, and rejects conflicts before changing the schedule. These files contain classroom, subject, faculty, weekday and time details. They exclude profile details, attendance and events. Microsoft calendar sync, account sign-in, cloud backup and a campus events feed are not connected.

The default 75% target is adjustable in Profile. Only marked classes count. Reports group by subject name. Recorded sessions retain the original details when a recurring class changes. Timetable entries can be marked on prior matching weekdays.

The plans are schematic transcriptions of the ten current Figma floors. The fifth floor has two CL 501 labels in the design. Check room assignments with campus staff before using them for directions. Example events are labeled. Profile pictures use initials. UI typography uses Satoshi with Audiowide reserved for event graphics.

Local reminders need device notification permission. The browser preview only shows the upcoming list. Delivery depends on device settings. Test on iOS and Android hardware before release. The project uses provisional app identifiers and has no signing configuration.

## Checks

```sh
npm run check
npm test
npx expo export --platform android --platform ios --platform web
```

An Expo export produces JavaScript or Hermes bundles and assets. Distribution through an app store requires separately signed native builds.

## Resources

[Current Figma file](https://www.figma.com/design/NSBDChiENxEiWFWMCIKO1P/ontrack-final-design?node-id=0-1) · [Satoshi by Fontshare](https://www.fontshare.com/fonts/satoshi) · [Audiowide](https://fonts.google.com/specimen/Audiowide) · [Lucide](https://lucide.dev/)

The Satoshi license is in assets/FFL.txt. Audiowide and Lucide notices are in assets.
