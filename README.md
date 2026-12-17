# YingZheng SuperAgent Hub

<img src="./plugins/dsh-vibe-translator/assets/icon.svg" width="96" height="96" align="right" alt="YingZheng SuperAgent Hub">

A home for my DeepSeek Harness (DSH) plugins and the SuperAgent tooling around them.

Everything here is a **DSH plugin** — installable with one command, zero runtime dependencies, touching only public seams (`tools`, `skills`). Each plugin lives in its own directory under `plugins/`, keeps its own `package.json` and `cordis.patch.yml`, and can be installed on its own.

---

## Plugins

| Plugin | What it does |
| --- | --- |
| <img src="./plugins/dsh-vibe-translator/assets/icon.svg" width="28" height="28" alt=""> [dsh-vibe-translator](./plugins/dsh-vibe-translator/) | 许愿式编程可行性翻译官 — turns a vague wish into an executable, acceptance-testable, downgradable spec, with a concrete next step when it fails. |

> 中文说明见各插件自己的 README（[dsh-vibe-translator 中文 README](./plugins/dsh-vibe-translator/README.md)）。

---

## Install a plugin

```bash
# from this repository, picking the plugin's subdirectory
dsh plugin --profile web add github:YingZheng213/YingZheng-SuperAgent-Hub#path:plugins/dsh-vibe-translator
```

Reload the profile afterwards. The plugin's bundle patch (`cordis.patch.yml`) inserts the host row into the profile roster automatically — do **not** add the same row to the profile patch by hand (duplicate ids crash the loader).

Prefer a local checkout? Point the installer at the directory instead:

```bash
dsh plugin --profile web add D:/path/to/YingZheng-SuperAgent-Hub/plugins/dsh-vibe-translator
```

---

## Repository layout

```
YingZheng-SuperAgent-Hub/
├── README.md                      # this file
├── README.zh.md                   # Chinese version
├── CHANGELOG.md                   # repo-level change log
├── CONTRIBUTING.md                # contribution guide
├── LICENSE                        # repo-level MIT license
├── .github/
│   ├── ISSUE_TEMPLATE/            # bug / feature templates
│   ├── PULL_REQUEST_TEMPLATE.md
│   └── workflows/
│       ├── ci.yml                 # tests + demo smoke on push/PR
│       └── release.yml            # v* tag → plugin tarball Release
└── plugins/
    └── dsh-vibe-translator/       # one DSH plugin per directory
        ├── index.js               # plugin entry (tool + skill registration)
        ├── demo.js                # standalone demo
        ├── lib/                   # core logic
        ├── skills/<name>/SKILL.md # method body the model reads
        ├── tests/                 # contract tests
        ├── examples/              # example drafts (feed straight into the tools)
        └── cordis.patch.yml       # DSH bundle patch
```

Each plugin directory is self-contained and independently installable — the subdirectory install form (`#path:plugins/<name>`) installs exactly one plugin, not the whole repository.

---

## Run a plugin locally

```bash
cd plugins/dsh-vibe-translator
node index.js --demo     # full walkthrough: reject → finalize → acceptance fallback
npm test                 # contract tests
```

---

## License

Each plugin carries its own license file; `dsh-vibe-translator` is MIT. The repository itself is MIT as well — see [LICENSE](./LICENSE).
