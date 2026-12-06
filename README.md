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
Daily carb target, movement goal, which day the week starts, the carb split per meal used by 🎲, and backup / restore / erase.

🌙 **Dark mode** works everywhere, including the graph.

## 💾 Data

Everything stays in your browser's `localStorage` under `MealPond_V1`. Nothing is sent anywhere. Use **Settings → Download backup** to move your data to another device.

If this is hosted on the same site as the Daily Hub (e.g. both on `spaceegrace.github.io`), dark mode starts out matching the Hub's setting. The two apps never touch each other's data.

## 📁 Files

* `index.html`: the page
* `meals.js`: everything the app does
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
