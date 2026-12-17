export const SPEC_FORMS = [
  'web-app',
  'mobile-app',
  'desktop-app',
  'cli',
  'api-service',
  'bot',
  'script',
  'data-pipeline',
  'library',
  'other',
]

export const PRIORITIES = ['must', 'should', 'could']

export const REASON_CATEGORIES = [
  '技术不可行',
  '规模超限',
  '成本不可承受',
  '时间不足',
  '依赖缺失',
  '合规风险',
  '资源不足',
  '目标冲突',
]

export const VERDICTS = ['feasible', 'feasible_with_tradeoffs', 'not_feasible_as_stated']

export const EFFORTS = ['hours', 'days', 'weeks']

export const DIAGNOSIS_LEVELS = ['warning', 'blocking']

export const FEATURE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    name: { type: 'string', description: '功能名，动词开头，具体可验收' },
    priority: { type: 'string', enum: PRIORITIES, description: 'must=必须有 / should=应该有 / could=有余力再说' },
    acceptance: { type: 'string', description: '验收标准：做到什么程度算这个功能完成' },
  },
  required: ['name', 'priority', 'acceptance'],
}

export const BOUNDARY_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    case: { type: 'string', description: '边界情况，如「一条数据都没有」' },
    expected: { type: 'string', description: '此时系统应该表现成什么样' },
  },
  required: ['case', 'expected'],
}

export const OPTION_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    id: { type: 'string', description: '选项标识，答案用它回填' },
    label: { type: 'string', description: '选项文案，给人看的' },
    hint: { type: 'string', description: '选它意味着什么（成本/代价）' },
  },
  required: ['id', 'label'],
}

export const QUESTION_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    id: { type: 'string', description: '问题标识' },
    question: { type: 'string', description: '问题正文' },
    options: { type: 'array', items: OPTION_SCHEMA, description: '候选答案，至少两个' },
    allow_multiple: { type: 'boolean', description: '是否允许多选' },
    recommended: { type: 'string', description: '默认推荐哪个 option id（不替用户做决定）' },
    why: { type: 'string', description: '为什么要问这题（问不清楚会导致什么返工）' },
  },
  required: ['id', 'question', 'options'],
}

export const CANNOT_ITEM_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    item: { type: 'string', description: '做不到的那部分，原话描述' },
    reason_category: { type: 'string', enum: REASON_CATEGORIES, description: '不可行原因类别' },
    reason: { type: 'string', description: '为什么做不到（具体到约束）' },
    salvage: { type: 'string', description: '用什么替代方案兜住这个需求' },
  },
  required: ['item', 'reason_category', 'reason'],
}

export const FEASIBILITY_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    verdict: { type: 'string', enum: VERDICTS, description: '总体结论' },
    can: { type: 'array', items: { type: 'string' }, description: '原样就能做的部分' },
    cannot: { type: 'array', items: CANNOT_ITEM_SCHEMA, description: '做不到的部分（必须写原因类别）' },
    needs: { type: 'array', items: { type: 'string' }, description: '做之前必须先补齐的条件' },
  },
  required: ['verdict', 'can', 'cannot', 'needs'],
}

export const DOWNGRADE_LEVEL_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    level: { type: 'string', enum: ['minimal', 'mvp', 'full'], description: 'minimal=今天就能跑 / mvp=能给别人试 / full=原始愿望' },
    deliverable: { type: 'string', description: '这一档交出来是什么' },
    scope_in: { type: 'array', items: { type: 'string' }, description: '这一档包含什么' },
    scope_out: { type: 'array', items: { type: 'string' }, description: '这一档明确不含什么' },
    first_step: { type: 'string', description: '拿到这个版本的第一步动作' },
    effort: { type: 'string', enum: EFFORTS, description: '工作量档位' },
    requires: { type: 'array', items: { type: 'string' }, description: '开工前必须先有的东西' },
    tradeoffs: { type: 'array', items: { type: 'string' }, description: '这一档牺牲了什么' },
    covers: {
      type: 'array',
      items: { type: 'string' },
      description: '这一档明确覆盖哪些功能（写 spec_machine.features[].name 的原文）；minimal 档必填',
    },
  },
  required: ['level', 'deliverable', 'scope_in', 'scope_out', 'first_step', 'effort'],
}

export const DOWNGRADE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    minimal: DOWNGRADE_LEVEL_SCHEMA,
    mvp: DOWNGRADE_LEVEL_SCHEMA,
    full: DOWNGRADE_LEVEL_SCHEMA,
  },
  required: ['minimal', 'mvp', 'full'],
}

export const MACHINE_SPEC_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    goal: { type: 'string', description: '一句话目标' },
    audience: { type: 'string', description: '谁用' },
    form: { type: 'string', enum: SPEC_FORMS, description: '交付形态' },
    features: { type: 'array', items: FEATURE_SCHEMA, description: '功能清单' },
    constraints: { type: 'array', items: { type: 'string' }, description: '硬约束（预算/期限/合规/平台…）' },
    boundaries: { type: 'array', items: BOUNDARY_SCHEMA, description: '边界情况与预期行为' },
    defaults_applied: { type: 'array', items: { type: 'string' }, description: '翻译官替用户做的默认决定' },
    non_goals: { type: 'array', items: { type: 'string' }, description: '明确不做的事' },
  },
  required: ['goal', 'audience', 'form', 'features', 'constraints', 'boundaries', 'defaults_applied', 'non_goals'],
}

function violation(code, where, message) {
  return `[${code}] ${where}：${message}`
}

function isFilledString(value) {
  return typeof value === 'string' && value.trim() !== ''
}

function isFilledStringArray(value) {
  return Array.isArray(value) && value.length > 0 && value.every(isFilledString)
}

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function validateMachineSpec(spec) {
  const violations = []
  if (!isPlainObject(spec)) {
    return { ok: false, violations: [violation('S_TYPE', 'spec_machine', '必须是对象')] }
  }
  const record = spec
  for (const key of Object.keys(MACHINE_SPEC_SCHEMA.properties)) {
    if (!Object.hasOwn(record, key)) violations.push(violation('S_MISSING_FIELD', `spec_machine.${key}`, '字段缺失'))
  }
  for (const key of Object.keys(record)) {
    if (!Object.hasOwn(MACHINE_SPEC_SCHEMA.properties, key)) {
      violations.push(violation('S_UNKNOWN_FIELD', `spec_machine.${key}`, 'schema 不允许的额外字段（承诺 Spec 之外的东西最容易从这里溜进来）'))
    }
  }
  if (!isFilledString(record.goal)) violations.push(violation('S_EMPTY', 'spec_machine.goal', '必须是一句非空目标'))
  if (!isFilledString(record.audience)) violations.push(violation('S_EMPTY', 'spec_machine.audience', '必须写清使用者'))
  if (typeof record.form !== 'string' || !SPEC_FORMS.includes(record.form)) {
    violations.push(violation('S_BAD_FORM', 'spec_machine.form', `必须是 ${SPEC_FORMS.join(' / ')} 之一`))
  }
  if (!Array.isArray(record.features) || record.features.length === 0) {
    violations.push(violation('S_NO_FEATURES', 'spec_machine.features', '至少要有一个功能项'))
  } else {
    record.features.forEach((feature, index) => {
      const where = `spec_machine.features[${index}]`
      if (!isPlainObject(feature)) {
        violations.push(violation('S_BAD_FEATURE', where, '必须是对象'))
        return
      }
      if (!isFilledString(feature.name)) violations.push(violation('S_EMPTY', `${where}.name`, '功能名不能为空'))
      if (typeof feature.priority !== 'string' || !PRIORITIES.includes(feature.priority)) {
        violations.push(violation('S_BAD_PRIORITY', `${where}.priority`, `必须是 ${PRIORITIES.join(' / ')} 之一`))
      }
      if (!isFilledString(feature.acceptance)) violations.push(violation('S_NO_ACCEPTANCE', `${where}.acceptance`, '必须有可验收的标准'))
    })
  }
  for (const key of ['constraints', 'defaults_applied', 'non_goals']) {
    if (!Array.isArray(record[key])) violations.push(violation('S_BAD_LIST', `spec_machine.${key}`, '必须是数组'))
  }
  if (!Array.isArray(record.boundaries) || record.boundaries.length === 0) {
    violations.push(violation('S_NO_BOUNDARIES', 'spec_machine.boundaries', '至少要写一条边界情况，否则验收时无从判定'))
  } else {
    record.boundaries.forEach((boundary, index) => {
      const where = `spec_machine.boundaries[${index}]`
      if (!isPlainObject(boundary)) {
        violations.push(violation('S_BAD_BOUNDARY', where, '必须是对象'))
        return
      }
      if (!isFilledString(boundary.case)) violations.push(violation('S_EMPTY', `${where}.case`, '边界情况描述不能为空'))
      if (!isFilledString(boundary.expected)) violations.push(violation('S_EMPTY', `${where}.expected`, '预期行为不能为空'))
    })
  }
  return { ok: violations.length === 0, violations }
}

export function validateQuestions(questions) {
  const violations = []
  if (!Array.isArray(questions)) {
    return { ok: false, violations: [violation('Q_TYPE', 'questions', '必须是数组')] }
  }
  if (questions.length === 0) {
    violations.push(violation('Q_EMPTY', 'questions', '至少要有一道澄清问题'))
    return { ok: false, violations }
  }
  questions.forEach((question, index) => {
    const where = `questions[${index}]`
    if (!isPlainObject(question)) {
      violations.push(violation('Q_TYPE', where, '必须是对象'))
      return
    }
    if (!isFilledString(question.question)) violations.push(violation('Q_EMPTY', `${where}.question`, '问题正文不能为空'))
    if (!Array.isArray(question.options) || question.options.length < 2) {
      violations.push(violation('Q_NOT_CHOICE', where, '澄清必须给至少两个选项，不能是开放式提问'))
      return
    }
    const ids = new Set()
    question.options.forEach((option, optionIndex) => {
      const optionWhere = `${where}.options[${optionIndex}]`
      if (!isPlainObject(option)) {
        violations.push(violation('Q_BAD_OPTION', optionWhere, '必须是对象'))
        return
      }
      if (!isFilledString(option.label)) violations.push(violation('Q_EMPTY', `${optionWhere}.label`, '选项文案不能为空'))
      if (!isFilledString(option.id)) {
        violations.push(violation('Q_EMPTY', `${optionWhere}.id`, '选项要有 id，答案靠它回填'))
      } else if (ids.has(option.id)) {
        violations.push(violation('Q_DUP_ID', `${optionWhere}.id`, '同一题内选项 id 不能重复'))
      } else {
        ids.add(option.id)
      }
    })
    if (isFilledString(question.recommended) && !ids.has(question.recommended)) {
      violations.push(violation('Q_BAD_RECOMMEND', `${where}.recommended`, '推荐项必须是本题的某个 option id'))
    }
  })
  return { ok: violations.length === 0, violations }
}

export function validateFeasibility(feasibility) {
  const violations = []
  if (!isPlainObject(feasibility)) {
    return { ok: false, violations: [violation('F_TYPE', 'feasibility', '必须是对象')] }
  }
  if (typeof feasibility.verdict !== 'string' || !VERDICTS.includes(feasibility.verdict)) {
    violations.push(violation('F_BAD_VERDICT', 'feasibility.verdict', `必须是 ${VERDICTS.join(' / ')} 之一`))
  }
  for (const key of ['can', 'needs']) {
    if (!Array.isArray(feasibility[key])) violations.push(violation('F_BAD_LIST', `feasibility.${key}`, '必须是数组'))
  }
  if (!Array.isArray(feasibility.cannot)) {
    violations.push(violation('F_BAD_LIST', 'feasibility.cannot', '必须是数组'))
    return { ok: false, violations }
  }
  feasibility.cannot.forEach((entry, index) => {
    const where = `feasibility.cannot[${index}]`
    if (!isPlainObject(entry)) {
      violations.push(violation('F_BAD_ITEM', where, '必须是对象'))
      return
    }
    if (!isFilledString(entry.item)) violations.push(violation('F_EMPTY', `${where}.item`, '必须写清「做不到哪部分」'))
    if (typeof entry.reason_category !== 'string' || !REASON_CATEGORIES.includes(entry.reason_category)) {
      violations.push(violation('C_NO_CATEGORY', `${where}.reason_category`, `必须写明原因类别（${REASON_CATEGORIES.join(' / ')}）`))
    }
    if (!isFilledString(entry.reason)) violations.push(violation('C_NO_REASON', `${where}.reason`, '必须写清为什么做不到'))
  })
  return { ok: violations.length === 0, violations }
}

export function validateDowngrade(downgrade) {
  const violations = []
  if (!isPlainObject(downgrade)) {
    return { ok: false, violations: [violation('D_TYPE', 'downgrade', '必须是对象')] }
  }
  for (const level of ['minimal', 'mvp', 'full']) {
    const item = downgrade[level]
    if (!isPlainObject(item)) {
      violations.push(violation('D_MISSING_LEVEL', `downgrade.${level}`, '缺少这一档'))
      continue
    }
    if (!isFilledString(item.deliverable)) violations.push(violation('D_EMPTY', `downgrade.${level}.deliverable`, '这一档交什么必须写清'))
    if (!isFilledString(item.first_step)) violations.push(violation('D_EMPTY', `downgrade.${level}.first_step`, '必须给出第一步动作'))
    if (typeof item.effort !== 'string' || !EFFORTS.includes(item.effort)) {
      violations.push(violation('D_BAD_EFFORT', `downgrade.${level}.effort`, `必须是 ${EFFORTS.join(' / ')} 之一`))
    }
    if (!Array.isArray(item.scope_in) || item.scope_in.length === 0) {
      violations.push(violation('D_EMPTY', `downgrade.${level}.scope_in`, '至少写一条包含范围'))
    }
    if (!Array.isArray(item.scope_out)) {
      violations.push(violation('D_BAD_LIST', `downgrade.${level}.scope_out`, '必须是数组'))
    }
  }
  const minimal = downgrade.minimal
  if (isPlainObject(minimal)) {
    if (!Array.isArray(minimal.scope_in) || minimal.scope_in.length === 0) {
      violations.push(violation('D_NOT_EXECUTABLE', 'downgrade.minimal', '最小版本必须真的能开工：至少一条 scope_in'))
    }
    if (!Array.isArray(minimal.scope_out) || minimal.scope_out.length === 0) {
      violations.push(violation('D_NO_BOUNDARY', 'downgrade.minimal', '最小版本也要写清不做什么，否则它会无限膨胀'))
    }
    if (!isFilledStringArray(minimal.covers)) {
      violations.push(
        violation('D_NO_COVERS', 'downgrade.minimal.covers', '最小版本必须列明覆盖了哪些功能（写 spec_machine.features[].name 的原文），否则没法核对范围是否对齐'),
      )
    }
  }
  return { ok: violations.length === 0, violations }
}

export function validateDiagnosis(diagnosis) {
  const violations = []
  if (!isPlainObject(diagnosis)) {
    return { ok: false, violations: [violation('G_TYPE', 'diagnosis', '必须是对象')] }
  }
  if (typeof diagnosis.level !== 'string' || !DIAGNOSIS_LEVELS.includes(diagnosis.level)) {
    violations.push(violation('G_BAD_LEVEL', 'diagnosis.level', `必须是 ${DIAGNOSIS_LEVELS.join(' / ')} 之一`))
  }
  if (!isFilledString(diagnosis.message_human)) violations.push(violation('G_NO_MESSAGE', 'diagnosis.message_human', '必须有一句人话解释'))
  if (!isFilledString(diagnosis.next_step)) violations.push(violation('G_NO_NEXT_STEP', 'diagnosis.next_step', '必须给出下一步动作'))
  return { ok: violations.length === 0, violations }
}
