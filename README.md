# 🥗 Meal Pond 🐢

A cozy, turtle-themed app for planning meals and keeping an eye on carbs and exercise. It's meal-plan first: plan the week, then tick off what you actually ate. It runs entirely in the browser and has no build step.

## Tabs

### 🌱 Today
The day's planned meals, grouped by 🌅 Breakfast · ☀️ Lunch · 🌙 Dinner · 🍓 Snack.
* Tick what you ate, tap the grams to adjust a portion, or **+ Add** anything else you ate (from your library or as a quick one-off).
* Two turtle bars: **carbs eaten** against your daily target (a dark tick marks what you planned) and **movement minutes** against your goal.
* **Exercise:** log activity, minutes and intensity (🌿 light · 🌼 moderate · 🔥 vigorous).
* ‹ › and the date picker let you catch up on earlier days.

### 📅 Plan
A week of day cards for the meals you plan. **Dinner only** to start; choose others in **Settings → Meals to plan**. Each day shows its planned carbs against those meals' share of your daily target (e.g. Dinner 30% of 200 g = 60 g). Today still lets you log every meal.
* **🎲 Fill empty dinners** (or *slots*, when you plan more than one meal) picks from your library for every empty day from today onwards, aiming for that carb share and avoiding repeats.
* **📋 Copy last week**, **💾 Save week as plan** (e.g. "Busy week", "Training week") and **Use plan** to reuse a saved week.
* **Clear week** removes planned meals. Meals already ticked as eaten always stay.

### 🥗 Meals
Your meal library, starting with 22 meals. Each has an emoji, usual slot, carbs, ingredients and notes. Starter carb numbers are rough estimates, so edit them to match your recipes and portions. Editing a meal also updates its future planned copies.

### 🛒 Groceries
The week's shopping list, built from the ingredients of every planned meal (×3 = three planned meals use it). Add extra items, tick things off, and copy the list.

### 📈 Trends
A 7, 30 or 90-day graph of carbs eaten, carbs planned, your target and movement minutes, plus:
* average carbs and movement per day, days you hit your movement goal, and how many days you logged
* gentle insights: carbs on active vs lighter days, your most active weekday, your favourite movement
* your most-eaten meals

### ⚙️ Settings
Daily carb target, movement goal, which day the week starts, **meals to plan** (Dinner only by default), the carb split per meal, ☁️ cloud sync, and backup / restore / erase.

🌙 **Dark mode** works everywhere, including the graph.

## 💾 Data

Everything stays in your browser's `localStorage` under `MealPond_V1`. Nothing is sent anywhere unless you turn on **Cloud sync**, which sends it only to your own Google Drive. **Settings → Download backup** is another way to move your data to another device.

| Key | Holds |
| --- | --- |
| `MealPond_V1` | meals, plans, logs, groceries, settings (this is what syncs) |
| `MealPond_lastQuote` | which quote was shown last (this device only) |
| `MealPond_cloudSync`, `MealPond_cloudBase` | this device's sync settings and the last synced copy (never uploaded) |

## ☁️ Cloud sync with Google Drive

Sign in with Google in **Settings → Cloud sync** and Meal Pond keeps a copy of your meals, plans, groceries and exercise in a hidden app folder in **your own** Google Drive, so every device you sign in on stays up to date.

* It only asks for its own folder (`drive.appdata`), so it can't see your other Drive files.
* **When it syncs:** when the app opens, a few seconds after you change something, when you come back to the app, when you leave it, and every 5 minutes while it's open. The pill at the top shows ☁️ Synced, Syncing... or Tap to sync.
* **Two devices:** changes are merged item by item, so a meal planned on your phone and a workout logged on your laptop both stay, and deletions stick. If both devices change the same thing between syncs, the device that syncs it last wins.
* **First sign-in on a device:**
  * A brand-new device just takes the copy from Drive.
  * A device that already has its own meals or logs asks whether to combine them with Drive or replace them with the Drive copy.
* **Sign-in lasts about an hour** (a Google rule for apps without a server). When it runs out, the pill says **Tap to sync**, and one tap reconnects.
* **🔒 Passphrase (optional):** encrypts the Drive copy (AES-256) on your device before upload. Use the same passphrase on every device. If you forget it, the Drive copy can't be opened, but each device's data is fine.
* **Turn off sync** on a device any time. Your data stays on the device and in Drive.

**Google setup:** `cloud-config.js` holds the Google client ID from your Google Cloud project. Its authorized JavaScript origin is `https://spaceegrace.github.io`, which covers `/meal-pond/`. Sign-in needs the app open from a web address (GitHub Pages or `localhost`), not a double-clicked file.

To use a different Google Cloud project: enable the **Google Drive API**, set up the OAuth consent screen (add yourself as a test user and the `.../auth/drive.appdata` scope), create a **Web application** client ID with `https://spaceegrace.github.io` as an authorized JavaScript origin, then put it in `cloud-config.js` (or paste it in Settings).

## 👫 Shared plan (two Google accounts)

Two people can plan meals together, each signed in with their own Google account (**Settings → 👫 Shared plan**, after turning on Cloud sync).

| Shared | Personal (each person's own) |
| --- | --- |
| meal library, planned meals, saved weekly plans, grocery list and its ticks | what you ate (ticks on Today), your portions, food added on Today, exercise, goals and settings |

So when one of you ticks dinner as eaten or changes their portion on Today, the other's log doesn't change. Changing a meal's grams on the **Plan** tab changes the plan for both of you.

**How to share:**
1. One person taps **Start a shared plan**. This creates *Meal Pond shared plan.json* in their Google Drive.
2. They type the other person's Gmail address and tap **Invite**. Google emails them a link.
3. The other person opens Meal Pond, turns on Cloud sync, and taps **Join a shared plan**. Google's file picker opens; they pick *Meal Pond shared plan*. If their own Meal Pond already has meals or plans, it asks whether to add them to the shared plan or replace them.

From then on it syncs like the rest (☁️👫 in the header). **Leave shared plan** stops it on that device and keeps your data. **Erase everything** leaves the shared plan first, so it never empties the plan for the other person. Deleting the file from Drive ends sharing for everyone.

Sharing uses Google's `drive.file` permission: Meal Pond can only open files it created or that you picked for it, never the rest of your Drive. Because of that rule, joining has to go through Google's file picker.

### One-time Google setup for sharing (about 5 minutes)

In [console.cloud.google.com](https://console.cloud.google.com/), in the same project as the client ID:

1. **Turn on the picker:** APIs & Services → Library → search **Google Picker API** → **Enable**.
2. **Add the permission:** Google Auth Platform → **Data access** → **Add or remove scopes** → add `https://www.googleapis.com/auth/drive.file` → **Update** → **Save**.
3. **Let the other person sign in:** Google Auth Platform → **Audience** → **Test users** → **Add users** → their Gmail → **Save**. While the app is in Testing, only test users can sign in.
4. **Make the picker key:** APIs & Services → **Credentials** → **Create credentials** → **API key**. Then edit it:
   * Application restrictions: **Websites**, add `https://spaceegrace.github.io/*`
   * API restrictions: **Restrict key** → **Google Picker API**
   * **Save**, and copy the key (it starts with `AIza`).
5. Put the key in `cloud-config.js` (`googleApiKey`), or paste it in **Settings → 👫 Shared plan → 🔑 Google Picker key** on the device that joins. A browser key restricted to this site isn't a secret.

Anyone already signed in will see Google ask once more for permission, for the new shared-file access.

## 📁 Files

* `index.html`: the page
* `meals.js`: everything the app does
* `cloud.js`, `cloud-config.js`: Google Drive sync (sign-in, merge, optional encryption) and its client ID
* `meals.css`: the green Meal Pond theme, on top of `styles.css` (the shared pond base theme)
* `vendor/chart.umd.min.js`: [Chart.js](https://www.chartjs.org/) 4.5.1 (MIT, license included)
* `manifest.json`, `service-worker.js`, `turtleicon.png`: installable app with offline support
* `tools/make_turtle_icon.py`: redraws `turtleicon.png` (`python3 tools/make_turtle_icon.py turtleicon.png`, needs Pillow)

## 📦 Running it

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

Opening `index.html` directly also works. The service worker (offline support) only runs when served over HTTP(S). To publish, enable **GitHub Pages** for the `main` branch.

---

> Meal Pond is a planning and logging tool, not medical or nutrition advice. 🐢

MIT License. Created by Grace Amos 🐢✨
