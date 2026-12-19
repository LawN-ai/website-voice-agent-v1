// Builds the issue comment from the reproduction agent's report and screenshots.
// Usage: node build-issue-comment.mjs <agent-dir> <out-dir> <image-base-url>
// Writes <out-dir>/comment.md and copies the screenshots into <out-dir>/.

import fs from 'node:fs'
import path from 'node:path'

const [agentDir, outDir, imageBaseUrl] = process.argv.slice(2)
const { APP_URL = '', RUN_URL = '', AGENT_RESULT = '' } = process.env

const VERDICT_LABELS = {
  CONFIRMED: '🐞 Bug confirmed',
  NOT_REPRODUCED: '❔ Could not reproduce',
  NEEDS_INFO: '📝 More information needed',
}

function readIfExists(file) {
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8').trim() : null
}

fs.mkdirSync(outDir, { recursive: true })
const verdict = readIfExists(path.join(agentDir, 'verdict.txt')) ?? 'MISSING'
const report = readIfExists(path.join(agentDir, 'report.md'))
const images = fs.existsSync(agentDir) ? fs.readdirSync(agentDir).filter(name => name.endsWith('.png')).sort() : []
for (const name of images) fs.copyFileSync(path.join(agentDir, name), path.join(outDir, name))

const lines = [
  '<!-- issue-reproduction -->',
  `## ${VERDICT_LABELS[verdict] ?? `⚠️ No verdict (\`${verdict}\`)`}`,
  '',
  `Checked on **${APP_URL}** by the reproduction agent · [run log](${RUN_URL})`,
  '',
  report ? report.replace(/^## /m, '### ') : `The agent did not write a report (job result: \`${AGENT_RESULT}\`). Check the run log.`,
  '',
]
if (images.length > 0) {
  lines.push('<details open><summary>Screenshots</summary>', '')
  for (const name of images) {
    lines.push(`**${name}**`, '', `<img src="${imageBaseUrl}/${name}?raw=true" width="640" alt="${name}">`, '')
  }
  lines.push('</details>', '')
}
if (verdict === 'CONFIRMED') {
  lines.push('_Next step: fix it on a bugfix branch and open a PR. The PR is checked on staging automatically._')
} else if (verdict === 'NEEDS_INFO') {
  lines.push('_Next step: add the missing details to the issue, then add the `reproduce` label to run this check again._')
}

const comment = lines.join('\n')
fs.writeFileSync(path.join(outDir, 'comment.md'), comment)
console.log(comment)
