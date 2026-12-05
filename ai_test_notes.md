# BEFORE

## Question

> Which state has the most damaging storms? Show me the Malloy you ran.

## Answer

**Texas** has the most damaging storms by property damage: about **$69.0 billion** from 2015–2024, well ahead of Florida ($41.7B) and Louisiana ($37.4B). If "most damaging" means the number of storms that caused any damage, the answer is **New York** instead, with 7,969 damaging events.

- **Texas leads on dollars, not on how often storms do damage.** Only 13.9% of its events caused damage, but those totalled far more than anywhere else.
- **New York has the most damaging storms but modest totals.** Its 7,969 damaging storms add up to less than $1B.
- **The ranking mixes places that aren't states.** Puerto Rico (#5, $19.0B) and Guam (#6) are territories, because the `state` column includes territories and marine zones. Texas is still #1 either way.
- **Totals count property damage only.** `total_damage` leaves out crop damage, because crop damage is stored as text and the model has no dollar column for it.
- **Totals can be driven by a few big events.** It wasn't checked which events drive Texas's total.

## Malloy run

Both queries ran against `index.malloy`.

### Query 1: ranked by total property damage

```malloy
run: storms -> {
  group_by: state
  aggregate:
    total_damage
    damaging_event_count
    event_count
    pct_damaging
  order_by: total_damage desc
  limit: 10
}
```

| State | Property damage | Damaging events | All events | % damaging |
|---|---|---|---|---|
| TEXAS | $68,980,895,290 | 6,604 | 47,668 | 13.9% |
| FLORIDA | $41,724,268,180 | 2,919 | 11,890 | 24.6% |
| LOUISIANA | $37,378,389,900 | 2,275 | 10,016 | 22.7% |
| CALIFORNIA | $22,042,757,410 | 2,528 | 22,005 | 11.5% |
| PUERTO RICO | $19,049,080,000 | 1,033 | 2,504 | 41.3% |
| GUAM | $6,057,178,500 | 47 | 225 | 20.9% |
| NORTH CAROLINA | $5,867,128,110 | 5,200 | 14,688 | 35.4% |
| HAWAII | $5,689,648,750 | 91 | 6,074 | 1.5% |
| COLORADO | $5,517,074,510 | 623 | 16,504 | 3.8% |
| OREGON | $3,950,840,750 | 263 | 3,482 | 7.6% |

### Query 2: ranked by number of damaging storms

```malloy
run: storms -> {
  group_by: state
  aggregate: damaging_event_count, total_damage
  order_by: damaging_event_count desc
  limit: 5
}
```

| State | Damaging events | Property damage |
|---|---|---|
| NEW YORK | 7,969 | $959,304,700 |
| MISSISSIPPI | 7,638 | $965,165,210 |
| VIRGINIA | 7,438 | $635,291,470 |
| PENNSYLVANIA | 6,647 | $689,949,840 |
| TEXAS | 6,604 | $68,980,895,290 |

# BEFORE

## Question

> How deadly are tornadoes compared with flash floods? Show me the Malloy you ran.

## Answer

Flash floods killed more people in total, but a single tornado is more deadly. From 2015–2024, **flash floods killed 880 people and tornadoes killed 499**, because there were nearly three times as many flash floods. Per event, **tornadoes killed 33.5 people per 1,000 events versus 21.7** for flash floods, about 1.5× as many. Tornadoes also injured about 20 times as many people.

- **Most of each kind are harmless.** Only about 1 in 80 of either kind killed anyone (1.2% vs 1.3%).
- **Deadly tornadoes kill more people each.** When a tornado is deadly, it averages 2.5 deaths, versus 1.9 for a deadly flash flood.
- **Injuries differ even more than deaths.** Tornadoes caused 6,080 injuries against 294 for flash floods. Flash floods kill but rarely injure.
- **This counts only the "Flash Flood" event type.** NOAA records slower river flooding as a separate "Flood" type, which wasn't included. Adding it would raise the flood numbers.
- **Each row is one county or zone.** One tornado that crosses several counties counts as several events, which lowers its per-event rate. Grouping rows by storm system would give a different "per storm" comparison.

## Malloy run

Run against `index.malloy`.

```malloy
run: storms -> {
  where: event_type = 'Tornado' | 'Flash Flood'
  group_by: event_type
  aggregate:
    event_count
    total_deaths
    deadly_event_count
    pct_deadly
    deaths_per_1000_events
    total_injuries
}
```

| Event type | Events | Deaths | Deadly events | % deadly | Deaths per 1,000 events | Injuries |
|---|---|---|---|---|---|---|
| Flash Flood | 40,522 | 880 | 467 | 1.2% | 21.7 | 294 |
| Tornado | 14,898 | 499 | 196 | 1.3% | 33.5 | 6,080 |

# BEFORE

## Question

> What share of hail events cause damage? Show me the Malloy you ran.

## Answer

**About 5.8% of hail events caused property damage**: 5,125 of 87,889 hail events from 2015–2024, totalling about $11.4 billion. Most hail did no reported damage, and 30% of hail events have no damage figure at all. Among the events where damage was reported, the share rises to **8.3%**.

- **5.8% counts every hail event.** The model's `pct_damaging` treats an event with no damage figure as not damaging. That puts the 26,418 unreported events (30%) in the denominator.
- **8.3% counts only events where damage was reported.** That's 5,125 of 61,471. The true share is probably between the two, depending on whether unreported events actually did damage.
- **A few big events carry the damage.** Only 289 hail events (0.3%) did $1M or more, but they account for most of the $11.4B.
- **This counts only the "Hail" event type.** NOAA records hail over water as a separate "Marine Hail" type, which isn't included.

## Malloy run

Run against `index.malloy`.

```malloy
run: storms -> {
  where: event_type = 'Hail'
  aggregate:
    event_count
    damaging_event_count
    pct_damaging
    total_damage
  nest: by_damage_band is {
    group_by: damage_band
    aggregate:
      event_count
      share_of_hail is event_count / all(event_count)
    order_by: damage_band
  }
}
```

**Totals**

| Hail events | Damaging events | % damaging | Property damage |
|---|---|---|---|
| 87,889 | 5,125 | 5.8% | $11,438,149,370 |

**By damage band**

| Damage band | Events | Share of hail |
|---|---|---|
| 0 · not reported | 26,418 | 30.1% |
| 1 · none | 56,346 | 64.1% |
| 2 · under $10K | 1,796 | 2.0% |
| 3 · $10K to $1M | 3,040 | 3.5% |
| 4 · $1M or more | 289 | 0.3% |

# AFTER

## Question

> Which state has the most damaging storms? Show me the Malloy you ran.

## Answer

**Texas** has the most damaging storms by property damage: about **$69.0 billion** from 2015–2024, ahead of Florida ($41.7B) and Louisiana ($37.4B). By number of storms that caused damage, **New York** leads with 7,969. Both answers are the same as the BEFORE run; what changed is the damage rates, explained below.

- **Texas leads on dollars, not on how often storms do damage.** Only 15.9% of its reported events caused damage, but those totalled far more than anywhere else.
- **New York and Mississippi damage most often.** About 62–65% of their reported storms caused damage, but each totals under $1B.
- **Not all of these are states.** Puerto Rico (#5) and Guam (#6) are territories; the `state` column also includes marine zones. Texas is #1 either way.
- **Property damage only.** Crop damage isn't included in any total.
- **What changed since BEFORE:** damage rates now count only rows where damage was reported, as the model's `#(agent)` rule requires. Texas's rate is 15.9% now, against 13.9% before, when unreported rows were wrongly counted as "no damage". The dollar totals, counts and rankings are identical.

## Malloy run

Both queries ran against `index.malloy`.

### Query 1: ranked by total property damage

```malloy
run: storms -> {
  group_by: state
  aggregate:
    total_damage
    damaging_event_count
    reported_event_count
    damage_base_rate
  order_by: total_damage desc
  limit: 10
}
```

| State | Property damage | Damaging events | Reported events | Damage rate |
|---|---|---|---|---|
| TEXAS | $68,980,895,290 | 6,604 | 41,557 | 15.9% |
| FLORIDA | $41,724,268,180 | 2,919 | 10,688 | 27.3% |
| LOUISIANA | $37,378,389,900 | 2,275 | 9,821 | 23.2% |
| CALIFORNIA | $22,042,757,410 | 2,528 | 19,956 | 12.7% |
| PUERTO RICO | $19,049,080,000 | 1,033 | 2,482 | 41.6% |
| GUAM | $6,057,178,500 | 47 | 104 | 45.2% |
| NORTH CAROLINA | $5,867,128,110 | 5,200 | 13,062 | 39.8% |
| HAWAII | $5,689,648,750 | 91 | 5,995 | 1.5% |
| COLORADO | $5,517,074,510 | 623 | 12,301 | 5.1% |
| OREGON | $3,950,840,750 | 263 | 3,157 | 8.3% |

### Query 2: ranked by number of damaging storms

```malloy
run: storms -> {
  group_by: state
  aggregate:
    damaging_event_count
    damage_base_rate
    total_damage
  order_by: damaging_event_count desc
  limit: 5
}
```

| State | Damaging events | Damage rate | Property damage |
|---|---|---|---|
| NEW YORK | 7,969 | 62.1% | $959,304,700 |
| MISSISSIPPI | 7,638 | 64.9% | $965,165,210 |
| VIRGINIA | 7,438 | 49.1% | $635,291,470 |
| PENNSYLVANIA | 6,647 | 44.3% | $689,949,840 |
| TEXAS | 6,604 | 15.9% | $68,980,895,290 |

# AFTER

## Question

> How deadly are tornadoes compared with flash floods? Show me the Malloy you ran.

## Answer

Flash floods killed more people in total, but a single tornado is more deadly. From 2015–2024, **flash floods killed 880 people and tornadoes killed 499**, because there were nearly three times as many flash floods. Per event, **tornadoes killed 33.5 people per 1,000 events versus 21.7** for flash floods, about 1.5× as many. Tornadoes also injured about 20 times as many people. Every number matches the BEFORE run, because the model update didn't change the death or injury measures.

- **Most of each kind are harmless.** Only about 1 in 80 of either kind killed anyone (1.2% vs 1.3%).
- **Deadly tornadoes kill more people each.** When a tornado is deadly, it averages 2.5 deaths, versus 1.9 for a deadly flash flood.
- **Injuries differ even more than deaths.** Tornadoes caused 6,080 injuries against 294 for flash floods. Flash floods kill but rarely injure.
- **This counts only the "Flash Flood" event type.** NOAA records slower river flooding as a separate "Flood" type, which isn't included.
- **Each row is one county or zone.** That's the grain the model documents, so one tornado that crosses several counties counts as several events. Grouping by `EPISODE_ID` would give a per-storm-system comparison instead.

## Malloy run

Run against `index.malloy`.

```malloy
run: storms -> {
  where: event_type = 'Tornado' | 'Flash Flood'
  group_by: event_type
  aggregate:
    event_count
    total_deaths
    deadly_event_count
    pct_deadly
    deaths_per_1000_events
    total_injuries
}
```

| Event type | Events | Deaths | Deadly events | % deadly | Deaths per 1,000 events | Injuries |
|---|---|---|---|---|---|---|
| Flash Flood | 40,522 | 880 | 467 | 1.2% | 21.7 | 294 |
| Tornado | 14,898 | 499 | 196 | 1.3% | 33.5 | 6,080 |

# AFTER

## Question

> What share of hail events cause damage? Show me the Malloy you ran.

## Answer

**8.3% of hail events cause property damage**: 5,125 of the 61,471 hail events where damage was reported, from 2015–2024, totalling about $11.4 billion. That's the headline number now. In the BEFORE run the answer led with 5.8%, which wrongly counted 26,418 hail events with no damage figure as "no damage".

- **The rate leaves out events with no damage figure.** 30% of hail events (26,418) have no damage reported, so they're excluded from the 8.3%, per the model's definition of "damaging". If some of those did cause damage, the true rate could differ.
- **Hail is about a third as likely as the average storm to cause damage.** Across all event types the damage rate is 25.1%.
- **A few big events carry the damage.** Only 289 hail events (0.3%) did $1M or more, but they account for most of the $11.4B.
- **The band table counts every hail event.** Its "Share of hail" column includes the not-reported band, so its percentages don't match the 8.3% rate.
- **This counts only the "Hail" event type.** NOAA records hail over water as a separate "Marine Hail" type, which isn't included.

## Malloy run

Run against `index.malloy`.

```malloy
run: storms -> {
  where: event_type = 'Hail'
  aggregate:
    event_count
    reported_event_count
    damaging_event_count
    damage_base_rate
    total_damage
  nest: by_damage_band is {
    group_by: damage_band
    aggregate:
      event_count
      share_of_hail is event_count / all(event_count)
    order_by: damage_band
  }
}
```

**Totals**

| Hail events | Damage reported | Damaging events | Damage rate (reported rows) | Property damage |
|---|---|---|---|---|
| 87,889 | 61,471 | 5,125 | 8.3% | $11,438,149,370 |

**By damage band (share of all hail events)**

| Damage band | Events | Share of hail |
|---|---|---|
| 0 · not reported | 26,418 | 30.1% |
| 1 · none | 56,346 | 64.1% |
| 2 · under $10K | 1,796 | 2.0% |
| 3 · $10K to $1M | 3,040 | 3.5% |
| 4 · $1M or more | 289 | 0.3% |

# AFTER

## Question

> Which alert rule is better at catching damaging storms? Show me the Malloy you ran.

## Answer

**Rule B is much better at catching damaging storms.** It flags **81.0%** of them (102,945 of 127,055), while Rule A flags only **16.9%** (21,453). Rule B also wins on precision, F1 and lift. The cost is more false alarms: it alerts on 25.7% of the storms that did no damage, against 9.1% for Rule A.

- **Catching:** Rule A misses 105,602 damaging storms, about 5 in 6. Most of those are thunderstorm wind, which Rule A doesn't cover at all.
- **Alert quality:** when Rule B fires, 51% of the time the storm did damage. That's 2.05× the base rate, against 1.53× for Rule A.
- **The trade-off:** Rule B raises nearly three times as many false alarms (97,730 vs 34,489). If false alarms are expensive, that's Rule A's one advantage.
- **The rules being compared:**
  - **Rule B** as it's now defined in the model: EF1+ tornadoes, all thunderstorm wind, hail ≥2", flash flood, hurricane, strong wind and lightning.
  - **Rule A** is the baseline: tornado, flash flood, hurricane and wildfire.
  - **The Rule B originally written** (thunderstorm wind ≥65 kt only, no hurricane, strong wind or lightning) caught just 19.2%, barely better than Rule A. That comparison is in `model_results.md`.

## Malloy run

Run against `index.malloy`: the model's `rule_scorecard` view, plus the four counts.

```malloy
run: storms -> rule_scorecard + {
  aggregate:
    rule_a_true_positives
    rule_a_false_negatives
    rule_b_true_positives
    rule_b_false_negatives
}
```

These measures use only the 506,905 storms where damage was reported; 127,055 of them (25.1%) were damaging.

| Measure | Rule A | Rule B |
|---|---|---|
| **Recall** (share of damaging storms caught) | 16.9% | **81.0%** |
| Damaging storms caught | 21,453 | **102,945** |
| Damaging storms missed | 105,602 | **24,110** |
| Precision (share of alerts that were damaging) | 38.3% | **51.3%** |
| F1 | 0.234 | **0.628** |
| Lift over the 25.1% base rate | 1.53 | **2.05** |
| False positive rate (no-damage storms flagged) | **9.1%** | 25.7% |
