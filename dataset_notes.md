# Storm Events Dataset Notes

NOAA Storm Events, 2015–2024, read in place from
[storm_events_2015_2024_zstd.parquet](https://huggingface.co/datasets/k1mdayot/citibike-assignment/resolve/main/storm_events_2015_2024_zstd.parquet)
by the `storms` source in `dayot_semantic_model.malloy` (exported through `index.malloy`).

## What one row is

- **One row = one storm event in one county or forecast zone.** A storm that crosses three counties is three rows.
- **Grain:** `event_id` is the primary key.
- **Grouping:** `EPISODE_ID` groups the rows that belong to the same larger storm system.
- **Size:** 639,467 rows, 54 event types.

## Date range

- **First event begins** 2015-01-01; **last event begins** 2024-12-31.
- `YEAR` runs from 2015 to 2024, with no partial years at either end.

## Locations

- **69 values in `state`:**
  - 50 states plus the District of Columbia
  - 4 territories: American Samoa, Guam, Puerto Rico, Virgin Islands
  - 14 marine zones, such as Gulf of Mexico, Atlantic North and the Great Lakes
- **8,518 distinct counties or zones.** `CZ_TYPE` says which kind each row is:
  - `C` = county: 366,446 rows
  - `Z` = NWS forecast zone: 273,021 rows
- **Points:** latitude/longitude is filled in for 393,112 rows (61%). Point locations are mostly recorded for event types like tornadoes, hail and floods.

## Columns in the parquet file (51)

Malloy types are shown. Meanings are from NOAA's standard Storm Events field definitions; the model only documents its own fields. The model renames four columns: `EVENT_ID`→`event_id`, `EVENT_TYPE`→`event_type`, `STATE`→`state`, `TOR_F_SCALE`→`tornado_scale`.

### Identity and type

| Column | Type | Meaning |
|---|---|---|
| `event_id` | number | Unique event ID (primary key) |
| `EPISODE_ID` | number | Storm system the event belongs to |
| `event_type` | string | One of 54 types (Hail, Tornado, Flash Flood…) |
| `DATA_SOURCE` | string | NOAA source code for the record |
| `SOURCE` | string | Who reported it (spotter, emergency manager, ASOS…) |

### When

| Column | Type | Meaning |
|---|---|---|
| `YEAR` | number | Year the event began |
| `MONTH_NAME` | string | Month name |
| `BEGIN_YEARMONTH`, `END_YEARMONTH` | number | YYYYMM start / end |
| `BEGIN_DAY`, `END_DAY` | number | Day of month start / end |
| `BEGIN_TIME`, `END_TIME` | number | HHMM start / end |
| `BEGIN_DATE_TIME`, `END_DATE_TIME` | string | Full start / end timestamp **as text** |
| `CZ_TIMEZONE` | string | Time zone of those times |
| `begin_date` | date | Start date as a real date (already in the parquet) |

### Where

| Column | Type | Meaning |
|---|---|---|
| `state` | string | State, territory or marine zone (uppercase) |
| `STATE_FIPS` | number | State FIPS code |
| `CZ_TYPE` | string | `C` county / `Z` zone |
| `CZ_FIPS` | number | County or zone code |
| `CZ_NAME` | string | County or zone name |
| `WFO` | string | National Weather Service office that reported it |
| `BEGIN_LAT`, `BEGIN_LON`, `END_LAT`, `END_LON` | number | Start / end coordinates |
| `BEGIN_RANGE`, `END_RANGE` | number | Miles from a reference town |
| `BEGIN_AZIMUTH`, `END_AZIMUTH` | string | Compass direction from that town |
| `BEGIN_LOCATION`, `END_LOCATION` | string | Reference town name |

### Impact

| Column | Type | Meaning |
|---|---|---|
| `DEATHS_DIRECT`, `DEATHS_INDIRECT` | number | Deaths caused by the event |
| `INJURIES_DIRECT`, `INJURIES_INDIRECT` | number | Injuries caused by the event |
| `DAMAGE_PROPERTY` | string | Property damage **as text** in NOAA's format (e.g. `10.00K`) |
| `DAMAGE_CROPS` | string | Crop damage **as text**, same format |
| `damage_property_usd` | number | Property damage in dollars (already in the parquet) |

### Event detail

| Column | Type | Meaning |
|---|---|---|
| `MAGNITUDE` | number | Wind speed (knots) or hail size (inches) |
| `MAGNITUDE_TYPE` | string | How the wind was measured or estimated |
| `CATEGORY` | string | Hurricane category, where given |
| `FLOOD_CAUSE` | string | Cause of a flood (heavy rain, dam break…) |
| `tornado_scale` | string | Enhanced Fujita rating (EF0–EF5) |
| `TOR_LENGTH`, `TOR_WIDTH` | number | Tornado path length (miles) and width (yards) |
| `TOR_OTHER_WFO`, `TOR_OTHER_CZ_STATE`, `TOR_OTHER_CZ_FIPS`, `TOR_OTHER_CZ_NAME` | string | Where a tornado continued across a boundary |

## Fields the model adds

### Dimensions (8)

| Field | Type | Definition |
|---|---|---|
| `event_year` | number | `YEAR` |
| `deaths` | number | direct + indirect deaths |
| `injuries` | number | direct + indirect injuries |
| `is_deadly` | boolean | deaths > 0 |
| `is_damaging` | boolean | `damage_property_usd` > 0 |
| `month_num` | number | month of `begin_date` |
| `season` | string | 1 · Spring … 4 · Winter (Dec–Feb) |
| `damage_band` | string | none / under $10K / $10K–$1M / $1M+ / not reported |

### Measures (11)

- **Counts:** `event_count`, `deadly_event_count`, `damaging_event_count`, `tornado_count`
- **Totals:** `total_deaths`, `total_injuries`, `total_damage` (property only, not crops)
- **Rates:** `pct_deadly`, `pct_damaging`, `deaths_per_1000_events`, `pct_of_deaths`

### Views (7)

`by_event_type`, `by_year`, `deaths_by_type`, `by_season`, `by_month`, `top_states`, `state_report`.

### Exports

`index.malloy`'s single bare import exposes the `storms` source, the three dashboard menus (`STATE`, `EVENT_TYPES`, `YEAR_RANGE`) and their suggest queries.

## Worth knowing

- **Crop damage isn't usable as a number yet.** `DAMAGE_CROPS` is text in NOAA's `10.00K` format. The parquet has a dollar column for property damage (`damage_property_usd`) but none for crops, so `total_damage` covers property only.
- **Start and end times are text.** `BEGIN_DATE_TIME` and `END_DATE_TIME` are strings, so to analyse by time of day or event duration you'd first need to convert them.
