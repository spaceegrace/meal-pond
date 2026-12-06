# 🥗 Meal Pond 🐢

A cozy, turtle-themed app for planning meals and keeping an eye on carbs and exercise. It's meal-plan first: plan the week, then tick off what you actually ate. It runs entirely in the browser and has no build step.

It's the sibling of [Daily Checklist Hub + Progress Pond](https://github.com/spaceegrace/daily-graph-pro), made for someone who doesn't have diabetes and just wants to plan meals and track carbs and movement.

## Tabs

### 🌱 Today
The day's planned meals, grouped by 🌅 Breakfast · ☀️ Lunch · 🌙 Dinner · 🍓 Snack.
* Tick what you ate, tap the grams to adjust a portion, or **+ Add** an unplanned extra (from your library or as a quick one-off).
* Two turtle bars: **carbs eaten** against your daily target (a dark tick marks what you planned) and **movement minutes** against your goal.
* **Exercise:** log activity, minutes and intensity (🌿 light · 🌼 moderate · 🔥 vigorous).
* ‹ › and the date picker let you catch up on earlier days.

### 📅 Plan
A week of day cards. Add meals to each slot and see planned carbs against your target for each day.
* **🎲 Fill empty slots** picks meals from your library for every empty slot from today onwards, aiming for each meal's share of your carb target and avoiding repeats.
* **📋 Copy last week**, **💾 Save week as plan** (e.g. "Busy week", "Training week") and **Use plan** to reuse a saved week.
* **Clear week** removes planned meals. Meals already ticked as eaten always stay.

### 🥗 Meals
Your meal library, starting with 22 meals. Each has an emoji, usual slot, carbs, ingredients and notes. Starter carb numbers are rough estimates, so edit them to match your recipes and portions. Editing a meal also updates its future planned copies.

### 🛒 Groceries
The week's shopping list, built from the ingredients of every planned meal (×3 = three planned meals use it). Add extra items, tick things off, and copy the list.

### 📈 Trends
A 7, 30 or 90-day graph of carbs eaten, carbs planned, your target and movement minutes, plus:
* average carbs and movement per day, days you hit your movement goal, and how much of your plan you followed
* gentle insights: carbs on active vs lighter days, which meal most often goes off-plan, when unplanned extras happen, your most active weekday, your favourite movement
* your most-eaten meals

### ⚙️ Settings
Daily carb target, movement goal, which day the week starts, the carb split per meal used by 🎲, ☁️ cloud sync, and backup / restore / erase.

🌙 **Dark mode** works everywhere, including the graph.

## 💾 Data

Everything stays in your browser's `localStorage` under `MealPond_V1`. Nothing is sent anywhere unless you turn on **Cloud sync**, which sends it only to your own Google Drive. **Settings → Download backup** is another way to move your data to another device.

| Key | Holds |
| --- | --- |
| `MealPond_V1` | meals, plans, logs, groceries, settings (this is what syncs) |
| `MealPond_lastQuote` | which quote was shown last (this device only) |
| `MealPond_cloudSync`, `MealPond_cloudBase` | this device's sync settings and the last synced copy (never uploaded) |

If this is hosted on the same site as the Daily Hub (e.g. both on `spaceegrace.github.io`), dark mode starts out matching the Hub's setting. The two apps never touch each other's data.

## ☁️ Cloud sync with Google Drive

Sign in with Google in **Settings → Cloud sync** and Meal Pond keeps a copy of your meals, plans, groceries and exercise in a hidden app folder in **your own** Google Drive, so every device you sign in on stays up to date. It works just like the Daily Hub's sync:

* It only asks for its own folder (`drive.appdata`), so it can't see your other Drive files.
* **When it syncs:** when the app opens, a few seconds after you change something, when you come back to the app, when you leave it, and every 5 minutes while it's open. The pill at the top shows ☁️ Synced, Syncing... or Tap to sync.
* **Two devices:** changes are merged item by item, so a meal planned on your phone and a workout logged on your laptop both stay, and deletions stick. If both devices change the same thing between syncs, the device that syncs it last wins.
* **First sign-in on a device:**
  * A brand-new device just takes the copy from Drive.
  * A device that already has its own meals or logs asks whether to combine them with Drive or replace them with the Drive copy.
* **Sign-in lasts about an hour** (a Google rule for apps without a server). When it runs out, the pill says **Tap to sync**, and one tap reconnects.
* **🔒 Passphrase (optional):** encrypts the Drive copy (AES-256) on your device before upload. Use the same passphrase on every device. If you forget it, the Drive copy can't be opened, but each device's data is fine.
* **Turn off sync** on a device any time. Your data stays on the device and in Drive.

**Google setup:** `cloud-config.js` uses the same Google client ID as the Daily Hub. Its authorized origin, `https://spaceegrace.github.io`, already covers `/meal-pond/`, so there's nothing more to set up. The two apps share Drive's hidden app folder but each keeps its own file (`meal-pond-data.json` here, `frog-hub-data.json` for the Hub), and their sync settings on the device are stored under different names. Google's sign-in screen shows the app name from that Google Cloud project.

For a different Google Cloud project, follow the steps in the [Daily Hub README](https://github.com/spaceegrace/daily-graph-pro#one-time-google-setup-about-15-minutes), then put the new client ID in `cloud-config.js` (or paste it in Settings). Sign-in needs the app open from a web address (GitHub Pages or `localhost`), not a double-clicked file.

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
