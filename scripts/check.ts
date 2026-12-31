// Runs every check for both apps side by side, then prints the output of those that failed.
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const tasks = [
  ['backend', 'typecheck'],
  ['backend', 'lint'],
  ['backend', 'test'],
  ['frontend', 'typecheck'],
  ['frontend', 'lint'],
  ['frontend', 'test'],
  ['frontend', 'build'],
  ['frontend', 'e2e'],
] as const

const npm = process.env.npm_execpath
if (!npm) throw new Error('Run this with `npm run check`.')

function run(app: string, script: string) {
  const started = Date.now()
  const child = spawn(process.execPath, [npm!, 'run', script], {
    cwd: fileURLToPath(new URL(`../${app}`, import.meta.url)),
  })
  let output = ''
  for (const stream of [child.stdout, child.stderr]) {
    stream.setEncoding('utf8').on('data', (text: string) => (output += text))
  }

  return new Promise<{ name: string; ok: boolean; output: string }>((resolve) => {
    child.on('close', (code) => {
      const name = `${app} ${script}`
      const seconds = ((Date.now() - started) / 1000).toFixed(1)
      console.log(`${code === 0 ? 'pass' : 'FAIL'}  ${name}  (${seconds}s)`)
      resolve({ name, ok: code === 0, output })
    })
  })
}

const results = await Promise.all(tasks.map(([app, script]) => run(app, script)))
const failed = results.filter((result) => !result.ok)

for (const { name, output } of failed) console.log(`\n--- ${name} ---\n${output}`)
console.log(failed.length ? `\n${failed.length} of ${results.length} checks failed.` : '\nAll checks passed.')
process.exitCode = failed.length ? 1 : 0
