# 贡献指南（CONTRIBUTING）

欢迎给 **YingZheng SuperAgent Hub** 提 Issue、Pull Request 或插件。这里都是 DSH 插件，改动前请先读完本指南与目标插件自己的 README。

## 仓库结构约定

- 一个插件 = `plugins/<plugin-name>/` 下的一个**自包含**目录。
- 插件目录必须包含：`index.js`（入口）、`package.json`（`dsh.bundle.patch` 指向 `cordis.patch.yml`）、`cordis.patch.yml`、`README.md`。
- 插件目录可包含：`demo.js`、`lib/`、`skills/<name>/SKILL.md`、`tests/`、`examples/`、`assets/`、`README.en.md`、`LICENSE`。
- 不要把插件依赖、构建产物或 `node_modules/` 放进仓库（见根 `.gitignore`）。

## 新插件准入

新增插件请同时满足：

1. **零运行时依赖**：不要硬 import `@deepseek-ai/*` 宿主包，通过 `ctx.get('tools')`、`ctx.get('skills')` 等宿主服务访问能力。
2. **纯 JS ESM**：`package.json` 有 `"type": "module"`，入口用 `export const name` + `export const inject` + `export function apply(ctx, rawConfig)` 形态。
3. **可独立验证**：提供 `node index.js --demo` 或等价入口，以及可跑的测试（`node --test`）。
4. **文档齐全**：插件 README 说明安装、工具 / 技能、约束、失败兜底；含中英版本。
5. **许可明确**：插件内自带许可证文件，与根 `LICENSE` 一致（MIT）。

## 提交前检查

在插件目录内执行：

```bash
node index.js --demo     # 演示可跑、无异常
npm test                 # 测试全过
```

仓库级再确认：

```bash
git status                # 无未跟踪的构建产物 / 依赖
```

## 分支与提交

- 从 `main` 切分支，命名建议：`feat/<plugin>-<what>`、`fix/<plugin>-<what>`、`docs/<what>`。
- 提交信息用简体中文，一句话说清做了什么（参考现有提交风格：`feat: …` / `docs: …` / `fix: …`）。
- 一个 PR 聚焦一件事，PR 描述里说明改动、验证方式（测试 / demo 输出）。

## 插件加载的常见坑（务必避免）

- **不要**在 profile patch 里手动加与插件 bundle patch 相同的 id，重复 id 会导致加载器崩溃。
- **不要**用 `ctx.inject` 动态注入工具注册，宿主子 fiber 可能永远 PENDING；用 `ctx.effect(() => ctx.tools.register(...))`。
- **不要**给技能只传 `source` 不传 `content`，或用非法的 kebab-case 技能名。
- **不要**在工具参数 schema 里用扁平 DSL，会污染 JSON Schema 关键字导致整个函数 schema 被模型 API 拒绝；一律用标准 JSON Schema。

## 许可证

提交即表示你同意以 MIT 许可将该贡献纳入本仓库。
