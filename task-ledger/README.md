# task-ledger

给代码仓库装一套**任务台账**：任务状态只认仓库里的一个文件（`docs/task-backlog.md`），不认任何聊天记录。顶部导航表一眼看清每项任务的状态和下一步；固定状态词、领取登记、交付回填、证据留存，长任务再加三段式编排文件。解决的是「驱动 agent 开发久了，不知道任务做到哪了」。

## 如何触发

```
给这个项目建一套任务台账，按 task-ledger 来
```

```
把这个任务登记到台账里，状态 doing
```

```
交付了，回填一下台账：状态、版本、证据、下一步
```

## 工作流程 & 产出物

| 模式 | 做什么 | 产出物 |
|---|---|---|
| A 搭建 | 在目标仓库建台账、agent-task 模板，并往 AGENTS.md 写入开工/回填规则 | `docs/task-backlog.md`、`docs/templates/agent-task/`、AGENTS.md 两条规则 |
| B 日常运转 | 开工先读导航定位任务；领取时登记实际执行的 agent；交付时回填状态、实际版本、证据路径和下一步，并同步导航表 | 更新后的台账 + `docs/evidence/<任务ID>.md` 或仓库既有证据目录 |

状态词固定七个：`todo / doing / review / done / blocked_input / blocked_external / blocked_dependency`。审查结论与候选版本绑定；同一轮两次 CHANGES_REQUESTED 触发熔断，先修计划再继续。

## 配套模板

`templates/` 里带全套：`task-backlog.md`（台账骨架）、`agents-rules.md`（写进 AGENTS.md 的规则片段）、`evidence.md`（证据模板）、`orchestration.md`（长任务编排细则）、`agent-task/`（01-plan / 02-handoff / 03-review）。

## 安装

复制 `task-ledger/` 到 `~/.agents/skills/`（全局）或项目的 `.agents/skills/`。

## 注意事项

- 台账只约束 agent 的交付义务（登记、回填、证据），**不规定用户用哪个工具、按什么顺序派活**——执行者临场可换，靠「谁干的谁登记」兼容。
- 状态的大表实行单一写入：同一时刻只有一个执行者更新，避免多 agent 互相覆盖。
- 没有回填不算交付完成；未执行的检查如实标注，不宣称通过。
