---
name: motion-craft
description: Encodes Design Engineering interaction fluidity (@motiondotdev style) into deterministic spring/blur tokens, reusable React motion primitives (both motion/react and zero-dependency FLIP + WAAPI tracks), choreography patterns, red-line bans, and mid-transition verification. Use when building fluid UI transitions, micro-interactions, shared-layout tabs or segmented controls, auto-sizing stateful buttons, FLIP list archiving, smooth collapsibles, split OTP inputs, or auditing motion quality.
---

# motion-craft: Design Engineering Interaction Fluidity

Motion in productivity UI is **spatial continuity and tactile feedback**, never decoration. Inspired by `@motiondotdev`, Yanis Lebzar (`@dev_ya`), Emil Kowalski, and Rauno Freiberg, every transition stays interruptible, keeps layout geometry calm, and degrades cleanly under `prefers-reduced-motion: reduce`.

## Division of Labor

| Skill | Phase | Responsibility |
| --- | --- | --- |
| `style-extract` / `clean-admin-ui` | Token baseline | Color, typography, spacing, surface hierarchy, and static component anatomy |
| `frontend-design` | Layout & visual craft | Aesthetic direction, composition, and bespoke page layouts |
| **`motion-craft` (this skill)** | **Interaction & physics** | Motion tokens, spring/WAAPI primitives, choreography patterns, and frame verification |
| `ui-review` | Post-build audit | Project-wide consistency & a11y audit; pair with [motion-review-checklist.md](templates/motion-review-checklist.md) |

## Quick Start

1. Import [motion-tokens.css](templates/motion-tokens.css) immediately after your visual `tokens.css`.
2. Pick **Track A** (`motion/react` with `<MotionConfig reducedMotion="user">`) or **Track B** (copy [motion-primitives.tsx](templates/motion-primitives.tsx) for zero new dependencies).

```tsx
// Track A (motion/react): wrap app root once, then scope layoutId per control
<MotionConfig reducedMotion="user" transition={SPRINGS.layout}>{children}</MotionConfig>

// Track B (zero-dependency): copy templates/motion-primitives.tsx
<SlidingSegmentedControl ariaLabel="View mode" value={view} onChange={setView} options={VIEW_TABS} />
<MorphValue value={openCount} className="motion-tabular" />
<StatefulButton state={submitState} labels={{ idle: 'Save', loading: 'Saving…', success: 'Saved', error: 'Retry' }} />
```

## Step 1: Install Motion Tokens

Never scatter ad-hoc durations or curves in feature screens. Centralize physics and optical tokens (`--motion-fast`, `--motion-base`, `--motion-layout`, `--motion-panel`, `--ease-out`, `--blur-morph`):

| Token | Physics / CSS Token | Intended Use |
| --- | --- | --- |
| `spring.snappy` | `stiffness: 500, damping: 35, mass: 0.8` / `--motion-fast: 140ms` | Press feedback, toggles, OTP focus ring, micro-pulses |
| `spring.layout` | `stiffness: 380, damping: 32, mass: 1` / `--motion-layout: 240ms` | Shared-layout pill glide, FLIP list reflow, button width morph |
| `spring.panel` | `stiffness: 300, damping: 30, mass: 1` / `--motion-panel: 280ms` | Drawers, popovers, view stage switch, height collapse |
| `blurMorph` | `opacity 0->1`, `blur(--blur-morph: 4px)->0`, `y: ±4px->0` / `--motion-base: 180ms` | Text/value swaps, breadcrumb titles, digit entry, inline status |

All springs in productivity UI stay **critically or near-critically damped** (`bounce <= 0.1`, damping ratio $\zeta \ge 0.80$). Default CSS easing is `--ease-out: cubic-bezier(0.22, 1, 0.36, 1)`.

## Step 2: Choose Track & Build Primitive-First

Build or import reusable primitives first—never hand-roll one-off keyframes inside feature views.

| Track | When to Choose | Core Mechanisms |
| --- | --- | --- |
| **Track A (`motion/react`)** | App already depends on `motion` | `<MotionConfig reducedMotion="user">`, `<LayoutGroup>` + `layoutId`, `AnimatePresence mode="popLayout"`, `useSpring`, `ResizeObserver` bounds |
| **Track B (Zero-Dep React 19)** | Bundle budget or lockfile freeze | `useSyncExternalStore` reduced-motion hook, `useLayoutEffect` FLIP, semi-implicit Euler spring sampler + slot-keyed interruptible WAAPI `element.animate()` |

See [REFERENCE.md](REFERENCE.md) for complete Track A & Track B implementation recipes.

## Step 3: Apply the 7 Canonical Pattern Rules

| # | Pattern | Core Mechanic | Non-Negotiable Contract |
| --- | --- | --- | --- |
| 1 | **Segmented Pill Glide** | Single indicator translating between tabs (`layoutId` or FLIP WAAPI) | True `role="tablist"`/`role="tab"`, arrow-key nav, instant retargeting |
| 2 | **Blur-Coupled Value/Text Morph** | `blur(4px)` + `opacity` + `±4px` directional Y shift on change | `font-variant-numeric: tabular-nums`; zero blur/shift when reduced |
| 3 | **Auto-Sizing Stateful Button** | `idle -> loading -> success/error` with `ResizeObserver` width morph + `BlurMorph` | No neighbor reflow snap; `aria-busy` & `aria-live="polite"` |
| 4 | **List Completion / Archive FLIP** | Checkbox micro-pulse + strikethrough + FLIP sibling closure | Preserve focus across reparenting; never teleport remaining rows |
| 5 | **Smooth Height Collapse / Alert** | `grid-template-rows: 0fr -> 1fr` or measured WAAPI height + opacity fade | `overflow: hidden` during travel; `inert` & `aria-hidden` when closed |
| 6 | **Batch Action -> Undo Bar Morph** | Floating contextual bar morphing smoothly into timed Undo pill | Anchored position, reversible action, `Esc` dismiss |
| 7 | **Split Tactile OTP & Drag Ghost** | Single real transparent `<input>` over visual cells + spring focus ring; pointer-anchored drag ghost | 100% paste/autofill/screen-reader fidelity; damped error shake |

## Step 4: Enforce Red-Line Bans & Verify Mid-Flight

### Red-Line Bans (Immediate Reject)
1. **No `transition: all` / `transition-all`** — enumerate compositor-safe properties (`transform`, `opacity`, `filter`, `clip-path`) or narrow color/border transitions.
2. **No `bounce > 0.1`** in productivity UI — overshooting feels toy-like and slows rapid keyboard/pointer scanning.
3. **No uninterruptible transitions** — rapid repeated triggers must cancel the active animation slot and retarget from live geometry, never queue or lock input.
4. **No CLS or width/height collapse** — measure or reserve space (`tabular-nums`, `ResizeObserver`, `min-width`) so siblings never jitter.
5. **No missing `prefers-reduced-motion`** — every CSS rule and JS/WAAPI primitive must skip displacement, spring travel, and blur when reduced motion is enabled.

### Mid-Transition Browser Frame Verification
Unit tests and resting screenshots cannot prove motion quality. Before closing an interaction change:
1. Run the static red-line scan from [motion-review-checklist.md](templates/motion-review-checklist.md):
   ```bash
   rg -n 'transition\s*:\s*all\b|\btransition-all\b|bounce\s*:\s*0?\.[2-9]' src --glob '!**/*.test.*'
   ```
2. Capture Playwright mid-flight probes (`60–120ms` post-trigger) confirming active interpolation (`getAnimations`), monotonic travel, zero CLS/overflow, and clean `emulateMedia({ reducedMotion: 'reduce' })` fallback (scripts in [REFERENCE.md](REFERENCE.md)).
3. Run an interruptibility stress pass (3+ rapid clicks at `35ms` intervals) and confirm zero stuck animations and exact final alignment.

## Resources

- Track A & Track B blueprints, 7 pattern specs, and Playwright probes: [REFERENCE.md](REFERENCE.md)
- CSS motion tokens & reduced-motion baseline (`clean-admin-ui` compatible): [templates/motion-tokens.css](templates/motion-tokens.css)
- Copy-pasteable React 19 zero-dependency primitives: [templates/motion-primitives.tsx](templates/motion-primitives.tsx)
- Drop-in `ui-review` static scans & QA checklist: [templates/motion-review-checklist.md](templates/motion-review-checklist.md)
