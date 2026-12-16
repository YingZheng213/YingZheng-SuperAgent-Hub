/**
 * dsh-vibe-translator — DSH 工具层。
 *
 * 两个入口，对应用户给的两条硬性契约：
 *   vibe_analyze(user_input, draft) → { intent, questions, feasibility, downgrade, spec_human, spec_machine }
 *   vibe_diagnose(execution_result, spec_machine) → { level, message_human, next_step }
 *
 * 设计取舍：工具**不**替模型想，模型负责判断（意图、问题、可行性、降级）；
 * 工具负责机械约束——校验结构、拦住没写原因类别的「做不到」、拦住空口
 * 承诺、把人话版从机器版派生出来、给失败兜底一个能立刻执行的下一步。
 *
 * 参数 schema 用**标准 JSON Schema**（不是 dsh-tools 的 DSL）：注册到
 * tools.register 的裸定义直接把 parameters 交给 LLM function-calling，
 * 非标准关键字会让整个 function schema 被模型端拒绝。
 *
 * @module dsh-vibe-translator/tools
 */

import { analyze, diagnose, renderAnalysisHuman, DEFAULT_MAX_ATTEMPTS } from './core.js'
import {
  BOUNDARY_SCHEMA,
  CANNOT_ITEM_SCHEMA,
  DOWNGRADE_LEVEL_SCHEMA,
  FEATURE_SCHEMA,
  MACHINE_SPEC_SCHEMA,
  OPTION_SCHEMA,
  PRIORITIES,
  QUESTION_SCHEMA,
  REASON_CATEGORIES,
  SPEC_FORMS,
} from './schema.js'

/**
 * 构造一个「宽松对象」schema：形状固定但允许额外键。
 * @param {Record<string, unknown>} properties - 声明的属性。
 * @param {string[]} required - 必填属性名。
 * @returns {Record<string, unknown>} JSON Schema 节点。
 */
function looseObject(properties, required = []) {
  return {
    type: 'object',
    additionalProperties: true,
    properties,
    ...(required.length > 0 ? { required } : {}),
  }
}

/** 意图对象的参数 schema。 */
const INTENT_PARAMETERS = looseObject(
  {
    goal: { type: 'string', description: '一句话目标：要达成什么' },
    audience: { type: 'string', description: '谁会用这个东西' },
    form: { type: 'string', enum: SPEC_FORMS, description: '交付形态' },
  },
  ['goal', 'audience', 'form'],
)

/** 可行性对象的参数 schema。 */
const FEASIBILITY_PARAMETERS = looseObject(
  {
    verdict: {
      type: 'string',
      enum: ['feasible', 'feasible_with_tradeoffs', 'not_feasible_as_stated'],
      description: '总体结论',
    },
    can: { type: 'array', items: { type: 'string' }, description: '原样就能做的部分' },
    cannot: {
      type: 'array',
      items: CANNOT_ITEM_SCHEMA,
      description: '做不到的部分；每条必须写 reason_category（原因类别）和 reason',
    },
    needs: { type: 'array', items: { type: 'string' }, description: '开工前必须先补齐的条件' },
  },
  ['verdict', 'can', 'cannot', 'needs'],
)

/** 降级对象的参数 schema。 */
const DOWNGRADE_PARAMETERS = looseObject(
  {
    minimal: { ...DOWNGRADE_LEVEL_SCHEMA, description: '最小可跑版：今天就能动手' },
    mvp: { ...DOWNGRADE_LEVEL_SCHEMA, description: 'MVP：能拿给别人试' },
    full: { ...DOWNGRADE_LEVEL_SCHEMA, description: '完整版：原始愿望' },
  },
  ['minimal', 'mvp', 'full'],
)

/**
 * 组装 vibe_analyze 的参数 schema。
 * @returns {Record<string, unknown>} JSON Schema。
 */
function analyzeParameters() {
  return {
    type: 'object',
    additionalProperties: false,
    properties: {
      user_input: { type: 'string', description: '用户的原话愿望（用于对照意图是否跑偏）' },
      draft: {
        type: 'object',
        additionalProperties: true,
        description: '翻译草稿：意图 / 澄清选择题 / 可行性三栏 / 降级三档 / 机器规格',
        properties: {
          intent: INTENT_PARAMETERS,
          questions: {
            type: 'array',
            items: QUESTION_SCHEMA,
            description: '澄清问题清单；每题至少两个选项（必须是选择题，不许开放式提问）',
          },
          feasibility: FEASIBILITY_PARAMETERS,
          downgrade: DOWNGRADE_PARAMETERS,
          spec_machine: {
            ...MACHINE_SPEC_SCHEMA,
            description: '机器规格：固定字段集，人话版由工具从这份内容派生',
          },
        },
        required: ['intent', 'questions', 'feasibility', 'downgrade', 'spec_machine'],
      },
    },
    required: ['user_input', 'draft'],
  }
}

/**
 * 组装 vibe_diagnose 的参数 schema。
 * @returns {Record<string, unknown>} JSON Schema。
 */
function diagnoseParameters() {
  return {
    type: 'object',
    additionalProperties: false,
    properties: {
      execution_result: {
        type: 'object',
        additionalProperties: true,
        description:
          '执行结果。features/checks/results 数组里每项写 {name, status: passed|failed|unknown, note}；' +
          '另可写 errors（字符串数组）和 attempts（已尝试次数）',
      },
      spec_machine: {
        ...MACHINE_SPEC_SCHEMA,
        description: '本次执行对应的机器规格（验收标准在这里）',
      },
      max_attempts: {
        type: 'integer',
        description: `重试预算；超过这个次数就要求降级而不是继续硬扛（默认 ${DEFAULT_MAX_ATTEMPTS}）`,
      },
    },
    required: ['execution_result', 'spec_machine'],
  }
}

/**
 * 把工具结果渲染成模型可读文本。
 * @param {Record<string, any>} value - 工具返回值。
 * @returns {Array<{ type: 'text', text: string }>} 渲染块。
 */
function renderAnalyze(value) {
  if (value.ok === false) {
    const lines = ['❌ 翻译草稿没通过校验（按清单逐条修，别绕过去）：']
    for (const item of value.violations) lines.push(`- ${item}`)
    return [{ type: 'text', text: lines.join('\n') }]
  }
  return [
    { type: 'text', text: `✅ 翻译草稿通过校验。\n\n${value.summary ?? ''}` },
  ]
}

/**
 * 把诊断结果渲染成模型可读文本。
 * @param {Record<string, any>} value - 工具返回值。
 * @returns {Array<{ type: 'text', text: string }>} 渲染块。
 */
function renderDiagnose(value) {
  const icon = value.level === 'blocking' ? '🛑' : value.level === 'warning' ? '⚠️' : '✅'
  const lines = [`${icon} ${value.message_human}`, '', `下一步：${value.next_step}`]
  const blocking = value.details?.blocking
  const warnings = value.details?.warnings
  if (Array.isArray(blocking) && blocking.length > 0) {
    lines.push('')
    lines.push('卡住的功能：')
    for (const item of blocking) lines.push(`- ${item.name}${item.note ? `：${item.note}` : ''}`)
  }
  if (Array.isArray(warnings) && warnings.length > 0) {
    lines.push('')
    lines.push('没达标但没卡住的功能：')
    for (const item of warnings) lines.push(`- ${item.name}${item.note ? `：${item.note}` : ''}`)
  }
  return [{ type: 'text', text: lines.join('\n') }]
}

/**
 * 构造 vibe_analyze 工具定义。
 * @param {{ name?: string }} [options] - 可选：覆盖工具名。
 * @returns {object} ToolDefinition 形状的对象。
 */
export function vibeAnalyzeTool(options = {}) {
  return {
    name: options.name ?? 'vibe_analyze',
    description:
      '许愿式编程翻译官：校验并定稿一份「愿望 → 可执行规格」的翻译草稿。' +
      '输入是草稿（意图 / 澄清选择题 / 可行性三栏 / 降级三档 / 机器规格），' +
      '输出是校验结果 + 人话版规格 + 机器版规格。' +
      '硬约束（工具会拦，不通过就别往下走）：' +
      '澄清必须是选择题（每题≥2 个选项）；「做不到」的每条必须写明原因类别（' +
      REASON_CATEGORIES.join('/') +
      '）和具体原因；降级必须给到可执行的最小版本（minimal 档要有 scope_in 和 first_step）；' +
      'must 级功能必须落在 minimal 档范围内。人话版规格由工具从机器版派生，不许在文字里多承诺功能。',
    parameters: analyzeParameters(),
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          ok: { type: 'boolean', description: '是否通过全部校验' },
          violations: { type: 'array', items: { type: 'string' }, description: '逐条违规清单' },
          message_human: { type: 'string', description: '一句话结论' },
          summary: { type: 'string', description: '通过时给人看的完整翻译（Markdown）' },
          spec_human: { type: 'string', description: '人话版规格（由机器版派生）' },
          spec_machine: { type: 'object', additionalProperties: true, description: '机器版规格' },
          questions: { type: 'array', items: { type: 'object', additionalProperties: true }, description: '澄清选择题' },
          feasibility: { type: 'object', additionalProperties: true, description: '可行性三栏' },
          downgrade: { type: 'object', additionalProperties: true, description: '降级三档' },
        },
        required: ['ok', 'violations', 'message_human'],
      },
      render: (_args, value) => renderAnalyze(value),
    },
    async execute(args) {
      const userInput = typeof args.user_input === 'string' ? args.user_input : ''
      const draft = args.draft
      if (typeof draft !== 'object' || draft === null || Array.isArray(draft)) {
        return {
          ok: false,
          violations: ['[A_BAD_DRAFT] draft：必须是对象，至少包含 intent / questions / feasibility / downgrade / spec_machine'],
          message_human: '草稿格式不对，没法校验。',
        }
      }
      const result = analyze(userInput, draft)
      if (!result.ok) {
        return {
          ok: false,
          violations: result.violations,
          message_human: `草稿有 ${result.violations.length} 处不合规，按清单改完再提交。`,
        }
      }
      const value = result.result
      return {
        ok: true,
        violations: [],
        message_human: '翻译草稿通过校验，可以按降级方案的 minimal 档开工了。',
        summary: renderAnalysisHuman(value),
        spec_human: value.spec_human,
        spec_machine: value.spec_machine,
        questions: value.questions,
        feasibility: value.feasibility,
        downgrade: value.downgrade,
      }
    },
  }
}

/**
 * 构造 vibe_diagnose 工具定义。
 * @param {{ name?: string }} [options] - 可选：覆盖工具名。
 * @returns {object} ToolDefinition 形状的对象。
 */
export function vibeDiagnoseTool(options = {}) {
  return {
    name: options.name ?? 'vibe_diagnose',
    description:
      '许愿式编程翻译官：失败兜底诊断。把执行结果对照机器规格，' +
      '给出 warning / blocking 两级判断 + 一句人话 + 一个能立刻执行的下一步。' +
      '规则：must 级功能没通过或无法验证 → blocking；should/could 没通过 → warning；' +
      '缺验收记录也算没验证过；重试次数达到预算上限后不许再建议「再试一次」，必须要求降级。',
    parameters: diagnoseParameters(),
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          ok: { type: 'boolean', description: '诊断是否完成' },
          level: { type: 'string', enum: ['warning', 'blocking'], description: '严重级别' },
          message_human: { type: 'string', description: '一句人话说明现在卡在哪' },
          next_step: { type: 'string', description: '下一步具体做什么' },
          violations: { type: 'array', items: { type: 'string' }, description: '规格本身不合法时的违规清单' },
          details: { type: 'object', additionalProperties: true, description: '逐项验收明细' },
        },
        required: ['ok', 'level', 'message_human', 'next_step'],
      },
      render: (_args, value) => renderDiagnose(value),
    },
    async execute(args) {
      const specMachine = args.spec_machine
      if (typeof specMachine !== 'object' || specMachine === null || Array.isArray(specMachine)) {
        return {
          ok: false,
          level: 'blocking',
          message_human: '没拿到机器规格，没法判定验收。',
          next_step: '先把 vibe_analyze 通过的 spec_machine 传进来。',
          violations: ['[G_BAD_SPEC] spec_machine：必须是对象'],
          details: {},
        }
      }
      const options = {}
      if (typeof args.max_attempts === 'number' && Number.isFinite(args.max_attempts)) {
        options.maxAttempts = args.max_attempts
      }
      const result = diagnose(args.execution_result, specMachine, options)
      return {
        ok: result.ok,
        level: result.level,
        message_human: result.message_human,
        next_step: result.next_step,
        violations: result.violations,
        details: result.details,
      }
    },
  }
}

/** 供测试与文档引用：可用的优先级枚举。 */
export const SUPPORTED_PRIORITIES = PRIORITIES

/** 供测试与文档引用：可用的形态枚举。 */
export const SUPPORTED_FORMS = SPEC_FORMS

/** 供测试与文档引用：可用的功能项 schema。 */
export const FEATURE = FEATURE_SCHEMA

/** 供测试与文档引用：可用的边界项 schema。 */
export const BOUNDARY = BOUNDARY_SCHEMA

/** 供测试与文档引用：可用的选项 schema。 */
export const OPTION = OPTION_SCHEMA
