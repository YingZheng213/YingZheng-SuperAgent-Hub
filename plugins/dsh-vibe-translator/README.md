# dsh-vibe-translator · 许愿式编程可行性翻译官

<img src="./assets/icon.svg" width="96" height="96" align="right" alt="dsh-vibe-translator">

> 把「我想要一个 XX」翻译成**可执行、可验收、可降级**的规格，并给出失败兜底的下一步。

给 DeepSeek Harness（DSH）用的社区插件。零依赖、纯 JS ESM，只碰公开接缝（`tools`、`skills`），不改 DSH 核心。

---

## 它解决什么

用户嘴上说的永远是「愿望」，不是「规格」。愿望的三个特征：

| 愿望的特征 | 后果 |
| --- | --- |
| 范围没边界 | 「顺便加个 AI 助手」——做到哪算完？ |
| 成功没定义 | 「搜索快一点」——多快算快？ |
| 代价没提 | 「自动同步到知识库」——谁给权限？谁扛维护？ |

这个插件让 DSH 从「愿望接收器」升级成「翻译官」：**先把愿望翻译成规格，再动一行代码。**

翻译官刻意不做两件事：

- **不替用户拍板**——澄清只给选择题和推荐项，答案由用户回填；
- **不承诺规格之外的东西**——人话版规格从机器版渲染，多写一个功能都不算数。

---

## 五条硬约束

工具会逐条拦这五条。绕过去只会把返工推迟到验收那一刻。

| 编号 | 约束 | 为什么 |
| --- | --- | --- |
| **C1** | 澄清只允许是**选择题**，每题至少 2 个选项 | 开放式提问会收到「都行」「你看着办」，然后你猜错方向做三天 |
| **C2** | 每条「做不到」必须写明**原因类别 + 具体原因** | 「做不了」不是结论；「因为支付通道不支持境外卡（依赖缺失）」才是能决策的信息 |
| **C3** | 降级必须给到**可执行的最小版本**（minimal 档要有 scope_in / scope_out / covers / first_step） | 「先做个简化版」不是计划。简化版必须有边界，否则它会无限膨胀 |
| **C4** | 失败兜底必须**落到下一步**：一句人话 + 一个能立刻执行的动作 | 「失败了，重试一下」不是下一步 |
| **C5** | **不得承诺 Spec 之外的交付物** | 规格是契约；人话版从机器版渲染，所以文字里多写的功能一律不算数 |

---

## 两个工具

### `vibe_analyze` —— 翻译与定稿

把一份翻译草稿校验并定稿。输入：`user_input`（原话愿望）+ `draft`（草稿）。

草稿结构：

```jsonc
{
  "intent":     { "goal": "...", "audience": "...", "form": "web-app|mobile-app|cli|..." },
  "questions":  [ { "id": "q1", "question": "...", "options": [ { "id": "a", "label": "...", "hint": "..." } ], "recommended": "a", "why": "..." } ],
  "feasibility":{ "verdict": "feasible|feasible_with_tradeoffs|not_feasible_as_stated",
                  "can": ["..."],
                  "cannot": [ { "item": "...", "reason_category": "技术不可行|规模超限|成本不可承受|时间不足|依赖缺失|合规风险|资源不足|目标冲突", "reason": "...", "salvage": "..." } ],
                  "needs": ["..."] },
  "downgrade":  { "minimal": {...}, "mvp": {...}, "full": {...} },
  "spec_machine": { "goal": "...", "audience": "...", "form": "...", "features": [...], "constraints": [...], "boundaries": [...], "defaults_applied": [...], "non_goals": [...] }
}
```

输出：`ok` / `violations`（逐条违规清单）/ `spec_human`（人话版）/ `spec_machine`（机器版，进度验收用）/ `questions` / `feasibility` / `downgrade`。

**降级三档**是台阶，从能跑到想要：

- `minimal`——**今天就能动手**，范围最小、边界最清楚、第一步最具体；
- `mvp`——**能拿给别人试**，覆盖真实主路径；
- `full`——**原始愿望**，通常就是第一版做不完的那部分。

每档必填 `deliverable` / `scope_in` / `scope_out` / `covers` / `first_step` / `effort`，可选 `requires` / `tradeoffs`。

**`spec_machine` 是封闭字段集**（多余字段会被拒），其中：

- `features[].acceptance` 必须可验收——「100 条结果 <200ms」是验收，「搜索很快」不是；
- `features[].priority`：`must`（没它这事就不成立）/ `should` / `could`；
- `boundaries[]` 至少一条（正常路径之外的输入，系统仍要有确定行为）；
- `defaults_applied[]` 写清你替用户做的决定——这是诚实，也是用户反悔时的抓手；
- `must` 级功能必须落在 `downgrade.minimal.covers` 里（交叉一致性校验）。

### `vibe_diagnose` —— 失败兜底

把执行结果对照机器规格，给出 `warning` / `blocking` 两级判断 + 一句人话 + 一个能立刻执行的下一步。

```jsonc
{ "attempts": 1,
  "features": [ { "name": "功能名", "status": "passed|failed|unknown", "note": "为什么" } ],
  "errors": ["具体错误"] }
```

判定规则：

- `must` 级没通过**或无法验证**（缺验收记录 = 没验证过）→ `blocking`；
- `should` / `could` 没通过 → `warning`；
- 重试次数达到预算（默认 3）→ `next_step` 自动改成「降级或缩小范围重排期」，**不许再硬扛**；
- `blocking` 时只修 `next_step` 点名的那一项，不要全面返工。

---

## 怎么用（用户视角）

直接说需求就行，插件会自动接管：

> 「我想做一个能自动帮我整理会议记录并且同步到团队知识库的工具。」

DSH 会：

1. 列出**选择题**（知识库放哪 / 今天要交什么 / 不能出错到什么程度），每题带推荐项和代价说明；
2. 给出**可行性三栏**：能做 / 做不到（带原因类别和兜底方案）/ 开工前必须先有的条件；
3. 给出**三档台阶**：今天能动手的最小版 / 能给别人试的 MVP / 完整版，每档含第一步；
4. 输出**人话版规格 + 机器版规格**；
5. 开工后做验收，失败时给**明确的下一步**。

也可以直接调用技能名：`vibe-translator`。

---

## 安装

```bash
# 从 GitHub 安装（推荐）
dsh plugin --profile web add github:YingZheng213/YingZheng-SuperAgent-Hub#path:plugins/dsh-vibe-translator

# 或本地路径安装
dsh plugin --profile web add D:/path/to/YingZheng-SuperAgent-Hub/plugins/dsh-vibe-translator

# 或从 Release tarball 安装（打 v* 标签后由 CI 自动打包）
dsh plugin --profile web add https://github.com/YingZheng213/YingZheng-SuperAgent-Hub/releases/latest/download/dsh-vibe-translator-0.1.0.tgz
```

> 安装后需重载 profile。插件的 bundle patch（`cordis.patch.yml`）会自动把宿主插件行插进 profile 的插件名册——**不要**再手动往 profile patch 里插同一行（重复 id 会让加载器崩溃）。

> 调用 `dsh` CLI 时记得带上 `DSH_HOME` 环境变量，否则会装到默认的 `~/.dsh` 而不是你实际使用的 profile 目录。

---

## 本地跑一遍（不装插件）

```bash
cd plugins/dsh-vibe-translator
node index.js --demo     # 完整演示：拦人 → 定稿 → 验收兜底
npm test                 # 22 项契约测试
```

演示会依次打印：

1. 一段模糊愿望；
2. 不合规草稿被逐条打回（`[Q_NOT_CHOICE]` / `[C_NO_CATEGORY]` / `[D_NO_BOUNDARY]` / `[D_NO_COVERS]`）；
3. 合规草稿的完整翻译（人话版 + 机器版 JSON）；
4. `must` 级卡住 → `blocking` + 明确下一步；
5. 重试预算耗尽 → 不许再硬扛，要求降级。

---

## 示例草稿（`examples/`）

仓库里带 4 份可直接喂给工具的 JSON，既是文档也是回归测试的输入：

| 文件 | 用途 | 预期结果 |
| --- | --- | --- |
| `examples/bad-draft.json` | 不合规草稿 | `vibe_analyze` 拦下，命中 `Q_NOT_CHOICE` / `C_NO_CATEGORY` / `D_NO_BOUNDARY` / `D_NO_COVERS` |
| `examples/good-draft.json` | 合规草稿 | `vibe_analyze` 通过，产出人话版 + 机器版规格 |
| `examples/diagnose-blocked.json` | 执行结果：must 级失败 | `vibe_diagnose` 报 `blocking`，给出可执行下一步 |
| `examples/diagnose-exhausted.json` | 执行结果：重试预算耗尽 | `vibe_diagnose` 报 `blocking`，要求降级或缩小范围 |

```bash
# 用法示例（宿主内就是工具入参，这里直接跑核心库验证）
node --input-type=module -e '
  const fs = await import("node:fs");
  const ex = JSON.parse(fs.readFileSync("examples/good-draft.json", "utf8"));
  const { analyze } = await import("./lib/core.js");
  const r = analyze(ex.user_input, ex.draft);
  console.log(r.ok ? r.result.spec_human : r.violations);'
```

---

## 项目结构

```
dsh-vibe-translator/
├── index.js                     # 插件入口（工具注册 + 技能注册）
├── demo.js                      # 独立演示
├── lib/
│   ├── schema.js                # 契约层：字段集、枚举、校验器
│   ├── core.js                  # 翻译核心：analyze / diagnose / 渲染
│   └── tools.js                 # DSH 工具层：vibe_analyze / vibe_diagnose
├── skills/vibe-translator/
│   └── SKILL.md                 # 方法论正文（模型读）
├── tests/contract.test.js       # 契约测试（22 项）
├── examples/                    # 示例草稿（可直接喂给工具）
├── assets/icon.svg
├── cordis.patch.yml
├── CHANGELOG.md
└── package.json
```

**两层设计**：技能层（`SKILL.md`）承载方法论——怎么抽意图、怎么列选择题、怎么切降级台阶；工具层（`lib/`）承载机械约束——校验结构、拦住没写原因的「做不到」、把人话版从机器版渲染出来。方法论可以迭代，约束是硬的。

---

## 英文版

[README.en.md](./README.en.md)

## License

MIT
