# Community Covenant

"You are not alone. Keep pushing one more day. Don't give up in God."

Live: https://crispcleaninc-dot.github.io/community-covenant/  (landing page)
App:  https://crispcleaninc-dot.github.io/community-covenant/app/

## How it fits together
- `index.html` – landing page with the how-it-works video
- `app/index.html` – the Community Covenant app (same app as the Apps Script version, nothing removed)
  - Screen-Time Breaks (Nov 6 2026): break reminders, Covenant Originals skits & commercials, and credited sermon/skit clips from the creators' own YouTube channels, matched to age, interests, daily focus, covenant day and last Bible study. Kids only see kid content. Welcome tiles open help / His creation reels / Your people (Facebook group + Linktree).
  - Sound & Song Search (Nov 12 2026): search box on the Music tab with a Play here button on every song; Music and Scripture volume sliders (Music tab, Settings, and a Sound sheet opened from the gospel radio bar and the Wisdom Reels top bar, which also searches songs). Saved per device. Music still softens while Scripture is read.
- `app/shelter.js` – A warm place tonight (Nov 19 2026): the welcome screen and the Give screen ask "Do you have a warm place to sleep tonight?" (no sign-in needed). No / Not sure opens a helper matched to who needs the bed (family with children, single woman, single man, leaving domestic violence, youth, veteran, senior) with 211, the national hotlines, and shelter and food searches for the person's ZIP code anywhere in the U.S. (findhelp.org, HUD Find Shelter, maps). Optional message to the team goes through the team chat. Housing and hunger words typed into Ask for Help open it too. Quick exit button; nothing about the person's situation is saved on the device.
- `app/bridge.js` – sends the app's `google.script.run` calls to the Apps Script server
- `app/connect.js` – add-ons: install to home screen, how-it-works video, chat button, Scripture-backed Ask for Help, speak-to-type mic on every box, phone notifications
- `chat.html` – members chat with the team · `team.html` – the team desk (TEAM_PIN)
- `config.js` – the server link (change only this if the Apps Script deployment link ever changes)
- `server/CovenantConnect.gs` – copy of the server add-on (the live copy is in the Apps Script project "Community Covenant", last file)

Server settings live in Apps Script → Project Settings → Script properties (APP_HOME_URL, TEAM_PIN, ANTHROPIC_API_KEY, ONESIGNAL_APP_ID, ONESIGNAL_REST_KEY, REPLIES).

## Offline (Nov 6 2026)
- `app/bridge.js` keeps every answer the app reads on the device and queues every save made offline; the queue uploads in order when the connection returns (status bar at the top shows Offline / uploading / all caught up).
- `sw.js` keeps the app files, fonts, photos already seen, and every skit and Wisdom Reels recording on the device.
- When you add new recordings, regenerate `assets/offline-files.json` (list of every .mp3 under assets/) so they are saved for offline use too.
- Needs the internet: creating an account, password reset, Scripture AI answers (the question is kept for the team), YouTube sermon clips and gospel radio, the how-it-works video.

## Family (Nov 20 2026)
Additive add-on: `app/family.js` + `server/CovenantFamily.gs` (must be the LAST file in the Apps Script project; it adds its functions to `CCX.BRIDGE`).
- Family code (FAM-XXXXX) links relatives. Faith mode or Everyday (no religious wording) mode, chosen when the family is started.
- Family tab: members' day counts, family streak, weekly family walk goal, feed with cheers, Testimonies/Stories tab, map.
- The only extra step: "Share with my family" appears on the green bar after sealing a day. Nothing is shared automatically.
- Map privacy: location only when the person shares, rounded to about 1 km and drawn as an area circle, never an exact address.
- Sheets created on first use: Covenant — Families, Covenant — Family Members, Covenant — Family Feed.

## Reading along with Cover to Cover (Nov 22 2026)
Additive add-on: `app/covertocover.js`.
- Top of the Scripture card: "Today's reading plan" with three buttons members can switch between any time: **Covenant plan** (the app's own daily Scripture, the default), **Reading along: Cover to Cover** (the card follows the Faith & Findings Forum's whole-Bible read, KJV, Day 1 = Sun Nov 22 2026), and **Both** (app verse plus today's Cover to Cover reading under it).
- Cover to Cover shows today's chapters with a KJV link, the scene of the day (Days 1–14), Friday Night Apocrypha Special Edition, Wednesday Full Armor of God (8 weeks), the Saturday Hebrew Word Study note, and a link to the group. Daily Focus and the + chips stay.
- "Mark Day N read", "Behind or ahead? Set my day" (then it moves forward a day each day) and "Back to the group's day". The day follows the Date box.
- In the Word: one tap fills "What did you read today?" with today's Cover to Cover reading.
- Same choice in Settings → Reading Plan. Saved on the device and to the member's account (ccReadPlan, ccC2CStart, ccC2CDone).
- Plan source: the "FNF Cover to Cover — 365-Day Bible Reading & Video Plan" sheet.

## Visitor counter (Dec 23 2026)
Additive add-on: `app/visitors.js` + `server/CovenantVisitors.gs` (after CovenantConnect.gs and CovenantPrefs.gs in the Apps Script project).
- Counts people who never sign in: home page seen, app opened, listened, sign-up started, sign-up finished, has an account.
- Visitor ID = scrambled code from the first visit's IP address + 4 characters of the device number. The IP address is never stored.
- Never tracks A warm place tonight, Ask for Help or team chat. The private family mode (`?family=1`) is not counted.
- Sheet: Covenant — Visitors ("At a glance" tab is live). Team Summary gets a Visitors tab each morning.

Additive add-on (Dec 25 2026): `app/needs.js` + `server/CovenantNeeds.gs` — Member Connector ("I have a need" / "I want to help" / public Needs board + home ticker; answers private to the team, board shows counts by type only; Team Desk has a Member Connector card). `server/CovenantNeeds.gs` goes after CovenantConnect.gs and CovenantPrefs.gs in the Apps Script project. `app/home.js` — simpler home screen: "Start here" (4 choices) + "More ways in" for every other button; nothing removed. sw v48.

## Member Connector v2 (Dec 25 2026)
- Fill out the need first; Send asks the person to join or sign in. New sign-ups are held as "Awaiting sign-up" and released by themselves once the email is verified (existing 5-minute timer).
- Members get an email at each status change and one a day (from 9 AM Eastern) until Met or Closed. Script property NEED_UPDATES=OFF pauses the daily ones.
- Team Desk: Approve, Assign (matched helpers), Need met, Close. The team gets one summary a day of what is waiting.

## Member Connector v3 (Dec 25 2026)

- Board lines (only if the member ticks "Show my need"): random screen name, age from account date of birth, town/country, type, amount in the need's currency and the viewer's currency.
- Approve, Assign, Partly met and Met are blocked until identity, location and the bill are checked on the Team Desk; Met also needs "Money went to the need". ID pictures are never stored.
- Older needs stay counts-only. sw v49.

## Member Connector v4 (Dec 25 2026): people from any country
- Form: 20 languages (English, Swahili, French, Spanish written in app/needs.js; the rest translated by the server and kept on the phone), one question at a time or the whole form, voice message up to 1 minute, currency filled in from the country.
- Team Desk: English translation under the person's own words, voice message link, and Fill out for someone (they get a link to join).
- Status emails go out in the person's language with English below.
