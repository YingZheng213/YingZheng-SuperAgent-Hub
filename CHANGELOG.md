# Changelog

本文件记录 **仓库与插件** 的变更。插件级变更同时在该插件目录内维护自己的 `CHANGELOG.md`（若存在），仓库级以本文件为准。

格式基于 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循 [Semantic Versioning](https://semver.org/lang/zh-CN/)。

## [Unreleased]

## [0.1.0] - 2026-12-17

### Added

- **dsh-vibe-translator** 插件首次发布（`plugins/dsh-vibe-translator`）：
  - 两个宿主工具：`vibe_analyze`（校验并定稿「愿望 → 可执行规格」翻译草稿）、`vibe_diagnose`（执行结果对照规格的失败兜底诊断，warning / blocking 两级）。
  - 运行时技能 `vibe-translator`：承载方法论正文（五条硬约束、七步工作流、验收与兜底规则）。
  - 契约层 `lib/schema.js`：`machine_spec` 固定 schema、选择题 / 可行性 / 降级 / 诊断四类校验，输出 `[CODE] 位置：说明` 形式的违规清单。
  - 独立演示 `node index.js --demo`，五段流程覆盖拦截、定稿、验收兜底、重试预算耗尽。
  - 18 项契约测试（`npm test`）。
  - 中英 README、`assets/icon.svg`、MIT 许可证。
- 仓库元信息：`README.md` / `README.zh.md`、`CONTRIBUTING.md`、根级 `LICENSE`（MIT）、`.gitignore`、`.github` 模板。
- CI 工作流：PR / 推送触发插件测试与 demo 冒烟。
- 发布工作流：打 `v*` 标签自动构建插件 tarball 并发布 Release。

### Notes

- 目标仓库：`YingZheng213/YingZheng-SuperAgent-Hub`，插件通过 `github:YingZheng213/YingZheng-SuperAgent-Hub#path:plugins/dsh-vibe-translator` 子目录形式安装。
