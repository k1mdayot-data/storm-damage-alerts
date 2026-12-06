import React, { useEffect, useState } from "react";
import { Controls, Given, Select, VegaChart, filters, useGiven, useQuery, useUrlState } from "@malloyyo/dashboard";

// Bar colors: one accent for Rule B (the candidate), neutral gray for Rule A (the baseline).
// Both read well on light and dark backgrounds. TEXT never uses these: it uses the theme vars below.
const RULE_B = "#2563EB";
const RULE_A = "#9CA3AF";
// Theme colors (the runtime switches these for light/dark mode).
// Don't use --dash-panel-bg: it stays white in dark mode, which made inherited light text vanish.
const FG = "var(--dash-fg, #171717)";
const BG = "var(--dash-bg, #ffffff)";
const MUTED = "var(--dash-muted, #6b7280)";
const ACCENT = "var(--dash-accent, #2563eb)"; // Rule B text: #2563eb light, #3b82f6 dark
const BORDER = "var(--dash-border, #e5e7eb)";
const SURFACE = "var(--dash-controls-bg, #f9fafb)"; // card surface: #f9fafb light, #141414 dark

// The Vega chart can't read CSS variables, so resolve them to real colors
// and re-resolve when the OS switches between light and dark mode.
const LIGHT = { fg: "#171717", muted: "#6b7280", border: "#e5e7eb" };
function readTheme() {
  if (typeof window === "undefined" || !window.getComputedStyle) return LIGHT;
  const cs = window.getComputedStyle(document.documentElement);
  const v = (name, fallback) => cs.getPropertyValue(name).trim() || fallback;
  return { fg: v("--dash-fg", LIGHT.fg), muted: v("--dash-muted", LIGHT.muted), border: v("--dash-border", LIGHT.border) };
}
function useThemeColors() {
  const [theme, setTheme] = useState(readTheme);
  useEffect(() => {
    setTheme(readTheme());
    const mq = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
    if (!mq) return undefined;
    const onChange = () => setTheme(readTheme());
    mq.addEventListener ? mq.addEventListener("change", onChange) : mq.addListener(onChange);
    return () => (mq.removeEventListener ? mq.removeEventListener("change", onChange) : mq.removeListener(onChange));
  }, []);
  return theme;
}

// ---------- formatting ----------
const num = (v) => (v == null ? "—" : Math.round(v).toLocaleString("en-US"));
const pct = (v) => (v == null ? "—" : `${(v * 100).toFixed(1)}%`);
const dec = (v) => (v == null ? "—" : v.toFixed(3));
const pts = (d) => (d == null ? "—" : `${d >= 0 ? "+" : "−"}${Math.abs(d * 100).toFixed(1)} pts`);
const decDiff = (d) => (d == null ? "—" : `${d >= 0 ? "+" : "−"}${Math.abs(d).toFixed(3)}`);
const ratio = (a, b) => {
  if (a == null || b == null || b === 0) return null;
  const r = a / b;
  return r >= 10 ? `${Math.round(r)}×` : `${r.toFixed(1)}×`;
};
const SMALL = new Set(["of", "and", "the"]);
const titleCase = (s) =>
  (s || "")
    .toLowerCase()
    .split(" ")
    .map((w, i) => (i > 0 && SMALL.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
const listOf = (xs) =>
  xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;

function periodLabel(splitValue) {
  const v = filters.values(splitValue || "") || [];
  if (v.length === 1 && v[0] === "test") return "Held-out test period, 2022–2024";
  if (v.length === 1 && v[0] === "train") return "Training period, 2015–2021 (Rule B was tuned on these years)";
  return "All years, 2015–2024 (includes the years Rule B was tuned on)";
}

// ---------- headline (action title for the KPI row) ----------
function headline(k) {
  const caught = ratio(k.rule_b_true_positives, k.rule_a_true_positives);
  const alerts = ratio(k.rule_b_alerts, k.rule_a_alerts);
  let title;
  if (k.rule_b_true_positives > k.rule_a_true_positives) {
    title = caught
      ? `Rule B catches ${caught} more damaging storms than Rule A`
      : `Rule B catches ${num(k.rule_b_true_positives)} damaging storms; Rule A catches none`;
  } else if (k.rule_b_true_positives < k.rule_a_true_positives) {
    title = `Rule A catches more damaging storms here (${num(k.rule_a_true_positives)} vs ${num(k.rule_b_true_positives)})`;
  } else {
    title = "Both rules catch the same number of damaging storms here";
  }
  const parts = [
    `${num(k.rule_b_true_positives)} vs ${num(k.rule_a_true_positives)} of ${num(k.damaging_event_count)} damaging events`,
  ];
  if (k.rule_b_precision != null && k.rule_a_precision != null) {
    parts.push(
      k.rule_b_precision >= k.rule_a_precision
        ? `its alerts are right more often (${pct(k.rule_b_precision)} vs ${pct(k.rule_a_precision)})`
        : `but its alerts are right less often (${pct(k.rule_b_precision)} vs ${pct(k.rule_a_precision)})`,
    );
  }
  let cost = "";
  if (alerts && k.rule_b_alerts > k.rule_a_alerts) {
    cost = `The cost: ${alerts} as many crew dispatches (${pct(k.rule_b_alert_rate)} vs ${pct(k.rule_a_alert_rate)} of reports flagged).`;
  } else if (alerts) {
    cost = `It also sends fewer crews (${pct(k.rule_b_alert_rate)} vs ${pct(k.rule_a_alert_rate)} of reports flagged).`;
  }
  return { title, sub: `${parts.join("; ")}. ${cost}` };
}

// ---------- KPI card ----------
function MiniBar({ value, color, max = 1 }) {
  const w = value == null ? 0 : Math.max(0, Math.min(1, value / max)) * 100;
  return (
    <div style={{ height: 6, background: BORDER, borderRadius: 3, marginTop: 4 }}>
      <div style={{ width: `${w}%`, height: 6, background: color, borderRadius: 3 }} />
    </div>
  );
}

function Card({ name, def, a, b, fmt, diff, times, n, detail }) {
  return (
    <div style={{ border: `1px solid ${BORDER}`, background: SURFACE, color: FG, borderRadius: 8, padding: "12px 14px" }}>
      <div style={{ fontWeight: 700, fontSize: 15, color: FG }}>{name}</div>
      <div style={{ fontSize: 12, color: MUTED, minHeight: 32 }}>{def}</div>
      <div style={{ marginTop: 8 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <span style={{ fontSize: 13, color: ACCENT, fontWeight: 700 }}>Rule B</span>
          <span style={{ fontSize: 26, fontWeight: 700, color: ACCENT }}>{fmt(b)}</span>
        </div>
        <MiniBar value={b} color={RULE_B} />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginTop: 6 }}>
          <span style={{ fontSize: 13, color: FG, fontWeight: 600 }}>Rule A</span>
          <span style={{ fontSize: 18, fontWeight: 600, color: FG }}>{fmt(a)}</span>
        </div>
        <MiniBar value={a} color={RULE_A} />
      </div>
      <div style={{ marginTop: 10, fontSize: 13, color: FG }}>
        <b>B − A: {diff}</b>
        {times ? <span> ({times} Rule A)</span> : null}
      </div>
      <div style={{ marginTop: 4, fontSize: 12, color: MUTED }}>
        n = {num(n)} reported events{detail ? ` · ${detail}` : ""}
      </div>
    </div>
  );
}

// ---------- chart: where Rule B wins or struggles ----------
function chartTitle(metric, states) {
  const label = metric === "recall" ? "recall" : "precision";
  const key_b = `rule_b_${label}`;
  const key_a = `rule_a_${label}`;
  if (states.length === 0) return { title: "No state has enough damaging events (≥ 30) to compare", sub: "" };
  const wins = states.filter((s) => (s[key_b] ?? -1) > (s[key_a] ?? -1)).length;
  const winText = `Rule B beats Rule A in ${wins} of ${states.length} ${states.length === 1 ? "state" : "states"} shown`;
  if (metric === "recall") {
    const weak = states
      .filter((s) => (s.rule_b_recall ?? 0) < 0.5)
      .sort((x, y) => (x.rule_b_recall ?? 0) - (y.rule_b_recall ?? 0))
      .map((s) => titleCase(s.state));
    if (weak.length === 0) {
      return { title: `Rule B catches at least half of damaging storms in every state shown`, sub: `${winText}.` };
    }
    const shown = weak.slice(0, 4);
    const more = weak.length > 4 ? ` and ${weak.length - 4} more` : "";
    return {
      title: `Rule B misses most damaging storms in ${listOf(shown)}${more}`,
      sub: `${winText}. Rule B alerts on Thunderstorm Wind and Flash Flood only in states where they were usually damaging in 2015–2021, so it misses them everywhere else.`,
    };
  }
  const worse = states
    .filter((s) => s.rule_b_precision != null && s.rule_a_precision != null && s.rule_b_precision < s.rule_a_precision)
    .map((s) => titleCase(s.state));
  return {
    title:
      worse.length === 0
        ? "Rule B's alerts are right at least as often as Rule A's in every state shown"
        : `Rule B's alerts are less reliable than Rule A's in ${listOf(worse.slice(0, 4))}${worse.length > 4 ? ` and ${worse.length - 4} more` : ""}`,
    sub: `${winText}. Precision = share of alerts that turned out damaging; a missing bar means that rule sent no alerts there.`,
  };
}

function buildChart(metric, states, theme) {
  const isRecall = metric === "recall";
  const keyB = isRecall ? "rule_b_recall" : "rule_b_precision";
  const keyA = isRecall ? "rule_a_recall" : "rule_a_precision";
  // Weakest Rule B states first, so "where it struggles" is at the top.
  const ordered = [...states].sort((x, y) => (x[keyB] ?? -1) - (y[keyB] ?? -1));
  const rows = [];
  for (const s of ordered) {
    const st = titleCase(s.state);
    for (const rule of ["Rule B", "Rule A"]) {
      const mine = rule === "Rule B" ? s[keyB] : s[keyA];
      const other = rule === "Rule B" ? s[keyA] : s[keyB];
      const otherName = rule === "Rule B" ? "Rule A" : "Rule B";
      const alerts = rule === "Rule B" ? s.rule_b_alerts : s.rule_a_alerts;
      rows.push({
        state: st,
        rule,
        value: mine,
        tip_value: mine == null ? "no alerts sent" : pct(mine),
        tip_gap: mine == null || other == null ? "—" : `${pts(mine - other)} vs ${otherName}`,
        tip_n: isRecall
          ? `${num(s.damaging_event_count)} damaging events`
          : `${num(alerts)} alerts sent`,
        tip_reported: num(s.reported_event_count),
      });
    }
  }
  const metricName = isRecall ? "Recall" : "Precision";
  const spec = {
    height: Math.max(60, ordered.length * 34),
    mark: { type: "bar", tooltip: true, cornerRadiusEnd: 2 },
    encoding: {
      y: {
        field: "state",
        type: "nominal",
        sort: ordered.map((s) => titleCase(s.state)),
        title: null,
        axis: { labelLimit: 160, labelFontSize: 12, labelColor: theme.fg, ticks: false, domain: false },
      },
      yOffset: { field: "rule", sort: ["Rule B", "Rule A"] },
      x: {
        field: "value",
        type: "quantitative",
        scale: { domain: [0, 1], zero: true },
        axis: {
          format: ".0%",
          title: isRecall
            ? "Recall: share of damaging storms that triggered an alert"
            : "Precision: share of alerts that were damaging storms",
          titleFontWeight: "normal",
          titleColor: theme.fg,
          labelColor: theme.fg,
          titleFontSize: 12,
          labelFontSize: 12,
          gridColor: theme.border,
          domain: false,
        },
      },
      color: {
        field: "rule",
        type: "nominal",
        scale: { domain: ["Rule B", "Rule A"], range: [RULE_B, RULE_A] },
        legend: { orient: "top", title: null, labelFontSize: 13, labelColor: theme.fg },
      },
      tooltip: [
        { field: "state", title: "State" },
        { field: "rule", title: "Rule" },
        { field: "tip_value", title: metricName },
        { field: "tip_gap", title: "Gap" },
        { field: "tip_n", title: "n" },
        { field: "tip_reported", title: "Reported events" },
      ],
    },
    background: null,
    config: { view: { stroke: null }, axis: { labelColor: theme.fg, titleColor: theme.fg } },
  };
  return { spec, rows };
}

function Toggle({ value, onChange }) {
  const opt = (v, text) => (
    <button
      key={v}
      onClick={() => onChange(v)}
      style={{
        padding: "4px 12px",
        border: `1px solid ${FG}`,
        background: value === v ? FG : BG,
        color: value === v ? BG : FG,
        fontWeight: value === v ? 700 : 500,
        cursor: "pointer",
        fontSize: 13,
      }}
    >
      {text}
    </button>
  );
  return (
    <div role="group" aria-label="Chart metric" style={{ display: "inline-flex", gap: 0 }}>
      {[opt("recall", "Recall"), opt("precision", "Precision")]}
    </div>
  );
}

// ---------- page ----------
export default function Dashboard({ givens }) {
  const split = useGiven("SPLIT");
  const [metric, setMetric] = useUrlState("metric", "recall");
  const kpi = useQuery({ query: "rule_evaluation", givens });
  const byState = useQuery({ query: "rule_gap_by_state", givens });
  const theme = useThemeColors();

  const k = kpi.rows && kpi.rows[0];
  const empty = k && !k.reported_event_count;
  const h = k && !empty ? headline(k) : null;
  const states = byState.rows || [];
  const ct = chartTitle(metric, states);
  const chart = buildChart(metric, states, theme);

  return (
    <div style={{ background: BG, color: FG, minHeight: "100vh" }}>
    <div style={{ maxWidth: 1180, margin: "0 auto", padding: "20px 24px 40px", color: FG }}>
      {/* DECIDE: the decision this page supports */}
      <div style={{ fontSize: 12, letterSpacing: ".06em", textTransform: "uppercase", color: MUTED }}>Decision</div>
      <h1 style={{ margin: "2px 0 4px", fontSize: 24, color: FG }}>
        Which alert rule should county emergency managers use to send damage-assessment crews?
      </h1>
      <div style={{ color: MUTED, fontSize: 14, marginBottom: 12 }}>
        <b style={{ color: FG }}>Rule A</b>: Tornado, Flash Flood, Hurricane or Wildfire.{" "}
        <b style={{ color: ACCENT }}>Rule B</b>: report-time rule (event type, state, measured hail size), tuned on 2015–2021.
      </div>

      <Controls>
        <Select
          given="SPLIT"
          label="Period"
          options={[
            { value: filters.oneOf("test"), text: "Test, 2022–2024 (held out)" },
            { value: filters.oneOf("train"), text: "Train, 2015–2021" },
            { value: "", text: "All years, 2015–2024" },
          ]}
        />
        <Given name="STATE" />
        <Given name="EVENT_TYPES" />
      </Controls>

      <div style={{ fontSize: 13, color: MUTED, margin: "10px 0 4px" }}>{periodLabel(split.value)}</div>

      {/* STACK 1: action title + KPI cards */}
      {kpi.error ? (
        <div style={{ color: "var(--dash-danger, #b91c1c)" }}>Could not load results: {String(kpi.error.message || kpi.error)}</div>
      ) : !k ? (
        <div style={{ color: MUTED, padding: 24 }}>Loading…</div>
      ) : empty ? (
        <div style={{ color: MUTED, padding: 24 }}>
          No reported events match these filters. Try another state or event type.
        </div>
      ) : (
        <div style={{ opacity: kpi.loading ? 0.5 : 1, transition: "opacity .15s" }}>
          <h2 style={{ margin: "6px 0 2px", fontSize: 20, color: FG }}>{h.title}</h2>
          <div style={{ color: MUTED, fontSize: 14, marginBottom: 12 }}>{h.sub}</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: 12 }}>
            <Card
              name="Precision"
              def="When the rule sends a crew, how often is there damage?"
              a={k.rule_a_precision}
              b={k.rule_b_precision}
              fmt={pct}
              diff={k.rule_a_precision == null || k.rule_b_precision == null ? "—" : pts(k.rule_b_precision - k.rule_a_precision)}
              n={k.reported_event_count}
              detail={`alerts: B ${num(k.rule_b_alerts)}, A ${num(k.rule_a_alerts)}`}
            />
            <Card
              name="Recall"
              def="Share of damaging storms that trigger an alert"
              a={k.rule_a_recall}
              b={k.rule_b_recall}
              fmt={pct}
              diff={pts(k.rule_b_recall - k.rule_a_recall)}
              times={ratio(k.rule_b_recall, k.rule_a_recall)}
              n={k.reported_event_count}
              detail={`${num(k.damaging_event_count)} damaging`}
            />
            <Card
              name="F1"
              def="Balance of precision and recall (0 to 1, higher is better)"
              a={k.rule_a_f1}
              b={k.rule_b_f1}
              fmt={dec}
              diff={k.rule_a_f1 == null || k.rule_b_f1 == null ? "—" : decDiff(k.rule_b_f1 - k.rule_a_f1)}
              n={k.reported_event_count}
            />
            <Card
              name="Alert rate (cost)"
              def="Share of reported events flagged: more alerts = more crew trips"
              a={k.rule_a_alert_rate}
              b={k.rule_b_alert_rate}
              fmt={pct}
              diff={pts(k.rule_b_alert_rate - k.rule_a_alert_rate)}
              times={ratio(k.rule_b_alert_rate, k.rule_a_alert_rate)}
              n={k.reported_event_count}
            />
          </div>
        </div>
      )}

      {/* STACK 2: where Rule B wins or struggles */}
      <div style={{ marginTop: 28, border: `1px solid ${BORDER}`, background: SURFACE, color: FG, borderRadius: 8, padding: "14px 16px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
          <div style={{ flex: "1 1 520px" }}>
            <h2 style={{ margin: 0, fontSize: 18, color: FG }}>{ct.title}</h2>
            <div style={{ color: MUTED, fontSize: 13, marginTop: 2 }}>{ct.sub}</div>
          </div>
          <Toggle value={metric} onChange={setMetric} />
        </div>
        {byState.error ? (
          <div style={{ color: "var(--dash-danger, #b91c1c)", marginTop: 12 }}>
            Could not load the state chart: {String(byState.error.message || byState.error)}
          </div>
        ) : states.length > 0 ? (
          <div style={{ marginTop: 12, opacity: byState.loading ? 0.5 : 1 }}>
            <VegaChart spec={chart.spec} data={chart.rows} />
          </div>
        ) : null}
        <div style={{ fontSize: 12, color: MUTED, marginTop: 8 }}>
          States with the most damaging events (up to 20, each with at least 30), weakest Rule B result at the top.
          Hover a bar for the gap vs. the other rule and n.
        </div>
      </div>

      {/* VERIFY: how these numbers are computed */}
      <div style={{ fontSize: 12, color: MUTED, marginTop: 20, lineHeight: 1.6 }}>
        <b style={{ color: FG }}>How to read this.</b> Scored on reported events only (rows where NOAA recorded a property-damage
        figure); "damaging" means property damage above $0. Both rules use only information known when a
        storm is reported. Rule B's settings were chosen on 2015–2021, so 2022–2024 is a fair test.
        Accuracy is left out on purpose: a rule that never alerts already scores about 76% because most
        reported storms cause no damage. Numbers come from the model's rule_a_* / rule_b_* measures.
      </div>
    </div>
    </div>
  );
}
