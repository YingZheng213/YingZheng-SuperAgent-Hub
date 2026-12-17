/**
 * dsh-vibe-translator — 契约测试。
 *
 * 覆盖五条硬约束（C1–C5）与人话版/机器版的一致性、诊断的两级判定。
 * 运行：node --test tests/
 */

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { analyze, diagnose, renderSpecHuman } from '../lib/core.js'
import { validateMachineSpec, validateQuestions, validateFeasibility, validateDowngrade } from '../lib/schema.js'
import { vibeAnalyzeTool, vibeDiagnoseTool } from '../lib/tools.js'

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const readExample = (name) => JSON.parse(readFileSync(join(here, '..', 'examples', name), 'utf8'))

/**
 * 造一份合法的草稿骨架。
 * @param {Record<string, any>} [patch] - 覆盖字段。
 * @returns {Record<string, any>} 草稿。
 */
function goodDraft(patch = {}) {
  const base = {
    intent: { goal: '让新人 5 分钟内查到上次的故障处理过程', audience: '新入职工程师', form: 'web-app' },
    questions: [
      {
        id: 'q1',
        question: '数据放哪？',
        options: [
          { id: 'a', label: '已有 Wiki', hint: '需要 API 权限' },
          { id: 'b', label: '自建库', hint: '零依赖' },
        ],
        recommended: 'a',
        why: '不定下来会返工',
      },
    ],
    feasibility: {
      verdict: 'feasible',
      can: ['检索历史故障'],
      cannot: [],
      needs: ['Wiki 读取权限'],
    },
    downgrade: {
      minimal: {
        level: 'minimal',
        deliverable: '一个命令行查询脚本',
        scope_in: ['检索历史故障'],
        scope_out: ['Web 界面'],
        covers: ['历史故障检索'],
        first_step: '先手写 10 条样本数据',
        effort: 'hours',
      },
      mvp: {
        level: 'mvp',
        deliverable: '一个 Web 应用',
        scope_in: ['检索历史故障'],
        scope_out: [],
        covers: ['历史故障检索'],
        first_step: '包成 HTTP 接口',
        effort: 'days',
      },
      full: {
        level: 'full',
        deliverable: '完整版',
        scope_in: ['检索历史故障'],
        scope_out: [],
        covers: ['历史故障检索'],
        first_step: '评估全量数据',
        effort: 'weeks',
      },
    },
    spec_machine: {
      goal: '让新人 5 分钟内查到上次的故障处理过程',
      audience: '新入职工程师',
      form: 'web-app',
      features: [{ name: '历史故障检索', priority: 'must', acceptance: '10 条样本 3 秒内命中' }],
      constraints: ['数据不出内网'],
      boundaries: [{ case: '库里一条都没有', expected: '提示空状态并给录入入口' }],
      defaults_applied: ['默认只读，不提供编辑'],
      non_goals: ['不做工单系统'],
    },
  }
  const merged = { ...base, ...patch }
  return merged
}

test('合法草稿通过校验并同时产出人话版与机器版', () => {
  const result = analyze('我想做一个查历史故障的工具', goodDraft())
  assert.equal(result.ok, true)
  assert.deepEqual(result.violations, [])
  assert.equal(typeof result.result.spec_human, 'string')
  assert.equal(result.result.spec_machine.features[0].name, '历史故障检索')
})

test('C1：澄清必须是选择题（少于两个选项被拦）', () => {
  const draft = goodDraft({
    questions: [{ id: 'q1', question: '你想怎么做？', options: [{ id: 'a', label: '随便' }] }],
  })
  const result = analyze('愿望', draft)
  assert.equal(result.ok, false)
  assert.ok(result.violations.some((v) => v.includes('Q_NOT_CHOICE')))
})

test('C2：做不到的每条必须写原因类别和具体原因', () => {
  const draft = goodDraft({
    feasibility: {
      verdict: 'feasible_with_tradeoffs',
      can: [],
      cannot: [{ item: '自动同步', reason: '不太好做' }],
      needs: [],
    },
  })
  const result = analyze('愿望', draft)
  assert.equal(result.ok, false)
  assert.ok(result.violations.some((v) => v.includes('C_NO_CATEGORY')))

  const emptyReason = goodDraft({
    feasibility: {
      verdict: 'feasible_with_tradeoffs',
      can: [],
      cannot: [{ item: '自动同步', reason_category: '依赖缺失', reason: '' }],
      needs: [],
    },
  })
  const second = analyze('愿望', emptyReason)
  assert.equal(second.ok, false)
  assert.ok(second.violations.some((v) => v.includes('C_NO_REASON')))
})

test('C3：minimal 档必须写清不做什么、覆盖了哪些功能、有第一步', () => {
  const base = goodDraft()
  base.downgrade.minimal.scope_out = []
  base.downgrade.minimal.covers = []
  base.downgrade.minimal.first_step = ''
  const result = analyze('愿望', base)
  assert.equal(result.ok, false)
  assert.ok(result.violations.some((v) => v.includes('D_NO_BOUNDARY')))
  assert.ok(result.violations.some((v) => v.includes('D_NO_COVERS')))
  assert.ok(result.violations.some((v) => v.includes('D_EMPTY')))
})

test('交叉一致性：must 级功能必须落在 minimal 覆盖范围内', () => {
  const base = goodDraft()
  base.downgrade.minimal.covers = ['别的功能']
  const result = analyze('愿望', base)
  assert.equal(result.ok, false)
  assert.ok(result.violations.some((v) => v.includes('X_MUST_NOT_COVERED')))
})

test('C5：人话版完全由机器版派生，不会多承诺功能', () => {
  const base = goodDraft()
  const result = analyze('愿望', base)
  const human = result.result.spec_human
  assert.ok(human.includes('历史故障检索'))
  assert.ok(human.includes('10 条样本 3 秒内命中'))
  // 人话版里的功能条目数量必须等于机器版 must+should+could 的数量
  const featureLines = human.split('\n').filter((line) => line.startsWith('- **'))
  assert.equal(featureLines.length, base.spec_machine.features.length)
})

test('机器规格拒绝多余字段（防止承诺 Spec 之外的东西）', () => {
  const spec = { ...goodDraft().spec_machine, extra_promise: '顺手加个 AI 助手' }
  const result = validateMachineSpec(spec)
  assert.equal(result.ok, false)
  assert.ok(result.violations.some((v) => v.includes('S_UNKNOWN_FIELD')))
})

test('机器规格要求至少一条边界情况', () => {
  const spec = { ...goodDraft().spec_machine, boundaries: [] }
  const result = validateMachineSpec(spec)
  assert.equal(result.ok, false)
  assert.ok(result.violations.some((v) => v.includes('S_NO_BOUNDARIES')))
})

test('校验器：questions / feasibility / downgrade 单独可用', () => {
  assert.equal(validateQuestions([]).ok, false)
  assert.equal(validateFeasibility({ verdict: 'nope' }).ok, false)
  assert.equal(validateDowngrade({}).ok, false)
})

test('诊断：must 级 failed → blocking，并给出具体下一步', () => {
  const spec = goodDraft().spec_machine
  const result = diagnose(
    {
      attempts: 1,
      features: [{ name: '历史故障检索', status: 'failed', note: '接口超时' }],
      errors: ['timeout'],
    },
    spec,
  )
  assert.equal(result.level, 'blocking')
  assert.ok(result.message_human.includes('历史故障检索'))
  assert.ok(result.next_step.includes('历史故障检索'))
})

test('诊断：缺验收记录 = 未验证，must 级按 blocking 处理', () => {
  const spec = goodDraft().spec_machine
  const result = diagnose({ attempts: 1, features: [] }, spec)
  assert.equal(result.level, 'blocking')
  assert.ok(result.message_human.includes('没有这一项的记录'))
})

test('诊断：should 级未通过 → warning，不阻塞', () => {
  const base = goodDraft()
  base.spec_machine.features.push({ name: '导出报表', priority: 'should', acceptance: '导出 CSV' })
  const result = diagnose(
    {
      attempts: 1,
      features: [
        { name: '历史故障检索', status: 'passed' },
        { name: '导出报表', status: 'failed', note: '列缺失' },
      ],
    },
    base.spec_machine,
  )
  assert.equal(result.level, 'warning')
  assert.ok(result.message_human.includes('导出报表'))
})

test('诊断：全部通过 → 不阻塞', () => {
  const spec = goodDraft().spec_machine
  const result = diagnose(
    { attempts: 1, features: [{ name: '历史故障检索', status: 'passed' }] },
    spec,
  )
  assert.equal(result.ok, true)
  assert.equal(result.level, 'warning')
  assert.equal(result.details.blocking.length, 0)
})

test('诊断：重试预算耗尽后不再建议「再试一次」，改为要求降级', () => {
  const spec = goodDraft().spec_machine
  const result = diagnose(
    {
      attempts: 3,
      features: [{ name: '历史故障检索', status: 'failed', note: '接口超时' }],
    },
    spec,
  )
  assert.equal(result.level, 'blocking')
  assert.ok(!result.next_step.includes('再试'))
  assert.ok(result.next_step.includes('降级'))
  assert.equal(result.details.retryBudgetSpent, true)
})

test('诊断：规格本身不合法时直接 blocking 并列出违规', () => {
  const result = diagnose({ attempts: 1, features: [] }, { goal: 'x' })
  assert.equal(result.level, 'blocking')
  assert.ok(result.violations.length > 0)
})

test('工具定义：vibe_analyze 参数是标准 JSON Schema，输出 schema 与返回值一致', async () => {
  const tool = vibeAnalyzeTool()
  assert.equal(tool.name, 'vibe_analyze')
  assert.equal(tool.parameters.type, 'object')
  assert.equal(tool.parameters.additionalProperties, false)
  assert.ok(tool.parameters.required.includes('draft'))
  assert.equal(typeof tool.output.render, 'function')
  const ok = await tool.execute({ user_input: '愿望', draft: goodDraft() })
  assert.equal(ok.ok, true)
  const bad = await tool.execute({ user_input: '愿望', draft: goodDraft({ questions: [] }) })
  assert.equal(bad.ok, false)
  assert.ok(Array.isArray(bad.violations))
})

test('工具定义：vibe_diagnose 对坏规格给出 blocking', async () => {
  const tool = vibeDiagnoseTool()
  assert.equal(tool.name, 'vibe_diagnose')
  const result = await tool.execute({ execution_result: { features: [] }, spec_machine: { goal: 'x' } })
  assert.equal(result.level, 'blocking')
  assert.ok(result.violations.length > 0)
})

test('渲染：人话版包含功能、边界、默认决定与非目标', () => {
  const spec = goodDraft().spec_machine
  const human = renderSpecHuman(spec)
  assert.ok(human.includes('## 功能清单'))
  assert.ok(human.includes('## 边界情况'))
  assert.ok(human.includes('## 翻译官替你做的默认决定'))
  assert.ok(human.includes('## 明确不做'))
  assert.ok(human.includes('库里一条都没有'))
})

test('示例：bad-draft.json 必须被拦截，且命中四条硬约束', () => {
  const example = readExample('bad-draft.json')
  const result = analyze(example.user_input, example.draft)
  assert.equal(result.ok, false)
  const codes = result.violations.map((v) => v.slice(0, v.indexOf(']')) + ']')
  assert.ok(codes.includes('[Q_NOT_CHOICE]'), `缺 Q_NOT_CHOICE：${codes.join(', ')}`)
  assert.ok(codes.includes('[C_NO_CATEGORY]'), `缺 C_NO_CATEGORY：${codes.join(', ')}`)
  assert.ok(codes.includes('[D_NO_BOUNDARY]'), `缺 D_NO_BOUNDARY：${codes.join(', ')}`)
  assert.ok(codes.includes('[D_NO_COVERS]'), `缺 D_NO_COVERS：${codes.join(', ')}`)
})

test('示例：good-draft.json 必须通过校验，并产出人话版 + 机器版', () => {
  const example = readExample('good-draft.json')
  const result = analyze(example.user_input, example.draft)
  assert.equal(result.ok, true, result.violations.join('; '))
  assert.ok(result.result.spec_human.length > 0)
  assert.ok(result.result.spec_machine.features.length > 0)
})

test('示例：diagnose-blocked.json 报 blocking 并给出可执行下一步', () => {
  const good = readExample('good-draft.json')
  const analyzed = analyze(good.user_input, good.draft)
  assert.equal(analyzed.ok, true)
  const example = readExample('diagnose-blocked.json')
  const result = diagnose(example.execution_result, analyzed.result.spec_machine)
  assert.equal(result.level, 'blocking')
  assert.ok(result.next_step.length > 0)
})

test('示例：diagnose-exhausted.json 重试预算耗尽后要求降级', () => {
  const good = readExample('good-draft.json')
  const analyzed = analyze(good.user_input, good.draft)
  assert.equal(analyzed.ok, true)
  const example = readExample('diagnose-exhausted.json')
  const result = diagnose(example.execution_result, analyzed.result.spec_machine)
  assert.equal(result.level, 'blocking')
  assert.ok(/降级|缩小/.test(result.next_step), `next_step 应要求降级：${result.next_step}`)
})
