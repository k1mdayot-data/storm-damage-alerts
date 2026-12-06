import React, { useState } from "react";
import { useQuery } from "@malloyyo/dashboard";
import { BG, BORDER, EvalPage, FG, METRICS, MUTED, RULE_A, RULE_B, pct, prepare, tooltipLines } from "./eval_shared.jsx";

// Version 2 of the key evaluation view: plain React + useQuery, no chart library.
//
// Tooltip designs tried (both attach to the whole ROW, so a 0% bar is still hoverable):
//   "native" — the browser's title attribute with the same lines.
//   "custom" — a themed box rendered by React on hover AND keyboard focus.
// Kept: "custom". The native title appears only after ~1 s, can't be styled
// (stays light-gray in dark mode, ignores the theme), never shows on keyboard
// focus or touch, and some browsers truncate multi-line titles. The custom box
// appears immediately, uses the theme colors, lines up label/value pairs, and
// is reachable with Tab (rows are focusable; aria-describedby links the box).
export const TOOLTIP_DESIGN = "custom";

const LABEL_W = 150;
const ROW_H = 34;
const TICKS = [0, 0.25, 0.5, 0.75, 1];

function Bar({ value, color }) {
  const w = value == null ? 0 : Math.max(0, Math.min(1, value)) * 100;
  // The bar scale box is inset 64px on the right, the same as the gridlines,
  // so 100% lines up with the 100% gridline; the value label sits past the bar's end.
  return (
    <div style={{ position: "relative", height: 12, marginRight: 64 }}>
      <div style={{ width: `${w}%`, height: 12, background: color, borderRadius: "0 2px 2px 0" }} />
      <span
        style={{
          position: "absolute",
          left: `calc(${w}% + 6px)`,
          top: -1,
          fontSize: 11,
          lineHeight: "14px",
          color: FG,
          whiteSpace: "nowrap",
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {value == null ? "no alerts" : `${Math.round(value * 100)}%`}
      </span>
    </div>
  );
}

function TooltipBox({ id, lines, top }) {
  return (
    <div
      id={id}
      role="tooltip"
      style={{
        position: "absolute",
        top,
        left: LABEL_W + 8,
        zIndex: 5,
        background: BG,
        color: FG,
        border: `1px solid ${FG}`,
        borderRadius: 6,
        padding: "8px 10px",
        fontSize: 12,
        boxShadow: "0 4px 14px rgba(0,0,0,.18)",
        pointerEvents: "none",
        display: "grid",
        gridTemplateColumns: "auto auto",
        columnGap: 12,
        rowGap: 2,
        maxWidth: 360,
      }}
    >
      {lines.map(([k, v]) => (
        <React.Fragment key={k}>
          <span style={{ color: MUTED }}>{k}</span>
          <span style={{ fontWeight: k === "Gap (B − A)" ? 700 : 500 }}>{v}</span>
        </React.Fragment>
      ))}
    </div>
  );
}

export function ReactChart({ prep, metric, tip = TOOLTIP_DESIGN, initialHover = null }) {
  const [hover, setHover] = useState(initialHover);
  const types = prep.types;
  const idBase = `tip-${metric}`;
  return (
    <div style={{ position: "relative" }} onMouseLeave={() => setHover(null)}>
      {/* gridlines behind the bar area */}
      <div style={{ position: "absolute", left: LABEL_W, right: 64, top: 0, bottom: 28, pointerEvents: "none" }}>
        {TICKS.map((t) => (
          <div key={t} style={{ position: "absolute", left: `${t * 100}%`, top: 0, bottom: 0, borderLeft: `1px solid ${BORDER}` }} />
        ))}
      </div>
      {types.map((t, i) => {
        const m = t[metric];
        const lines = tooltipLines(t, metric);
        const active = hover === i;
        return (
          <div
            key={t.type}
            tabIndex={0}
            aria-describedby={tip === "custom" && active ? `${idBase}-${i}` : undefined}
            aria-label={lines.map(([k, v]) => `${k}: ${v}`).join("; ")}
            title={tip === "native" ? lines.map(([k, v]) => `${k}: ${v}`).join("\n") : undefined}
            onMouseEnter={() => setHover(i)}
            onFocus={() => setHover(i)}
            onBlur={() => setHover(null)}
            style={{
              position: "relative",
              display: "flex",
              alignItems: "center",
              height: ROW_H,
              background: active && tip === "custom" ? BORDER : "transparent",
              borderRadius: 4,
              outline: "none",
              cursor: "default",
            }}
          >
            <div style={{ width: LABEL_W, flex: "none", fontSize: 12, color: FG, paddingRight: 8, textAlign: "right", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {t.type}
            </div>
            <div style={{ flex: 1, minWidth: 0, display: "grid", rowGap: 2 }}>
              <Bar value={m.b} color={RULE_B} />
              <Bar value={m.a} color={RULE_A} />
            </div>
          </div>
        );
      })}
      {/* x axis */}
      <div style={{ position: "relative", marginLeft: LABEL_W, marginRight: 64, height: 16, marginTop: 4 }}>
        {TICKS.map((t) => (
          <span key={t} style={{ position: "absolute", left: `${t * 100}%`, transform: "translateX(-50%)", fontSize: 11, color: FG }}>
            {pct(t).replace(".0", "")}
          </span>
        ))}
      </div>
      <div style={{ marginLeft: LABEL_W, fontSize: 12, color: FG, marginTop: 4 }}>{METRICS[metric].axis}</div>
      {tip === "custom" && hover != null && types[hover] ? (
        <TooltipBox id={`${idBase}-${hover}`} lines={tooltipLines(types[hover], metric)} top={(hover + 1) * ROW_H + 2} />
      ) : null}
    </div>
  );
}

export default function Dashboard({ givens }) {
  const query = useQuery({ query: "eval_react", givens });
  const prep = prepare(query.rows);
  return (
    <EvalPage
      tech="Plain React (useQuery)"
      query={query}
      prep={prep}
      renderChart={(metric) => <ReactChart prep={prep} metric={metric} />}
    />
  );
}
