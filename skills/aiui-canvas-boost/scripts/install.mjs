#!/usr/bin/env node
// Installs only this skill's local, versioned files. No downloads or app edits.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'

const args = process.argv.slice(2)
const extras = args.slice(1)
if (!args.length || args[0].startsWith('-') || extras.some(x => !['--layers', '--lines'].includes(x))) {
  console.error('Usage: node install.mjs <app/lib-directory> [--layers] [--lines]')
  process.exitCode = 2
} else {
  const target = resolve(args[0])
  const files = [
    ['canvas-boost.js', '../assets/canvas-boost.js'],
    ['canvas-boost.LICENSE', '../LICENSE']
  ]
  if (extras.includes('--layers')) files.push(['canvas-layers.js', '../assets/canvas-layers.js'])
  if (extras.includes('--lines')) files.push(['canvas-lines.js', '../assets/canvas-lines.js'], ['canvas-trace.ts', '../assets/canvas-trace.ts'])
  const pending = []
  for (const [name, source] of files) {
    const bytes = await readFile(new URL(source, import.meta.url))
    const path = join(target, name)
    try {
      if (!(await readFile(path)).equals(bytes)) throw new Error('Refusing to replace ' + path)
    } catch (err) {
      if (err.code !== 'ENOENT') throw err
      pending.push({ path, bytes })
    }
  }
  await mkdir(target, { recursive: true })
  for (const { path, bytes } of pending) {
    await writeFile(path, bytes, { flag: 'wx' })
    console.log('Created', path)
  }
  if (!pending.length) console.log('Already installed')
}
