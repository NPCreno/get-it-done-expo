# Get It Done mobile: build plan

Design: "Get It Done · mobile navigation, 3 directions" (claude.ai artifact), direction **A · Native four**
plus the "A · Today + widgets" page. Stock native parts: expo-router native tabs, native nav bars and
sheets, Liquid Glass on iOS 26 (system bars only; widgets are solid cards), Material 3 on Android.
Themes: Classic, Calm, Field notes, light and dark, colours copied from the web app's theme tokens.

API: the existing backend (`EXPO_PUBLIC_API_URL`, default `https://get-it-done-be.onrender.com/api`),
Bearer access token + rotating refresh token kept in SecureStore.

## Checkpoints (one feature, one branch per checkpoint)

1. **Foundation** — themes, sign in / sign up / sign out with token refresh, four native tabs,
   Profile with theme + mode (saved to the account). _(done: feat/mobile-app-cp1)_
2. **Today** — day carousel (today centred, tap to centre, "Back to today"), widget grid:
   Streak, Done today, Today's tasks (check off in place), Completion trend, By project, Wins, Board, Note.
   _(done: feat/mobile-app-cp2. Wins shows today only: the API has no week list. Focus is a placeholder until 6.
   The Note stays on the device.)_
3. **Tasks + New task** — task list, swipe Done / Delete, iOS `+` in nav bar and Android FAB open
   a native sheet (title, Today / Tomorrow / Pick date, Project, Reminder).
   _(done: feat/mobile-app-cp3. Sections Late, Today, Upcoming (14 days), No date, Done. Sheet adds Priority;
   no Reminder row, since reminders are off for now.)_
4. **Projects** — project list, one board at a time, board picker under the title.
   _(done: feat/mobile-app-cp4. A board is a project, as on the web. Up next in board order, Done collapsed,
   + adds to the open board. Creating projects stays on the web for now.)_
5. **Edit widgets** — edit mode (long-press or `…`), reorder, remove, Small/Wide, Add widget sheet,
   Month calendar widget; layout saved.
   _(done: feat/mobile-app-cp5. Edit from the nav bar or the button at the end; hold and drag to reorder,
   remove, Small/Wide for Note, Add widget sheet, Reset. Layout saved on the device, not the account.
   Long-press to enter edit mode is left out: it would also tick the task under your finger.)_
6. **Focus timer** — start/end time model, local notification at the end (expo-notifications);
   then Live Activity (iOS) and ongoing notification (Android), which need a dev build.
   _(done: feat/mobile-app-cp6. Start sheet (15/25/45/60 min, optional task), widget moves first while it runs,
   Pause / Resume / Stop / +5, end notification, Android ongoing notification with Pause / Stop / +5 min
   showing the end time, session saved to POST /focus-sessions (clientId makes it safe to retry).
   Not done: iOS Live Activity and a live Android countdown; both need native code and a dev build.)_
7. **Polish** — What's new in Profile, app icon and splash, accessibility pass, EAS dev build.

## Run

```bash
npm install
npx expo start        # Expo Go (SDK 54) for checkpoints 1-5
```

## Checkpoint 7: Polish (done)

- App icon, adaptive icon, splash and notification icon (amber, white check).
- Profile > What's new screen with 1.0.0 notes.
- eas.json with development, preview (Android APK) and production profiles; expo-dev-client added.
- Manual test checklist in docs/MOBILE_TESTING.md.
