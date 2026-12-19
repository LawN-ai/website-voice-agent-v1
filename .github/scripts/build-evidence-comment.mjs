// Builds the PR evidence comment from the Playwright results and the agent report.
// Usage: node build-evidence-comment.mjs <e2e-dir> <agent-dir> <out-dir> <image-base-url>
// Writes <out-dir>/comment.md and copies the screenshots it shows into <out-dir>/.
//
// Playwright input (any test, see playwright.config.ts):
//   <e2e-dir>/results.json   Playwright's JSON reporter output: every test, pass/fail, errors
//   <e2e-dir>/test-results/  failure screenshots Playwright takes automatically
//   <e2e-dir>/*.png          extra screenshots a test chose to save as evidence
// Agent input: <agent-dir>/report.md, <agent-dir>/verdict.txt, <agent-dir>/*.png

import fs from 'node:fs'
import path from 'node:path'

const [e2eDir, agentDir, outDir, imageBaseUrl] = process.argv.slice(2)
const { STAGING_URL = '', RUN_URL = '', COMMIT_SHA = '', E2E_RESULT = '', AGENT_RESULT = '' } = process.env
const MAX_E2E_IMAGES = 6
const MAX_ERROR_CHARS = 220

function statusIcon(passed) {
  return passed ? '✅' : '❌'
}

function image(fileName, width = 640) {
  return `<img src="${imageBaseUrl}/${fileName}?raw=true" width="${width}" alt="${fileName}">`
}

function slugify(text) {
  return text.toLowerCase().replace(/[^a-z0-9.]+/g, '-').replace(/^-|-$/g, '')
}

// Copies a screenshot into the output folder under a unique, flat name; returns that name.
// (Playwright names every failure screenshot test-failed-1.png, so a counter keeps them apart.)
let publishedImages = 0
function publishImage(sourcePath, prefix) {
  publishedImages++
  const name = `${prefix}${publishedImages}-${slugify(path.basename(sourcePath))}`
  fs.copyFileSync(sourcePath, path.join(outDir, name))
  return name
}

// Attachment paths in results.json are absolute paths on the test runner; find the same file
// in the downloaded artifact by its path below "e2e-evidence/".
function localAttachmentPath(attachmentPath) {
  const marker = 'e2e-evidence/'
  const normalized = attachmentPath.replace(/\\/g, '/')
  const index = normalized.lastIndexOf(marker)
  if (index === -1) return null
  const local = path.join(e2eDir, normalized.slice(index + marker.length))
  return fs.existsSync(local) ? local : null
}

function cleanError(message = '') {
  const text = message.replace(/\u001b\[[0-9;]*m/g, '').split('\n').map(line => line.trim()).filter(Boolean).slice(0, 2).join(' ')
  const short = text.length > MAX_ERROR_CHARS ? `${text.slice(0, MAX_ERROR_CHARS)}…` : text
  return short.replace(/\|/g, '\\|')
}

// Flattens Playwright's nested suites into one row per test.
function collectTests(suite, titlePath = []) {
  const here = suite.title ? [...titlePath, suite.title] : titlePath
  const fromSpecs = (suite.specs ?? []).flatMap(spec => spec.tests.map(test => {
    const last = test.results[test.results.length - 1] ?? {}
    return {
      title: [...here, spec.title].join(' › '),
      status: test.status, // expected | unexpected | flaky | skipped
      error: cleanError(last.errors?.[0]?.message ?? last.error?.message),
      screenshots: (last.attachments ?? [])
        .filter(a => a.contentType === 'image/png' && a.path)
        .map(a => localAttachmentPath(a.path))
        .filter(Boolean),
    }
  }))
  return [...fromSpecs, ...(suite.suites ?? []).flatMap(child => collectTests(child, here))]
}

function readTests() {
  const file = path.join(e2eDir, 'results.json')
  if (!fs.existsSync(file)) return null
  const report = JSON.parse(fs.readFileSync(file, 'utf8'))
  return (report.suites ?? []).flatMap(suite => collectTests(suite))
}

function extraEvidenceImages() {
  if (!fs.existsSync(e2eDir)) return []
  return fs.readdirSync(e2eDir).filter(name => name.endsWith('.png')).sort().map(name => path.join(e2eDir, name))
}

function resultLabel(status) {
  if (status === 'expected') return '✅ pass'
  if (status === 'flaky') return '⚠️ flaky'
  if (status === 'skipped') return '➖ skipped'
  return '❌ fail'
}

function playwrightSection() {
  const tests = readTests()
  if (tests === null || (tests.length === 0 && E2E_RESULT === 'success')) {
    const icon = E2E_RESULT === 'success' ? '➖' : statusIcon(false)
    const note = E2E_RESULT === 'success'
      ? 'No e2e tests in `e2e/` yet.'
      : `No results were produced (job result: \`${E2E_RESULT}\`). Check the run log.`
    return `### ${icon} Automated tests (Playwright)\n\n${note}\n`
  }

  const failed = tests.filter(t => t.status === 'unexpected')
  const passed = tests.filter(t => t.status === 'expected')
  const lines = [
    `### ${statusIcon(failed.length === 0)} Automated tests (Playwright): ${passed.length} passed, ${failed.length} failed`,
    '',
    '| Test | Result | Why it failed |',
    '|---|---|---|',
    ...tests.map(t => `| ${t.title.replace(/\|/g, '\\|')} | ${resultLabel(t.status)} | ${t.status === 'unexpected' ? t.error : ''} |`),
    '',
  ]

  const shots = [
    ...failed.flatMap(t => t.screenshots.map(file => ({ file, caption: `❌ ${t.title}` }))),
    ...extraEvidenceImages().map(file => ({ file, caption: path.basename(file) })),
  ].slice(0, MAX_E2E_IMAGES)
  if (shots.length > 0) {
    lines.push('<details open><summary>Screenshots</summary>', '')
    for (const shot of shots) lines.push(`**${shot.caption}**`, '', image(publishImage(shot.file, 'e2e-')), '')
    lines.push('</details>', '')
  }
  return lines.join('\n')
}

function agentSection() {
  const reportPath = path.join(agentDir, 'report.md')
  const verdictPath = path.join(agentDir, 'verdict.txt')
  const verdict = fs.existsSync(verdictPath) ? fs.readFileSync(verdictPath, 'utf8').trim() : 'MISSING'
  const lines = [`### ${statusIcon(verdict === 'PASS')} Claude agent verification (verdict: \`${verdict}\`)`, '']
  if (fs.existsSync(reportPath)) {
    lines.push(fs.readFileSync(reportPath, 'utf8').trim().replace(/^## /m, '#### '), '')
  } else {
    lines.push(`The agent did not write a report (job result: \`${AGENT_RESULT}\`). Check the run log.`, '')
  }
  const images = fs.existsSync(agentDir) ? fs.readdirSync(agentDir).filter(name => name.endsWith('.png')).sort() : []
  if (images.length > 0) {
    lines.push('<details open><summary>Agent screenshots</summary>', '')
    for (const name of images) lines.push(`**${name}**`, '', image(publishImage(path.join(agentDir, name), 'agent-')), '')
    lines.push('</details>', '')
  }
  return lines.join('\n')
}

fs.mkdirSync(outDir, { recursive: true })

const comment = [
  '<!-- pr-staging-evidence -->',
  '## Staging verification evidence',
  '',
  `**Staging:** ${STAGING_URL} · **Commit:** \`${COMMIT_SHA.slice(0, 7)}\` · **Run:** [logs and artifacts](${RUN_URL})`,
  '',
  playwrightSection(),
  agentSection(),
  '_Review the evidence above before merging. Staging keeps this PR\'s build until another PR deploys over it._',
].join('\n')

fs.writeFileSync(path.join(outDir, 'comment.md'), comment)
console.log(comment)
