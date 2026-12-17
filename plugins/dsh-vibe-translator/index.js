import { vibeAnalyzeTool, vibeDiagnoseTool } from './lib/tools.js'

export const name = 'dsh-vibe-translator'

export const inject = ['tools']

export const DEFAULTS = {
  toolPrefix: 'vibe_',
  maxAttempts: 3,
  enableSkill: true,
}

function resolveConfig(rawConfig) {
  const config = rawConfig && typeof rawConfig === 'object' ? rawConfig : {}
  return {
    toolPrefix: typeof config.toolPrefix === 'string' ? config.toolPrefix : DEFAULTS.toolPrefix,
    maxAttempts: Number.isFinite(config.maxAttempts) ? config.maxAttempts : DEFAULTS.maxAttempts,
    enableSkill: config.enableSkill !== false,
  }
}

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

export function apply(ctx, rawConfig = {}) {
  const config = resolveConfig(rawConfig)
  const analyzeName = `${config.toolPrefix}analyze`
  const diagnoseName = `${config.toolPrefix}diagnose`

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

if (process.argv.includes('--demo')) {
  const { runDemo } = await import('./demo.js')
  runDemo()
}
