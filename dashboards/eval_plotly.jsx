import React, { useEffect, useRef } from "react";
import Plotly from "plotly.js-dist-min";
import { useQuery } from "@malloyyo/dashboard";
import { EvalPage, METRICS, RULE_A, RULE_B, barLabel, prepare, tooltipLines, useThemeColors } from "./eval_shared.jsx";

// Version 3 of the key evaluation view: Plotly (plotly.js-dist-min, installed in
// the project's node_modules and bundled into this dashboard's page only).
//
// Tooltip designs tried:
//   "closest"   — hovermode "closest": one tooltip per bar (that rule, gap, n).
//   "unified"   — hovermode "y unified": hovering anywhere on an event type's
//                 row shows ONE box with both rules, then the gap and n (from
//                 an invisible helper trace so they appear once).
// Kept: "unified". With "closest" a bar must be under the pointer, and many
// bars here are zero-length (0% recall) or missing (no alerts), so the key
// comparisons had nothing to hover except a 20-px zone at the zero line. The
// unified box is reachable from anywhere on the row and puts both rules side
// by side, matching the Vega and React versions.
export const TOOLTIP_DESIGN = "unified";

const show = (v) => (v == null ? "no alerts" : `${(v * 100).toFixed(1)}%`);
const CLEAR = "rgba(0,0,0,0)";

export function buildPlotly(prep, metric, theme, tip = TOOLTIP_DESIGN) {
  const label = METRICS[metric].label.toLowerCase();
  const y = prep.types.map((t) => t.type);
  const lines = prep.types.map((t) => Object.fromEntries(tooltipLines(t, metric)));
  const ruleTrace = (rule, key, color) => {
    const other = key === "b" ? "a" : "b";
    const otherName = key === "b" ? "Rule A" : "Rule B";
    return {
      type: "bar",
      orientation: "h",
      name: rule,
      y,
      // null (no alerts): the point stays at 0 so its "no alerts" label and hover
      // line still appear, but it is fully transparent, so no bar is drawn.
      x: prep.types.map((t) => t[metric][key] ?? 0),
      marker: { color: prep.types.map((t) => (t[metric][key] == null ? CLEAR : color)), line: { width: 0 } },
      text: prep.types.map((t) => barLabel(t[metric][key])),
      textposition: "outside",
      cliponaxis: false,
      textfont: { color: theme.fg, size: 11 },
      customdata: prep.types.map((t, i) => {
        const m = t[metric];
        const gap =
          m[key] == null
            ? `n/a (${rule} sent no alerts)`
            : m[other] == null
              ? `n/a (${otherName} sent no alerts)`
              : `${m[key] - m[other] >= 0 ? "+" : "−"}${Math.abs((m[key] - m[other]) * 100).toFixed(1)} pts vs ${otherName}`;
        const n = metric === "recall" ? lines[i].n : `${(key === "b" ? t.alertsB : t.alertsA).toLocaleString("en-US")} alerts sent`;
        return [show(m[key]), gap, n];
      }),
      hovertemplate:
        tip === "closest"
          ? `<b>%{y}</b><br>${rule} ${label}: %{customdata[0]}<br>Gap: %{customdata[1]}<br>n: %{customdata[2]}<extra></extra>`
          : `${rule} ${label}: %{customdata[0]}<extra></extra>`,
    };
  };
  const data = [ruleTrace("Rule B", "b", RULE_B), ruleTrace("Rule A", "a", RULE_A)];
  if (tip === "unified") {
    // Invisible helper trace: adds the gap and n lines once per row in the unified box.
    data.push({
      type: "scatter",
      mode: "markers",
      y,
      x: y.map(() => 0),
      marker: { opacity: 0, size: 1 },
      showlegend: false,
      customdata: lines.map((l) => [l["Gap (B − A)"], l.n]),
      hovertemplate: "Gap (B − A): <b>%{customdata[0]}</b><br>n: %{customdata[1]}<extra></extra>",
    });
  }
  const layout = {
    barmode: "group",
    bargap: 0.25,
    bargroupgap: 0.05,
    height: Math.max(120, y.length * 30 + 60),
    margin: { l: 130, r: 16, t: 4, b: 44 },
    paper_bgcolor: "rgba(0,0,0,0)",
    plot_bgcolor: "rgba(0,0,0,0)",
    font: { color: theme.fg, size: 12 },
    showlegend: false,
    hovermode: tip === "unified" ? "y unified" : "closest",
    hoverlabel: { bgcolor: theme.bg, bordercolor: theme.fg, font: { color: theme.fg, size: 12 } },
    xaxis: {
      range: [0, 1.14], // starts at zero; headroom for the value labels
      tickvals: [0, 0.25, 0.5, 0.75, 1],
      ticktext: ["0%", "25%", "50%", "75%", "100%"],
      gridcolor: theme.border,
      zeroline: true,
      zerolinecolor: theme.border,
      fixedrange: true,
      title: { text: METRICS[metric].axis, font: { size: 12, color: theme.fg }, standoff: 8 },
      tickfont: { color: theme.fg },
    },
    yaxis: { autorange: "reversed", fixedrange: true, tickfont: { color: theme.fg }, automargin: true },
  };
  return { data, layout, config: { displayModeBar: false, responsive: true } };
}

function PlotlyChart({ figure }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!ref.current) return undefined;
    Plotly.react(ref.current, figure.data, figure.layout, figure.config);
    return undefined;
  }, [figure]);
  useEffect(() => {
    const el = ref.current;
    return () => {
      if (el) Plotly.purge(el);
    };
  }, []);
  return <div ref={ref} style={{ width: "100%" }} />;
}

export default function Dashboard({ givens }) {
  const query = useQuery({ query: "eval_plotly", givens });
  const prep = prepare(query.rows);
  const theme = useThemeColors();
  return (
    <EvalPage
      tech="Plotly"
      query={query}
      prep={prep}
      renderChart={(metric) => <PlotlyChart figure={buildPlotly(prep, metric, theme)} />}
    />
  );
}
