/* microdrama 共享纯业务核心（浏览器与 Node 通用，零文件系统依赖、零硬编码路径） */
;(function (global) {
  'use strict'

  const STATUS_DICT = Object.freeze({
    pending: { label: '未开始', tone: 'muted', icon: '○' },
    running: { label: '执行中', tone: 'info', icon: '◐' },
    'awaiting-review': { label: '待审稿', tone: 'warn', icon: '◎' },
    revise: { label: '待返修', tone: 'warn', icon: '↺' },
    blocked: { label: '已阻断', tone: 'error', icon: '■' },
    isolated: { label: '单集隔离', tone: 'warn', icon: '◫' },
    failed: { label: '执行失败', tone: 'error', icon: '✕' },
    done: { label: '已通过', tone: 'ok', icon: '●' },
    stale: { label: '结果过期', tone: 'warn', icon: '◷' },
    unknown: { label: '状态未知', tone: 'muted', icon: '?' },
  })

  function getStatusMeta(status) {
    return STATUS_DICT[status] || STATUS_DICT.unknown
  }

  const EXECUTION_MODES = Object.freeze([
    { id: 'serial', label: '串行全链', desc: '1→2→3→4→5→6 自动衔接上游产物' },
    { id: 'parallel', label: '并行协同', desc: '具备输入的互不冲突环节或分集同步推进' },
    { id: 'standalone', label: '独立单跑', desc: '任意单一环节自带输入单独产出并标记来源' },
  ])

  const STAGES = Object.freeze([
    {
      id: 'stage-1', num: 1, name: '人物故事大纲', short: '大纲与小传',
      canRunStandalone: true,
      parallelWith: ['stage-2'],
      input: '项目身份、集数、单集时长、可选赛事约束与文化锚表',
      output: '故事梗概、无对白层分集大纲、三维人物小传与体量配平表',
      gates: ['无冒号对白', '无变相转述动词', '无内部时戳', '中文全角双引号双层合规'],
    },
    {
      id: 'stage-2', num: 2, name: '八环叙事结构', short: '八环结构',
      canRunStandalone: true,
      parallelWith: ['stage-1', 'stage-3'],
      input: '环节一全部正式产物或自带分集梗概',
      output: '八环叙事结构表、分集映射、三卡点与核心数值设定表',
      gates: ['单集边界清晰', '集标题全剧唯一', '每 10 集阶段推进', '类别准入核验'],
    },
    {
      id: 'stage-3', num: 3, name: '细节旅行设计', short: '细节旅行',
      canRunStandalone: true,
      parallelWith: ['stage-2', 'stage-4'],
      input: '环节二八环结构表或自带剧情大纲',
      output: '细节旅行设计表、伏笔回收配对与逐站状态闭合链',
      gates: ['流转四式', '归宿二式', '唯一器型持有人', '损坏修复必呈现'],
    },
    {
      id: 'stage-4', num: 4, name: '爽感神经机制', short: '爽感机制',
      canRunStandalone: true,
      parallelWith: ['stage-3', 'stage-5'],
      input: '环节三细节旅行表与环节二八环表或自带分集表',
      output: '副本 A 宏观机制表与单集层三件套',
      gates: ['单调场次窗口', '末场钩子保护', '账本种子续跑', '单集隔离留痕'],
    },
    {
      id: 'stage-5', num: 5, name: '单集工作流程', short: '单集剧本',
      canRunStandalone: true,
      parallelWith: ['stage-4', 'stage-6'],
      input: '环节四产物或自带单集细纲与蓝图',
      output: '逐集正式文学剧本、校准版附件、工作记录与体检报告',
      gates: ['一句话一画面描写体', '四部分场头日夜两档', '独行三角清零', '五账一致'],
    },
    {
      id: 'stage-6', num: 6, name: '整合与交付', short: '整合交付',
      canRunStandalone: true,
      parallelWith: ['stage-5'],
      input: '五环节正式剧本或自带完整剧本源件与赛事材料卡',
      output: '审稿闭环记录、DOCX 投稿包、指纹台账、归档副本与九档档案',
      gates: ['八席基线 1.4.1', 'Markdown 单一真源', '内部口径零残留', '冻结与归档分离'],
    },
  ])

  const ARCHIVE_DOCS = Object.freeze([
    { code: '00', name: '总览与使用说明', summary: '体裁、规格、卖点、主线、基调、受众与一句话概括。' },
    { code: '01', name: '集场索引与时间线', summary: '逐集逐场时间、地点、人物、事件、冲突、转折、伏笔与钩子。' },
    { code: '02', name: '人物档案', summary: '身份、动机、关系、弧光、声线、当前状态与未解问题。' },
    { code: '03', name: '世界观与设定库', summary: '地理、势力、规则、限制、代价与专名锚点。' },
    { code: '04', name: '伏笔与悬念清单', summary: '埋设位置、回收位置、未回收项与重要程度。' },
    { code: '05', name: '结构节奏与场面功能', summary: '主线、支线、冲突升级、集尾悬念与场面功能。' },
    { code: '06', name: '文风指南', summary: '视角、句式、段长、用词、对白、描写、转场与正文例证。' },
    { code: '07', name: '问题诊断', summary: '逻辑、人物、设定、节奏、伏笔与格式问题清单。' },
    { code: '08', name: '续作与返修规划', summary: '当前状态、切入点、初期任务与长期推进路径。' },
    { code: '09', name: '待确认清单', summary: '事实冲突、待裁事项与缺件清单。' },
  ])

  const REVIEW_SEATS = Object.freeze([
    '结构席', '人物席', '场景视听席', '对白席', '连续性席', '事实核验席', '作者声音席', '剧本规范席',
  ])

  const DELIVERY_GROUPS = Object.freeze([
    { id: 'source', name: '源件完整性', desc: '六环节产物、集数、文件清单与来源指纹' },
    { id: 'review', name: '审稿闭环', desc: '八席报告、主编裁决、主修与复核状态' },
    { id: 'purity', name: '正文纯净度', desc: '内部口径、过程标签、空场头、独行符号与非正文段' },
    { id: 'format', name: '格式规范', desc: '场头四部分、日夜两档、对白署名、动作标记与字体样式' },
    { id: 'material', name: '投稿材料', desc: '作者信息、赛事要求、申报材料与人工及 AI 分工清单' },
    { id: 'freeze', name: '冻结归档', desc: 'DOCX、Markdown、SHA256 台账、投稿包与九档档案' },
  ])

  function round1(n) { return Math.round(Number(n) * 10) / 10 }
  function round2(n) { return Math.round(Number(n) * 100) / 100 }

  function computeVolume(episodeCount, durationSeconds) {
    const ep = Math.max(1, Math.floor(Number(episodeCount) || 15))
    const dur = Math.max(30, Number(durationSeconds) || 360)
    const perEpisodeMinutes = round1(dur / 60)
    const totalMinutes = round1((ep * dur) / 60)
    const scale = dur / 180
    const scaleLabel = round2(scale)
    const sceneTargetCount = Math.max(3, Math.round(4 * scale))
    const sceneLo = Math.max(2, Math.min(sceneTargetCount, Math.max(3, Math.floor(3.5 * scale))))
    const sceneHi = Math.max(sceneTargetCount, Math.ceil(4.5 * scale))
    const sceneCountRange = [sceneLo, sceneHi]
    const scriptTargetChars = Math.max(1000, Math.round(2000 * scale))
    const scriptLoChars = Math.max(1000, Math.round(1800 * scale))
    const scriptHiChars = Math.max(scriptTargetChars, Math.round(2300 * scale))
    const perSceneTargetChars = Math.max(350, Math.round(scriptTargetChars / sceneTargetCount))
    const outlineTargetChars = Math.max(350, Math.round(550 * scale))
    const outlineBeatCount = Math.max(4, Math.round(4 * scale))
    const arcPhaseCount = ep >= 12 ? Math.max(3, Math.min(6, Math.round(ep / 5))) : 0
    const hookTailSeconds = Math.min(45, Math.max(20, Math.round(30 * Math.min(scale, 1.5))))
    const suggestedMaxTokens = Math.max(16000, Math.ceil(16000 * Math.max(1, scale)))
    const aligned = totalMinutes >= 90 && totalMinutes <= 120
    const alignment = aligned ? 'aligned' : (totalMinutes < 90 ? 'under' : 'over')
    const recMin = Math.max(1, Math.ceil(5400 / dur))
    const recMax = Math.max(recMin, Math.floor(7200 / dur))
    const hintText = aligned
      ? `全剧总时长 ${totalMinutes} 分钟，由 ${ep} 集与每集 ${perEpisodeMinutes} 分钟计算得出，落在 90 至 120 分钟参考档`
      : `全剧总时长 ${totalMinutes} 分钟，由 ${ep} 集与每集 ${perEpisodeMinutes} 分钟计算得出，参考建议 ${recMin} 至 ${recMax} 集，仅作提示不拦稿`
    return {
      episodeCount: ep,
      durationSeconds: dur,
      perEpisodeMinutes,
      totalMinutes,
      scale: scaleLabel,
      sceneTargetCount,
      sceneCountRange,
      scriptTargetChars,
      scriptCharRange: [scriptLoChars, scriptHiChars],
      perSceneTargetChars,
      outlineTargetChars,
      outlineBeatCount,
      arcPhaseCount,
      hookTailSeconds,
      suggestedMaxTokens,
      alignment,
      hintText,
    }
  }

  const STANDALONE_TRI = /^[△▲][。．.]?\s*$/
  const LEADING_TRI = /^[△▲]\s*(\S.*)$/
  const SCENE_RE_1 = /^#{0,3}\s*场\s*(\d+)\s*[·・\s\-]+\s*(内\/外景|外\/内景|内\/外|外\/内|内→外|外→内|内外|内景|外景|内|外)\s*[·・\s\-]+\s*(.+)\s+[·・]\s+([^·・]+?)\s*$/
  const SCENE_RE_2 = /^#{0,3}\s*场\s*(\d+)\s*[·・\s\-]+\s*(内\/外景|外\/内景|内\/外|外\/内|内→外|外→内|内外|内景|外景|内|外)\s*[·・\s\-]+\s*(.+?)\s*[·・\s\-]+\s*(.+?)\s*$/
  const SCENE_4PART = /^\d+[、．.]\s*.+[，,]\s*(?:日|夜)\s*[，,]\s*(?:内\/外|内外|内|外)$/
  const INTERNAL_COLLAB = /(?:待\s*Owner\s*(?:确认|填写|补填|裁决)?|\bOwner\b|待确认|建议填写|请确认|半成品|内部标签|施工席)/

  function normIntExt(s) {
    const t = String(s || '').trim()
    if (/内.*外|外.*内/.test(t)) return '内/外'
    return /外/.test(t) ? '外' : '内'
  }
  function normTimeTier(s) {
    const t = String(s || '').trim()
    const target = t.includes('→') ? t.split('→').pop().trim() : t
    return /(?:夜|晚|凌晨|午夜|半夜|深夜|黎明前|入夜|通宵)/.test(target) ? '夜' : '日'
  }
  function stripQuoted(s) {
    return String(s || '').replace(/[“「"][^”」"\n]*[”」"]/g, '')
  }

  function formatScreenplay(rawText, actionMarker) {
    const mode = actionMarker === 'triangle' ? 'triangle' : 'plain'
    const lines = String(rawText || '').split(/\r?\n/)
    const out = []
    let sceneCount = 0, actionCount = 0, dialogueCount = 0, removedTri = 0
    for (const raw of lines) {
      const t = raw.trim()
      if (!t) continue
      if (STANDALONE_TRI.test(t)) { removedTri++; continue }
      const sm = t.match(SCENE_RE_1) || t.match(SCENE_RE_2)
      if (sm) {
        out.push(`${Number(sm[1])}、${sm[3].trim()}，${normTimeTier(sm[4])}，${normIntExt(sm[2])}`)
        sceneCount++
        continue
      }
      if (SCENE_4PART.test(t)) {
        out.push(t)
        sceneCount++
        continue
      }
      const dm = t.match(/^([^\s#：“”「」"'（(，,。；;]{1,8}(?:[（(][^）)]{1,10}[）)])?)\s*[：:]\s*(.+)$/)
      if (dm && !/^【/.test(t) && !/^\d{1,2}:\d{2}/.test(t)) {
        out.push(`${dm[1].trim()}：${dm[2].replace(/^[“"「『]+|[”"」』]+$/g, '').trim()}`)
        dialogueCount++
        continue
      }
      const mTri = t.match(LEADING_TRI)
      const body = mTri ? mTri[1].trim() : t
      if (body) {
        out.push(mode === 'triangle' ? `△ ${body}` : body)
        actionCount++
      }
    }
    const formatted = out.join('\n')
    const collabHits = out.filter((l) => INTERNAL_COLLAB.test(stripQuoted(l))).length
    const ok = sceneCount > 0 && collabHits === 0
    return {
      ok,
      formatted,
      actionMarker: mode,
      stats: { sceneCount, actionCount, dialogueCount, removedTri, collabHits, paragraphCount: out.length, charCount: formatted.replace(/\s+/g, '').length },
    }
  }

  async function sha256Hex(str) {
    if (global.crypto && global.crypto.subtle) {
      const buf = new TextEncoder().encode(String(str || ''))
      const digest = await global.crypto.subtle.digest('SHA-256', buf)
      return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('')
    }
    return ''
  }

  const core = {
    STATUS_DICT,
    getStatusMeta,
    EXECUTION_MODES,
    STAGES,
    ARCHIVE_DOCS,
    REVIEW_SEATS,
    DELIVERY_GROUPS,
    computeVolume,
    formatScreenplay,
    sha256Hex,
  }
  global.MicrodramaCore = core
  if (typeof module !== 'undefined' && module.exports) module.exports = core
})(typeof window !== 'undefined' ? window : globalThis)
