# ADR-0002: Chart library — Recharts

- Status: Accepted (2026-12-16)
- Date: 2026-12-16

## Context

Charts needed: grouped bars (sales + profit, daily/weekly/monthly, USD/SYP toggle), an area/line chart (exchange rate, 30 days), a stacked horizontal bar (debt aging) and inline progress bars (workers' share). Requirements: read right-to-left (oldest on the right), Arabic labels and tooltips, our tokens (light + dark), accessible, stable pixels for Playwright screenshots, small bundle.

## Options

|                                    | Apache ECharts 6.1.0 (+ echarts-for-react 3.1.0)                                                                                                                          | Recharts 3.11.3                                                                                                                    |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Rendering                          | Canvas by default (SVG renderer optional)                                                                                                                                 | SVG, React components                                                                                                              |
| RTL                                | No native RTL. Workaround: `xAxis.inverse: true`, y-axis `position: 'right'`, container `direction: rtl` ([issue #19609](https://github.com/apache/echarts/issues/19609)) | No global RTL either. `<XAxis reversed>` + `<YAxis orientation="right">`; tooltip is HTML, so it inherits `dir="rtl"` and our font |
| Arabic text                        | Canvas text uses browser shaping (works), but tooltip/labels styled via option objects, not CSS                                                                           | Labels are SVG `<text>` and HTML; inherit the page font, `dir`, and CSS                                                            |
| Theming                            | JS theme object; CSS variables must be read at runtime and re-applied on theme change                                                                                     | `fill="var(--chart-sales)"` straight from our CSS variables; dark mode is free                                                     |
| Accessibility                      | `aria` option generates a description; canvas content not in the DOM                                                                                                      | `accessibilityLayer` (keyboard + ARIA), DOM is inspectable by Testing Library                                                      |
| Bundle (min+gz, our 3 chart types) | ~ 150–300 kB even with tree-shaken `echarts/core`                                                                                                                         | ~ 100 kB with d3 sub-deps                                                                                                          |
| Strengths                          | Big data, zoom, maps, rich interactions                                                                                                                                   | Composable React API, fits shadcn/ui Chart wrapper                                                                                 |
| Wrapper                            | `echarts-for-react` (extra package)                                                                                                                                       | none                                                                                                                               |

## Decision

**Recharts 3.11.3.** Our charts are small (≤ 31 points), the design needs token-driven colors and HTML Arabic tooltips, and the shadcn chart wrapper is built on it. One shared `core/charts` module sets the RTL defaults once (`reversed` x-axis, y-axis on the right, `dir="rtl"` tooltip, tabular figures, number formatting through `core/money`), so feature code cannot forget them.

## Consequences

- Charts are testable in jsdom (SVG in the DOM) and deterministic in Playwright (animations off in tests via `isAnimationActive={false}` when `navigator.webdriver`).
- If we later need zooming/brushing over years of data, revisit ECharts for the Reports page only.

## Addendum (2026-12-21, Phase 1a): bar heights are the only number

Recharts scales bars from JS numbers. `core/charts/plot.ts → plotValue(decimal)` is the **single** place a server amount becomes a `number`, and that number is used only for bar geometry (pixels). It is never shown, summed, rounded, compared or sent: every label, footer, tooltip and the screen-reader table formats the original `Decimal` through `core/money` (`<Money>`). A float error there moves a bar by far less than a pixel. The ESLint `Number()` ban stays on everywhere else.

Other chart defaults: `XAxis reversed` (oldest on the right), no numeric axes, colours from token classes (`fill-primary-soft`, `fill-success`) through a custom bar shape because SVG presentation attributes can't read CSS variables, Recharts' `accessibilityLayer` off with the SVG `aria-hidden` and an equivalent `sr-only` table, animations off under `navigator.webdriver` and `prefers-reduced-motion`.

Phase 1c uses the same exception for two more pieces of geometry, still never shown as text:

- the exchange-rate step line (`rate-history-card.tsx`: line height of each `usd_to_syp`);
- `core/charts/proportion-bar.tsx` (debt aging, a worker's share): segment widths come from the
  server's `share_percent`; `core/charts/proportion.ts → layoutSegments` adds widths only to place
  segments side by side. The percentages shown as text are formatted from the original `Decimal`.
