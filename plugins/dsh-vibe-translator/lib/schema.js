/**
 * dsh-vibe-translator — 契约层。
 *
 * 这里定义「许愿式编程」翻译官唯一承认的两种结构：
 *   1. machine_spec —— 机器可执行的规格（固定 schema，字段不可增删）；
 *   2. 诊断三件套   —— level / message_human / next_step。
 *
 * 同时实现六条硬性约束的机械校验（模型写错时由工具拦下，而不是靠自觉）：
 *   C1 澄清必须是选择题            → validateQuestions()
 *   C2 cannot 必须写明原因类别      → validateFeasibility()
 *   C3 降级必须给可执行最小版本      → validateDowngrade()
 *   C4 诊断必须落到下一步           → validateDiagnosis()
 *   C5 不得承诺 Spec 之外的交付物    → 结构保证（spec_human 由 spec_machine 派生）
 *   C6 demo 可跑                    → scripts/demo.js
 *
 * 本文件零依赖、纯函数，可在 Node 里独立运行（node index.js --demo）。
 * @module dsh-vibe-translator/schema
 */

/** 交付形态枚举。 */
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

/** 功能优先级枚举（MoSCoW 精简版）。 */
export const PRIORITIES = ['must', 'should', 'could']

/**
 * 「不可行」的原因类别。写不出来的愿望不许只写「做不到」，
 * 必须归到下面某一类，否则 C2 约束校验会拦下。
 */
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

/** 可行性结论枚举。 */
export const VERDICTS = ['feasible', 'feasible_with_tradeoffs', 'not_feasible_as_stated']

/** 工作量档位枚举。 */
export const EFFORTS = ['hours', 'days', 'weeks']

/** 诊断等级枚举。 */
export const DIAGNOSIS_LEVELS = ['warning', 'blocking']

/* ------------------------------------------------------------------ *
 *  JSON Schema 常量
 *  同时用作：工具 output.schema / 工具参数 schema / 内部校验的结构说明。
 *  DSH 工具 output.schema 只支持这个子集：
 *  type / oneOf / properties / required / additionalProperties / items / enum / const
 *  + 注解 type/title/description/default/examples。
 * ------------------------------------------------------------------ */

/** 单个功能项 schema。 */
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

/** 边界情况 schema（正常路径之外的输入，系统必须仍然有确定行为）。 */
export const BOUNDARY_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    case: { type: 'string', description: '边界情况，如「一条数据都没有」' },
    expected: { type: 'string', description: '此时系统应该表现成什么样' },
  },
  required: ['case', 'expected'],
}

/** 选择题选项 schema。 */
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

/** 选择题 schema（C1：澄清只允许是选择题）。 */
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

/** 「做不到」的条目 schema（C2：必须带原因类别）。 */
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

/** 可行性三栏 schema：can / cannot / needs。 */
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

/** 降级档位 schema（C3：minimal 必须可执行）。 */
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

/** 降级方案 schema：三档台阶。 */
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

/** 机器规格 schema（固定字段集，模型不得增删字段名）。 */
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

/* ------------------------------------------------------------------ *
 *  内部校验工具
 * ------------------------------------------------------------------ */

/** 统一的违规描述格式：`[CODE] 位置：说明`。 */
function violation(code, where, message) {
  return `[${code}] ${where}：${message}`
}

/**
 * 判断一个值是不是「非空的字符串」。
 * @param {unknown} value - 候选值。
 * @returns {boolean} 是否为非空字符串。
 */
function isFilledString(value) {
  return typeof value === 'string' && value.trim() !== ''
}

/**
 * 判断一个值是不是「非空字符串数组」。
 * @param {unknown} value - 候选值。
 * @returns {boolean} 是否为非空数组且每项都是非空字符串。
 */
function isFilledStringArray(value) {
  return Array.isArray(value) && value.length > 0 && value.every((item) => isFilledString(item))
}

/**
 * 校验 machine_spec。
 * @param {unknown} spec - 候选规格。
 * @returns {{ ok: boolean, violations: string[] }} 校验结果。
 */
export function validateMachineSpec(spec) {
  const violations = []
  if (typeof spec !== 'object' || spec === null || Array.isArray(spec)) {
    return { ok: false, violations: [violation('S_TYPE', 'spec_machine', '必须是对象')] }
  }
  const record = /** @type {Record<string, unknown>} */ (spec)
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
      if (typeof feature !== 'object' || feature === null || Array.isArray(feature)) {
        violations.push(violation('S_BAD_FEATURE', where, '必须是对象'))
        return
      }
      const item = /** @type {Record<string, unknown>} */ (feature)
      if (!isFilledString(item.name)) violations.push(violation('S_EMPTY', `${where}.name`, '功能名不能为空'))
      if (typeof item.priority !== 'string' || !PRIORITIES.includes(item.priority)) {
        violations.push(violation('S_BAD_PRIORITY', `${where}.priority`, `必须是 ${PRIORITIES.join(' / ')} 之一`))
      }
      if (!isFilledString(item.acceptance)) violations.push(violation('S_NO_ACCEPTANCE', `${where}.acceptance`, '必须有可验收的标准'))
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
      if (typeof boundary !== 'object' || boundary === null || Array.isArray(boundary)) {
        violations.push(violation('S_BAD_BOUNDARY', where, '必须是对象'))
        return
      }
      const item = /** @type {Record<string, unknown>} */ (boundary)
      if (!isFilledString(item.case)) violations.push(violation('S_EMPTY', `${where}.case`, '边界情况描述不能为空'))
      if (!isFilledString(item.expected)) violations.push(violation('S_EMPTY', `${where}.expected`, '预期行为不能为空'))
    })
  }
  return { ok: violations.length === 0, violations }
}

/**
 * 校验澄清问题（C1：必须是选择题）。
 * @param {unknown} questions - 候选问题列表。
 * @returns {{ ok: boolean, violations: string[] }} 校验结果。
 */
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
    if (typeof question !== 'object' || question === null || Array.isArray(question)) {
      violations.push(violation('Q_TYPE', where, '必须是对象'))
      return
    }
    const item = /** @type {Record<string, unknown>} */ (question)
    if (!isFilledString(item.question)) violations.push(violation('Q_EMPTY', `${where}.question`, '问题正文不能为空'))
    if (!Array.isArray(item.options) || item.options.length < 2) {
      violations.push(violation('Q_NOT_CHOICE', where, '澄清必须给至少两个选项，不能是开放式提问'))
      return
    }
    const ids = new Set()
    item.options.forEach((option, optionIndex) => {
      const optionWhere = `${where}.options[${optionIndex}]`
      if (typeof option !== 'object' || option === null || Array.isArray(option)) {
        violations.push(violation('Q_BAD_OPTION', optionWhere, '必须是对象'))
        return
      }
      const entry = /** @type {Record<string, unknown>} */ (option)
      if (!isFilledString(entry.label)) violations.push(violation('Q_EMPTY', `${optionWhere}.label`, '选项文案不能为空'))
      if (!isFilledString(entry.id)) {
        violations.push(violation('Q_EMPTY', `${optionWhere}.id`, '选项要有 id，答案靠它回填'))
      } else if (ids.has(entry.id)) {
        violations.push(violation('Q_DUP_ID', `${optionWhere}.id`, '同一题内选项 id 不能重复'))
      } else {
        ids.add(entry.id)
      }
    })
    if (isFilledString(item.recommended) && !ids.has(item.recommended)) {
      violations.push(violation('Q_BAD_RECOMMEND', `${where}.recommended`, '推荐项必须是本题的某个 option id'))
    }
  })
  return { ok: violations.length === 0, violations }
}

/**
 * 校验可行性三栏（C2：cannot 必须写明原因类别）。
 * @param {unknown} feasibility - 候选可行性对象。
 * @returns {{ ok: boolean, violations: string[] }} 校验结果。
 */
export function validateFeasibility(feasibility) {
  const violations = []
  if (typeof feasibility !== 'object' || feasibility === null || Array.isArray(feasibility)) {
    return { ok: false, violations: [violation('F_TYPE', 'feasibility', '必须是对象')] }
  }
  const record = /** @type {Record<string, unknown>} */ (feasibility)
  if (typeof record.verdict !== 'string' || !VERDICTS.includes(record.verdict)) {
    violations.push(violation('F_BAD_VERDICT', 'feasibility.verdict', `必须是 ${VERDICTS.join(' / ')} 之一`))
  }
  for (const key of ['can', 'needs']) {
    if (!Array.isArray(record[key])) violations.push(violation('F_BAD_LIST', `feasibility.${key}`, '必须是数组'))
  }
  if (!Array.isArray(record.cannot)) {
    violations.push(violation('F_BAD_LIST', 'feasibility.cannot', '必须是数组'))
    return { ok: false, violations }
  }
  record.cannot.forEach((entry, index) => {
    const where = `feasibility.cannot[${index}]`
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
      violations.push(violation('F_BAD_ITEM', where, '必须是对象'))
      return
    }
    const item = /** @type {Record<string, unknown>} */ (entry)
    if (!isFilledString(item.item)) violations.push(violation('F_EMPTY', `${where}.item`, '必须写清「做不到哪部分」'))
    if (typeof item.reason_category !== 'string' || !REASON_CATEGORIES.includes(item.reason_category)) {
      violations.push(violation('C_NO_CATEGORY', `${where}.reason_category`, `必须写明原因类别（${REASON_CATEGORIES.join(' / ')}）`))
    }
    if (!isFilledString(item.reason)) violations.push(violation('C_NO_REASON', `${where}.reason`, '必须写清为什么做不到'))
  })
  return { ok: violations.length === 0, violations }
}

/**
 * 校验降级方案（C3：必须给可执行的最小版本）。
 * @param {unknown} downgrade - 候选降级方案。
 * @returns {{ ok: boolean, violations: string[] }} 校验结果。
 */
export function validateDowngrade(downgrade) {
  const violations = []
  if (typeof downgrade !== 'object' || downgrade === null || Array.isArray(downgrade)) {
    return { ok: false, violations: [violation('D_TYPE', 'downgrade', '必须是对象')] }
  }
  const record = /** @type {Record<string, unknown>} */ (downgrade)
  for (const level of ['minimal', 'mvp', 'full']) {
    const value = record[level]
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      violations.push(violation('D_MISSING_LEVEL', `downgrade.${level}`, '缺少这一档'))
      continue
    }
    const item = /** @type {Record<string, unknown>} */ (value)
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
  const minimal = record.minimal
  if (typeof minimal === 'object' && minimal !== null && !Array.isArray(minimal)) {
    const item = /** @type {Record<string, unknown>} */ (minimal)
    const scopeIn = Array.isArray(item.scope_in) ? item.scope_in : []
    const scopeOut = Array.isArray(item.scope_out) ? item.scope_out : []
    if (scopeIn.length === 0) {
      violations.push(violation('D_NOT_EXECUTABLE', 'downgrade.minimal', '最小版本必须真的能开工：至少一条 scope_in'))
    }
    if (scopeOut.length === 0) {
      violations.push(violation('D_NO_BOUNDARY', 'downgrade.minimal', '最小版本也要写清不做什么，否则它会无限膨胀'))
    }
    if (!Array.isArray(item.covers) || item.covers.length === 0) {
      violations.push(
        violation('D_NO_COVERS', 'downgrade.minimal.covers', '最小版本必须列明覆盖了哪些功能（写 spec_machine.features[].name 的原文），否则没法核对范围是否对齐'),
      )
    }
  }
  return { ok: violations.length === 0, violations }
}

/**
 * 校验诊断结果（C4：必须落到下一步）。
 * @param {unknown} diagnosis - 候选诊断对象。
 * @returns {{ ok: boolean, violations: string[] }} 校验结果。
 */
export function validateDiagnosis(diagnosis) {
  const violations = []
  if (typeof diagnosis !== 'object' || diagnosis === null || Array.isArray(diagnosis)) {
    return { ok: false, violations: [violation('G_TYPE', 'diagnosis', '必须是对象')] }
  }
  const record = /** @type {Record<string, unknown>} */ (diagnosis)
  if (typeof record.level !== 'string' || !DIAGNOSIS_LEVELS.includes(record.level)) {
    violations.push(violation('G_BAD_LEVEL', 'diagnosis.level', `必须是 ${DIAGNOSIS_LEVELS.join(' / ')} 之一`))
  }
  if (!isFilledString(record.message_human)) violations.push(violation('G_NO_MESSAGE', 'diagnosis.message_human', '必须有一句人话解释'))
  if (!isFilledString(record.next_step)) violations.push(violation('G_NO_NEXT_STEP', 'diagnosis.next_step', '必须给出下一步动作'))
  return { ok: violations.length === 0, violations }
}
