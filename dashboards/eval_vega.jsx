import React from "react";
import { VegaChart, useQuery } from "@malloyyo/dashboard";
import { EvalPage, METRICS, RULE_A, RULE_B, prepare, tooltipLines, useThemeColors } from "./eval_shared.jsx";

// Version 1 of the key evaluation view: Vega-Lite via <VegaChart>.
//
// Tooltip designs tried:
//   "bar" — tooltip on each bar: that rule's value, gap vs. the other rule, n.
//   "row" — an invisible full-width band behind each event type carries ONE
//           tooltip with both rules, the gap and n (bars repeat it).
// Kept: "row". Many bars here are zero-length (a rule that never alerts on a
// type has 0% recall) or absent (no alerts → no precision), so with "bar" the
// most important comparisons ("Rule A catches 0% of Thunderstorm Wind") had
// nothing to hover. The band makes every event type hoverable across the
// whole chart width, and one box shows both rules side by side.
export const TOOLTIP_DESIGN = "row";

export function buildVegaSpec(prep, metric, theme, tip = TOOLTIP_DESIGN) {
  const order = prep.types.map((t) => t.type); // most damaging first (query order)
  const rows = [];
  for (const t of prep.types) {
    const lines = Object.fromEntries(tooltipLines(t, metric).map(([k, v], i) => [`t${i}`, v]));
    const m = t[metric];
    for (const rule of ["Rule B", "Rule A"]) {
      const mine = rule === "Rule B" ? m.b : m.a;
      const other = rule === "Rule B" ? m.a : m.b;
      rows.push({
        type: t.type,
        rule,
        value: mine,
        ...lines,
        // per-bar design fields
        b_value: mine == null ? "no alerts sent" : `${(mine * 100).toFixed(1)}%`,
        b_gap: mine == null || other == null ? "—" : `${mine - other >= 0 ? "+" : "−"}${Math.abs((mine - other) * 100).toFixed(1)} pts vs ${rule === "Rule B" ? "Rule A" : "Rule B"}`,
        b_n:
          metric === "recall"
            ? `${t.damaging.toLocaleString("en-US")} damaging storms`
            : `${(rule === "Rule B" ? t.alertsB : t.alertsA).toLocaleString("en-US")} alerts sent`,
      });
    }
  }
  const labels = tooltipLines(prep.types[0] || { recall: {}, precision: {} , type: ""}, metric).map(([k]) => k);
  const rowTooltip = labels.map((title, i) => ({ field: `t${i}`, title }));
  const barTooltip = [
    { field: "type", title: "Event type" },
    { field: "rule", title: "Rule" },
    { field: "b_value", title: METRICS[metric].label },
    { field: "b_gap", title: "Gap" },
    { field: "b_n", title: "n" },
  ];
  const y = {
    field: "type",
    type: "nominal",
    sort: order,
    title: null,
    axis: { labelLimit: 150, labelFontSize: 12, labelColor: theme.fg, ticks: false, domain: false },
  };
  const x = {
    type: "quantitative",
    scale: { domain: [0, 1], zero: true },
    axis: {
      format: ".0%",
      title: METRICS[metric].axis,
      titleColor: theme.fg,
      titleFontWeight: "normal",
      titleFontSize: 12,
      labelColor: theme.fg,
      gridColor: theme.border,
      domain: false,
      tickCount: 5,
    },
  };
  const bars = {
    mark: { type: "bar", cornerRadiusEnd: 2, tooltip: tip === "bar" ? true : undefined },
    encoding: {
      y,
      yOffset: { field: "rule", sort: ["Rule B", "Rule A"] },
      x: { ...x, field: "value" },
      color: { field: "rule", type: "nominal", scale: { domain: ["Rule B", "Rule A"], range: [RULE_B, RULE_A] }, legend: null },
      tooltip: tip === "bar" ? barTooltip : rowTooltip,
    },
  };
  const layers = [];
  if (tip === "row") {
    // One hover target per event type, full width, drawn under the bars.
    layers.push({
      transform: [{ filter: "datum.rule === 'Rule B'" }],
      mark: { type: "bar", fill: theme.fg, fillOpacity: 0.001, tooltip: true },
      encoding: { y, x: { datum: 0, type: "quantitative", scale: x.scale, axis: x.axis }, x2: { datum: 1 }, tooltip: rowTooltip },
    });
  }
  layers.push(bars);
  return {
    spec: {
      height: Math.max(60, order.length * 30),
      background: null,
      layer: layers,
      config: { view: { stroke: null } },
    },
    rows,
  };
}

export default function Dashboard({ givens }) {
  const query = useQuery({ query: "eval_vega", givens });
  const prep = prepare(query.rows);
  const theme = useThemeColors();
  return (
    <EvalPage
      tech="Vega-Lite (<VegaChart>)"
      query={query}
      prep={prep}
      renderChart={(metric) => {
        const { spec, rows } = buildVegaSpec(prep, metric, theme);
        return <VegaChart spec={spec} data={rows} />;
      }}
    />
  );
}
