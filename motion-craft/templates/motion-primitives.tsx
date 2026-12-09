import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react';

/* -------------------------------------------------------------------------- */
/* Zero-Dependency Motion Runtime (Track B: FLIP + Spring WAAPI)              */
/* Drop this file into your shared UI directory (e.g. src/shared/motion/).    */
/* If your project uses motion/react (Track A), swap internals per REFERENCE. */
/* -------------------------------------------------------------------------- */

export interface SpringConfig {
  readonly stiffness: number;
  readonly damping: number;
  readonly mass?: number;
}

export const MOTION_SPRINGS = {
  snappy: { stiffness: 500, damping: 35, mass: 0.8 },
  layout: { stiffness: 380, damping: 32, mass: 1 },
  panel: { stiffness: 300, damping: 30, mass: 1 },
} as const satisfies Record<string, SpringConfig>;

const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

export function isReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

function subscribeReducedMotion(notify: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => undefined;
  }
  const mq = window.matchMedia(REDUCED_MOTION_QUERY);
  mq.addEventListener('change', notify);
  return () => mq.removeEventListener('change', notify);
}

export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribeReducedMotion, isReducedMotion, () => false);
}

export function solveSpringCurve(
  config: SpringConfig,
  sampleStepMs = 16,
  maxDurationMs = 600,
  restThreshold = 0.005,
): { readonly samples: readonly number[]; readonly durationMs: number } {
  const k = Math.max(1, config.stiffness);
  const c = Math.max(0.1, config.damping);
  const m = Math.max(0.05, config.mass ?? 1);
  const subSteps = 8;
  const dt = sampleStepMs / 1000 / subSteps;

  let pos = 0;
  let vel = 0;
  let elapsed = 0;
  const samples: number[] = [0];

  while (elapsed < maxDurationMs) {
    for (let i = 0; i < subSteps; i++) {
      const acc = (-k * (pos - 1) - c * vel) / m;
      vel += acc * dt;
      pos += vel * dt;
    }
    elapsed += sampleStepMs;
    if (Math.abs(1 - pos) <= restThreshold && Math.abs(vel) <= restThreshold * 12) {
      samples.push(1);
      return { samples, durationMs: elapsed };
    }
    samples.push(Number(pos.toFixed(5)));
  }

  samples[samples.length - 1] = 1;
  return { samples, durationMs: elapsed };
}

const activeAnimations = new WeakMap<HTMLElement, Map<string, Animation>>();

export function runInterruptibleAnimation(
  element: HTMLElement | null,
  slot: string,
  keyframes: Keyframe[],
  options: KeyframeAnimationOptions & { readonly allowInReducedMotion?: boolean },
): Animation | null {
  if (!element || keyframes.length < 2 || typeof element.animate !== 'function') {
    return null;
  }
  const { allowInReducedMotion = false, ...waapiOptions } = options;
  const existing = activeAnimations.get(element)?.get(slot);
  if (existing) {
    activeAnimations.get(element)?.delete(slot);
    try {
      existing.cancel();
    } catch {
      // Ignore WebKit cancel quirk on finished animations.
    }
  }
  if (!allowInReducedMotion && isReducedMotion()) {
    return null;
  }

  let slots = activeAnimations.get(element);
  if (!slots) {
    slots = new Map();
    activeAnimations.set(element, slots);
  }
  const anim = element.animate(keyframes, waapiOptions);
  slots.set(slot, anim);
  const cleanup = () => {
    if (slots?.get(slot) === anim) {
      slots.delete(slot);
    }
  };
  anim.onfinish = cleanup;
  anim.oncancel = cleanup;
  return anim;
}

/* -------------------------------------------------------------------------- */
/* 1. SlidingSegmentedControl (Pattern 1: Segmented Pill Glide)               */
/* -------------------------------------------------------------------------- */

export interface SegmentedOption<T extends string> {
  readonly value: T;
  readonly label: ReactNode;
  readonly disabled?: boolean;
}

export interface SlidingSegmentedControlProps<T extends string> {
  readonly options: readonly SegmentedOption<T>[];
  readonly value: T;
  readonly onChange: (value: T) => void;
  readonly ariaLabel: string;
  readonly className?: string;
  readonly pillClassName?: string;
  readonly tabClassName?: string;
}

export function SlidingSegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className,
  pillClassName,
  tabClassName,
}: SlidingSegmentedControlProps<T>) {
  const idPrefix = useId();
  const trackRef = useRef<HTMLDivElement | null>(null);
  const pillRef = useRef<HTMLSpanElement | null>(null);
  const tabRefs = useRef<Map<T, HTMLButtonElement>>(new Map());
  const prevBoxRef = useRef<{ left: number; width: number } | null>(null);
  const reducedMotion = useReducedMotion();

  const syncPill = useCallback(
    (animate: boolean) => {
      const track = trackRef.current;
      const pill = pillRef.current;
      const activeBtn = tabRefs.current.get(value);
      if (!track || !pill || !activeBtn) return;

      const trackRect = track.getBoundingClientRect();
      const btnRect = activeBtn.getBoundingClientRect();
      const nextLeft = btnRect.left - trackRect.left;
      const nextWidth = btnRect.width;

      pill.style.width = `${nextWidth}px`;
      pill.style.transform = `translate3d(${nextLeft}px, 0, 0)`;

      const prev = prevBoxRef.current;
      prevBoxRef.current = { left: nextLeft, width: nextWidth };

      if (!animate || !prev || reducedMotion || nextWidth <= 0) return;

      const dx = prev.left - nextLeft;
      const sx = prev.width / nextWidth;
      if (Math.abs(dx) < 0.5 && Math.abs(sx - 1) < 0.005) return;

      const { samples, durationMs } = solveSpringCurve(MOTION_SPRINGS.layout);
      const keyframes: Keyframe[] = samples.map((p) => {
        const rest = 1 - p;
        const x = (nextLeft + dx * rest).toFixed(2);
        const scaleX = (1 + (sx - 1) * rest).toFixed(4);
        return { transform: `translate3d(${x}px, 0, 0) scaleX(${scaleX})` };
      });

      runInterruptibleAnimation(pill, 'pill-glide', keyframes, {
        duration: durationMs,
        easing: 'linear',
        fill: 'none',
      });
    },
    [value, reducedMotion],
  );

  useLayoutEffect(() => {
    syncPill(prevBoxRef.current !== null);
  }, [syncPill]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => syncPill(false));
    ro.observe(track);
    return () => ro.disconnect();
  }, [syncPill]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const enabled = options.filter((o) => !o.disabled);
    const currentIndex = enabled.findIndex((o) => o.value === value);
    if (currentIndex < 0) return;

    let nextIndex = currentIndex;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % enabled.length;
    else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + enabled.length) % enabled.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = enabled.length - 1;
    else return;

    event.preventDefault();
    const target = enabled[nextIndex];
    if (target) {
      onChange(target.value);
      tabRefs.current.get(target.value)?.focus();
    }
  };

  return (
    <div
      ref={trackRef}
      role="tablist"
      aria-label={ariaLabel}
      onKeyDown={handleKeyDown}
      className={className}
      style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}
    >
      <span
        ref={pillRef}
        aria-hidden="true"
        className={pillClassName}
        style={{
          position: 'absolute',
          top: 2,
          bottom: 2,
          left: 0,
          pointerEvents: 'none',
          transformOrigin: 'left center',
        }}
      />
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            id={`${idPrefix}-${opt.value}`}
            ref={(node) => {
              if (node) tabRefs.current.set(opt.value, node);
              else tabRefs.current.delete(opt.value);
            }}
            type="button"
            role="tab"
            disabled={opt.disabled}
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(opt.value)}
            className={tabClassName}
            style={{ position: 'relative', zIndex: 1 }}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. BlurMorph (Pattern 2: Optical Blur-Coupled Text/Content Swap)           */
/* -------------------------------------------------------------------------- */

export interface BlurMorphProps {
  readonly morphKey: string | number;
  readonly children: ReactNode;
  readonly direction?: 1 | -1 | 0;
  readonly shiftPx?: number;
  readonly blurPx?: number;
  readonly durationMs?: number;
  readonly className?: string;
  readonly style?: CSSProperties;
}

export function BlurMorph({
  morphKey,
  children,
  direction = 1,
  shiftPx = 4,
  blurPx = 4,
  durationMs = 180,
  className,
  style,
}: BlurMorphProps) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const prevKeyRef = useRef<string | number>(morphKey);
  const reducedMotion = useReducedMotion();

  useLayoutEffect(() => {
    if (prevKeyRef.current === morphKey) return;
    prevKeyRef.current = morphKey;

    const el = ref.current;
    if (!el) return;

    if (reducedMotion) {
      runInterruptibleAnimation(
        el,
        'blur-morph',
        [{ opacity: 0.4 }, { opacity: 1 }],
        { duration: 100, easing: 'linear', allowInReducedMotion: true },
      );
      return;
    }

    const offsetY = direction * shiftPx;
    runInterruptibleAnimation(
      el,
      'blur-morph',
      [
        { opacity: 0, filter: `blur(${blurPx}px)`, transform: `translate3d(0, ${offsetY}px, 0)` },
        { opacity: 1, filter: 'blur(0px)', transform: 'translate3d(0, 0, 0)' },
      ],
      { duration: durationMs, easing: EASE_OUT },
    );
  }, [morphKey, direction, shiftPx, blurPx, durationMs, reducedMotion]);

  return (
    <span
      ref={ref}
      className={className}
      style={{ display: 'inline-flex', alignItems: 'center', ...style }}
    >
      {children}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. MorphValue (Pattern 2 Specialized: Directional Tabular Counter)         */
/* -------------------------------------------------------------------------- */

export interface MorphValueProps {
  readonly value: number | string;
  readonly format?: (value: number | string) => ReactNode;
  readonly className?: string;
  readonly style?: CSSProperties;
}

export function MorphValue({ value, format, className, style }: MorphValueProps) {
  const prevRef = useRef<number | string>(value);
  let direction: 1 | -1 | 0 = 1;
  if (typeof value === 'number' && typeof prevRef.current === 'number') {
    if (value > prevRef.current) direction = 1;
    else if (value < prevRef.current) direction = -1;
    else direction = 0;
  }

  useEffect(() => {
    prevRef.current = value;
  }, [value]);

  return (
    <BlurMorph
      morphKey={String(value)}
      direction={direction}
      className={className}
      style={{ fontVariantNumeric: 'tabular-nums', ...style }}
    >
      {format ? format(value) : value}
    </BlurMorph>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. StatefulButton (Pattern 3: Auto-Sizing Stateful Button)                 */
/* -------------------------------------------------------------------------- */

export type ButtonAsyncState = 'idle' | 'loading' | 'success' | 'error';

export interface StatefulButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  readonly state: ButtonAsyncState;
  readonly labels: {
    readonly idle: ReactNode;
    readonly loading: ReactNode;
    readonly success: ReactNode;
    readonly error: ReactNode;
  };
  readonly minWidthPx?: number;
}

export function StatefulButton({
  state,
  labels,
  minWidthPx,
  disabled,
  className,
  style,
  ...rest
}: StatefulButtonProps) {
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const contentRef = useRef<HTMLSpanElement | null>(null);
  const prevWidthRef = useRef<number | null>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const button = buttonRef.current;
    const content = contentRef.current;
    if (!button || !content || typeof ResizeObserver === 'undefined') return;

    const measureAndMorph = () => {
      const cs = getComputedStyle(button);
      const padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
      const borderX = parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth);
      const nextWidth = Math.max(
        minWidthPx ?? 0,
        Math.ceil(content.getBoundingClientRect().width + padX + borderX),
      );

      const prevWidth = prevWidthRef.current;
      prevWidthRef.current = nextWidth;

      if (prevWidth === null || Math.abs(prevWidth - nextWidth) < 1 || reducedMotion) {
        button.style.width = `${nextWidth}px`;
        return;
      }

      button.style.width = `${nextWidth}px`;
      const { samples, durationMs } = solveSpringCurve(MOTION_SPRINGS.layout);
      const keyframes: Keyframe[] = samples.map((p) => ({
        width: `${(prevWidth + (nextWidth - prevWidth) * p).toFixed(2)}px`,
      }));
      runInterruptibleAnimation(button, 'state-width', keyframes, {
        duration: durationMs,
        easing: 'linear',
        fill: 'none',
      });
    };

    const ro = new ResizeObserver(measureAndMorph);
    ro.observe(content);
    measureAndMorph();
    return () => ro.disconnect();
  }, [minWidthPx, reducedMotion]);

  return (
    <button
      ref={buttonRef}
      type={rest.type ?? 'button'}
      disabled={disabled || state === 'loading'}
      aria-busy={state === 'loading'}
      data-state={state}
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        whiteSpace: 'nowrap',
        minWidth: minWidthPx,
        ...style,
      }}
      {...rest}
    >
      <span ref={contentRef} aria-live="polite" style={{ display: 'inline-flex', alignItems: 'center' }}>
        <BlurMorph morphKey={state} direction={state === 'error' ? -1 : 1}>
          {labels[state]}
        </BlurMorph>
      </span>
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. AnimatedCollapse (Pattern 5: Smooth Height Collapse / Alert)            */
/* -------------------------------------------------------------------------- */

export interface AnimatedCollapseProps {
  readonly open: boolean;
  readonly children: ReactNode;
  readonly className?: string;
  readonly innerClassName?: string;
}

export function AnimatedCollapse({
  open,
  children,
  className,
  innerClassName,
}: AnimatedCollapseProps) {
  const innerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const node = innerRef.current;
    if (!node) return;
    if (open) node.removeAttribute('inert');
    else node.setAttribute('inert', '');
  }, [open]);

  return (
    <div
      className={['motion-collapse', className].filter(Boolean).join(' ')}
      data-open={open ? 'true' : 'false'}
      aria-hidden={!open}
    >
      <div
        ref={innerRef}
        className={['motion-collapse-inner', innerClassName].filter(Boolean).join(' ')}
      >
        {children}
      </div>
    </div>
  );
}
