# motion-craft

[中文说明](#中文说明) | [English Guide](#english-guide)

---

## 中文说明

面向现代 B 端与效率工具的**交互流畅性（Design Engineering Motion）**工程规范与组件原语 Skill。将 `@motiondotdev` 体系的丝滑体感拆解为**物理弹簧令牌 + 可复用动效原语 + 7 类高频交互强制规则 + 红线扫描与中途抓帧验收**，让 Agent 稳定产出「零画面硬切（Zero Cut）」的界面过渡，而不是退化成生硬的 `transition: all 0.2s ease`。

### 1. 安装方式

将 `motion-craft/` 复制或软链到你所用 Agent 的技能目录（全局或项目级均可）：

```bash
# 通用全局目录（Claude Code / Codex / OpenCode 等）
cp -R motion-craft ~/.agents/skills/motion-craft

# Antigravity / Gemini 全局目录（或软链至 ~/.agents/skills/motion-craft）
ln -s ~/.agents/skills/motion-craft ~/.gemini/config/skills/motion-craft

# Cursor 全局或项目目录
cp -R motion-craft ~/.cursor/skills/motion-craft
# 或放入项目内：.agents/skills/motion-craft / .cursor/skills/motion-craft
```

### 2. 如何触发（常用提示词示例）

**场景 A：为新项目或现有项目初始化动效底座与原语**
```text
按 motion-craft 规范给当前项目初始化动效令牌和共享动效原语组件（如项目未装 motion 库，走零外部依赖 Track B），并把动效红线同步进前端 UI 规则文件。
```

**场景 B：实现或改造具体交互（分段切换、有状态按钮、列表归档、OTP 等）**
```text
用 motion-craft 实现这几个交互：
1. 顶部分段切换器用共享滑块平移 + 下方内容区微模糊切换；
2. 提交按钮在 Idle / Loading / Done 之间平滑形变，不能跳宽；
3. 列表勾选完成后平滑归档到「已完成」分组，其余行用 FLIP 顺滑补位。
```

**场景 C：对已有页面做交互流畅度审查与改造（配合 `ui-review`）**
```text
结合 motion-craft 的 motion-review-checklist.md 审查 src/ 下的交互代码：扫出 transition: all、跳宽按钮、生硬显隐和缺失 prefers-reduced-motion 的地方，给出文件:行号与修法。
```

### 3. 工作流程与产出物

| 步骤 | 做什么 | 产出物 |
| :--- | :--- | :--- |
| **Step 1：定动效令牌** | 注入近临界阻尼弹簧参数（`snappy` / `layout` / `panel`，`bounce ≤ 0.1`）、微模糊切换预设（`blurMorph`）与 `prefers-reduced-motion: reduce` 降级变量 | 项目 `tokens.css` 中的动效变量（参考 `templates/motion-tokens.css`） |
| **Step 2：选轨道建原语** | **Track A（`motion/react`）**：项目已装 `motion` 时使用 `layoutId`、`AnimatePresence mode="popLayout"`；<br>**Track B（零依赖 React 19）**：锁依赖或控包体积时使用内置二阶弹簧积分器 + 槽位可打断 WAAPI + `useLayoutEffect` FLIP | 共享原语组件目录（`SlidingSegmentedControl`、`BlurMorph`、`MorphValue`、`StatefulButton`、`AnimatedCollapse` 等） |
| **Step 3：按 7 类模式接线** | 按强制映射表实现业务交互：分段胶囊滑块、原地文案/数字微模糊（配 `tabular-nums`）、无跳宽状态按钮、列表 FLIP 归档补位、高度平滑折叠、批量栏原地形变 `Undo`、分格 OTP 与拖拽凹陷占位槽 | 无画面硬切、随时可打断连点的业务交互组件 |
| **Step 4：红线与抓帧验收** | `rg` 静态扫描禁令项 + Playwright 在过渡中点（`t ≈ 80ms`）、快速连点与 `reducedMotion: 'reduce'` 下抓帧核验 | 零 `transition: all`、零布局塌缩闪烁（Zero CLS）、无障碍达标的交付结果 |

### 4. 与同仓库其他 Skill 的配合关系

| Skill | 阶段 | 分工职责 |
| :--- | :--- | :--- |
| [`clean-admin-ui`](../clean-admin-ui) / [`style-extract`](../style-extract) | 写之前（定静态视觉） | 定义色彩、字体、圆角、阴影与应用壳布局令牌 |
| [Anthropic `frontend-design`](https://github.com/anthropics/skills/tree/main/skills/frontend-design) | 写页面时（定版式创意） | 在既有令牌内设计页面构图与视觉层次 |
| **`motion-craft`（本 Skill）** | **写交互时（定动态质感）** | **提供物理弹簧令牌、共享动效原语、多元素联动编排与可打断过渡实现** |
| [`ui-review`](../ui-review) | 写完之后（查一致性） | 配合本 Skill 的 `motion-review-checklist.md` 一并审查静态令牌与动效红线 |

### 5. 目录结构与配套模板

```text
motion-craft/
├── README.md                              # 中英文安装与使用说明（本文件）
├── SKILL.md                               # Agent 核心指令：令牌表、双轨选型、7 类交互标准与红线禁令
├── REFERENCE.md                           # 深度参考：Track A / Track B 完整实现蓝图与 Playwright 抓帧脚本
└── templates/
    ├── motion-tokens.css                  # 兼容 clean-admin-ui 的动效 CSS 变量与减弱动态降级规则
    ├── motion-primitives.tsx              # 开箱即用的零外部依赖 React 19 动效原语组件集
    └── motion-review-checklist.md         # 配套 ui-review 的 rg 静态扫描命令与浏览器验收清单
```

### 6. 注意事项

- **先建原语再写业务**：禁止在业务页面里到处散落手写一次性 keyframe 或随意时长（如 `0.3s ease-in-out`）。
- **效率工具克制回弹**：B 端与生产力工具中布局弹簧统一保持近临界阻尼（`bounce ≤ 0.1`），不做果冻式夸张回弹。
- **避免包含块陷阱**：视图舞台切换动画结束后不得在容器上残留静止态 `transform` 或 `filter`（WAAPI 使用 `fill: 'none'`），否则会导致内部 `position: fixed` 抽屉或弹窗定位错位。
- **无障碍刚性底线**：所有空间位移、微模糊与错误微震在 `prefers-reduced-motion: reduce` 下必须自动跳过或降级为短透明度过渡。

---

## English Guide

A reusable **Design Engineering Motion & Interaction Fluidity** skill for modern SaaS, admin, and productivity interfaces. Inspired by `@motiondotdev` interaction craft, `motion-craft` translates "buttery-smooth UI" into **deterministic spring tokens, reusable React primitives, 7 mandatory interaction patterns, static red-line bans, and mid-transition browser verification**—eliminating abrupt DOM cuts without bloated or bouncy gimmicks.

### 1. Installation

Copy or symlink `motion-craft/` into your coding agent's global or project skill directory:

```bash
# Universal agent skills directory (Claude Code / Codex / OpenCode)
cp -R motion-craft ~/.agents/skills/motion-craft

# Antigravity / Gemini global skills directory
ln -s ~/.agents/skills/motion-craft ~/.gemini/config/skills/motion-craft

# Cursor global or workspace skills directory
cp -R motion-craft ~/.cursor/skills/motion-craft
# Or inside a repo: .agents/skills/motion-craft or .cursor/skills/motion-craft
```

### 2. How to Trigger (Prompt Examples)

**Use Case A: Bootstrap motion tokens and shared primitives in a project**
```text
Use motion-craft to set up motion tokens and shared interaction primitives for this project (use zero-dependency Track B if `motion` is not installed), and add the motion red-line rules to our frontend UI standards.
```

**Use Case B: Build or upgrade specific UI flows**
```text
Apply motion-craft to implement these interactions:
1. Shared sliding pill indicator + blur-coupled content crossfade on the segmented view switcher;
2. Smooth width & label morphing across Idle / Loading / Done states on submit buttons without width jumps;
3. FLIP list reordering when checking off tasks and archiving them into the Completed group.
```

**Use Case C: Audit existing UI motion quality (paired with `ui-review`)**
```text
Audit the interactions under src/ using motion-craft and templates/motion-review-checklist.md. Flag `transition: all`, layout-shifting state swaps, uninterruptible animations, and missing `prefers-reduced-motion` handling with file:line fixes.
```

### 3. Workflow & Deliverables

| Step | Action | Deliverable |
| :--- | :--- | :--- |
| **Step 1: Define Motion Tokens** | Configure near-critically damped springs (`snappy` / `layout` / `panel`, `bounce <= 0.1`), `blurMorph` presets, and `prefers-reduced-motion: reduce` overrides | Project motion CSS custom properties (from `templates/motion-tokens.css`) |
| **Step 2: Pick Track & Primitives** | **Track A (`motion/react`)**: `<MotionConfig reducedMotion="user">`, `layoutId`, `AnimatePresence mode="popLayout"` when `motion` is installed;<br>**Track B (Zero-Dep React 19)**: Damped spring integrator + slot-keyed interruptible WAAPI `element.animate()` + `useLayoutEffect` FLIP when dependencies are frozen | Shared motion primitive components (`SlidingSegmentedControl`, `BlurMorph`, `MorphValue`, `StatefulButton`, `AnimatedCollapse`) |
| **Step 3: Wire 7 Core Patterns** | Apply strict contracts for segmented pills, `tabular-nums` value/text blur-morphs, auto-sizing stateful buttons, FLIP list completion/archiving, smooth height collapse, batch-toolbar-to-Undo morph, and tactile split OTP / drag ghost slots | Zero-cut, mid-flight interruptible UI flows |
| **Step 4: Verify Static & Mid-Flight** | Run `rg` red-line scans and Playwright mid-transition (`t ~ 80ms`), rapid-retarget, and `reducedMotion: 'reduce'` checks | Zero `transition: all`, zero CLS, verified accessibility compliance |

### 4. Companion Skill Ecosystem

- [`clean-admin-ui`](../clean-admin-ui) / [`style-extract`](../style-extract) — Establish static visual tokens (palette, typography, radii, shell layout) **before coding**.
- [Anthropic `frontend-design`](https://github.com/anthropics/skills/tree/main/skills/frontend-design) — Guide page composition and visual direction **while building layouts**.
- **`motion-craft` (this skill)** — Govern spring physics, shared primitives, multi-element choreography, and interruptible transitions **while building interactions**.
- [`ui-review`](../ui-review) — Audit token consistency, accessibility, and motion red lines (`templates/motion-review-checklist.md`) **after implementation**.

### 5. Included Files

- `SKILL.md` — Concise agent entrypoint: token table, Track A vs Track B decision table, 7 pattern rules, and red-line bans.
- `REFERENCE.md` — Full implementation blueprints for both `motion/react` and zero-dependency React 19 FLIP/WAAPI, plus Playwright mid-transition probe scripts.
- `templates/motion-tokens.css` — Drop-in CSS custom properties and `@media (prefers-reduced-motion: reduce)` rules compatible with `clean-admin-ui`.
- `templates/motion-primitives.tsx` — Copy-pasteable, strict-TypeScript zero-dependency React 19 motion primitives.
- `templates/motion-review-checklist.md` — Drop-in static `rg` scan commands and browser frame audit checklist for `ui-review`.

### 6. Key Guardrails

- **Primitive-first**: Never scatter ad-hoc durations or one-off keyframes across feature components.
- **No rubbery bounce in productivity UIs**: Keep layout springs near-critically damped (`bounce <= 0.1`, damping ratio $\zeta \ge 0.80$).
- **Containing-block safety**: Never leave resting `transform` or `filter` inline styles on stage containers (`fill: 'none'` in WAAPI) so inner `position: fixed` drawers and modals remain anchored to the viewport.
- **Mandatory reduced-motion fallback**: Respect `prefers-reduced-motion: reduce` across both CSS and imperative animations.
