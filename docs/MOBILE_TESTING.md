# Mobile app: manual test checklist

## Run it

The app is on **Expo SDK 58** (React Native 0.88). Use **Expo Go for SDK 58** (the current App Store / Play Store version); older Expo Go builds won't open it.

1. `pnpm install` (inside this folder; it has its own `pnpm-workspace.yaml`, so the backend and web folders are not touched)
2. `npx expo start --go`, then scan the QR code with the iPhone camera or Expo Go (Android), or press `a` for the Android emulator.
3. Backend: https://get-it-done-be.onrender.com/api (free Render instance). The first call after idle can take about 50 s; the app shows a "waking the server" hint.

Expo Go covers everything except the Android notification action buttons, which need a dev build:

- `pnpm add -g eas-cli`, `eas login`, then `eas build --profile development --platform android` (or `ios`).
- Install the build, then `npx expo start --dev-client`.

## Share it without your PC (EAS Update + Expo Go)

Set up already (Expo project `@npcreno/get-it-done-expo`, channel `preview`). On a new PC, sign in once with `npx eas-cli@latest login`.

1. `pnpm update:preview` publishes the current code to the `preview` channel (iOS and Android; it talks to the live backend). It builds with `--no-bytecode`, because Expo Go can't run the precompiled bundles Expo makes by default.
2. On the phone, open this link in Expo Go. It always loads the newest update:
   `exp://u.expo.dev/ac294232-c7cc-4f41-a44f-482144d55864?runtime-version=exposdk%3A58.0.0&channel-name=preview`
3. Or: expo.dev > the project > Updates > the newest update > **Preview** shows a QR code. iPhone: scan it with the camera. Android: scan it in Expo Go.

Notes: the runtime version is the SDK version (`runtimeVersion.policy: "sdkVersion"`), which Expo Go needs. Each change only needs step 1 again; close and reopen the app to get it. After an Expo SDK upgrade the link's `58.0.0` changes too. If someone's Expo Go asks them to sign in to open it, that's Expo's rule for this project; a TestFlight build is the way past it later.

## Sign in

- [ ] The first sign-in after installing goes straight to Today (not a blank page).
- [ ] Sign in with a real account. Cold start shows the wait hint, then lands on Today.
- [ ] Wrong password shows an error, no crash.
- [ ] Kill and reopen the app: still signed in.
- [ ] Sign out from Profile: back to the sign-in screen.
- [ ] Forgot password sends the reset email.

## Today

- [ ] Day strip opens centred on today; swipe, tap another day, "Back to today" returns.
- [ ] Widgets load: Streak, Done ring, Tasks, Trend (week/month), Focus, By project, Wins today, Board, Note.
- [ ] Tick a task in the Tasks widget: ring and streak update.
- [ ] Note text survives an app restart.
- [ ] Pull to refresh.

## Edit widgets

- [ ] Edit: widgets wiggle (not with Reduce Motion on).
- [ ] Drag a widget to a new spot; order survives restart.
- [ ] Remove one, then Add widget sheet brings it back. Add the month Calendar.
- [ ] Small / Wide chips change the size.
- [ ] Reset brings back the default layout. Done ends edit mode.

## Tasks

- [ ] Sections: Late, Today, Upcoming (14 days), No date, Done (collapsed).
- [ ] Swipe left: Done / Undo and Delete. Delete removes at once; it comes back if the server call fails.
- [ ] Late shows only for date-only tasks due before today, or timed tasks past their time.

## Task editor (design E1 "Quick + expand")

- [ ] + (iPhone header, Android button) opens a small sheet above the keyboard; Today is preset, Add looks off until there is a name.
- [ ] Add with no name shakes the name once and says "Give it a name" (no shake with Reduce Motion).
- [ ] Chips open small pickers: When (native date and time pickers), Project (search at 8+, New project comes back selected), Priority, Repeat (days, Ends never / on a date / after N times, plain summary).
- [ ] Enter or Add saves and closes: the new row glows once and "Added … Undo" shows for 5 s. Undo removes it.
- [ ] Long-press Add saves and keeps the sheet open for the next task.
- [ ] More, or dragging up, grows the same sheet to full height with everything typed so far.
- [ ] Tap a task (Tasks, a board, the Today widgets): opens full height with Save and a bin. Name, note, due, project, priority and subtasks save.
- [ ] Subtasks: Enter adds the next one, drag the handle to reorder (order is kept on this phone), swipe left to delete.
- [ ] Unsaved edits + swipe down, backdrop, X or Android Back asks "Discard changes?".
- [ ] A repeating task opens as one copy; its bin asks "Only this task" or "This and every repeat".
- [ ] Saved task shows in Tasks, Today and the right board, and on the web.

## Projects

- [ ] Board picker under the title lists my and shared projects; choice survives restart.
- [ ] Progress bar, Up next list, Done toggle.
- [ ] + on a board pre-selects that project.

## Focus timer (design C, four styles)

- [ ] Focus widget: "Start 25 min" starts the timer and opens the timer sheet.
- [ ] Sheet: style name and four dots, Focus 25 / Short 5 / Long 15 pills. Swipe the timer or tap a dot: Dial, Fill, Big digits, 3D tomato, all showing the same running time.
- [ ] Previewing another style shows "Use this style"; tapping it keeps the style after an app restart. Profile > Preferences > Timer style changes it too.
- [ ] Tomato: before starting, drag it left or right to set 1-60 minutes; the pill, time and band follow. Red focus, green short, golden long.
- [ ] 3D tomato: real 3D on phones with about 3 GB of memory or more (iPhones from 2017); otherwise, and with Reduce Motion, the drawn tomato. It sways while running, stands still when paused, and squashes once when time is up.
- [ ] Reduce Motion: no count-up, slide or bounce; Fill steps every 10 s, the tomato band once a minute.
- [ ] TalkBack / VoiceOver: the minutes left are read once a minute, not every second.
- [ ] Play starts, the big button turns to Pause, Reset is enabled; Pause shows "Paused" on every style; Resume continues.
- [ ] Switching mode while running asks "Switch to Short break?" and resets the timer.
- [ ] A break is not saved as a focus session.
- [ ] Before starting a focus round, "Task: none" picks a late or today task; while running it shows "Task: title" with Unlink.
- [ ] Close the sheet: the Today widget keeps counting down; tapping it reopens the sheet.
- [ ] Lock the phone: "Focus done. Take 5." (or "Break over") arrives at the end.
- [ ] Kill the app mid-session, reopen: the time left is right.
- [ ] A finished or stopped focus round shows on the web's focus stats.

## Profile and themes

- [ ] Theme switch (Classic, Calm, Field notes) and light/dark apply everywhere.
- [ ] What's new opens the 1.0.0 notes.
- [ ] App icon and splash show the amber check (needs a dev or preview build; Expo Go shows its own).

## Android design B (emulator)

- [ ] Today: big title with date, ••• opens edit; scrolling shows the 56 dp bar and collapses the New task FAB to a round +; scrolling up expands it.
- [ ] Edit widgets: dashed amber outline, footer with grip, Small/Wide toggle, red remove; Add and Done beside the title.
- [ ] Tasks: All / Today / Overdue chips filter the list; with no tasks, "A clean slate" shows both buttons.
- [ ] Projects: board name as title, board pill opens the picker with a New project row; New project sheet creates a board and opens it.
- [ ] New task / Focus / Add widget sheets: X closes, full-width primary at the bottom, 28 dp corners.
- [ ] Profile: initials avatar, Theme row opens the theme picker, What's new shows the version, Sign out is outlined red.
- [ ] Dark mode: ring track and empty bars stay visible (#4A505A).

## Repeating tasks, live drag, check animation (Dec 22)

- [ ] New task: Repeat Daily / Weekly (pick days) / Monthly; Priority hides for repeats. The full editor's title reads "New repeating task".
- [ ] The new repeat shows once in Tasks > Repeating (badge, "Today" or "Next Thu 17"), not as a copy per day.
- [ ] A board shows REPEATING above Up next with "1 due today · N total", "+ New repeating", collapse, and Show more after 3.
- [ ] A row not due today has a dashed check you can't tick; due today ticks and shows "Done · Next …".
- [ ] Swipe Delete on a repeat asks "Only this task" or "This and every repeat".
- [ ] Edit widgets: while dragging, the other widgets slide out of the way at once; releasing keeps the order.
- [ ] Ticking a task plays the ripple (ring sweep, fill, tick, ripple ring) with a light tap and a success buzz; unticking sweeps back. Classic fills amber, Calm and Field green. With Remove animations on, it fades in 100 ms.

## Accessibility

- [ ] VoiceOver / TalkBack read task rows and offer Done / Delete actions.
- [ ] Widgets in edit mode offer Move / Remove actions.
- [ ] Large text does not clip the tab bar or sheets.
