import { statSync } from 'node:fs'

// ai/plan.md is the current state and next steps, not a log. Keep it small enough
// that every agent can read it at the start of a task.
const limit = 16 * 1024
const size = statSync('ai/plan.md').size
if (size > limit) {
  console.error(
    `ai/plan.md is ${(size / 1024).toFixed(1)} KB; keep it under 16 KB. ` +
      'Rewrite it as current state and next steps; drop history (git log keeps it).',
  )
  process.exitCode = 1
}
