import type { On } from 'claude-code'
import { describe, type Engine, expect, test, tier } from 'claude-code/testing'

import { BMPS, engineRow, TINY_GIF, TINY_JPEG, TINY_PNG, VIEWPORT, WEBPS } from './fixtures'

tier('user')

const TOOL = 'mcp__images__show_image'
const MIB = 1024 * 1024

// A disk of these files, each its base64 and, when given, the size stat reports.
const disk = (on: On, files: Record<string, { base64: string; size?: number }>) => {
  const reads: string[] = []

  on('fs.exists', ($, e) => ({ value: e.path in files }))
  on('fs.stat', ($, e) => {
    const found = files[e.path]

    if (!found) {
      return { deny: `ENOENT: ${e.path}` }
    }

    return {
      value: { kind: 'file' as const, size: found.size ?? (found.base64.length * 3) / 4, mtimeMs: 0, isLink: false },
    }
  })
  on('fs.read', ($, e) => {
    reads.push(e.path)
    const found = files[e.path]

    return found ? { value: { base64: found.base64 } } : { deny: `ENOENT: ${e.path}` }
  })

  return reads
}

const start = async ($: Engine, on: On) => {
  const registered: string[] = []
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('command.register', ($, e) => ({ value: { command: e.name } }))
  on('tool.register', ($, e) => {
    registered.push(e.name)

    return { value: { tool: `mcp__images__${e.name}` } }
  })
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  return registered
}

const show = async ($: Engine, path: string) => (await $.tool.call({ tool: TOOL, path })).result

const showRow = (path: string, text: string) => ({
  tool_use_id: 'show-1',
  tool: TOOL,
  input: { path },
  isRunning: false,
  isErrored: false,
  isInterrupted: false,
  output: [{ type: 'text', text }],
})

describe('show-image', () => {
  test('the session registers show_image', async ($, on) => {
    expect(await start($, on)).toEqual(['show_image'])
  })

  test('showing a PNG answers the model with text alone: its name and size', async ($, on) => {
    disk(on, { '/work/shot.png': { base64: TINY_PNG } })
    await start($, on)

    expect(await show($, '/work/shot.png')).toEqual([
      { type: 'text', text: 'Drew shot.png (16×12 PNG) for the user under this call. The image was not sent to you.' },
    ])
  })

  test('a JPEG, a GIF, a WebP and a BMP each draw', async ($, on) => {
    disk(on, {
      '/work/a.jpg': { base64: TINY_JPEG },
      '/work/b.gif': { base64: TINY_GIF },
      '/work/c.webp': { base64: WEBPS.LOSSLESS },
      '/work/d.bmp': { base64: BMPS.RGBA32 },
    })
    await start($, on)

    const texts = await Promise.all(
      ['/work/a.jpg', '/work/b.gif', '/work/c.webp', '/work/d.bmp'].map(async (path) => {
        const [block] = (await show($, path)) as [{ text: string }]

        return block.text.slice(0, block.text.indexOf(')') + 1)
      }),
    )

    expect(texts).toEqual([
      'Drew a.jpg (16×12 JPEG)',
      'Drew b.gif (16×12 GIF)',
      'Drew c.webp (2×2 WebP)',
      'Drew d.bmp (2×2 BMP)',
    ])
  })

  test('the type is read from the bytes, not the name', async ($, on) => {
    disk(on, { '/work/really-a-png.jpg': { base64: TINY_PNG } })
    await start($, on)

    expect(JSON.stringify(await show($, '/work/really-a-png.jpg'))).toContain('(16×12 PNG)')
  })

  test('a missing file is answered with text that says so', async ($, on) => {
    disk(on, {})
    await start($, on)

    expect(await show($, '/work/gone.png')).toEqual([{ type: 'text', text: 'No file at /work/gone.png.' }])
  })

  test('a file of another type is answered with the types it draws', async ($, on) => {
    disk(on, { '/work/notes.txt': { base64: btoa('just some text') } })
    await start($, on)

    expect(await show($, '/work/notes.txt')).toEqual([
      { type: 'text', text: 'notes.txt is not a PNG, JPEG, GIF, WebP or BMP file, so it is not drawn.' },
    ])
  })

  test('a file that does not decode says why', async ($, on) => {
    disk(on, { '/work/r.bmp': { base64: BMPS.RLE8 } })
    await start($, on)

    expect(await show($, '/work/r.bmp')).toEqual([
      { type: 'text', text: 'r.bmp is not drawn: it did not decode: RLE-compressed BMPs are not unpacked here.' },
    ])
  })

  test('a file over 4 MiB is answered with text, unread', async ($, on) => {
    const reads = disk(on, { '/work/huge.png': { base64: TINY_PNG, size: 5 * MIB } })
    await start($, on)

    expect(await show($, '/work/huge.png')).toEqual([
      { type: 'text', text: 'huge.png is 5.0 MiB; show_image reads files up to 4 MiB, so it is not drawn.' },
    ])
    expect(reads).toEqual([])
  })

  test('/images off says the picture was not drawn', async ($, on) => {
    disk(on, { '/work/shot.png': { base64: TINY_PNG } })
    await start($, on)
    await $.command.run({
      command: 'images',
      args: 'off',
      origin: { kind: 'composer' },
      presentation: { isFullscreen: true, columns: 100 },
    })

    expect(await show($, '/work/shot.png')).toEqual([
      { type: 'text', text: 'Pictures are off for this session (/images off), so shot.png (16×12 PNG) was not drawn.' },
    ])
  })

  test("the call's row draws the file under it", async ($, on) => {
    engineRow(on)
    disk(on, { '/work/shot.png': { base64: TINY_PNG } })

    const ui = await $.ui.mount({
      plugin: 'images',
      surface: 'terminal',
      component: 'ToolUse',
      requestId: 'show-1',
      props: showRow('/work/shot.png', 'Drew shot.png'),
      viewport: VIEWPORT,
    })

    expect((await ui.find({ type: 'Image' }))?.props).toMatchObject({
      source: { png: TINY_PNG },
      alt: 'shot.png · 16×12',
    })
  })

  test("a collapsed group draws a show_image call's file under its line", async ($, on) => {
    engineRow(on)
    disk(on, { '/work/shot.png': { base64: TINY_PNG } })

    const ui = await $.ui.mount({
      plugin: 'images',
      surface: 'terminal',
      component: 'ToolGroup',
      props: { calls: [showRow('/work/shot.png', 'Drew shot.png')], isActive: false, isExpanded: false },
      viewport: VIEWPORT,
    })

    expect((await ui.find({ type: 'Image' }))?.props.alt).toBe('shot.png · 16×12')
  })

  test('a row whose file is gone draws the row alone', async ($, on) => {
    engineRow(on)
    disk(on, {})

    const ui = await $.ui.mount({
      plugin: 'images',
      surface: 'terminal',
      component: 'ToolUse',
      requestId: 'show-1',
      props: showRow('/work/gone.png', 'No file at /work/gone.png.'),
      viewport: VIEWPORT,
    })

    expect(await ui.drawn()).toMatchObject({ type: 'Text', children: ['engine ToolUse'] })
  })
})
