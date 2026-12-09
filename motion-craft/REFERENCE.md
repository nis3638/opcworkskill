# motion-craft Reference Guide

Production blueprints for Design Engineering motion systems (inspired by `@motiondotdev`, Yanis Lebzar, Emil Kowalski, and Rauno Freiberg). Covers both **Track A (`motion/react`)** and **Track B (Zero-Dependency React 19 + FLIP + WAAPI)**, all 7 canonical interaction patterns, and Playwright mid-flight verification probes.

---

## 1. Physics & Optical Calibration

### Spring Presets
Calibrate springs by damping ratio $\zeta = \frac{c}{2\sqrt{k \cdot m}}$. Productivity software favors $\zeta \in [0.85, 1.0]$ (critically or near-critically damped, equivalent to `bounce <= 0.1`):

| Preset | `stiffness` ($k$) | `damping` ($c$) | `mass` ($m$) | Approx. $\zeta$ | Equivalent CSS Fallback |
| --- | ---: | ---: | ---: | ---: | --- |
| `snappy` | 500 | 35 | 0.8 | 0.88 | `140ms cubic-bezier(0.22, 1, 0.36, 1)` |
| `layout` | 380 | 32 | 1.0 | 0.82 | `240ms cubic-bezier(0.22, 1, 0.36, 1)` |
| `panel` | 300 | 30 | 1.0 | 0.87 | `280ms cubic-bezier(0.22, 1, 0.36, 1)` |

### Optical Masking (`blurMorph`)
Hard opacity crossfades on short text/number swaps often feel "ghosted". Coupling `opacity: 0 -> 1` with `filter: blur(4px) -> blur(0px)` and a micro-displacement (`2–4px` on Y) masks glyph edges during the midpoint while keeping the transition under `180ms`.
- Never exceed `4px–6px` blur on small UI text (larger radii create muddy halos and hurt GPU fill rate).
- Under `prefers-reduced-motion: reduce`, set blur to `0px` and displacement to `0px`; either snap instantly or run a `<= 100ms` opacity-only fade.

### Compositor-Safe Properties Only
Animate `transform`, `opacity`, `filter`, and `clip-path`. Avoid animating `top`, `left`, `right`, `bottom`, `margin`, `padding`, `width`, or `height` directly on unisolated layout containers. When container dimensions must change (stateful button, collapsible section), either use `grid-template-rows: 0fr -> 1fr`, FLIP transforms, or `ResizeObserver`-measured WAAPI keyframes isolated on the component wrapper.

---

## 2. Track A: `motion/react` (`@motiondotdev`)

### Root Configuration
Wrap the application root once so every descendant respects OS accessibility settings automatically:

```tsx
import { MotionConfig } from 'motion/react';

export const SPRINGS = {
  snappy: { type: 'spring', stiffness: 500, damping: 35, mass: 0.8 } as const,
  layout: { type: 'spring', stiffness: 380, damping: 32, mass: 1 } as const,
  panel: { type: 'spring', stiffness: 300, damping: 30, mass: 1 } as const,
};

export function AppMotionRoot({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={SPRINGS.layout}>
      {children}
    </MotionConfig>
  );
}
```

### Shared-Layout Isolation (`LayoutGroup` + `layoutId`)
Always scope `layoutId` inside a per-instance `<LayoutGroup id={instanceId}>` (using `useId()`). Unscoped `layoutId="pill"` collides when two segmented controls mount on the same page, causing pills to fly across unrelated panels.

```tsx
import { useId } from 'react';
import { LayoutGroup, motion } from 'motion/react';

export function MotionSegmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
}) {
  const groupId = useId();
  return (
    <LayoutGroup id={groupId}>
      <div role="tablist" className="relative inline-flex rounded-lg p-0.5">
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <button
              key={opt.value}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => onChange(opt.value)}
              className="relative px-3 py-1.5 text-sm font-medium"
            >
              {active && (
                <motion.span
                  layoutId="active-pill"
                  transition={SPRINGS.layout}
                  className="absolute inset-0 rounded-md"
                  style={{ zIndex: 0 }}
                />
              )}
              <span className="relative z-10">{opt.label}</span>
            </button>
          );
        })}
      </div>
    </LayoutGroup>
  );
}
```

### Pop-Layout Exits & `ResizeObserver` Bounds
- Use `<AnimatePresence mode="popLayout" initial={false}>` so exiting elements detach from document flow immediately and siblings FLIP smoothly into place instead of waiting for exit completion.
- Pair `motion.div` with a `ResizeObserver` inner measure ref (`useMeasure`) when morphing button width or dialog body height so text never stretches via `scaleX`/`scaleY`.
- Use `useSpring` + `useTransform` for continuous pointer-linked feedback (e.g., drag ghost lift, scroll-linked header hairlines).

---

## 3. Track B: Zero-Dependency React 19 + FLIP + WAAPI

When adding `motion` is disallowed (strict bundle budget, lockfile freeze, lightweight design system), reproduce identical spring physics and interruptibility using three small primitives:

### 3.1 Reactive Reduced-Motion Hook (`useSyncExternalStore`)

```ts
import { useSyncExternalStore } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

export function isReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia(QUERY).matches;
}

function subscribe(cb: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return () => {};
  const mq = window.matchMedia(QUERY);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
}

export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, isReducedMotion, () => false);
}
```

### 3.2 Damped Harmonic Oscillator Sampler (Semi-Implicit Euler)
Generates normalized progress samples `[0, ..., 1]` and exact settling duration `durationMs` so Web Animations API (`element.animate`) runs on the compositor thread with `easing: 'linear'`:

```ts
export interface SpringConfig {
  readonly stiffness: number;
  readonly damping: number;
  readonly mass?: number;
}

export function solveSpringCurve(
  config: SpringConfig,
  sampleStepMs = 16,
  maxDurationMs = 600,
  restThreshold = 0.005,
): { samples: number[]; durationMs: number } {
  const k = Math.max(1, config.stiffness);
  const c = Math.max(0.1, config.damping);
  const m = Math.max(0.05, config.mass ?? 1);
  const subSteps = 8;
  const dt = sampleStepMs / 1000 / subSteps;

  let x = 0;
  let v = 0;
  let elapsed = 0;
  const samples: number[] = [0];

  while (elapsed < maxDurationMs) {
    for (let i = 0; i < subSteps; i++) {
      const a = (-k * (x - 1) - c * v) / m;
      v += a * dt;
      x += v * dt;
    }
    elapsed += sampleStepMs;
    if (Math.abs(1 - x) <= restThreshold && Math.abs(v) <= restThreshold * 12) {
      samples.push(1);
      return { samples, durationMs: elapsed };
    }
    samples.push(Number(x.toFixed(5)));
  }

  samples[samples.length - 1] = 1;
  return { samples, durationMs: elapsed };
}
```

### 3.3 Slot-Keyed Interruptible WAAPI Scheduler
A `WeakMap<HTMLElement, Map<string, Animation>>` ensures every animation slot (`"flip"`, `"blur-morph"`, `"width"`, `"shake"`) cancels any in-flight animation on the same slot before starting the next—guaranteeing instant retargeting without animation stacking:

```ts
const activeSlots = new WeakMap<HTMLElement, Map<string, Animation>>();

export function runInterruptibleAnimation(
  el: HTMLElement | null,
  slot: string,
  keyframes: Keyframe[],
  options: KeyframeAnimationOptions & { allowInReducedMotion?: boolean },
): Animation | null {
  if (!el || keyframes.length < 2 || typeof el.animate !== 'function') return null;
  const { allowInReducedMotion = false, ...waapi } = options;

  const existing = activeSlots.get(el)?.get(slot);
  if (existing) {
    activeSlots.get(el)?.delete(slot);
    try { existing.cancel(); } catch { /* ignore WebKit finished-cancel quirk */ }
  }

  if (!allowInReducedMotion && isReducedMotion()) return null;

  let map = activeSlots.get(el);
  if (!map) {
    map = new Map();
    activeSlots.set(el, map);
  }

  const anim = el.animate(keyframes, waapi);
  map.set(slot, anim);
  const clear = () => { if (map?.get(slot) === anim) map.delete(slot); };
  anim.onfinish = clear;
  anim.oncancel = clear;
  return anim;
}
```

### 3.4 `useLayoutEffect` FLIP Pattern
1. **First**: Snapshot `rect = el.getBoundingClientRect()` before DOM mutation (or persist `prevRects` in a `Map<string, DOMRect>` updated after each commit).
2. **Last**: Inside `useLayoutEffect`, read the new `nextRect = el.getBoundingClientRect()`.
3. **Invert**: Compute `dx = prev.left - next.left`, `dy = prev.top - next.top`, `sx = prev.width / next.width`, `sy = prev.height / next.height`. Skip if negligible (`< 0.5px`).
4. **Play**: Generate spring keyframes from `(dx, dy, sx, sy)` down to `(0, 0, 1, 1)` and run via `runInterruptibleAnimation(el, 'flip', keyframes, { duration, easing: 'linear', fill: 'none' })`.

---

## 4. The 7 Canonical Interaction Blueprints

### Pattern 1: Segmented Pill Glide
- **Goal**: Give view switches (`Day | Week`, `List | Timeline`, `Month | Week`) physical continuity via a single gliding pill.
- **Mechanics**: Measure active tab's `offsetLeft` / `offsetWidth` (or `getBoundingClientRect()` relative to the track) inside `useLayoutEffect`. Position the pill indicator at the new tab, then invert from previous `(left, width)` via spring WAAPI (`translate3d` + `scaleX` or `transform` + width). On first paint, place immediately with zero entrance slide.
- **Accessibility**: `role="tablist"`, `role="tab"`, `aria-selected`, `tabIndex={active ? 0 : -1}`, Left/Right/Home/End arrow keyboard navigation. If responsive mobile falls back to a native `<select>`, keep ARIA labels and values synchronized.

### Pattern 2: Blur-Coupled Value / Text Morph
- **Goal**: Soften count badges, breadcrumb titles, timestamps, and status text swaps without flicker or horizontal jitter.
- **Mechanics**: Always apply `font-variant-numeric: tabular-nums` to numeric counters and prices. When `value` changes, animate entering content from `{ opacity: 0, filter: 'blur(4px)', transform: 'translate3d(0, ±4px, 0)' }` to rest over `180ms` (`--ease-out`). Direction follows numeric sign (`next > prev` rises from `+4px`, `next < prev` enters from `-4px`).
- **Reduced Motion**: Skip blur and Y shift; snap or fade opacity in `100ms`.

### Pattern 3: Auto-Sizing Stateful Button
- **Goal**: Transition a primary CTA across `idle -> loading -> success -> error` without snapping adjacent toolbar items.
- **Mechanics**: Observe the inner label wrapper with `ResizeObserver`. When `state` changes, animate button width from `prevWidth` to `nextWidth` (`spring.layout`) while morphing the icon/label via `BlurMorph`. Keep `min-width` floor so tiny spinner states never collapse awkwardly.
- **Accessibility**: Keep `disabled={state === 'loading'}` or `aria-disabled`, set `aria-busy={state === 'loading'}`, and announce state text in an `aria-live="polite"` region.

### Pattern 4: List Completion / Archive FLIP
- **Goal**: Checking off or archiving a task should feel rewarding and preserve spatial orientation as remaining rows glide up.
- **Mechanics**:
  1. Checkbox micro-pulse (`scale: 0.9 -> 1.06 -> 1`, `spring.snappy`) + strikethrough reveal.
  2. Snapshot visible row `DOMRect`s keyed by stable `item.id` before state reorder/removal.
  3. On commit (`useLayoutEffect`), FLIP every surviving row whose `|dy| >= 0.5px` using `spring.layout`.
  4. **Focus stability**: If the active element belonged to the moved/archived row, restore focus cleanly to the next logical row or section toggle rather than dropping focus to `<body>`.

### Pattern 5: Smooth Height Collapse / Alert
- **Goal**: Expand/collapse date groups, "Completed" sections, or inline alert banners without hard layout jumps.
- **Mechanics**:
  - **CSS Grid track approach** (best for pure CSS + zero JS measurement): Wrapper uses `display: grid; grid-template-rows: 0fr; transition: grid-template-rows var(--motion-panel) var(--ease-out), opacity var(--motion-base) var(--ease-out);` and toggles to `1fr` when open; inner child requires `min-height: 0; overflow: hidden;`.
  - **Measured WAAPI approach** (best when spring feel or `unmountOnExit` is required): Measure `scrollHeight`, animate `height` + `opacity` on the clipping container, and clear inline `height` to `auto` on `onfinish`.
- **Accessibility**: Apply `inert` (and `aria-hidden="true"`) on collapsed content so Tab navigation never enters invisible controls.

### Pattern 6: Contextual Batch Action -> Undo Bar Morph
- **Goal**: Selecting items raises a floating contextual action bar; executing a destructive/bulk action morphs that same surface into an Undo confirmation pill instead of spawning a separate toast in another corner.
- **Mechanics**: Keep one anchored bar container (`position: fixed` or sticky bottom center). Use `ResizeObserver` width morph + `BlurMorph` content swap between `selection` mode (`N selected · Archive · Delete`) and `undo` mode (`Archived N items · Undo`). Include a subtle countdown bar (`transform: scaleX(1 -> 0)` with `transform-origin: left`). Pause countdown on hover/focus; `Escape` dismisses.

### Pattern 7: Split Tactile OTP & Drag Ghost Anchoring
- **Split Tactile OTP**:
  - **DOM contract**: Render **one real `<input type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6}>`** overlaid transparently across the 6 visual cells (`3 - 3` grouping). This guarantees native SMS autofill, paste of full 6-digit codes, backspace across cells, screen-reader labels, and existing test compatibility (`fill` / `fireEvent.change`).
  - **Motion**: Track `selectionStart` to glide a single focus ring (`spring.snappy`) over the active cell; animate each newly filled digit with `blurMorph` (`blur(4px) + scale(0.92 -> 1)`); on validation error, run a damped horizontal shake (`0 -> -6px -> 5px -> -3px -> 1px -> 0`, `260ms`) and morph the error message with `BlurMorph`.
- **Drag Ghost Anchoring**:
  - Anchor the floating drag preview at the exact pointer grab offset (`clientX - grabOffsetX`, `clientY - grabOffsetY`) using `translate3d`.
  - Lift smoothly (`scale(1.02)` + elevated shadow token) on pickup; on drop, FLIP the item from the ghost's release coordinates to its final slot coordinates (`spring.layout`) so it never teleports back to the origin.

---

## 5. Playwright Mid-Flight Frame Verification Probes

Static tests cannot catch clipped overflow, broken retargeting, or layout shifts that only appear mid-transition. Use these Playwright helpers during visual QA:

### 5.1 Mid-Transition Active Animation & Geometry Probe

```ts
import { expect, type Page } from '@playwright/test';

export async function probeMidFlightMotion(
  page: Page,
  trigger: () => Promise<void>,
  targetSelector: string,
  sampleDelayMs = 80,
) {
  const before = await page.locator(targetSelector).boundingBox();
  await trigger();

  // Sample while animation is mid-flight
  await page.waitForTimeout(sampleDelayMs);
  const mid = await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const anims = el.getAnimations({ subtree: true });
    const rect = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return {
      activeCount: anims.filter((a) => a.playState === 'running').length,
      rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
      transform: cs.transform,
      opacity: cs.opacity,
      filter: cs.filter,
    };
  }, targetSelector);

  // Wait for settle
  await page.waitForTimeout(320);
  const after = await page.locator(targetSelector).boundingBox();

  expect(mid).not.toBeNull();
  expect(mid!.activeCount).toBeGreaterThan(0);
  return { before, mid, after };
}
```

### 5.2 Reduced-Motion Degradation Verification

```ts
export async function verifyReducedMotionFallback(
  page: Page,
  trigger: () => Promise<void>,
  targetSelector: string,
) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await trigger();
  await page.waitForTimeout(40);

  const state = await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const running = el.getAnimations({ subtree: true }).filter((a) => a.playState === 'running');
    const cs = getComputedStyle(el);
    return {
      runningDisplacements: running.filter((a) => {
        const effect = a.effect as KeyframeEffect | null;
        return effect?.getKeyframes().some((kf) => 'transform' in kf || 'filter' in kf);
      }).length,
      filter: cs.filter,
      transform: cs.transform,
    };
  }, targetSelector);

  expect(state?.runningDisplacements).toBe(0);
  expect(state?.filter === 'none' || state?.filter === 'blur(0px)').toBe(true);
}
```

### 5.3 Rapid Retargeting (Interruptibility) Stress Check

```ts
export async function verifyInterruptibleSwitch(
  page: Page,
  clickSequence: Array<() => Promise<void>>,
  indicatorSelector: string,
) {
  for (const step of clickSequence) {
    await step();
    await page.waitForTimeout(35); // interrupt mid-flight
  }
  await page.waitForTimeout(350);

  const stuckAnimations = await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    return el ? el.getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length : -1;
  }, indicatorSelector);

  expect(stuckAnimations).toBe(0);
}
```
