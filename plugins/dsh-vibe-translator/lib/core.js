import {
  validateDiagnosis,
  validateDowngrade,
  validateFeasibility,
  validateMachineSpec,
  validateQuestions,
  PRIORITIES,
} from './schema.js'

export const CHECK_STATUSES = ['passed', 'failed', 'unknown']

export const DEFAULT_MAX_ATTEMPTS = 3

function normalizeKey(value) {
  if (typeof value !== 'string') return ''
  return value.trim().toLowerCase().replace(/\s+/g, ' ')
}

function isFilledString(value) {
  return typeof value === 'string' && value.trim() !== ''
}

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function list(lines, items, prefix) {
  if (items.length === 0) lines.push('（无）')
  else for (const item of items) lines.push(`${prefix}${item}`)
}

export function renderSpecHuman(spec) {
  const lines = [`# ${spec.goal}`, '', `- 使用者：${spec.audience}`, `- 交付形态：${spec.form}`, '', '## 功能清单']
  if (spec.features.length === 0) {
    lines.push('（无）')
  } else {
    const order = ['must', 'should', 'could']
    const sorted = [...spec.features].sort((a, b) => order.indexOf(a.priority) - order.indexOf(b.priority))
    for (const feature of sorted) lines.push(`- **${feature.name}**（${feature.priority}）：${feature.acceptance}`)
  }
  lines.push('', '## 硬约束')
  list(lines, spec.constraints, '- ')
  lines.push('', '## 边界情况')
  if (spec.boundaries.length === 0) {
    lines.push('（无）')
  } else {
    for (const boundary of spec.boundaries) lines.push(`- ${boundary.case} → ${boundary.expected}`)
  }
  lines.push('', '## 翻译官替你做的默认决定')
  list(lines, spec.defaults_applied, '- ')
  lines.push('', '## 明确不做')
  list(lines, spec.non_goals, '- ')
  return lines.join('\n')
}

export function renderFeasibilityHuman(feasibility) {
  const labels = {
    feasible: '按原样可做',
    feasible_with_tradeoffs: '可做，但要接受取舍',
    not_feasible_as_stated: '按现在的说法做不出来',
  }
  const lines = [`结论：${labels[feasibility.verdict] ?? feasibility.verdict}`, '', '## 能做']
  list(lines, feasibility.can, '- ')
  lines.push('', '## 做不到')
  if (feasibility.cannot.length === 0) {
    lines.push('（没有做不到的部分）')
  } else {
    for (const item of feasibility.cannot) {
      lines.push(`- ${item.item} —— ${item.reason_category}：${item.reason}`)
      if (isFilledString(item.salvage)) lines.push(`  - 兜底：${item.salvage}`)
    }
  }
  lines.push('', '## 开工前必须先有')
  list(lines, feasibility.needs, '- ')
  return lines.join('\n')
}

export function renderDowngradeHuman(downgrade) {
  const labels = { minimal: '最小可跑版（今天就能动手）', mvp: 'MVP（能拿给别人试）', full: '完整版（原始愿望）' }
  const lines = []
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

export function analyze(userInput, draft) {
  const violations = []
  if (!isFilledString(userInput)) {
    violations.push('[A_EMPTY_INPUT] user_input：必须有一句原话愿望')
  }
  if (!isPlainObject(draft)) {
    return { ok: false, violations: [...violations, '[A_BAD_DRAFT] draft：必须是对象'], result: null }
  }
  const intent = draft.intent
  if (!isPlainObject(intent)) {
    violations.push('[A_BAD_INTENT] intent：必须是对象')
  } else {
    if (!isFilledString(intent.goal)) violations.push('[A_NO_GOAL] intent.goal：必须写清要达成什么')
    if (!isFilledString(intent.audience)) violations.push('[A_NO_AUDIENCE] intent.audience：必须写清谁用')
    if (!isFilledString(intent.form)) violations.push('[A_NO_FORM] intent.form：必须写清交付形态')
  }
  violations.push(...validateQuestions(draft.questions).violations)
  violations.push(...validateFeasibility(draft.feasibility).violations)
  violations.push(...validateDowngrade(draft.downgrade).violations)
  const specCheck = validateMachineSpec(draft.spec_machine)
  violations.push(...specCheck.violations)

  const specMachine = draft.spec_machine
  if (specCheck.ok && validateDowngrade(draft.downgrade).ok) {
    const minimal = draft.downgrade.minimal
    const covers = Array.isArray(minimal.covers) ? minimal.covers.map(normalizeKey) : null
    const minimalScope = Array.isArray(minimal.scope_in) ? minimal.scope_in.map(normalizeKey) : []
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

  if (violations.length > 0) return { ok: false, violations, result: null }

  return {
    ok: true,
    violations: [],
    result: {
      intent: draft.intent,
      questions: draft.questions,
      feasibility: draft.feasibility,
      downgrade: draft.downgrade,
      spec_human: renderSpecHuman(specMachine),
      spec_machine: specMachine,
    },
  }
}

function readExecutionResult(executionResult) {
  const entries = []
  const errors = []
  let attempts = 0
  if (!isPlainObject(executionResult)) return { entries, errors, attempts }
  if (typeof executionResult.attempts === 'number' && Number.isFinite(executionResult.attempts)) {
    attempts = executionResult.attempts
  }
  const list = Array.isArray(executionResult.features)
    ? executionResult.features
    : Array.isArray(executionResult.checks)
      ? executionResult.checks
      : Array.isArray(executionResult.results)
        ? executionResult.results
        : []
  for (const item of list) {
    if (!isPlainObject(item)) continue
    const name = isFilledString(item.name) ? item.name : isFilledString(item.feature) ? item.feature : ''
    const rawStatus = typeof item.status === 'string' ? item.status.trim().toLowerCase() : ''
    entries.push({
      name,
      status: CHECK_STATUSES.includes(rawStatus) ? rawStatus : 'unknown',
      note: isFilledString(item.note) ? item.note : isFilledString(item.detail) ? item.detail : '',
    })
  }
  if (Array.isArray(executionResult.errors)) {
    for (const item of executionResult.errors) if (isFilledString(item)) errors.push(item)
  }
  return { entries, errors, attempts }
}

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
    } else if (found.status === 'passed') {
      passed.push(found)
    } else if (found.status === 'failed') {
      if (feature.priority === 'must') blocking.push(found)
      else warnings.push(found)
    } else {
      const item = { name: feature.name, status: 'unknown', note: found.note || '状态未知，无法判定是否达标' }
      if (feature.priority === 'must') blocking.push(item)
      else warnings.push(item)
    }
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
    const nextStep =
      attempts >= maxAttempts
        ? `已经重试 ${attempts} 次（预算 ${maxAttempts} 次），别再硬扛了：` +
          `把「${first.name}」从 must 降级移出，或把规格缩小到 minimal 档（${specMachine.non_goals[0] ? `当前明确不做：${specMachine.non_goals[0]}` : '按最小可跑版重开'}），重新排期。`
        : `只修「${first.name}」这一项：先复现它的失败，再对照它的验收标准改；` +
          `修完重跑验收（还能再试 ${maxAttempts - attempts} 次）。`
    return { ok: true, level: 'blocking', message_human: message, next_step: nextStep, violations: [], details }
  }

  const names = warnings.map((item) => item.name).join('、')
  const message = `主体过了，但${warnings.length} 项没达标或没法判定（${names}），另外还有 ${errors.length} 条错误记录。`
  const nextStep = errors.length > 0
    ? `先处理这 ${errors.length} 条错误：${errors[0]}；处理完再回来补 ${names}。`
    : `补齐 ${names} 的验收记录：缺记录也算没验证过，不能算过。`
  return { ok: true, level: 'warning', message_human: message, next_step: nextStep, violations: [], details }
}

export function checkDiagnosisShape(diagnosis) {
  return validateDiagnosis(diagnosis)
}

export function renderAnalysisHuman(result) {
  const parts = ['## 意图']
  parts.push(`目标：${result.intent.goal}`)
  parts.push(`使用者：${result.intent.audience}`)
  parts.push(`形态：${result.intent.form}`)
  parts.push('', '## 需要你拍板的（选择题）')
  for (const question of result.questions) {
    parts.push(`**${question.question}**${question.why ? `（${question.why}）` : ''}`)
    for (const option of question.options) {
      const mark = question.recommended === option.id ? ' ← 默认' : ''
      parts.push(`- ${option.label}${option.hint ? `（${option.hint}）` : ''}${mark}`)
    }
  }
  parts.push('', '## 可行性', renderFeasibilityHuman(result.feasibility), '', '## 降级台阶', renderDowngradeHuman(result.downgrade), '', '## 规格（人话版）', result.spec_human)
  return parts.join('\n')
}

export { PRIORITIES }
