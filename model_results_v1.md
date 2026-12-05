# Model Results: Rule A vs Rule B

NOAA Storm Events 2015–2024, scored against `damage_property_usd > 0`. Every measure uses **reported rows only**: 506,905 of 639,467 rows. The 132,562 rows (20.7%) where damage was not reported are excluded. The base damage rate is 127,055 / 506,905 = **25.1%**.

## The rules

- **Rule A (baseline):** event_type is Tornado, Flash Flood, Hurricane (Typhoon) or Wildfire.
- **Rule B (as adjusted, in the model):**
  - Tornado rated EF1–EF5
  - any Thunderstorm Wind
  - Hail with MAGNITUDE ≥ 2"
  - Flash Flood
  - Hurricane (Typhoon), Strong Wind or Lightning

## Comparison, overall

| Measure | Rule A | Rule B (in model) | Rule B as originally written (ad hoc, not in model) |
|---|---|---|---|
| Base damage rate | 25.1% | 25.1% | 25.1% |
| Precision | 38.3% | **51.3%** | 40.3% |
| Recall | 16.9% | **81.0%** | 19.2% |
| F1 | 0.234 | **0.628** | 0.260 |
| False positive rate | **9.1%** | 25.7% | 9.5% |
| Lift over base rate | 1.53 | **2.05** | 1.61 |
| True positives | 21,453 | 102,945 | 24,343 |
| False positives | 34,489 | 97,730 | 36,007 |
| False negatives | 105,602 | 24,110 | 102,712 |
| True negatives | 345,361 | 282,120 | 343,843 |

Rule B beats Rule A on every measure except false positive rate. It catches 81% of damaging events instead of 17%, but it also alerts on 26% of the $0-damage events instead of 9%.

**Formulas:**
- Precision = TP / (TP + FP)
- Recall = TP / (TP + FN)
- F1 = 2·TP / (2·TP + FP + FN)
- False positive rate = FP / (FP + TN)
- Lift = precision / base rate

The model's `rule_a_*` and `rule_b_*` measures compute these.

**Checks:**
- **Outcome counts:** each rule's TP + FP + FN + TN equals 506,905, the number of reported rows.
- **F1:** the stored F1 matches 2PR/(P+R).

## Changes to the rules, and why

**Rule A: no changes.** It's the baseline, so it stays as written. Wildfire's damage rate (23.0%) is slightly below the base rate, but dropping it lowers F1 a little (0.234 → 0.231), so it stays.

**Rule B: three changes.**

1. **Thunderstorm Wind: removed the MAGNITUDE ≥ 65 kt threshold, so any Thunderstorm Wind now alerts.**
   - **Why:** wind speed barely predicts damage here. Gusts ≥ 65 kt are 54% damaging, about the same as all Thunderstorm Wind (53%).
   - **The reason it doesn't:** 87% of these speeds are *estimated* gusts (`MAGNITUDE_TYPE = EG`), often estimated from the damage itself. Those are 60% damaging, while measured gusts (`MG`) are only 7.7%.
   - **Cost of the threshold:** it threw away 88% of Thunderstorm Wind's damaging events, and Thunderstorm Wind accounts for 57% of all damaging events.
   - **Effect:** F1 0.260 → 0.582.
2. **Added Hurricane (Typhoon), Strong Wind and Lightning.**
   - **Why:** all three are well above the base rate: 77.3%, 91.1% and 82.3% damaging.
   - **Effect:** F1 0.582 → 0.628.
3. **Kept as written:** Tornado EF1+ (`EFU`, unrated, stays excluded), Hail ≥ 2" and Flash Flood.
   - **Why:** EF1–EF4 tornadoes are 74–97% damaging, against 0.9% for `EFU`.
   - **Alternatives tried:** widening to EF0+ or dropping the hail clause changed F1 by less than 0.01.

**Other model change that affects results:** `pct_damaging` now divides by reported rows (it's an alias of `damage_base_rate`). Earlier answers that used it, such as the hail share in `ai_test_notes.md` (5.8%), would now come out higher (8.3% for hail).
