/**
 * dsh-vibe-translator — 翻译核心。
 *
 * 这里是「许愿 → 可执行规格」的机械部分：模型负责想（意图、问题、可行性、
 * 降级），本文件负责**校验 + 派生 + 诊断**，把模型的自由发挥关进契约里。
 *
 * 关键设计：spec_human 完全由 spec_machine 派生（C5 不得承诺 Spec 之外的
 * 交付物 —— 只要人话版本是从机器版本渲染出来的，就不可能多承诺一个功能）。
 *
 * @module dsh-vibe-translator/core
 */

import {
  validateDiagnosis,
  validateDowngrade,
  validateFeasibility,
  validateMachineSpec,
  validateQuestions,
  PRIORITIES,
} from './schema.js'

/** 验收状态枚举。 */
export const CHECK_STATUSES = ['passed', 'failed', 'unknown']

/** 默认重试预算：同一份规格重试超过这个次数就不许再硬扛，要降级。 */
export const DEFAULT_MAX_ATTEMPTS = 3

/**
 * 把任意文本规整成可比较的键（去空白、小写）。
 * @param {unknown} value - 原始文本。
 * @returns {string} 规整后的键；非字符串返回空串。
 */
function normalizeKey(value) {
  if (typeof value !== 'string') return ''
  return value.trim().toLowerCase().replace(/\s+/g, ' ')
}

/**
 * 判断一个值是否为非空字符串。
 * @param {unknown} value - 候选值。
 * @returns {boolean} 是否为非空字符串。
 */
function isFilledString(value) {
  return typeof value === 'string' && value.trim() !== ''
}

/**
 * 渲染人话版规格（严格从机器规格派生）。
 * @param {Record<string, any>} spec - 机器规格。
 * @returns {string} Markdown 文本。
 */
export function renderSpecHuman(spec) {
  const lines = []
  lines.push(`# ${spec.goal}`)
  lines.push('')
  lines.push(`- 使用者：${spec.audience}`)
  lines.push(`- 交付形态：${spec.form}`)
  lines.push('')
  lines.push('## 功能清单')
  if (spec.features.length === 0) {
    lines.push('（无）')
  } else {
    const order = ['must', 'should', 'could']
    const sorted = [...spec.features].sort(
      (a, b) => order.indexOf(a.priority) - order.indexOf(b.priority),
    )
    for (const feature of sorted) {
      lines.push(`- **${feature.name}**（${feature.priority}）：${feature.acceptance}`)
    }
  }
  lines.push('')
  lines.push('## 硬约束')
  if (spec.constraints.length === 0) lines.push('（无）')
  else for (const item of spec.constraints) lines.push(`- ${item}`)
  lines.push('')
  lines.push('## 边界情况')
  if (spec.boundaries.length === 0) {
    lines.push('（无）')
  } else {
    for (const boundary of spec.boundaries) lines.push(`- ${boundary.case} → ${boundary.expected}`)
  }
  lines.push('')
  lines.push('## 翻译官替你做的默认决定')
  if (spec.defaults_applied.length === 0) lines.push('（无）')
  else for (const item of spec.defaults_applied) lines.push(`- ${item}`)
  lines.push('')
  lines.push('## 明确不做')
  if (spec.non_goals.length === 0) lines.push('（无）')
  else for (const item of spec.non_goals) lines.push(`- ${item}`)
  return lines.join('\n')
}

/**
 * 渲染可行性三栏为人话。
 * @param {Record<string, any>} feasibility - 可行性对象。
 * @returns {string} Markdown 文本。
 */
export function renderFeasibilityHuman(feasibility) {
  const lines = []
  const verdictLabel = {
    feasible: '按原样可做',
    feasible_with_tradeoffs: '可做，但要接受取舍',
    not_feasible_as_stated: '按现在的说法做不出来',
  }[feasibility.verdict] ?? feasibility.verdict
  lines.push(`结论：${verdictLabel}`)
  lines.push('')
  lines.push('## 能做')
  if (feasibility.can.length === 0) lines.push('（无）')
  else for (const item of feasibility.can) lines.push(`- ${item}`)
  lines.push('')
  lines.push('## 做不到')
  if (feasibility.cannot.length === 0) {
    lines.push('（没有做不到的部分）')
  } else {
    for (const item of feasibility.cannot) {
      lines.push(`- ${item.item} —— ${item.reason_category}：${item.reason}`)
      if (isFilledString(item.salvage)) lines.push(`  - 兜底：${item.salvage}`)
    }
  }
  lines.push('')
  lines.push('## 开工前必须先有')
  if (feasibility.needs.length === 0) lines.push('（无）')
  else for (const item of feasibility.needs) lines.push(`- ${item}`)
  return lines.join('\n')
}

/**
 * 渲染降级三档为人话。
 * @param {Record<string, any>} downgrade - 降级方案。
 * @returns {string} Markdown 文本。
 */
export function renderDowngradeHuman(downgrade) {
  const lines = []
  const labels = { minimal: '最小可跑版（今天就能动手）', mvp: 'MVP（能拿给别人试）', full: '完整版（原始愿望）' }
  for (const level of ['minimal', 'mvp', 'full']) {
    const item = downgrade[level]
    lines.push(`## ${labels[level]}`)
    lines.push(`交付物：${item.deliverable}`)
    lines.push(`工作量：${item.effort}`)
    lines.push('包含：')
    for (const entry of item.scope_in) lines.push(`- ${entry}`)
    lines.push('不包含：')
    for (const entry of item.scope_out) lines.push(`- ${entry}`)
    if (Array.isArray(item.covers) && item.covers.length > 0) {
      lines.push('覆盖的功能：')
      for (const entry of item.covers) lines.push(`- ${entry}`)
    }
    lines.push(`第一步：${item.first_step}`)
    if (Array.isArray(item.requires) && item.requires.length > 0) {
      lines.push('前提：')
      for (const entry of item.requires) lines.push(`- ${entry}`)
    }
    if (Array.isArray(item.tradeoffs) && item.tradeoffs.length > 0) {
      lines.push('牺牲：')
      for (const entry of item.tradeoffs) lines.push(`- ${entry}`)
    }
    lines.push('')
  }
  return lines.join('\n').trimEnd()
}

/**
 * 校验一整份分析草稿，并产出最终结果。
 *
 * 草稿由模型填写（意图 / 问题 / 可行性 / 降级 / 机器规格），
 * 本函数做四件事：
 *   1. 跑四条硬约束校验（C1–C4）；
 *   2. 校验机器规格本身；
 *   3. 从机器规格渲染人话版本（C5 的结构保证）；
 *   4. 把校验失败以可执行的修复指引返回。
 *
 * @param {string} userInput - 用户原始愿望。
 * @param {Record<string, any>} draft - 模型产出的草稿。
 * @returns {{ ok: boolean, violations: string[], result: Record<string, any> | null }} 校验结果。
 */
export function analyze(userInput, draft) {
  const violations = []
  if (!isFilledString(userInput)) {
    violations.push('[A_EMPTY_INPUT] user_input：必须有一句原话愿望')
  }
  if (typeof draft !== 'object' || draft === null || Array.isArray(draft)) {
    return {
      ok: false,
      violations: [...violations, '[A_BAD_DRAFT] draft：必须是对象'],
      result: null,
    }
  }
  const intent = draft.intent
  if (typeof intent !== 'object' || intent === null || Array.isArray(intent)) {
    violations.push('[A_BAD_INTENT] intent：必须是对象')
  } else {
    const record = /** @type {Record<string, any>} */ (intent)
    if (!isFilledString(record.goal)) violations.push('[A_NO_GOAL] intent.goal：必须写清要达成什么')
    if (!isFilledString(record.audience)) violations.push('[A_NO_AUDIENCE] intent.audience：必须写清谁用')
    if (!isFilledString(record.form)) violations.push('[A_NO_FORM] intent.form：必须写清交付形态')
  }

  const questionsCheck = validateQuestions(draft.questions)
  violations.push(...questionsCheck.violations)

  const feasibilityCheck = validateFeasibility(draft.feasibility)
  violations.push(...feasibilityCheck.violations)

  const downgradeCheck = validateDowngrade(draft.downgrade)
  violations.push(...downgradeCheck.violations)

  const specCheck = validateMachineSpec(draft.spec_machine)
  violations.push(...specCheck.violations)

  // 交叉一致性：机器规格里的 must 功能必须落在降级 minimal 档能覆盖的范围内，
  // 否则会出现「Spec 里写了但今天做不出来」的落差。
  // 首选 downgrade.minimal.covers（显式列出功能名），缺省时退回 scope_in 文本匹配。
  const specMachine = draft.spec_machine
  if (specCheck.ok && downgradeCheck.ok) {
    const minimal = draft.downgrade.minimal
    const covers = Array.isArray(minimal.covers) ? minimal.covers.map((item) => normalizeKey(item)) : null
    const minimalScope = minimal.scope_in.map((item) => normalizeKey(item))
    const mustFeatures = specMachine.features.filter((feature) => feature.priority === 'must')
    for (const feature of mustFeatures) {
      const key = normalizeKey(feature.name)
      const covered =
        covers !== null
          ? covers.some((item) => item === key || item.includes(key) || key.includes(item))
          : minimalScope.some((scope) => scope.includes(key) || key.includes(scope))
      if (!covered) {
        violations.push(
          `[X_MUST_NOT_COVERED] downgrade.minimal：must 级功能「${feature.name}」没有落在最小版本的覆盖范围里` +
            `（在 downgrade.minimal.covers 里写上它的名字）`,
        )
      }
    }
  }

  if (violations.length > 0) {
    return { ok: false, violations, result: null }
  }

  const result = {
    intent: draft.intent,
    questions: draft.questions,
    feasibility: draft.feasibility,
    downgrade: draft.downgrade,
    spec_human: renderSpecHuman(specMachine),
    spec_machine: specMachine,
  }
  return { ok: true, violations: [], result }
}

/**
 * 从执行结果里抽出功能级验收条目。
 * @param {unknown} executionResult - 执行结果。
 * @returns {{ entries: Array<{ name: string, status: string, note: string }>, errors: string[], attempts: number }} 归一化条目。
 */
function readExecutionResult(executionResult) {
  const entries = []
  const errors = []
  let attempts = 0
  if (typeof executionResult !== 'object' || executionResult === null || Array.isArray(executionResult)) {
    return { entries, errors, attempts }
  }
  const record = /** @type {Record<string, any>} */ (executionResult)
  if (typeof record.attempts === 'number' && Number.isFinite(record.attempts)) attempts = record.attempts
  const list = Array.isArray(record.features)
    ? record.features
    : Array.isArray(record.checks)
      ? record.checks
      : Array.isArray(record.results)
        ? record.results
        : []
  for (const item of list) {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) continue
    const entry = /** @type {Record<string, any>} */ (item)
    const name = isFilledString(entry.name)
      ? entry.name
      : isFilledString(entry.feature)
        ? entry.feature
        : ''
    const rawStatus = typeof entry.status === 'string' ? entry.status.trim().toLowerCase() : ''
    const status = CHECK_STATUSES.includes(rawStatus) ? rawStatus : 'unknown'
    entries.push({
      name,
      status,
      note: isFilledString(entry.note) ? entry.note : isFilledString(entry.detail) ? entry.detail : '',
    })
  }
  if (Array.isArray(record.errors)) {
    for (const item of record.errors) {
      if (isFilledString(item)) errors.push(item)
    }
  }
  return { entries, errors, attempts }
}

/**
 * 失败兜底诊断：把「执行结果 + 规格」翻译成「一句话人话 + 一个下一步」。
 *
 * 判定规则：
 *   - 任一 must 功能未通过或无法验证 → blocking；
 *   - should/could 未通过 → warning（不阻塞整体，但必须记账）；
 *   - 全部通过但存在未归类错误 → warning；
 *   - 全部通过且无错误 → 通过（返回 level=warning 也行？不行，通过用 ok 字段表达）。
 * 重试预算：同一份规格失败次数达到上限时，下一步不再许「再试一次」，
 * 而是要求降级或重新对齐范围。
 *
 * @param {unknown} executionResult - 执行结果。
 * @param {Record<string, any>} specMachine - 机器规格。
 * @param {{ maxAttempts?: number }} [options] - 可选参数。
 * @returns {{ ok: boolean, level: string, message_human: string, next_step: string, violations: string[], details: object }} 诊断结果。
 */
export function diagnose(executionResult, specMachine, options = {}) {
  const maxAttempts = Number.isFinite(options.maxAttempts) ? Number(options.maxAttempts) : DEFAULT_MAX_ATTEMPTS
  const specCheck = validateMachineSpec(specMachine)
  if (!specCheck.ok) {
    return {
      ok: false,
      level: 'blocking',
      message_human: '诊断前需要一份合法的机器规格，现在这份规格本身有问题。',
      next_step: '先按返回的违规清单修好 spec_machine，再重新跑诊断。',
      violations: specCheck.violations,
      details: {},
    }
  }

  const { entries, errors, attempts } = readExecutionResult(executionResult)
  const byKey = new Map()
  for (const entry of entries) {
    const key = normalizeKey(entry.name)
    if (key === '') continue
    if (!byKey.has(key)) byKey.set(key, entry)
  }

  const blocking = []
  const warnings = []
  const passed = []
  for (const feature of specMachine.features) {
    const key = normalizeKey(feature.name)
    const found = byKey.get(key)
    if (found === undefined) {
      const item = { name: feature.name, status: 'unknown', note: '执行结果里没有这一项的记录' }
      if (feature.priority === 'must') blocking.push(item)
      else warnings.push(item)
      continue
    }
    if (found.status === 'passed') {
      passed.push(found)
      continue
    }
    if (found.status === 'failed') {
      if (feature.priority === 'must') blocking.push(found)
      else warnings.push(found)
      continue
    }
    const item = { name: feature.name, status: 'unknown', note: found.note || '状态未知，无法判定是否达标' }
    if (feature.priority === 'must') blocking.push(item)
    else warnings.push(item)
  }

  const details = {
    passed: passed.map((item) => item.name),
    blocking,
    warnings,
    errors,
    attempts,
    maxAttempts,
    retryBudgetSpent: attempts >= maxAttempts,
  }

  if (blocking.length === 0 && warnings.length === 0 && errors.length === 0) {
    return {
      ok: true,
      level: 'warning',
      message_human: `验收通过：${specMachine.features.length} 项功能全部达标。`,
      next_step: '按 non_goals 收尾，不要顺手加新功能。',
      violations: [],
      details,
    }
  }

  if (blocking.length > 0) {
    const first = blocking[0]
    const names = blocking.map((item) => item.name).join('、')
    const message = `卡住了：${names} 这 ${blocking.length} 项没有达标（首要是「${first.name}」${first.note ? `：${first.note}` : ''}）。`
    let nextStep
    if (attempts >= maxAttempts) {
      nextStep =
        `已经重试 ${attempts} 次（预算 ${maxAttempts} 次），别再硬扛了：` +
        `把「${first.name}」从 must 降级移出，或把规格缩小到 minimal 档（${specMachine.non_goals[0] ? `当前明确不做：${specMachine.non_goals[0]}` : '按最小可跑版重开'}），重新排期。`
    } else {
      nextStep =
        `只修「${first.name}」这一项：先复现它的失败，再对照它的验收标准改；` +
        `修完重跑验收（还能再试 ${maxAttempts - attempts} 次）。`
    }
    return { ok: true, level: 'blocking', message_human: message, next_step: nextStep, violations: [], details }
  }

  const names = warnings.map((item) => item.name).join('、')
  const message = `主体过了，但${warnings.length} 项没达标或没法判定（${names}），另外还有 ${errors.length} 条错误记录。`
  const nextStep = errors.length > 0
    ? `先处理这 ${errors.length} 条错误：${errors[0]}；处理完再回来补 ${names}。`
    : `补齐 ${names} 的验收记录：缺记录也算没验证过，不能算过。`
  return { ok: true, level: 'warning', message_human: message, next_step: nextStep, violations: [], details }
}

/**
 * 校验诊断结果的结构（C4 的机械入口，供工具调用方使用）。
 * @param {unknown} diagnosis - 诊断对象。
 * @returns {{ ok: boolean, violations: string[] }} 校验结果。
 */
export function checkDiagnosisShape(diagnosis) {
  return validateDiagnosis(diagnosis)
}

/**
 * 把整份分析结果渲染成一段人话（工具输出用）。
 * @param {Record<string, any>} result - analyze 的 result。
 * @returns {string} Markdown 文本。
 */
export function renderAnalysisHuman(result) {
  const parts = []
  parts.push('## 意图')
  parts.push(`目标：${result.intent.goal}`)
  parts.push(`使用者：${result.intent.audience}`)
  parts.push(`形态：${result.intent.form}`)
  parts.push('')
  parts.push('## 需要你拍板的（选择题）')
  for (const question of result.questions) {
    parts.push(`**${question.question}**${question.why ? `（${question.why}）` : ''}`)
    for (const option of question.options) {
      const mark = question.recommended === option.id ? ' ← 默认' : ''
      parts.push(`- ${option.label}${option.hint ? `（${option.hint}）` : ''}${mark}`)
    }
  }
  parts.push('')
  parts.push('## 可行性')
  parts.push(renderFeasibilityHuman(result.feasibility))
  parts.push('')
  parts.push('## 降级台阶')
  parts.push(renderDowngradeHuman(result.downgrade))
  parts.push('')
  parts.push('## 规格（人话版）')
  parts.push(result.spec_human)
  return parts.join('\n')
}

export { PRIORITIES }
