// Builds the PR evidence comment from the Playwright results and the agent report.
// Usage: node build-evidence-comment.mjs <e2e-dir> <agent-dir> <out-dir> <image-base-url>
// Writes <out-dir>/comment.md and copies every screenshot into <out-dir>/ with a prefix.

import fs from 'node:fs'
import path from 'node:path'

const [e2eDir, agentDir, outDir, imageBaseUrl] = process.argv.slice(2)
const { STAGING_URL = '', RUN_URL = '', COMMIT_SHA = '', E2E_RESULT = '', AGENT_RESULT = '' } = process.env

function readJsonFiles(dir) {
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir)
    .filter(name => name.startsWith('results') && name.endsWith('.json'))
    .flatMap(name => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8')))
}

function copyImages(dir, prefix) {
  if (!fs.existsSync(dir)) return []
  const images = fs.readdirSync(dir).filter(name => name.endsWith('.png')).sort()
  for (const name of images) {
    fs.copyFileSync(path.join(dir, name), path.join(outDir, `${prefix}${name}`))
  }
  return images
}

function image(fileName, prefix, width = 640) {
  return `<img src="${imageBaseUrl}/${prefix}${fileName}?raw=true" width="${width}" alt="${fileName}">`
}

function statusIcon(passed) {
  return passed ? '✅' : '❌'
}

function worstGap(row) {
  return Math.min(row.leftGap, row.rightGap)
}

function describeWorst(row) {
  if (row.pass) return 'all fully visible'
  const side = row.leftGap < row.rightGap ? 'left' : 'right'
  return `"${row.product}" from ${row.from}: ${Math.abs(worstGap(row))}px past the ${side} edge`
}

function groupByPageAndWidth(rows) {
  const groups = new Map()
  for (const row of rows) {
    const key = `${row.page}|${row.width}`
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(row)
  }
  return [...groups.values()].sort((a, b) =>
    a[0].page.localeCompare(b[0].page) || a[0].width - b[0].width)
}

function pickScreenshotRow(rows) {
  return rows.find(row => !row.pass && row.screenshot) ?? rows.find(row => row.screenshot)
}

function playwrightSection(rows) {
  if (rows.length === 0) {
    return `### ${statusIcon(false)} Automated test (Playwright)\n\nNo results were produced (job result: \`${E2E_RESULT}\`). Check the run log.\n`
  }
  const groups = groupByPageAndWidth(rows)
  const allPassed = rows.every(row => row.pass)
  const lines = [
    `### ${statusIcon(allPassed)} Automated test (Playwright)`,
    '',
    'Calls `window.scrollToProduct(name)` for every product, from both ends of the carousel, plus card-to-card moves from real bug reports, and checks the card is fully inside it.',
    '',
    '| Page | Viewport | Checks passed | Worst case |',
    '|---|---|---|---|',
  ]
  for (const group of groups) {
    const passed = group.filter(row => row.pass).length
    const worst = group.reduce((a, b) => (worstGap(b) < worstGap(a) ? b : a))
    lines.push(`| \`${group[0].page}\` | ${group[0].width}px | ${statusIcon(passed === group.length)} ${passed}/${group.length} | ${describeWorst(worst)} |`)
  }
  lines.push('', '<details open><summary>Screenshots (first failure, or a sample when all passed)</summary>', '')
  for (const group of groups) {
    const row = pickScreenshotRow(group)
    if (!row) continue
    lines.push(`**\`${row.page}\` @ ${row.width}px** — requested "${row.product}" from ${row.from} (${statusIcon(row.pass)})`, '', image(row.screenshot, 'e2e-'), '')
  }
  lines.push('</details>', '')
  return lines.join('\n')
}

function agentSection(images) {
  const reportPath = path.join(agentDir, 'report.md')
  const verdictPath = path.join(agentDir, 'verdict.txt')
  const verdict = fs.existsSync(verdictPath) ? fs.readFileSync(verdictPath, 'utf8').trim() : 'MISSING'
  const lines = [`### ${statusIcon(verdict === 'PASS')} Claude agent verification (verdict: \`${verdict}\`)`, '']
  if (fs.existsSync(reportPath)) {
    lines.push(fs.readFileSync(reportPath, 'utf8').trim().replace(/^## /m, '#### '), '')
  } else {
    lines.push(`The agent did not write a report (job result: \`${AGENT_RESULT}\`). Check the run log.`, '')
  }
  if (images.length > 0) {
    lines.push('<details open><summary>Agent screenshots</summary>', '')
    for (const name of images) lines.push(`**${name}**`, '', image(name, 'agent-'), '')
    lines.push('</details>', '')
  }
  return lines.join('\n')
}

fs.mkdirSync(outDir, { recursive: true })
copyImages(e2eDir, 'e2e-')
const agentImages = copyImages(agentDir, 'agent-')

const comment = [
  '<!-- pr-staging-evidence -->',
  '## Staging verification evidence',
  '',
  `**Staging:** ${STAGING_URL} · **Commit:** \`${COMMIT_SHA.slice(0, 7)}\` · **Run:** [logs and artifacts](${RUN_URL})`,
  '',
  playwrightSection(readJsonFiles(e2eDir)),
  agentSection(agentImages),
  '_Review the evidence above before merging. Staging keeps this PR\'s build until another PR deploys over it._',
].join('\n')

fs.writeFileSync(path.join(outDir, 'comment.md'), comment)
console.log(comment)
