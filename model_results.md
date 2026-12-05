# Model Results: Rule A vs Rule B

NOAA Storm Events 2015–2024, scored against `damage_property_usd > 0`.

- **Rows scored:** only events where damage was reported. Rows with no damage report are excluded from every measure.
- **Holdout split:** `split` is `train` for 2015–2021 and `test` for 2022–2024.
- **How the rules were set:** Rule B's settings were chosen on **train only**.
- **Main result:** the **test** period, which the rules never saw. Get it with `run: storms -> rule_scorecard_test`, or add `where: split = 'test'` to any `rule_*` measure.

| | Test (2022–2024) | Train (2015–2021) |
|---|---|---|
| Reported events | 166,014 | 340,891 |
| Damaging events | 39,265 | 87,790 |
| Base damage rate | 23.7% | 25.8% |

## The rules

Both rules use **only information known when a storm is reported**:
- event type
- state
- season / month
- measured hail size
- measured gusts (`MG`)

- **Rule A (baseline, unchanged):** event_type is Tornado, Flash Flood, Hurricane (Typhoon) or Wildfire.
- **Rule B (rebuilt).** It alerts on:
  - **any** Tornado (the EF rating is not used; see below)
  - Hurricane (Typhoon), Tropical Storm, Tropical Depression, Strong Wind, Lightning, Lake-Effect Snow, Lakeshore Flood, Sleet, Dust Devil and Marine Strong Wind
  - Hail with measured size ≥ 3"
  - Thunderstorm Wind in 29 states/territories where it was usually damaging in training (listed in the model)
  - Flash Flood in 23 states/territories where it was usually damaging in training (listed in the model)

## Comparison: test period (main result) and train side by side

| Measure | Rule A, test | Rule B, test | Rule A, train | Rule B, train |
|---|---|---|---|---|
| Precision | 37.7% | **62.6%** | 38.6% | 65.0% |
| Recall | 15.7% | **74.4%** | 17.4% | 71.8% |
| F1 | 0.222 | **0.680** | 0.240 | 0.682 |
| False positive rate | **8.0%** | 13.8% | 9.6% | 13.4% |
| Lift over base rate | 1.59 | **2.64** | 1.50 | 2.52 |
| Alert rate (share of reported events flagged) | **9.8%** | 28.1% | 11.6% | 28.4% |
| Accuracy ⚠️ | 73.9% | 83.4% | 71.6% | 82.8% |
| True positives | 6,164 | 29,208 | 15,289 | 63,031 |
| False positives | 10,178 | 17,483 | 24,311 | 33,940 |
| False negatives | 33,101 | 10,057 | 72,501 | 24,759 |
| True negatives | 116,571 | 109,266 | 228,790 | 219,161 |

**Baseline: "always predict no damage"**
- **Accuracy:** 76.3% on test and 74.2% on train.
- It never raises an alert, so its recall is 0%.

⚠️ **Accuracy is misleading here.**
- About three-quarters of reported events cause no damage, so a rule that never alerts already scores about 75%.
- Rule A's accuracy (73.9% on test) is *below* that do-nothing baseline, even though Rule A does catch some damage.
- Judge the rules on precision, recall, F1, FPR, lift and alert rate instead.

**What the test results show**
- **Rule B outperforms Rule A on test.** It catches 74% of damaging events instead of 16%, and when it alerts, it's right 63% of the time instead of 38%.
- **The cost is alert volume.** Rule B flags 28% of reported events, against 10% for Rule A, and it wrongly alerts on 13.8% of no-damage events instead of 8.0%.
- **No sign of overfitting.** Rule B's test F1 (0.680) is close to its train F1 (0.682).

**Formulas** (all computed only on reported rows)
- Precision = TP/(TP+FP)
- Recall = TP/(TP+FN)
- F1 = 2TP/(2TP+FP+FN)
- FPR = FP/(FP+TN)
- Lift = precision / base rate
- Alert rate = (TP+FP)/reported
- Accuracy = (TP+TN)/reported

**Checks**
- For each rule and each split, TP+FP+FN+TN equals the number of reported rows.
- Always-no-damage accuracy plus the base rate equals 1.

## What changed and why

1. **Removed leakage.**
   - **The problem:** the EF rating and estimated gusts (`MAGNITUDE_TYPE` = EG/ES) are assigned after the fact, from the damage itself.
   - **Tornadoes:** Rule B no longer uses `tornado_scale`. **I chose to alert on every tornado.** Tornadoes were 58% damaging in training, more than twice the base rate, so no report-time filter was needed. Measured tornado details (path length and width) also come from the damage survey, so they're excluded too.
   - **Thunderstorm Wind:** the old "any Thunderstorm Wind" clause is gone, and the earlier version's "≥ 65 kt" idea relied on EG speeds. I also excluded "has no measured gust", because for Thunderstorm Wind a missing measured gust almost always means an estimated one: 117,947 EG rows against 18,552 MG rows. Using it would be leakage by another route.
   - **Measured (MG) gusts:** tested, but unused. MG bands were only 5–17% damaging in training, below the base rate, so they never help.
2. **Chose Rule B's settings on train (2015–2021) only.**
   - **Method:** segments were ranked by training damage rate, and the prefix with the best training F1 was kept. Each segment needed at least 30 training events.
   - **Hail:** the size threshold of ≥ 3" (35% damaging) came out of this.
   - **States:** the state lists for Thunderstorm Wind and Flash Flood also came out of it. These two types vary most by state, mostly because of how each NWS office reports.
   - **Dropped segment:** a tiny segment of hail under 0.75" (about 300 events, 55% damaging) was dropped as a likely recording oddity.
3. **Tried, and rejected.**
   - **Season or month:** no gain on train (F1 changed by less than 0.01).
   - **Splitting every event type by state:** reached test F1 0.685, against 0.680. It needed 215 segments and was too hard to read or explain.
4. **Added holdout support.**
   - The `split` dimension.
   - `rule_scorecard`, now grouped by split.
   - `rule_scorecard_test`.
   - An agent rule: report test results, never tune on test.
5. **Added cost metrics.**
   - `rule_a_alert_rate` and `rule_b_alert_rate`: how much alert volume each rule creates.
   - `rule_a_accuracy`, `rule_b_accuracy` and `always_no_damage_accuracy`: documented in the model as misleading.
6. **Updated the docs and agent rules.**
   - `#"` descriptions on every new field.
   - The `MAGNITUDE`, `MAGNITUDE_TYPE` and `tornado_scale` docs now say what can be used at report time.
   - New `#(agent)` rule: *"Alert rules may only use information known at report time."*

**Caveat**
- Some event types, such as Strong Wind (91% damaging) and Lightning (82%), may get logged mainly *because* they caused damage.
- If so, their high damage rates partly reflect how the data is recorded, not something a forecaster could know in advance.
- Rule B still uses them, since event type is known at report time, but its precision on those types is probably optimistic.

**How Rule B changed overall**
- **The previous Rule B** (EF1+ tornadoes, any Thunderstorm Wind, Hail ≥ 2", Flash Flood, plus three extra types) reached F1 0.628 on all years. Part of that relied on the leaky EF rating.
- **The rebuilt rule** scores higher (0.680 on held-out years) while using no leaked information. Its precision is also much higher: 62.6% against 51.3%.
