## 改动概述

一句话说清这个 PR 做了什么。

## 改动类型

- [ ] 新插件
- [ ] 现有插件的功能 / 修复
- [ ] 文档
- [ ] 构建 / CI
- [ ] 其它：________

## 验证方式

请勾选并附证据（测试输出、demo 截图、dump-config 片段）：

- [ ] `node index.js --demo` 正常，无异常
- [ ] `npm test` 全部通过
- [ ] 已在真实 DSH 宿主中加载并验证（注明 profile 与验证方式）
- [ ] 文档已同步（中英 README、CHANGELOG）

## 检查清单

- [ ] 不引入运行时依赖（不硬 import `@deepseek-ai/*`）
- [ ] 无重复的 bundle patch id
- [ ] 工具参数 schema 为标准 JSON Schema
- [ ] 无密钥 / 本地路径 / 个人信息进入仓库

## 相关 Issue

Closes #______
