# motion-craft

一套去业务化、面向现代 B 端与效率工具的**交互流畅性（Design Engineering Motion）**工程规范与组件原语 Skill（与同仓库 `clean-admin-ui`、`style-extract`、`ui-review` 配套形成完整前端设计—实现—验收闭环）。

## 核心特点

- **消除画面硬切（Zero Cut）**：将 `@motiondotdev` / Design Engineering 体系的流畅感固化为确定性工程标准——共享布局连续投影（FLIP）、微模糊交叉溶解（`opacity + blur(4px)` + `tabular-nums`）、单次点击多元素因果联动、可随时打断的近临界阻尼弹簧（`bounce ≤ 0.1`）。
- **双轨实现支持**：
  - **Track A（`motion/react`）**：提供 `<MotionConfig reducedMotion="user">`、`layoutId`、`AnimatePresence mode="popLayout"` 标准配方；
  - **Track B（零外部依赖 React 19）**：提供二阶阻尼弹簧数值积分器 + 槽位级可打断 Web Animations API（`element.animate()`）+ `useLayoutEffect` FLIP 原语，不增加任何第三方运行时依赖。
- **7 类高频交互强制契约**：覆盖分段胶囊滑块、原地文字/数字微模糊切换、无跳宽有状态按钮、列表勾选归档重排、平滑高度折叠面板、批量操作原地形变 `Undo` 条、分格验证码框与拖拽凹陷占位槽（Ghost Slot）。
- **静态红线与关键帧验收**：内置禁止 `transition: all`、禁止高弹跳、零包含块副作用（`fill: 'none'`）与强制 `prefers-reduced-motion: reduce` 降级清单，可直接交由 `ui-review` 与 Playwright 中途抓帧验收。

## 包含文件

```text
motion-craft/
├── README.md
├── SKILL.md                           # 核心流程、令牌表、7 类交互标准与红线禁令
├── REFERENCE.md                       # Track A / Track B 完整代码蓝图与 Playwright 抓帧脚本
└── templates/
    ├── motion-tokens.css              # 兼容 clean-admin-ui 的动效 CSS 变量与无障碍降级
    ├── motion-primitives.tsx          # 开箱即用的零依赖 React 19 动效原语组件集
    └── motion-review-checklist.md     # 配套 ui-review 的静态扫描与浏览器验收清单
```

## 快速复用

1. 将 `motion-craft` 安装到全局 skills 目录（如 `~/.agents/skills/motion-craft` 或 `~/.config/magpie/library/skills/motion-craft`）。
2. 在编写或改造交互时对 Agent 说：
   > 按 `motion-craft` 规范抽取动效原语并实现分段切换、按钮状态流转与列表归档过渡，完成后按 `motion-review-checklist.md` 验收。
