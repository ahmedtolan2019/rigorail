import { auditArchitecture } from './architecture-audit.mjs'
const { files, issues, portable } = auditArchitecture(process.cwd())
if (process.argv.includes('--portable')) {
  // The portable core a native app copies unchanged (docs/porting-to-expo.md).
  console.log(portable.map((file) => `src/${file}`).join('\n'))
} else if (issues.length) {
  console.error(issues.join('\n'))
  process.exitCode = 1
} else
  console.log(
    `Architecture passed: ${files} files (${portable.length} portable); layers, module contracts, imports, portable core and runtime cycles checked.`,
  )
