import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { expect, it } from 'vitest'

// Nothing central gates the signed-in routes, so every page, route handler
// and server action checks the session itself (see src/lib/session.ts).

// A call to either of the two helpers in src/lib/session.ts.
const sessionCheck = /\brequire(?:Session|OrganizationId)\(/

// Open without a session, on purpose. Adding a file here is a decision:
// say in the PR what protects it instead (a token, a signature, nothing).
const publicEntries = [
  'src/app/(auth)/forgot-password/page.tsx',
  'src/app/(auth)/reset-password/page.tsx',
  'src/app/(auth)/sign-in/page.tsx',
  'src/app/(auth)/sign-up/page.tsx',
  'src/app/(legal)/impressum/page.tsx',
  'src/app/(legal)/privacy/page.tsx',
  'src/app/(legal)/terms/page.tsx',
  'src/app/api/auth/[...all]/route.ts',
  // Protected by CRON_SECRET.
  'src/app/api/cron/reminders/route.ts',
  'src/app/i/[token]/page.tsx',
  'src/app/i/[token]/pdf/route.ts',
  'src/app/page.tsx',
]

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) return sourceFiles(path)
    return /\.tsx?$/.test(entry.name) ? [path] : []
  })
}

function appFiles(directory: string) {
  return sourceFiles(directory).map((path) =>
    relative('.', path).split(sep).join('/'),
  )
}

const isPageOrRoute = (path: string) =>
  /(?:^|\/)(?:page\.tsx|route\.ts)$/.test(path)

it('every signed-in page and route handler checks the session itself', () => {
  const unguarded = appFiles('src/app/(app)')
    .filter(isPageOrRoute)
    .filter((path) => !sessionCheck.test(readFileSync(path, 'utf8')))

  expect(unguarded).toEqual([])
})

it('every server action checks the session itself', () => {
  const actionFiles = appFiles('src/app').filter((path) =>
    /(?:^|\/)actions\.ts$/.test(path),
  )
  const unguarded: string[] = []

  for (const path of actionFiles) {
    const source = readFileSync(path, 'utf8')
    expect(source, path).toMatch(/^'use server'/)

    const exports = Array.from(
      source.matchAll(/^export async function (\w+)/gm),
    )
    expect(exports.length, path).toBeGreaterThan(0)

    for (let i = 0; i < exports.length; i++) {
      const start = exports[i].index
      const end = exports[i + 1]?.index ?? source.length
      const chunk = source.slice(start, end)
      if (!sessionCheck.test(chunk)) {
        unguarded.push(`${path}: ${exports[i][1]}`)
      }
    }
  }

  expect(unguarded).toEqual([])
})

it('only the listed pages and routes are open to signed-out visitors', () => {
  const open = appFiles('src/app')
    .filter((path) => !path.startsWith('src/app/(app)/'))
    .filter(isPageOrRoute)

  expect(open.toSorted()).toEqual(publicEntries.toSorted())
})
