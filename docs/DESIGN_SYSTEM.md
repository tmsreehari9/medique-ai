# Design system: Liquid Glass for Lifecare

**Palette** (tokens in `src/styles/index.css`, light / dark)
- Brand deep blue `10 61 123` / `120 180 245`
- Sky `125 190 238` / `70 130 200`
- Teal accent `13 148 136` / `45 212 191`
- Ink navy `14 27 48` / `232 240 252`
- Status: ok green, warn amber, crit red (lightened in dark mode for contrast)

**Type**: Bricolage Grotesque (headlines, tight tracking) with Instrument Sans (body). Body lines stay under 80 characters.

**Glass rule**: `.glass` = tinted translucent fill + 22px blur + 1px light edge + soft blue shadow. Text always sits on the tint, never directly on busy backdrops. A solid fallback applies where `backdrop-filter` is missing.

**Radius hierarchy**: pill (controls, nav) > 28px (major panels) > 18px (inner panes).

**Motion**: one idea only: the slowly turning 3D hospital in the hero. Everything else responds to user action (hover lift, menu open). `prefers-reduced-motion` freezes the 3D scene and disables transitions.

**3D budget**: lazy chunk, `dpr` capped at 1.5, primitive geometry (no model downloads), SVG fallback while loading, without WebGL, or with Save-Data.

**Accessibility floor**: 44px targets, visible focus ring, labelled inputs, `role=alert/status` messages, theme toggle labelled.
