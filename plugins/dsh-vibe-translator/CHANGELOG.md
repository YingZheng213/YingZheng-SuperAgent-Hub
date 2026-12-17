# Changelog

本文件记录 **dsh-vibe-translator** 插件的版本变更。仓库级变更见根目录 [CHANGELOG.md](../../CHANGELOG.md)。

格式基于 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循 [Semantic Versioning](https://semver.org/lang/zh-CN/)。

## [Unreleased]

## [0.1.0] - 2026-12-17

### Added

- **`vibe_analyze` 工具**：校验并定稿「愿望 → 可执行规格」翻译草稿。
  - 逐条执行五条硬约束：C1 澄清只允许选择题、C2 做不到必须写原因类别+具体原因、C3 降级必须给可执行最小版本、C4 失败兜底必须落到下一步、C5 不得承诺 Spec 之外交付物。
  - 交叉一致性校验：`must` 级功能必须落在 `downgrade.minimal.covers` 内。
  - 输出违规清单（`[CODE] 位置：说明`）、人话版规格、机器版规格、问题、可行性、降级三档。
- **`vibe_diagnose` 工具**：把执行结果对照机器版规格，给出 `warning` / `blocking` 两级判断 + 一句人话 + 一个能立刻执行的下一步。
  - `must` 未通过或无验收记录 → `blocking`；`should` / `could` 未通过 → `warning`。
  - 重试预算（默认 3）耗尽后，`next_step` 自动改为要求降级或缩小范围，不再建议硬扛。
- **运行时技能 `vibe-translator`**：承载方法论正文（五条硬约束、七步工作流、验收与兜底规则），模型可自动调用。
- **契约层 `lib/schema.js`**：`machine_spec` 封闭字段集、枚举常量、`questions` / `feasibility` / `downgrade` / `diagnosis` 四类校验器。
- **独立演示**：`node index.js --demo`，五段流程覆盖拦截、定稿、验收兜底、重试预算耗尽。
- **契约测试**：22 项（含 4 份 `examples/` 示例草稿的回归），`npm test` 一键跑。
- **示例草稿** `examples/`：`bad-draft.json`（演示拦截）、`good-draft.json`（演示定稿）、`diagnose-blocked.json`（演示 blocking）、`diagnose-exhausted.json`（演示重试预算耗尽）。
- 中英 README、`assets/icon.svg`、MIT 许可证、`cordis.patch.yml` bundle patch。

### Notes

- 目标仓库：`YingZheng213/YingZheng-SuperAgent-Hub`，插件位于 `plugins/dsh-vibe-translator`。
- 安装：`dsh plugin --profile web add github:YingZheng213/YingZheng-SuperAgent-Hub#path:plugins/dsh-vibe-translator`。
