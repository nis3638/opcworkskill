# Motion Craft Review Checklist (`ui-review` Companion)

Drop-in audit extension for `ui-review`. Run static scans first, verify pattern contracts second, and close with Playwright mid-transition frame inspection.

---

## 1. Static Red-Line Scans (`rg`)

Run against `<SRC_DIR>` (excluding tests and `node_modules`). Every hit requires an explicit fix or documented exemption comment (`/* motion-exempt: reason */`).

### 1.1 Ban `transition: all` / `transition-all`
```bash
rg -n --glob '*.{css,scss,tsx,ts,jsx,js}' --glob '!**/*.test.*' --glob '!**/node_modules/**' \
  'transition\s*:\s*all\b|\btransition-all\b' <SRC_DIR> \
  | rg -v 'motion-exempt:'
```

### 1.2 Ban Excessive Bounce in Productivity UI (`bounce > 0.1` or low damping)
```bash
rg -n --glob '*.{tsx,ts,jsx,js}' --glob '!**/*.test.*' --glob '!**/node_modules/**' \
  'bounce\s*:\s*0?\.[2-9]|bounce\s*:\s*[1-9]|cubic-bezier\([^)]*,\s*1\.[2-9]' <SRC_DIR> \
  | rg -v 'motion-exempt:'
```

### 1.3 Catch Layout-Thrashing Direct Transitions (`top`/`left`/`margin`/`width`/`height`)
```bash
rg -n --glob '*.{css,scss}' --glob '!**/node_modules/**' \
  'transition(-property)?\s*:[^;]*\b(top|left|right|bottom|margin|padding)\b' <SRC_DIR> \
  | rg -v 'motion-exempt:'
```

### 1.4 Verify `prefers-reduced-motion` Coverage
Confirm both CSS files with animations/transitions and JS/TS motion modules honor reduced motion:
```bash
# CSS files defining @keyframes or transitions without reduced-motion coverage in the stylesheet layer
rg -l '@keyframes|transition:' <SRC_DIR> --glob '*.css'
rg -n 'prefers-reduced-motion|reducedMotion|useReducedMotion' <SRC_DIR> --glob '*.{css,tsx,ts}'
```

### 1.5 Verify `tabular-nums` on Dynamic Counters / Timers / Badges
```bash
rg -n 'tabular-nums|font-variant-numeric' <SRC_DIR> --glob '*.{css,tsx,ts}'
```
Cross-check every badge, counter, timer, and summary column rendered in views to ensure widths do not jitter as digits change.

---

## 2. Architecture & Pattern Contract Audit

- [ ] **Tokenized physics**: All spring configs and durations come from shared motion tokens (`--motion-*`, `MOTION_SPRINGS` / `SPRINGS`), not magic numbers scattered across screens.
- [ ] **Interruptibility**: Rapidly clicking tabs, toggles, or list checkboxes mid-transition cancels the previous animation slot and retargets smoothly without queueing or stalling.
- [ ] **Segmented controls (Pattern 1)**: Single sliding pill indicator; real `role="tablist"` / `role="tab"` + `aria-selected` + keyboard arrow navigation; `<LayoutGroup>` scoped per instance if using `motion/react`.
- [ ] **Blur-coupled morphs (Pattern 2)**: `blur` stays `<= 4–6px`, paired with `tabular-nums` on numbers, and drops to `0px` under `prefers-reduced-motion`.
- [ ] **Stateful buttons (Pattern 3)**: Width morphs smoothly or reserves `min-width` so sibling buttons never jump; exposes `aria-busy` and `aria-live="polite"`.
- [ ] **List FLIP archiving (Pattern 4)**: Remaining rows glide smoothly into vacated space; focus does not drop to `<body>` when an active row moves or archives.
- [ ] **Height collapse (Pattern 5)**: Uses `grid-template-rows: 0fr -> 1fr` or measured WAAPI height; closed content carries `inert` / `aria-hidden="true"` so Tab cannot reach hidden controls.
- [ ] **Split OTP & Drag Ghost (Pattern 7)**: Single transparent real `<input>` preserves paste, SMS autofill, and screen-reader labels; drag ghost anchors at pointer grab offset and settles cleanly.

---

## 3. Playwright Mid-Transition Frame Inspection

Do not mark motion QA passed from unit tests or final-state screenshots alone:

1. **Mid-flight capture (`60–120ms` post-trigger)**:
   - Trigger the interaction (switch view tab, toggle task completion, type OTP digits, expand/collapse section).
   - Inspect `el.getAnimations({ subtree: true })` to confirm an active running animation (`playState === 'running'`).
   - Capture bounding boxes before, mid-flight, and settled to confirm smooth monotonic travel and zero sibling layout shift / horizontal overflow (desktop `1440px` + mobile `390px` / `320px`).
2. **Interruptibility stress pass**:
   - Rapidly click through 3+ tabs at `35ms` intervals, wait `350ms`, and assert `running === 0` and pill aligns strictly with the final selected tab.
3. **Reduced-motion pass**:
   - Call `await page.emulateMedia({ reducedMotion: 'reduce' })`.
   - Re-trigger each pattern and assert zero running `transform` / `filter` animations and `filter` equals `none` or `blur(0px)`.

---

## 4. Severity Rubric (Aligned with `ui-review`)

- **P0**: Uninterruptible lock, focus loss on archive/collapse, broken OTP paste/autofill, horizontal overflow, or completely ignored `prefers-reduced-motion` on large displacements/blurs.
- **P1**: `transition: all`, jarring width/height reflow on stateful buttons or counters (missing `tabular-nums`), teleporting list rows or segmented indicators, `bounce > 0.1` in productivity workflows.
- **P2**: Hardcoded duration/easing bypassing `--motion-*` tokens, redundant inline keyframes that belong in shared primitives.
