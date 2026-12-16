/**
 * dsh-vibe-translator — 许愿式编程可行性翻译官。
 *
 * 纯插件形态（零依赖、纯 JS ESM）：只碰公开接缝（tools、skills），
 * 不改 DSH 核心。
 *
 * 两层设计：
 *   - 技能层（skills/vibe-translator/SKILL.md）：承载方法论——怎么抽意图、
 *     怎么列选择题、怎么切降级台阶。人读。
 *   - 工具层（vibe_analyze / vibe_diagnose）：承载机械约束——校验结构、
 *     拦住没写原因的「做不到」、把人话版规格从机器版渲染出来、
 *     给失败兜底一个能立刻执行的下一步。机器读。
 *
 * 人话版规格由工具从机器版派生（C5 的结构保证）：只要人话版是渲染出来的，
 * 就不可能在文字里多承诺一个 Spec 之外的功能。
 *
 * @module dsh-vibe-translator
 */

import { vibeAnalyzeTool, vibeDiagnoseTool } from './lib/tools.js'

/** 插件名（与 package.json / cordis.patch.yml 的 id 保持一致）。 */
export const name = 'dsh-vibe-translator'

/**
 * 声明式服务注入。
 *
 * tools：工具注册面（cordis 限制：未声明的服务直接读会抛
 * "cannot get property 'tools' without inject"）。
 *
 * skills 走 ctx.get('skills') 软依赖：技能服务是宿主内置的（dsh-base 的
 * cordis.patch.yml 已带 id: skill），但不同 profile 可能裁剪，硬 inject
 * 会让整个插件加载失败。所以用 get() 拿、拿不到就只装工具、跳过技能注册，
 * 插件仍然可用。
 */
export const inject = ['tools']

/** 插件配置默认值。 */
export const DEFAULTS = {
  /** 工具名前缀（避免和别的插件撞名）。 */
  toolPrefix: 'vibe_',
  /** 重试预算：同一份规格连续失败到这个次数，就要求降级而不是继续硬扛。 */
  maxAttempts: 3,
  /** 是否注册技能（关掉后只保留工具）。 */
  enableSkill: true,
}

/**
 * 读取配置（cordis 传的可能是 undefined 或部分配置）。
 * @param {Record<string, any>} rawConfig - 原始配置。
 * @returns {typeof DEFAULTS} 合并后的配置。
 */
function resolveConfig(rawConfig) {
  const config = rawConfig && typeof rawConfig === 'object' ? rawConfig : {}
  return {
    toolPrefix: typeof config.toolPrefix === 'string' ? config.toolPrefix : DEFAULTS.toolPrefix,
    maxAttempts: Number.isFinite(config.maxAttempts) ? config.maxAttempts : DEFAULTS.maxAttempts,
    enableSkill: config.enableSkill !== false,
  }
}

/**
 * 技能正文（运行时注册用，内容与 skills/vibe-translator/SKILL.md 保持一致）。
 * @returns {string} Markdown 正文。
 */
function skillContent() {
  return [
    '# 许愿式编程翻译官（vibe-translator）',
    '',
    '把「我想要一个 XX」翻译成可执行、可验收、可降级的规格。',
    '',
    '## 五条硬约束（工具会拦，别绕）',
    '',
    '| 编号 | 约束 | 为什么 |',
    '| --- | --- | --- |',
    '| C1 | 澄清只允许是**选择题**，每题 ≥2 个选项 | 开放式提问会收到「都行」，然后你猜错方向做三天 |',
    '| C2 | 每条「做不到」必须写明**原因类别 + 具体原因** | 「做不了」不是结论；「因为支付通道不支持境外卡」才是能决策的信息 |',
    '| C3 | 降级必须给到**可执行的最小版本**（minimal 有 scope_in/out/first_step） | 「先做个简化版」不是计划，简化版必须有边界 |',
    '| C4 | 失败兜底必须**落到下一步**：一句人话 + 一个能立刻执行的动作 | 「失败了，重试一下」不是下一步 |',
    '| C5 | **不得承诺 Spec 之外的交付物** | 人话版从机器版渲染，文字里多写的功能一律不算数 |',
    '',
    '## 工作流',
    '',
    '0. 需求已经足够具体 → 跳过翻译直接干活（翻译是为了消除歧义，不是仪式感）。',
    '1. 抽意图：`goal`（要达成什么）/ `audience`（谁用）/ `form`（web-app|mobile-app|desktop-app|cli|api-service|bot|script|data-pipeline|library|other）。',
    '2. 列澄清选择题：最多 3 题，每题 ≥2 选项，选项写清代价，每题给 `recommended` + `why`（推荐不是决定，答案以用户回填为准）。',
    '3. 可行性三栏：`can` / `cannot`（每条：item + reason_category + reason，尽量补 salvage 兜底）/ `needs`（前置条件）。',
    '   原因类别只能用：技术不可行 / 规模超限 / 成本不可承受 / 时间不足 / 依赖缺失 / 合规风险 / 资源不足 / 目标冲突。',
    '4. 降级三档：`minimal`（今天能动手）/ `mvp`（能给别人试）/ `full`（原始愿望）。每档写 deliverable、scope_in、scope_out、first_step、effort。',
    '5. 机器规格（封闭字段集）：goal/audience/form/features[{name,priority,acceptance}]/constraints/boundaries[{case,expected}]/defaults_applied/non_goals。',
    '   - `acceptance` 必须可验收（「100 条结果 <200ms」是验收，「搜索很快」不是）。',
    '   - `boundaries` 至少一条（正常路径之外仍要有确定行为）。',
    '   - must 级功能必须落在 minimal 档范围内（工具会拦）。',
    '6. 调 `vibe_analyze` 校验：逐条修违规清单，别改工具绕过。通过后拿 spec_human + spec_machine。',
    '7. 开工 → 按 acceptance 逐项验收 → 调 `vibe_diagnose` 兜底。',
    '',
    '## 验收与兜底',
    '',
    '```json',
    '{ "attempts": 1,',
    '  "features": [ { "name": "功能名", "status": "passed|failed|unknown", "note": "为什么" } ],',
    '  "errors": ["具体错误"] }',
    '```',
    '',
    '- 缺验收记录 = 没验证过，不能记 passed。',
    '- must 级没过或无法验证 → `blocking`；should/could → `warning`。',
    '- 重试次数达预算（默认 3）后，`next_step` 会自动改成「降级或缩小范围重排期」——这时候要听话。',
    '- `blocking` 时只修 next_step 点名的那一项，不要全面返工。',
    '',
    '## 提醒',
    '',
    '- 改规格要重跑 `vibe_analyze`，别手改人话版（它是渲染出来的，手改会被覆盖）。',
    '- 「这个能做吗？」最有价值的回答不是「能/不能」，而是**三档台阶 + 每档第一步**。',
  ].join('\n')
}

/**
 * 插件入口。
 * @param {object} ctx - 插件上下文（tools 已注入）。
 * @param {Record<string, any>} [rawConfig] - cordis 配置。
 */
export function apply(ctx, rawConfig = {}) {
  const config = resolveConfig(rawConfig)
  const analyzeName = `${config.toolPrefix}analyze`
  const diagnoseName = `${config.toolPrefix}diagnose`

  // 工具注册：ctx.effect 拿到 disposer，热重载/卸载时能干净回收。
  // （不用 ctx.inject 动态注入——cordis 的子 fiber 可能永远 PENDING，
  //   dsh-memory-evolve 的 canvas.js 里就记着这个坑。）
  ctx.effect(() => {
    const analyzeDispose = ctx.tools.register(vibeAnalyzeTool({ name: analyzeName }))
    let diagnoseDispose = null
    try {
      diagnoseDispose = ctx.tools.register(vibeDiagnoseTool({ name: diagnoseName }))
    } catch (error) {
      analyzeDispose()
      throw error
    }
    return () => {
      try {
        diagnoseDispose()
      } finally {
        analyzeDispose()
      }
    }
  }, 'dsh-vibe-translator: tools')

  // 技能注册（软依赖）：拿不到 skills 服务就跳过，工具仍然可用。
  if (!config.enableSkill) return
  const skills = ctx.get('skills')
  if (skills === undefined || typeof skills.register !== 'function') return
  ctx.effect(
    () =>
      skills.register({
        name: 'vibe-translator',
        title: '许愿式编程翻译官 · Vibe Translator',
        description:
          '把模糊愿望翻译成可执行、可验收、可降级的规格：澄清只问选择题、做不到的必须写原因类别、降级必须给到今天能动手的最小版本、失败兜底必须落到下一步。' +
          ' Use when the user states a vague product/feature wish, asks whether something is feasible, wants requirements broken down, or needs a spec with acceptance criteria before coding.',
        whenToUse:
          '用户提出模糊的产品或功能愿望、想评估可行性、想把需求拆成可验收条目、或动手前需要先对齐范围时使用。',
        // 技能注册表校验 source/provider/content 三个字符串字段：
        // 少 content 会报 "loaded skill ... source must be a string"。
        source: 'dsh-vibe-translator',
        content: skillContent(),
      }),
    'dsh-vibe-translator: skill',
  )
}

export { vibeAnalyzeTool, vibeDiagnoseTool } from './lib/tools.js'
export { analyze, diagnose, renderSpecHuman, renderFeasibilityHuman, renderDowngradeHuman, renderAnalysisHuman } from './lib/core.js'
export {
  SPEC_FORMS,
  PRIORITIES,
  REASON_CATEGORIES,
  VERDICTS,
  EFFORTS,
  DIAGNOSIS_LEVELS,
  MACHINE_SPEC_SCHEMA,
  validateMachineSpec,
  validateQuestions,
  validateFeasibility,
  validateDowngrade,
  validateDiagnosis,
} from './lib/schema.js'

// 直接 `node index.js --demo` 就能看到完整演示（不依赖 DSH 宿主）。
if (process.argv.includes('--demo')) {
  const { runDemo } = await import('./demo.js')
  runDemo()
}
