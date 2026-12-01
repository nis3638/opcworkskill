# opcworkskill

一组给 AI 编码 agent 用的 skill 集合：把「需求澄清 → 规格设计 → 任务台账 → 设计规范 → 页面实现 → UI 验收」拆成可复用的独立 skill，各自带 SKILL.md、README 和模板。

## Skill 一览

| Skill | 作用 | 典型触发语 |
|---|---|---|
| [`eliciting-product-requirements`](eliciting-product-requirements/) | 用 7 维度 MECE 多轮对话把模糊需求变成 Spec + RFC（含 DDD 领域模型）+ UI 蓝图 | 「帮我梳理一下订单退款功能的需求」「帮我出 Spec」 |
| [`ai-re-init`](ai-re-init/) | 为新项目初始化需求工程骨架（规则、输入、提示词、文档），不写业务代码 | 「开个新项目，先建规范骨架」 |
| [`task-ledger`](task-ledger/) | 给仓库装一套任务台账：状态只认 `docs/task-backlog.md`，交付必须回填状态与证据 | 「给这个项目建一套任务台账」「这个任务状态回填一下」 |
| [`clean-admin-ui`](clean-admin-ui/) | 开箱即用的现代 B 端后台视觉与组件规范（令牌、应用壳、组件形态、验收规则），1 行换品牌色 | 「按 clean-admin-ui 规范初始化设计令牌和侧栏壳」 |
| [`style-extract`](style-extract/) | 从参考网址/截图提取 UI 风格，写成令牌、风格说明和 `.cursor/rules` 规则 | 「按这个网站的风格给我的项目定一套设计规范」 |
| [`ui-review`](ui-review/) | 按项目自身设计体系审查前端 UI，输出带 `文件:行号` 的分级问题清单和修法 | 「帮我审查一下前端的页面，列出 UI 问题」 |
| [`english-teacher`](english-teacher/) | 英语老师对话模式：英文逐句批改、中文译成地道英文，需显式进入 | `/english-teacher`、「进入英语老师模式」 |

另有一个未成目录的草稿提示词 [`pm_demads.md`](pm_demads.md)（`spec-rfc` 五阶段 Spec/RFC 工作流），可视为 `eliciting-product-requirements` 的英文长版参考。

## 推荐使用顺序

需求 → 规格 → 任务 → 设计 → 实现 → 验收：

```
eliciting-product-requirements   把想法澄清成 Spec + RFC + UI 蓝图
        ↓
task-ledger                      把 Spec 拆成任务卡，状态写进仓库台账
        ↓
clean-admin-ui / style-extract   定下设计令牌与组件规范（二选一或组合）
        ↓
（写页面时配合 Anthropic frontend-design）
        ↓
ui-review                        按同一份规范验收页面一致性
```

`ai-re-init` 是项目零起点的替代入口：先用它建需求工程骨架，再走澄清和 Spec。`english-teacher` 与开发流程无关，随时可开。

## 前端相关的三个 skill 怎么分工

这三个容易混，边界如下：

| Skill | 阶段 | 管什么 |
|---|---|---|
| `clean-admin-ui` | 定标 | 直接给一套已定稿的 B 端后台令牌、应用壳、组件形态和验收规则 |
| `style-extract` | 定标（从参考页提取） | 从别人的网站/截图里抽风格，产出令牌 + 风格说明 + 规则文件 |
| `ui-review` | 验收 | 只读检查页面是否遵守**本项目**的规范，出问题清单，不定视觉方向 |

三者共用同一份 `.cursor/rules/frontend-ui-standards.mdc`：前两者生成它，`ui-review` 按它验收。定新视觉风格都不归 `ui-review` 管，那是 Anthropic [frontend-design](https://github.com/anthropics/skills/tree/main/skills/frontend-design) 的活；通用 a11y/交互清单可引用 Vercel [web-design-guidelines](https://github.com/vercel-labs/agent-skills)。

## 目录约定

每个 skill 是顶层文件夹，结构一致：

```text
<skill>/
├── SKILL.md      # 给 agent 读的执行说明（含 frontmatter：name / description）
├── README.md     # 给人读的说明：触发方式、流程、产出物、注意事项
└── templates/    # 可选：可复制的模板（规则文件、令牌、任务卡等）
```

带脚本的 skill 额外有 `scripts/`（目前只有 `style-extract`）。

## 安装

单个 skill 直接复制到对应 skills 目录即可，不同宿主目录略有差异：

- Cursor：`~/.cursor/skills/`（全局）或项目内 `.cursor/skills/`
- 支持 `~/.agents/skills/` 的宿主（如 Claude Code / Codex 系）：`~/.agents/skills/`（全局）或项目内 `.agents/skills/`

例：

```bash
cp -r ui-review ~/.cursor/skills/
cp -r task-ledger english-teacher ~/.agents/skills/
```

安装后重启会话，让宿主重新扫描 skills 目录。`english-teacher` 这类带 `/` 命令的 skill 安装后即可用 `/english-teacher` 调用。

## 新增 skill 的约定

1. 顶层建 `<skill>/` 文件夹，至少包含 `SKILL.md`（frontmatter 的 `description` 写清触发条件）和 `README.md`。
2. 模板放 `templates/`，占位符用 `<UPPER_SNAKE>` 形式，并在模板开头列出占位符清单。
3. README 说明：如何触发、工作流程与产出物、与其他 skill 的分工、安装方式、注意事项。
4. 需要外部命令（Playwright、`rg`、`pnpm` 等）时，在 README 里写明依赖和安装命令。
