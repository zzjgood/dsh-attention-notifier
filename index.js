// Host half of the Attention Notifier bundle.
//
// Windows does not route a click on a classic toast body to an unpackaged
// application, so the notification is a small always-on-top WinForms card
// drawn by popup.ps1. The whole card is clickable: a click runs the focus
// handler (attn-focus.ps1 through its hidden VBS wrapper), which focuses the
// Harness window and reports the notified session to the Web Client. The
// Client half (client.js) polls that report and selects the session through
// the UI's own navigation service. Both halves also exchange the UI language so
// cards follow the DSH language setting instead of staying Chinese-only.
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RUNTIME_DIR = join(process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local'), 'DeepSeekHarness', 'attention-notifier')
const FOCUS_SCRIPT = join(RUNTIME_DIR, 'attn-focus.ps1')
const FOCUS_VBS = join(RUNTIME_DIR, 'attn-focus.vbs')
const POPUP_SCRIPT = join(RUNTIME_DIR, 'attn-popup.ps1')
const POPUP_SOURCE = fileURLToPath(new URL('./popup.ps1', import.meta.url))
const WHALE_IMAGE = join(RUNTIME_DIR, 'attn-whale.png')
const LANGUAGE_FILE = join(RUNTIME_DIR, 'attn-language.txt')
// DeepSeek whale-girl icon: https://github.com/fornarwhal/deepseek-whale-girl-icon (CC BY-NC-SA 4.0)
const WHALE_PNG = Buffer.from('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', 'base64')
const CHANNEL = '/attention-notifier'
const FOCUS_ROUTE = CHANNEL + '/focus'
const PENDING_ROUTE = '/api' + CHANNEL + '/pending'
const DEBUG_ROUTE = CHANNEL + '/debug'
const DEFAULT_ORIGIN = 'http://127.0.0.1:3080'
const BODY_LIMIT = 120
const SESSION_PATTERN = /^[A-Za-z0-9._~-]{1,200}$/
const TIMEOUTS = {
  question: 600,
  approval: 600,
  done: 15,
  error: 30,
}

// The Client reports its UI language with every poll; the last report is kept
// on disk so a notification firing before the page loads (a scheduled task
// after a restart) still uses the language the user last saw.
let clientLanguage = loadLanguage()

function loadLanguage() {
  try {
    const value = readFileSync(LANGUAGE_FILE, 'utf8').trim().toLowerCase()
    return value === 'zh' || value === 'en' ? value : ''
  } catch {
    return ''
  }
}

function noteClientLanguage(value) {
  const language = typeof value === 'string' ? value.trim().toLowerCase() : ''
  let next = ''
  if (language.startsWith('zh')) next = 'zh'
  else if (language.startsWith('en')) next = 'en'
  if (next === '' || next === clientLanguage) return
  clientLanguage = next
  try {
    writeFileSync(LANGUAGE_FILE, next, 'utf8')
  } catch {}
}

function requestLanguage(request) {
  try {
    return new URL(request.url).searchParams.get('lang') || ''
  } catch {
    return ''
  }
}

// Card copy lives on the Host: the popup process is a separate PowerShell with
// no plugin locale, so the Host sends both variants and the popup selects one.
const CARD_TEXT = {
  hint: { zh: '点击打开 Harness', en: 'Open Harness' },
  tip: { zh: '点击卡片任意位置打开 · 右键关闭', en: 'Click anywhere to open · Right-click to close' },
  question: {
    title: { zh: '需要你答复', en: 'Your input is needed' },
    body: { zh: 'AI 正在等待你的输入，请回到页面查看', en: 'The AI is waiting for your input; return to the page to answer' },
  },
  plan: {
    title: { zh: '计划待确认', en: 'Plan awaiting review' },
    body: { zh: 'AI 提交了一份计划，请批准或要求继续规划', en: 'The AI submitted a plan; approve it or ask for more planning' },
  },
  approval: {
    title: { zh: '需要你的审批', en: 'Approval needed' },
    body: { zh: '有一个操作需要你的允许', en: 'An operation needs your permission' },
  },
  done: {
    title: { zh: '回复完成', en: 'Reply complete' },
    body: { zh: 'AI 已完成本轮，正在等待你的输入', en: 'The AI finished this turn and is waiting for your input' },
  },
  interrupted: {
    title: { zh: '本轮已中断', en: 'Turn interrupted' },
    body: { zh: 'AI 已停止本轮，等待你的输入', en: 'The AI stopped this turn and is waiting for your input' },
  },
  error: {
    title: { zh: '执行出错', en: 'Execution error' },
    body: { zh: '会话执行出错，请回到页面查看', en: 'The session failed; return to the page for details' },
  },
}

// ASCII-only on purpose: Windows PowerShell reads a BOM-less .ps1 as ANSI.
const PS_FOCUS = `param([string]$ProtocolUrl = '')
$ErrorActionPreference = 'SilentlyContinue'

# The popup passes a notification target as dshattn://focus?o=<origin>&s=<session>&u=<fallback>.
function Get-ProtocolValue([string]$url, [string]$key) {
  if ($url -match ('[?&]' + [regex]::Escape($key) + '=([^&]+)')) {
    try { return [System.Uri]::UnescapeDataString($Matches[1]) } catch { return '' }
  }
  return ''
}

# Only a loopback http(s) origin is accepted, so another local program cannot
# turn this handler into a general URL opener.
$origin = ''
$rawOrigin = Get-ProtocolValue $ProtocolUrl 'o'
if ($rawOrigin) {
  $uri = $null
  if ([System.Uri]::TryCreate($rawOrigin, [System.UriKind]::Absolute, [ref]$uri)) {
    if (($uri.Scheme -eq 'http' -or $uri.Scheme -eq 'https') -and
        ($uri.Host -eq '127.0.0.1' -or $uri.Host -eq 'localhost' -or $uri.Host -eq '::1')) {
      $origin = $uri.GetLeftPart([System.UriPartial]::Authority)
    }
  }
}

$session = Get-ProtocolValue $ProtocolUrl 's'
if ($session -notmatch '^[A-Za-z0-9._~-]{1,200}$') { $session = '' }

$openUrl = ''
$rawFallback = Get-ProtocolValue $ProtocolUrl 'u'
if ($rawFallback) {
  $uri = $null
  if ([System.Uri]::TryCreate($rawFallback, [System.UriKind]::Absolute, [ref]$uri)) {
    if ($uri.Scheme -eq 'http' -or $uri.Scheme -eq 'https') { $openUrl = $rawFallback }
  }
}

$needle = 'DeepSeek Harness'
if ($origin) { $needle = $needle + '|' + [regex]::Escape(($origin -replace '^https?://', '')) }

Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class AttnWin {
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool BringWindowToTop(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
  [DllImport("user32.dll")] public static extern uint GetCurrentThreadId();
  [DllImport("user32.dll")] public static extern bool AttachThreadInput(uint idAttach, uint idAttachTo, bool fAttach);
}
"@

function Focus-Window($proc) {
  if (-not $proc) { return $false }
  $handle = $proc.MainWindowHandle
  if ($handle -eq 0) { return $false }
  # Restore only when minimized; a maximized window keeps its size.
  if ([AttnWin]::IsIconic($handle)) { [void][AttnWin]::ShowWindow($handle, 9) }
  $foreground = [AttnWin]::GetForegroundWindow()
  $foregroundThread = [uint32]0
  [void][AttnWin]::GetWindowThreadProcessId($foreground, [ref]$foregroundThread)
  $currentThread = [AttnWin]::GetCurrentThreadId()
  [void][AttnWin]::AttachThreadInput($currentThread, $foregroundThread, $true)
  [void][AttnWin]::SetForegroundWindow($handle)
  [void][AttnWin]::BringWindowToTop($handle)
  [void][AttnWin]::AttachThreadInput($currentThread, $foregroundThread, $false)
  return $true
}

$focused = $false

# 1) The desktop shell window, matched by executable name so a session title in
#    the caption cannot hide it.
$app = Get-Process -Name 'DeepSeek Harness' -ErrorAction SilentlyContinue
$target = $app | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1
if ($target) { $focused = Focus-Window $target }

# 2) Any window whose caption names the app or its advertised authority (the
#    Web GUI opened in a browser).
if (-not $focused) {
  $target = Get-Process -ErrorAction SilentlyContinue | Where-Object {
    $_.MainWindowHandle -ne 0 -and $_.MainWindowTitle -match $needle
  } | Select-Object -First 1
  if ($target) { $focused = Focus-Window $target }
}

# 3) Any visible browser window, so the user lands in the browser without a
#    duplicate tab when the Harness tab is not the active one.
if (-not $focused) {
  $target = Get-Process -ErrorAction SilentlyContinue -Name chrome,msedge,firefox,opera,brave,vivaldi |
    Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1
  if ($target) { $focused = Focus-Window $target }
}

# 4) The app process is alive without a visible window (tray): a second launch
#    hands off to the single running instance and restores it.
if (-not $focused -and $app) {
  $path = ($app | Where-Object { $_.Path } | Select-Object -First 1).Path
  if ($path) { Start-Process -FilePath $path; $focused = $true }
}

# Tell the live page which session to select. The request is ignored when the
# Host, the plugin's Host half, or the page is not running.
if ($origin -and $session) {
  try { Invoke-WebRequest -UseBasicParsing -Uri ($origin + '/attention-notifier/focus?session=' + $session) -TimeoutSec 3 | Out-Null } catch {}
}

# 5) Nothing to focus: open the GUI URL. It carries the session, so the Client
#    half selects it once the page loads.
if (-not $focused -and $openUrl) { Start-Process $openUrl }
`

// Codepoint-aware so a limited body never splits a surrogate pair.
function truncate(text) {
  const value = String(text == null ? '' : text).trim()
  const chars = Array.from(value)
  return chars.length > BODY_LIMIT ? chars.slice(0, BODY_LIMIT - 1).join('') + '…' : value
}

function firstHeading(markdown) {
  const match = /^#{1,6}\s+(.+?)\s*$/m.exec(markdown)
  return match ? match[1].trim() : ''
}

function localOrigin(ctx) {
  try {
    const server = ctx.get('webServer')
    if (server && typeof server.getOrigin === 'function') return server.getOrigin()
  } catch {}
  try {
    const app = ctx.get('webApp')
    if (app && typeof app.getAdvertisedUrl === 'function') return new URL(app.getAdvertisedUrl()).origin
  } catch {}
  return DEFAULT_ORIGIN
}

// The fallback opens a signed-in page: the browser token exchange accepts the
// process token only on `GET /` and its redirect drops the query, so the
// notified session travels through the pending report instead of `?session=`.
function fallbackUrl(ctx) {
  let base = localOrigin(ctx)
  try {
    const app = ctx.get('webApp')
    const advertised = app && typeof app.getAdvertisedUrl === 'function' ? app.getAdvertisedUrl() : ''
    if (advertised) base = advertised
  } catch {}
  try {
    const connection = ctx.get('connection')
    if (connection && typeof connection.authenticatedUrl === 'function') return connection.authenticatedUrl(base)
  } catch {}
  return base
}

function focusUrl(ctx, sessionId) {
  const params = new URLSearchParams()
  params.set('o', localOrigin(ctx))
  if (sessionId) params.set('s', sessionId)
  params.set('u', fallbackUrl(ctx))
  return 'dshattn://focus?' + params.toString()
}

// The card is drawn by a separate PowerShell process, so the whole event
// travels through the environment: both language variants plus the language the
// Client last reported (seeded from the previous report, empty before the first).
function notifyDesktop(ctx, item) {
  try {
    const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', POPUP_SCRIPT], {
      env: {
        ...process.env,
        DSH_ATTN_KIND: item.kind,
        DSH_ATTN_TITLE_ZH: item.title.zh,
        DSH_ATTN_TITLE_EN: item.title.en,
        DSH_ATTN_BODY_ZH: item.body.zh,
        DSH_ATTN_BODY_EN: item.body.en,
        DSH_ATTN_HINT_ZH: CARD_TEXT.hint.zh,
        DSH_ATTN_HINT_EN: CARD_TEXT.hint.en,
        DSH_ATTN_TIP_ZH: CARD_TEXT.tip.zh,
        DSH_ATTN_TIP_EN: CARD_TEXT.tip.en,
        DSH_ATTN_LANG: clientLanguage,
        DSH_ATTN_FOCUS: focusUrl(ctx, item.sessionId),
        DSH_ATTN_VBS: FOCUS_VBS,
        DSH_ATTN_TIMEOUT: String(TIMEOUTS[item.kind] || 60),
        DSH_ATTN_IMAGE: WHALE_IMAGE,
      },
      stdio: 'ignore',
      windowsHide: true,
    })
    child.on('error', (error) => {
      console.error('[attention-notifier] popup spawn failed:', error.message)
    })
    child.unref()
  } catch (error) {
    console.error('[attention-notifier] popup error:', error && error.message)
  }
}

// Write the focus handler, its hidden VBS wrapper, and the popup card beside
// them. Idempotent; runs on every plugin mount.
function ensureRuntimeFiles() {
  try {
    mkdirSync(RUNTIME_DIR, { recursive: true })
    writeFileSync(FOCUS_SCRIPT, PS_FOCUS, 'utf8')
    const vbs = 'Set shell = CreateObject("WScript.Shell")\r\n' +
      'Dim cmd\r\n' +
      'cmd = "powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -WindowStyle Hidden -File ""' + FOCUS_SCRIPT + '"" """\r\n' +
      'cmd = cmd & WScript.Arguments(0)\r\n' +
      'cmd = cmd & """"\r\n' +
      'shell.Run cmd, 0, False\r\n'
    // WSH reads a BOM-less script as ANSI, so a %LOCALAPPDATA% path that
    // contains non-ASCII characters would garble the focus script path embedded
    // below. A UTF-16LE BOM makes WSH decode this wrapper as Unicode instead.
    writeFileSync(FOCUS_VBS, String.fromCharCode(0xFEFF) + vbs, 'utf16le')
    writeFileSync(POPUP_SCRIPT, readFileSync(POPUP_SOURCE, 'utf8'), 'utf8')
    writeFileSync(WHALE_IMAGE, WHALE_PNG)
  } catch (error) {
    console.error('[attention-notifier] runtime files failed:', error && error.message)
  }
}

// Mirror of the DSH connection fence (dsh-client-connection isTrustedApiRequest):
// the Host must be one of ours, the request must not be cross-site, and a
// browser Origin, when present, must name the same authority.
function isLocalRequest(req) {
  const headers = req.headers || {}
  const host = headers.host
  if (typeof host !== 'string') return false
  let hostUrl
  try {
    hostUrl = new URL('http://' + host)
  } catch {
    return false
  }
  if (hostUrl.hostname !== '127.0.0.1' && hostUrl.hostname !== 'localhost' && hostUrl.hostname !== '[::1]') return false
  if (headers['sec-fetch-site'] === 'cross-site') return false
  const origin = headers.origin
  if (origin === undefined) return true
  try {
    const originUrl = new URL(origin)
    if (originUrl.protocol !== 'http:' && originUrl.protocol !== 'https:') return false
    return originUrl.host === new URL(originUrl.protocol + '//' + host).host
  } catch {
    return false
  }
}

// The focus handler reports the notified session here and the Client half polls
// it. Two authenticated carriers are registered: an exact Fetch route under
// `/api` (what the page's own fetch reaches) and the generic RPC channel (the
// fallback when that fetch cannot run). A local-only debug route exposes poll
// counters.
function installFocusChannel(ctx) {
  let pending = null
  let polls = 0
  let lastPollAt = 0
  const connection = ctx.get('connection')
  const webServer = ctx.get('webServer')

  const readPending = () => {
    polls += 1
    lastPollAt = Date.now()
    const current = pending
    pending = null
    return current
  }

  if (connection && connection.fetch && typeof connection.fetch.register === 'function') {
    const route = {
      path: PENDING_ROUTE,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: async (request) => {
        noteClientLanguage(requestLanguage(request))
        return Response.json(readPending(), { headers: { 'cache-control': 'no-store' } })
      },
    }
    try {
      ctx.effect(() => connection.fetch.register(route), 'attention-notifier: pending Fetch route')
    } catch (error) {
      console.error('[attention-notifier] pending route registration failed:', error && error.message)
    }
  }

  if (connection && connection.rpc && typeof connection.rpc.handle === 'function') {
    const handler = async (endpoint, payload) => {
      if (endpoint !== 'pending') {
        return {
          ok: false,
          error: { code: 'attention-notifier/unknown-endpoint', message: 'unknown endpoint', details: {} },
        }
      }
      if (payload && typeof payload === 'object') noteClientLanguage(payload.lang)
      return { ok: true, value: readPending() }
    }
    try {
      ctx.effect(() => connection.rpc.handle(CHANNEL, handler), 'attention-notifier: focus RPC channel')
    } catch (error) {
      console.error('[attention-notifier] focus channel registration failed:', error && error.message)
    }
  }

  if (webServer && typeof webServer.register === 'function') {
    // The focus report comes from a local PowerShell with no browser cookie, so
    // it can only authenticate by loopback; the focus script enforces the same
    // loopback rule on the origin it forwards. Host routes default to the
    // token-authenticated policy, so without the anonymous policy the Host
    // answers that cookie-less report with 401 and the click never selects the
    // notified session.
    const route = {
      kind: 'exact',
      path: FOCUS_ROUTE,
      auth: 'anonymous',
      handler: (req, res) => {
        if (req.method !== 'GET' || !isLocalRequest(req)) {
          res.writeHead(403)
          res.end()
          return
        }
        let sessionId = ''
        try {
          sessionId = new URL(req.url || '/', 'http://127.0.0.1').searchParams.get('session') || ''
        } catch {}
        if (!SESSION_PATTERN.test(sessionId)) {
          res.writeHead(400)
          res.end()
          return
        }
        pending = { sessionId, at: Date.now() }
        res.writeHead(204)
        res.end()
      },
    }
    try {
      ctx.effect(() => webServer.register(route), 'attention-notifier: focus route')
    } catch (error) {
      console.error('[attention-notifier] focus route registration failed:', error && error.message)
    }

    // The troubleshooting route is documented for a local browser or
    // PowerShell, which carry no page cookie either.
    const debugRoute = {
      kind: 'exact',
      path: DEBUG_ROUTE,
      auth: 'anonymous',
      handler: (req, res) => {
        if (req.method !== 'GET' || !isLocalRequest(req)) {
          res.writeHead(403)
          res.end()
          return
        }
        res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' })
        res.end(JSON.stringify({ polls, lastPollAt, hasPending: pending !== null }))
      },
    }
    try {
      ctx.effect(() => webServer.register(debugRoute), 'attention-notifier: debug route')
    } catch (error) {
      console.error('[attention-notifier] debug route registration failed:', error && error.message)
    }
  }
}

function notifyQuestion(ctx, request) {
  const questions = request && Array.isArray(request.questions) ? request.questions : []
  const sessionId = request && request.agent && typeof request.agent.id === 'string' ? request.agent.id : ''
  const plan = questions.find((item) => item && item.intent && item.intent.kind === 'plan-review')
  if (plan) {
    const heading = typeof plan.detail === 'string' ? firstHeading(plan.detail) : ''
    notifyDesktop(ctx, {
      kind: 'question',
      title: CARD_TEXT.plan.title,
      body: heading
        ? { zh: '计划「' + heading + '」等待你的批准', en: 'The plan "' + heading + '" awaits your approval' }
        : CARD_TEXT.plan.body,
      sessionId,
    })
    return
  }
  const texts = questions
    .map((item) => (item && typeof item.question === 'string' ? item.question.trim() : ''))
    .filter(Boolean)
  notifyDesktop(ctx, { kind: 'question', title: CARD_TEXT.question.title, body: questionBody(texts), sessionId })
}

// The question text is user content, so only the wrapper around it is local.
function questionBody(texts) {
  if (texts.length === 1) return { zh: truncate(texts[0]), en: truncate(texts[0]) }
  if (texts.length > 1) {
    return {
      zh: truncate(texts.join('；') + '（共 ' + texts.length + ' 个问题）'),
      en: truncate(texts.join('; ') + ' (' + texts.length + ' questions)'),
    }
  }
  return CARD_TEXT.question.body
}

function notifyApproval(ctx, request) {
  const toolName = request && typeof request.toolName === 'string' ? request.toolName : ''
  const reason = approvalReason(request)
  const sessionId = request && request.agent && typeof request.agent.id === 'string' ? request.agent.id : ''
  notifyDesktop(ctx, { kind: 'approval', title: CARD_TEXT.approval.title, body: approvalBody(toolName, reason), sessionId })
}

// DSH 0.2.1-rc.5 supplies localized approval copy in displayReason; the audited
// English reason stays the fallback for older Hosts and undecorated requests.
function approvalReason(request) {
  const display = request && request.displayReason && typeof request.displayReason === 'object' ? request.displayReason : undefined
  const fallback = request && typeof request.reason === 'string' ? request.reason.trim() : ''
  const pick = (language) => (display && typeof display[language] === 'string' ? display[language].trim() : '')
  return { zh: pick('zh') || fallback, en: pick('en') || fallback }
}

function approvalBody(toolName, reason) {
  return { zh: approvalBodyOne(toolName, reason.zh, 'zh'), en: approvalBodyOne(toolName, reason.en, 'en') }
}

function approvalBodyOne(toolName, reason, language) {
  if (toolName && reason) return truncate(toolName + (language === 'zh' ? '：' : ': ') + reason)
  if (toolName) return truncate(language === 'zh' ? '工具「' + toolName + '」需要你的允许' : 'Tool "' + toolName + '" needs your approval')
  if (reason) return truncate(reason)
  return CARD_TEXT.approval.body[language]
}

function errorBody(error) {
  const message = error instanceof Error ? error.message
    : typeof error === 'string' ? error
    : error && typeof error.message === 'string' ? error.message
    : ''
  if (!message) return CARD_TEXT.error.body
  return { zh: truncate('执行出错：' + message), en: truncate('Error: ' + message) }
}

// How long a recorded turn end still explains the next idle transition.
const TURN_END_TTL_MS = 60000

function installNotifications(ctx) {
  const agents = ctx.get('agents')
  const goals = ctx.get('goals')
  const running = new Set()
  const turnEnds = new Map()

  const agentId = (agent) => {
    if (!agent) return ''
    return typeof agent.id === 'string' ? agent.id : String(agent.id)
  }

  // Subagent turns and errors stay quiet: the registry no longer exposes tree
  // queries, so classify by the session header's durable origin instead.
  const isRootAgent = (agent) => agent?.session?.header?.origin !== 'subagent'

  // An armed active goal keeps the agent running on its own: the idle transition
  // that follows a round end is not "waiting for your input".
  const isGoalContinuing = (agent) => {
    if (!goals || typeof goals.get !== 'function') return false
    try {
      const goal = goals.get(agent)
      return goal != null && goal.phase === 'active' && goal.activation === 'armed'
    } catch {
      return false
    }
  }

  const rememberTurnEnd = (session, event) => {
    if (!session || !event || event.type !== 'turn/end') return
    const reason = event.data && event.data.reason
    if (!reason || typeof reason.kind !== 'string') return
    turnEnds.set(session.id, { kind: reason.kind, at: Date.now() })
  }

  const takeTurnEnd = (id) => {
    const record = turnEnds.get(id)
    turnEnds.delete(id)
    if (!record || Date.now() - record.at > TURN_END_TTL_MS) return ''
    return record.kind
  }

  // Seed the running set so an idle transition right after mount is not missed.
  if (agents && typeof agents.list === 'function') {
    try {
      const all = agents.list()
      if (Array.isArray(all)) {
        for (const agent of all) {
          if (agent && agent.status === 'running') running.add(agentId(agent))
        }
      }
    } catch {}
  }

  // Prepend so the notification is emitted before the composed answerer
  // claims the request; the answerer still receives it through next().
  ctx.on('user-questions/request', (request, next) => {
    try {
      notifyQuestion(ctx, request)
    } catch {}
    return next()
  }, { prepend: true })

  ctx.on('approval/request', (request, next) => {
    try {
      notifyApproval(ctx, request)
    } catch {}
    return next()
  }, { prepend: true })

  ctx.on('session/event', rememberTurnEnd)
  ctx.on('session/disposed', (session) => {
    if (session) turnEnds.delete(session.id)
  })

  ctx.on('agent/status', (payload) => {
    const agent = payload && payload.agent
    if (!agent) return
    const id = agentId(agent)
    if (payload.status === 'running') {
      running.add(id)
      return
    }
    if (payload.status !== 'idle' || !running.has(id)) return
    running.delete(id)
    const turnEnd = takeTurnEnd(id)
    if (!isRootAgent(agent) || isGoalContinuing(agent)) return
    if (turnEnd === 'error' || turnEnd === 'blocked') return
    const card = turnEnd === 'aborted' || turnEnd === 'interrupted' ? CARD_TEXT.interrupted : CARD_TEXT.done
    notifyDesktop(ctx, { kind: 'done', title: card.title, body: card.body, sessionId: id })
  })

  ctx.on('agent/error', (payload) => {
    const agent = payload && payload.agent
    if (!agent || !isRootAgent(agent)) return
    notifyDesktop(ctx, { kind: 'error', title: CARD_TEXT.error.title, body: errorBody(payload.error), sessionId: agentId(agent) })
  })
}

// Wait for the services this plugin hangs its routes and listeners on. Without
// this, a cold start can activate the row before `connection`/`webServer` exist,
// leaving the session-focus routes unregistered until the next reload.
export const inject = ['agents', 'connection', 'webServer']

export function apply(ctx) {
  if (process.platform !== 'win32') return
  ensureRuntimeFiles()
  installFocusChannel(ctx)
  installNotifications(ctx)
}
