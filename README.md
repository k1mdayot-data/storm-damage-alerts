# Storm Events Dashboard

An interactive malloyyo dashboard over ten years of U.S. storm events from NOAA.

## The dataset

- **Name:** Storm Events (NOAA Storm Events Database, 2015–2024)
- **Source:** [storm_events_2015_2024_zstd.parquet](https://huggingface.co/datasets/k1mdayot/citibike-assignment/resolve/main/storm_events_2015_2024_zstd.parquet) on Hugging Face, extracted from NOAA's [Storm Events Database](https://www.ncei.noaa.gov/stormevents/)
- **One row =** one storm event in one county or forecast zone. A single storm that crosses three counties shows up as three rows.
- **Size:** 639,467 events and 54 event types. The `state` column has 69 values: 50 states, the District of Columbia, 4 territories and 14 marine zones (see the note under the menus).

## Option B: the data is queried where it lives

The model reads the parquet file straight from its public URL:

```malloy
source: storms is duckdb.table('https://huggingface.co/datasets/k1mdayot/citibike-assignment/resolve/main/storm_events_2015_2024_zstd.parquet') extend { ... }
```

I chose Option B because:

- **Simplest.** Everything is already set up with Hugging Face.


## The dashboard menus

`dashboards/overview.malloy` has three menus, and every tile responds to all of them.

| Menu | Control | Question it helps answer |
|---|---|---|
| **State** | Dropdown | "What kinds of storms hit *my* state, and how bad were they?" |
| **Event type** | Multi-select | "How do specific events compare?" |
| **Year** | Range slider (2015–2024) | "Has storm activity changed over time?" |

Each menu's options come from a suggest query in the model (`state_suggest`, `event_type_suggest` and `year_suggest`). The **State** menu narrows the **Event type** menu: after you pick Hawaii, the list drops from 54 event types to the 22 that actually happened there, so you can't pick a combination with no data.

### Note: the State list includes territories and marine zones

NOAA's `STATE` column records where an event happened, and that isn't always a state. So the **State** menu has 69 entries, not 50:

- **50 states plus the District of Columbia**
- **4 U.S. territories:** American Samoa, Guam, Puerto Rico and the Virgin Islands (3,012 events in all)
- **14 marine zones:** open water and the Great Lakes, for example Gulf of Mexico, Atlantic North, Atlantic South, Lake Michigan, Lake Superior, Hawaii Waters and St Lawrence R (27,435 events in all, 86% of them Marine Thunderstorm Wind and 7% Waterspouts)

With no state picked, the KPI tiles and the "states hit hardest" charts count these areas too. None of them is in the top 10 by event count, but Gulf of Mexico (9,665 events) and Atlantic North (8,286) come close. To see only the 50 states, pick a single state from the menu.

## Rule evaluation dashboard

`dashboards/rule_evaluation.malloy` (queries and filters) and `dashboards/rule_evaluation.jsx` (layout) answer one decision: **which alert rule should county emergency managers use to send damage-assessment crews?**

- **Top row:** Rule A vs. Rule B precision, recall, F1 and alert rate. Each card shows both values, the gap (B − A) and n, the number of reported events.
- **Chart:** recall or precision by state for both rules (toggle), weakest Rule B states first. Hover a bar for the gap vs. the other rule and n.
- **Menus:** Period (test 2022–2024 by default, train 2015–2021, or all years), State, Event type. There's no Year slider here: Period already sets the years, and two year filters could contradict each other.
- **Colors** come from the dashboard theme, so text stays high-contrast in light and dark mode. Rule B is the one blue accent; Rule A is gray.
- **Titles state the takeaway** and are computed from the filtered data, for example "Rule B catches 4.7× more damaging storms than Rule A".

## One thing the AI got wrong

When the AI added the year menu, it named the given `YEARS`:

```malloy
YEARS :: filter<number> is f'[2015 to 2024]'
```

`YEARS` is a reserved word in Malloy, so the model failed to compile:

> 'YEARS' is a reserved word, so to use it as a name you must quote it

The malloyyo compile check caught the error right after the edit, before any dashboard existed, and `malloyyo lint` runs the same compile on every dashboard. The fix was to rename the given to `YEAR_RANGE` everywhere it was used. After that, the model compiled and `malloyyo lint` passed with no errors.

## Running it

```bash
malloyyo lint            # compile-check the model and every dashboard
malloyyo dashboard dev   # preview at http://localhost:4173

# rebuild the GitHub Pages site (the title isn't saved in config, so pass it every time)
malloyyo dashboard bundle --out docs --title "Storm Damage Alerts" --no-serve
```

Live site: https://k1mdayot-data.github.io/storm-damage-alerts/
