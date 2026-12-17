# YingZheng SuperAgent Hub

<img src="./plugins/dsh-vibe-translator/assets/icon.svg" width="96" height="96" align="right" alt="YingZheng SuperAgent Hub">

我的 DeepSeek Harness（DSH）插件与周边 SuperAgent 工具集。

这里的东西都是 **DSH 插件**：一条命令安装、零运行时依赖、只碰公开接口（`tools`、`skills`）。每个插件独立放在 `plugins/` 下自己的目录里，自带 `package.json` 与 `cordis.patch.yml`，可以单独安装。

---

## 插件列表

| 插件 | 作用 |
| --- | --- |
| <img src="./plugins/dsh-vibe-translator/assets/icon.svg" width="28" height="28" alt=""> [dsh-vibe-translator](./plugins/dsh-vibe-translator/) | 许愿式编程可行性翻译官 —— 把模糊愿望翻译成可执行、可验收、可降级的规格，失败时给出明确的下一步。 |

> 英文说明见 [README.md](./README.md)，插件细节见各自的 README。

---

## 安装插件

```bash
# 从本仓库安装，指定插件子目录
dsh plugin --profile web add github:YingZheng213/YingZheng-SuperAgent-Hub#path:plugins/dsh-vibe-translator
```

安装后重载 profile。插件的 bundle patch（`cordis.patch.yml`）会自动把宿主条目插入 profile 清单，**不要**手动再往 profile patch 里加同一条目（重复 id 会导致加载器崩溃）。

更想用本地目录？直接把安装器指向目录：

```bash
dsh plugin --profile web add D:/path/to/YingZheng-SuperAgent-Hub/plugins/dsh-vibe-translator
```

> 提醒：调用 `dsh` CLI 时记得带上 `DSH_HOME` 环境变量，否则会装到默认的 `~/.dsh` 而不是你实际使用的 profile 目录。

---

## 仓库结构

```
YingZheng-SuperAgent-Hub/
├── README.md                      # 英文说明
├── README.zh.md                   # 本文件
├── CHANGELOG.md                   # 仓库级变更记录
├── CONTRIBUTING.md                # 贡献指南
├── LICENSE                        # 仓库级 MIT 许可
├── .github/
│   ├── ISSUE_TEMPLATE/            # Bug / Feature 模板
│   ├── PULL_REQUEST_TEMPLATE.md
│   └── workflows/
│       ├── ci.yml                 # 推送 / PR 触发测试与 demo 冒烟
│       └── release.yml            # v* 标签 → 自动打包插件 tarball 发 Release
└── plugins/
    └── dsh-vibe-translator/       # 一个插件一个目录
        ├── index.js               # 插件入口（工具 + 技能注册）
        ├── demo.js                # 独立演示
        ├── lib/                   # 核心逻辑
        ├── skills/<name>/SKILL.md # 模型读取的方法论正文
        ├── tests/                 # 契约测试
        ├── examples/              # 示例草稿（可直接喂给工具）
        └── cordis.patch.yml       # DSH bundle patch
```

每个插件目录都是自包含、可独立安装的——子目录安装形式（`#path:plugins/<name>`）只会装这一个插件，不会把整个仓库搬进去。

---

## 本地运行插件

```bash
cd plugins/dsh-vibe-translator
node index.js --demo     # 完整演示：拦截 → 定稿 → 验收兜底
npm test                 # 契约测试
```

---

## 更新日志

见 [CHANGELOG.md](./CHANGELOG.md)，按版本记录插件与仓库级变更。

---

## 许可证

每个插件自带许可证文件。仓库根目录为 MIT，`dsh-vibe-translator` 亦为 MIT。
