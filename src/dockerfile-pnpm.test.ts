import fs from 'node:fs'
import path from 'node:path'

/**
 * Read a file at the repository root.
 *
 * @param file Path relative to the repository root
 * @returns File contents
 */
function readRoot(file: string): string {
  return fs.readFileSync(path.join(process.cwd(), file), 'utf8')
}

/**
 * Extract the first capture group, failing when the pattern does not match.
 *
 * @param text Text to search
 * @param pattern Pattern with one capture group
 * @returns The captured version
 */
function capture(text: string, pattern: RegExp): string {
  const match = pattern.exec(text)
  if (!match) throw new Error(`Pattern did not match: ${pattern}`)
  return match[1]
}

describe('pnpm version pins', () => {
  it('the Dockerfile image tag and the devcontainer match packageManager', () => {
    const packageManager = capture(
      readRoot('package.json'),
      /"packageManager": "pnpm@(\d+\.\d+\.\d+)/
    )
    const dockerfile = capture(
      readRoot('Dockerfile'),
      /^FROM ghcr\.io\/pnpm\/pnpm:(\d+\.\d+\.\d+)-alpine AS pnpm$/m
    )
    const devcontainer = capture(
      readRoot('.devcontainer/devcontainer.json'),
      /npm install -g pnpm@(\d+\.\d+\.\d+)/
    )

    expect(dockerfile).toBe(packageManager)
    expect(devcontainer).toBe(packageManager)
  })
})
