/**
 * dsh-vibe-translator — 独立演示。
 *
 * 不依赖 DSH 宿主，直接 `node index.js --demo` 就能看到这套翻译官在干什么：
 *   1. 拿一段模糊愿望当输入；
 *   2. 用一份「有瑕疵的草稿」演示工具是怎么拦人的（C1–C4）；
 *   3. 用一份合规草稿演示完整输出（人话版规格 + 机器版规格）；
 *   4. 演示失败兜底诊断（must 级卡住 / 重试预算耗尽 → 要求降级）。
 *
 * @module dsh-vibe-translator/demo
 */

import { analyze, diagnose, renderAnalysisHuman } from './lib/core.js'

/** 演示用的模糊愿望。 */
const USER_INPUT = '我想做一个能自动帮我整理会议记录并且同步到团队知识库的工具，最好还能顺便提醒大家该看哪几条。'

/** 有瑕疵的草稿：故意踩四条硬约束。 */
const BAD_DRAFT = {
  intent: {
    goal: '自动整理会议记录并同步到团队知识库',
    audience: '团队成员',
    form: 'web-app',
  },
  questions: [
    {
      id: 'q1',
      question: '你希望怎么用这个工具？',
      options: [{ id: 'a', label: '你说了算' }],
    },
  ],
  feasibility: {
    verdict: 'feasible',
    can: ['整理会议记录'],
    cannot: [{ item: '自动同步到知识库', reason: '不太好做' }],
    needs: [],
  },
  downgrade: {
    minimal: {
      level: 'minimal',
      deliverable: '一个命令行脚本',
      scope_in: ['本地跑通整理'],
      scope_out: [],
      first_step: '写个脚本',
      effort: 'days',
    },
    mvp: {
      level: 'mvp',
      deliverable: '一个 Web 应用',
      scope_in: ['整理并同步'],
      scope_out: ['提醒'],
      first_step: '搭页面',
      effort: 'weeks',
    },
    full: {
      level: 'full',
      deliverable: '完整版',
      scope_in: ['全部'],
      scope_out: [],
      first_step: '通读需求',
      effort: 'weeks',
    },
  },
  spec_machine: {
    goal: '自动整理会议记录并同步到团队知识库',
    audience: '团队成员',
    form: 'web-app',
    features: [
      { name: '会议记录整理', priority: 'must', acceptance: '上传录音后 5 分钟内产出结构化纪要' },
      { name: '同步到知识库', priority: 'must', acceptance: '纪要写入知识库并可按会议检索' },
      { name: '待读提醒', priority: 'should', acceptance: '每天 9 点推送 3 条待读' },
    ],
    constraints: ['数据不出内网'],
    boundaries: [{ case: '没有会议录音', expected: '提示用户上传并退出，不报错' }],
    defaults_applied: [],
    non_goals: [],
  },
}

/** 合规草稿：同样的愿望，翻译成可执行规格。 */
const GOOD_DRAFT = {
  intent: {
    goal: '让没参加会议的同事，5 分钟内查到某场会议的决定和待办归属',
    audience: '没参会的团队成员（10–30 人规模）',
    form: 'web-app',
  },
  questions: [
    {
      id: 'q1',
      question: '知识库放在哪？',
      options: [
        { id: 'wiki', label: '已有的内部 Wiki', hint: '需要现成 API 权限，工期 +2 天' },
        { id: 'db', label: '自建一个最小库', hint: '零依赖，但要自己扛搜索' },
      ],
      recommended: 'wiki',
      why: '知识库位置决定同步方式和工期，不定下来后面全是返工',
    },
    {
      id: 'q2',
      question: '今天要交什么？',
      options: [
        { id: 'minimal', label: '能跑的命令行版本', hint: '今天下午就能开工' },
        { id: 'mvp', label: '能发给同事试的 Web 版', hint: '大约一周' },
      ],
      recommended: 'minimal',
      why: '时间预算直接决定我们从哪一档台阶开始',
    },
  ],
  feasibility: {
    verdict: 'feasible_with_tradeoffs',
    can: ['转写并结构化会议记录', '按会议检索纪要', '每天定时推送待读条目'],
    cannot: [
      {
        item: '完全自动判断「哪几条该提醒」',
        reason_category: '技术不可行',
        reason: '「该看哪几条」依赖职级和项目上下文，通用规则必然误推',
        salvage: '改成按「你参与的会议」推送，再让收件人自己标忽略',
      },
      {
        item: '处理 50 人以上、跨 3 个时区的实时提醒',
        reason_category: '规模超限',
        reason: '首版没有值班机制，漏推无人发现',
        salvage: '首版只做每日一次批量推送',
      },
    ],
    needs: ['Wiki 写入 API 的只读+写入权限', '一份 3 场历史会议样本作为验收基线'],
  },
  downgrade: {
    minimal: {
      level: 'minimal',
      deliverable: '一个命令行工具：把纪要写成 Markdown 并写进 Wiki 的一个页面目录',
      scope_in: ['会议记录整理', '写进 Wiki 目录'],
      scope_out: ['每日推送', 'Web 界面', '多时区'],
      covers: ['会议记录整理', '同步到知识库'],
      first_step: '拿 3 场历史会议做手工基线，先跑通「文本 → 结构化纪要 → Markdown 文件」',
      effort: 'hours',
      requires: ['Wiki 写入权限'],
      tradeoffs: ['不做推送：靠人自己去看'],
    },
    mvp: {
      level: 'mvp',
      deliverable: '一个 Web 应用：上传转写稿 → 生成纪要 → 写入 Wiki → 每天推送待读',
      scope_in: ['会议记录整理', '同步到知识库', '待读提醒'],
      scope_out: ['多时区调度', '智能推荐该看哪几条'],
      covers: ['会议记录整理', '同步到知识库', '待读提醒'],
      first_step: '先把 minimal 的管线包成 HTTP 接口，再加一层最薄的页面',
      effort: 'days',
      requires: ['Wiki 写入权限', '一份 3 场历史会议样本作为验收基线'],
      tradeoffs: ['提醒靠固定规则，不够聪明'],
    },
    full: {
      level: 'full',
      deliverable: '完整版：自动转写 + 结构化 + 知识库同步 + 个性化推荐 + 实时提醒',
      scope_in: ['自动转写', '会议记录整理', '同步到知识库', '待读提醒', '个性化推荐'],
      scope_out: ['跨部门权限模型'],
      covers: ['会议记录整理', '同步到知识库', '待读提醒'],
      first_step: '先评估转写服务的稳定性和成本，再决定是否自建',
      effort: 'weeks',
      requires: ['Wiki 写入权限', '转写服务配额', '一份 3 场历史会议样本作为验收基线'],
      tradeoffs: ['成本明显上升'],
    },
  },
  spec_machine: {
    goal: '让没参加会议的同事，5 分钟内查到某场会议的决定和待办归属',
    audience: '没参会的团队成员（10–30 人规模）',
    form: 'web-app',
    features: [
      {
        name: '会议记录整理',
        priority: 'must',
        acceptance: '给定 3 场历史会议的转写稿，输出结构化纪要（决定 / 待办 / 负责人），字段无空缺',
      },
      {
        name: '同步到知识库',
        priority: 'must',
        acceptance: '纪要写入指定 Wiki 页面目录，按会议标题能检索到',
      },
      {
        name: '待读提醒',
        priority: 'should',
        acceptance: '每天 9:00 推送 3 条你参与的会议的待读条目',
      },
    ],
    constraints: ['数据不出内网', '首版不引入新的外部服务'],
    boundaries: [
      { case: '一条转写稿都没有', expected: '提示「还没有会议记录」并给上传入口，不报错' },
      { case: '转写稿超过 2 小时', expected: '按分段整理并在纪要里标注分段来源，不截断' },
    ],
    defaults_applied: ['默认接已有内部 Wiki 而不是自建库', '默认首版做每日批量推送而不是实时推送'],
    non_goals: ['不做跨部门权限模型', '不做自动判断「哪几条该看」的智能推荐'],
  },
}

/**
 * 打印一段标题。
 * @param {string} title - 标题。
 * @returns {void}
 */
function heading(title) {
  console.log('')
  console.log('='.repeat(72))
  console.log(title)
  console.log('='.repeat(72))
}

/**
 * 跑完整演示。
 * @returns {void}
 */
export function runDemo() {
  heading('① 输入：一段模糊愿望')
  console.log(USER_INPUT)

  heading('② 翻译官拦人：不合规草稿被逐条打回')
  const bad = analyze(USER_INPUT, BAD_DRAFT)
  console.log(`校验结果：${bad.ok ? '通过（不应该！）' : '未通过'}`)
  for (const violation of bad.violations) console.log(`  - ${violation}`)

  heading('③ 翻译官定稿：合规草稿 → 人话版 + 机器版')
  const good = analyze(USER_INPUT, GOOD_DRAFT)
  if (!good.ok) {
    console.log('这份「合规草稿」竟然没通过，违规如下：')
    for (const violation of good.violations) console.log(`  - ${violation}`)
    return
  }
  console.log(renderAnalysisHuman(good.result))
  console.log('')
  console.log('--- 机器版规格（JSON） ---')
  console.log(JSON.stringify(good.result.spec_machine, null, 2))

  heading('④ 验收兜底：must 级卡住 → blocking + 明确下一步')
  const blocked = diagnose(
    {
      attempts: 1,
      features: [
        { name: '会议记录整理', status: 'passed' },
        { name: '同步到知识库', status: 'failed', note: 'Wiki API 返回 403，缺写入权限' },
      ],
      errors: ['Wiki API 403'],
    },
    good.result.spec_machine,
  )
  console.log(`级别：${blocked.level}`)
  console.log(`人话：${blocked.message_human}`)
  console.log(`下一步：${blocked.next_step}`)

  heading('⑤ 兜底：重试预算耗尽 → 不许再硬扛，要求降级')
  const exhausted = diagnose(
    {
      attempts: 3,
      features: [
        { name: '会议记录整理', status: 'passed' },
        { name: '同步到知识库', status: 'failed', note: 'Wiki API 返回 403，缺写入权限' },
      ],
      errors: ['Wiki API 403'],
    },
    good.result.spec_machine,
  )
  console.log(`级别：${exhausted.level}`)
  console.log(`人话：${exhausted.message_human}`)
  console.log(`下一步：${exhausted.next_step}`)
}
