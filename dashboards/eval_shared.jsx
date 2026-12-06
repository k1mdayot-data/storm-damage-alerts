// Shared by eval_vega, eval_react and eval_plotly: page shell, menus, theme,
// action titles and tooltip text. Each dashboard only supplies its chart, so the
// three versions show identical numbers, titles and tooltip content.
import React, { useEffect, useState } from "react";
import { Controls, Given, Select, filters, useGiven } from "@malloyyo/dashboard";

// ---------- colors ----------
// Bars: one accent for Rule B (the candidate), neutral gray for Rule A (the baseline).
export const RULE_B = "#2563EB";
export const RULE_A = "#9CA3AF";
// Text and surfaces always come from the dashboard theme (light/dark aware).
export const FG = "var(--dash-fg, #171717)";
export const BG = "var(--dash-bg, #ffffff)";
export const MUTED = "var(--dash-muted, #6b7280)";
export const ACCENT = "var(--dash-accent, #2563eb)";
export const BORDER = "var(--dash-border, #e5e7eb)";
export const SURFACE = "var(--dash-controls-bg, #f9fafb)";

// Chart libraries can't read CSS variables: resolve them to real colors and
// re-resolve when the OS switches light/dark.
const LIGHT = { fg: "#171717", muted: "#6b7280", border: "#e5e7eb", bg: "#ffffff", surface: "#f9fafb" };
function readTheme() {
  if (typeof window === "undefined" || !window.getComputedStyle) return LIGHT;
  const cs = window.getComputedStyle(document.documentElement);
  const v = (name, fallback) => cs.getPropertyValue(name).trim() || fallback;
  return {
    fg: v("--dash-fg", LIGHT.fg),
    muted: v("--dash-muted", LIGHT.muted),
    border: v("--dash-border", LIGHT.border),
    bg: v("--dash-bg", LIGHT.bg),
    surface: v("--dash-controls-bg", LIGHT.surface),
  };
}
export function useThemeColors() {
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
export const num = (v) => (v == null ? "—" : Math.round(v).toLocaleString("en-US"));
export const pct = (v) => (clean(v) == null ? "no alerts" : `${(v * 100).toFixed(1)}%`);
const pct0 = (v) => (clean(v) == null ? "no alerts" : `${Math.round(v * 100)}%`);
// Short value label used on/next to bars in all three versions.
export const barLabel = (v) => (clean(v) == null ? "no alerts" : `${Math.round(v * 100)}%`);
export const pts = (d) => (d == null ? "—" : `${d >= 0 ? "+" : "−"}${Math.abs(d * 100).toFixed(1)} pts`);
const listOf = (xs, conj = "and") => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ${conj} ${xs[xs.length - 1]}`);
const ratio = (a, b) => (b > 0 ? (a / b >= 10 ? `${Math.round(a / b)}×` : `${(a / b).toFixed(1)}×`) : null);

export const METRICS = {
  recall: {
    label: "Recall",
    axis: "Share of damaging storms that triggered an alert (recall)",
  },
  precision: {
    label: "Precision",
    axis: "Share of alerts that were damaging storms (precision)",
  },
};

// ---------- data → rows, titles and tooltip text ----------
// Rows keep the query order (most damaging event types first).
// A metric is "missing" unless it's a finite number. In the browser, DuckDB-WASM
// returns NaN for 0/0 (e.g. precision when a rule sent no alerts), where the local
// engine returns null, so both must mean "no alerts", never "NaN%".
export const clean = (v) => {
  const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
};
const count = (v) => clean(v) ?? 0;

export function prepare(queryRows) {
  const types = (queryRows || []).map((r) => ({
    type: r.event_type,
    damaging: count(r.damaging_event_count),
    alertsA: count(r.rule_a_alerts),
    alertsB: count(r.rule_b_alerts),
    caughtA: count(r.rule_a_true_positives),
    caughtB: count(r.rule_b_true_positives),
    recall: { a: clean(r.rule_a_recall), b: clean(r.rule_b_recall) },
    precision: { a: clean(r.rule_a_precision), b: clean(r.rule_b_precision) },
  }));
  return { types, headline: headline(types), titles: { recall: recallTitle(types), precision: precisionTitle(types) } };
}

function headline(types) {
  if (!types.length) return { title: "No event type has enough damaging storms (≥ 30) to compare", sub: "" };
  const dmg = types.reduce((s, t) => s + t.damaging, 0);
  const a = types.reduce((s, t) => s + t.caughtA, 0);
  const b = types.reduce((s, t) => s + t.caughtB, 0);
  const shown = `${types.length} storm ${types.length === 1 ? "type" : "types"} shown`;
  let title;
  if (b > a) title = ratio(b, a) ? `Rule B catches ${ratio(b, a)} more damaging storms than Rule A across the ${shown}` : `Rule B catches ${num(b)} damaging storms; Rule A catches none`;
  else if (a > b) title = `Rule A catches more damaging storms than Rule B across the ${shown}`;
  else title = `Both rules catch the same number of damaging storms across the ${shown}`;
  return { title, sub: `${num(b)} vs ${num(a)} of ${num(dmg)} damaging storms caught.` };
}

function recallTitle(types) {
  if (!types.length) return { title: "", sub: "" };
  const byGain = [...types].sort((x, y) => (y.caughtB - y.caughtA) - (x.caughtB - x.caughtA));
  const top = byGain[0];
  let title;
  if (top.caughtB > top.caughtA) {
    title = `Rule B's lead comes from ${top.type}: it catches ${pct0(top.recall.b)} of ${num(top.damaging)} damaging storms, Rule A ${pct0(top.recall.a)}`;
  } else {
    const worst = byGain[byGain.length - 1];
    title =
      worst.caughtA > worst.caughtB
        ? `Rule A catches more damaging ${worst.type} storms: ${pct0(worst.recall.a)} vs ${pct0(worst.recall.b)}`
        : "Both rules catch the same share of damaging storms for every type shown";
  }
  const parts = [];
  const aBetter = types.filter((t) => (t.recall.a ?? 0) > (t.recall.b ?? 0)).map((t) => t.type);
  if (aBetter.length) parts.push(`Rule A does better on ${listOf(aBetter)}.`);
  const neither = types.filter((t) => !t.caughtA && !t.caughtB);
  if (neither.length) {
    const missed = neither.reduce((s, t) => s + t.damaging, 0);
    parts.push(`Neither rule catches ${listOf(neither.map((t) => t.type), "or")} (${num(missed)} damaging storms).`);
  }
  return { title, sub: parts.join(" ") };
}

function precisionTitle(types) {
  const withB = types.filter((t) => t.precision.b != null).sort((x, y) => y.precision.b - x.precision.b);
  if (!withB.length) return { title: "Rule B sends no alerts for the storm types shown", sub: "" };
  const best = withB.slice(0, 2).map((t) => `${t.type} (${pct0(t.precision.b)})`);
  const title = `Rule B's most reliable alerts: ${listOf(best)}`;
  const parts = [];
  const worst = withB.slice(-2).reverse().filter((t) => !withB.slice(0, 2).includes(t));
  if (worst.length) parts.push(`Least reliable: ${listOf(worst.map((t) => `${t.type} (${pct0(t.precision.b)})`))}.`);
  const both = types.filter((t) => t.precision.a != null && t.precision.b != null);
  if (both.length) {
    const bAtLeast = both.filter((t) => t.precision.b >= t.precision.a - 1e-9).length;
    parts.push(`Where both rules alert, Rule B is at least as precise on ${bAtLeast} of ${both.length} (${listOf(both.map((t) => t.type))}).`);
  }
  parts.push("\u201cNo alerts\u201d means that rule sent no alerts for the type, so it has no precision.");
  return { title, sub: parts.join(" ") };
}

// One row's tooltip content, identical in all three versions:
// both rules' values, the gap between them, and n.
export function tooltipLines(t, metric) {
  const m = t[metric];
  const show = (v) => (v == null ? "no alerts" : pct(v));
  const gap =
    m.a == null && m.b == null
      ? "n/a (neither rule sent alerts)"
      : m.a == null
        ? "n/a (Rule A sent no alerts)"
        : m.b == null
          ? "n/a (Rule B sent no alerts)"
          : pts(m.b - m.a);
  const n =
    metric === "recall"
      ? `${num(t.damaging)} damaging storms`
      : `Rule B ${num(t.alertsB)} alerts · Rule A ${num(t.alertsA)} alerts`;
  return [
    ["Event type", t.type],
    [`Rule B ${METRICS[metric].label.toLowerCase()}`, show(m.b)],
    [`Rule A ${METRICS[metric].label.toLowerCase()}`, show(m.a)],
    ["Gap (B − A)", gap],
    ["n", n],
  ];
}

// ---------- page pieces ----------
export function PeriodLine() {
  const split = useGiven("SPLIT");
  const v = filters.values(split.value || "") || [];
  const text =
    v.length === 1 && v[0] === "test"
      ? "Held-out test period, 2022–2024"
      : v.length === 1 && v[0] === "train"
        ? "Training period, 2015–2021 (Rule B was tuned on these years)"
        : "All years, 2015–2024 (includes the years Rule B was tuned on)";
  return <div style={{ fontSize: 13, color: MUTED, margin: "10px 0 4px" }}>{text}</div>;
}

export function Menus() {
  return (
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
  );
}

export function Card({ title, sub, children }) {
  return (
    <div style={{ border: `1px solid ${BORDER}`, background: SURFACE, color: FG, borderRadius: 8, padding: "14px 16px", minWidth: 0 }}>
      <h2 style={{ margin: 0, fontSize: 17, lineHeight: 1.3, color: FG }}>{title}</h2>
      {sub ? <div style={{ color: MUTED, fontSize: 13, marginTop: 4 }}>{sub}</div> : null}
      <div style={{ marginTop: 10 }}>{children}</div>
    </div>
  );
}

export function Legend() {
  const sw = (c) => ({ display: "inline-block", width: 12, height: 12, background: c, borderRadius: 2, marginRight: 6, verticalAlign: -1 });
  return (
    <div style={{ fontSize: 13, color: FG, display: "flex", gap: 16 }}>
      <span><span style={sw(RULE_B)} />Rule B</span>
      <span><span style={sw(RULE_A)} />Rule A</span>
    </div>
  );
}

export function EvalPage({ tech, query, prep, renderChart }) {
  const loading = query.loading;
  const h = prep.headline;
  return (
    <div style={{ background: BG, color: FG, minHeight: "100vh" }}>
      <div style={{ maxWidth: 1180, margin: "0 auto", padding: "20px 24px 40px", color: FG }}>
        <div style={{ fontSize: 12, letterSpacing: ".06em", textTransform: "uppercase", color: MUTED }}>
          Which storm types does each alert rule catch? · {tech}
        </div>
        <Menus />
        <PeriodLine />
        {query.error ? (
          <div style={{ color: "var(--dash-danger, #b91c1c)" }}>Could not load results: {String(query.error.message || query.error)}</div>
        ) : !query.rows || (loading && !prep.types.length) ? (
          <div style={{ color: MUTED, padding: 24 }}>Loading…</div>
        ) : (
          <div style={{ opacity: loading ? 0.5 : 1, transition: "opacity .15s" }}>
            <h1 style={{ margin: "6px 0 2px", fontSize: 22, color: FG }}>{h.title}</h1>
            <div style={{ color: MUTED, fontSize: 14, marginBottom: 10 }}>{h.sub}</div>
            <Legend />
            {prep.types.length ? (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(420px, 1fr))", gap: 14, marginTop: 10 }}>
                {["recall", "precision"].map((m) => (
                  <Card key={m} title={prep.titles[m].title} sub={prep.titles[m].sub}>
                    {renderChart(m)}
                  </Card>
                ))}
              </div>
            ) : null}
          </div>
        )}
        <div style={{ fontSize: 12, color: MUTED, marginTop: 18, lineHeight: 1.6 }}>
          <b style={{ color: FG }}>How to read this.</b> The 12 event types with the most damaging storms (at least
          30 each), most damaging first. Hover a row for both rules, the gap and n. Recall's n is the damaging
          storms of that type; precision's n is the alerts each rule sent. Scored on reported events only;
          "damaging" means property damage above $0. Rules use only information known when a storm is reported.
        </div>
      </div>
    </div>
  );
}
