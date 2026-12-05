import { describe, type Engine, expect, test, tier } from 'claude-code/testing'

import { MAX_SOURCE_BYTES } from '../hooks/limits'
import { engineRow, MEDIUM_JPEG, readRow, TINY_GIF, TINY_JPEG, TINY_PNG, VIEWPORT, WEBPS } from './fixtures'

tier('user')

const PRESENTATION = { isFullscreen: true, columns: 100 }

const mountRow = ($: Engine, props: ReturnType<typeof readRow>, surface: 'terminal' | 'desktop' = 'terminal') =>
  $.ui.mount({
    plugin: 'images',
    surface,
    component: 'ToolUse',
    requestId: props.tool_use_id,
    props,
    viewport: VIEWPORT,
  })

describe('register', () => {
  test('a Read of a PNG draws it under the row as the PNG it is', async ($, on) => {
    engineRow(on)
    const ui = await mountRow($, readRow('png', 'image/png', TINY_PNG, '/work/shot.png'))
    const image = await ui.find({ type: 'Image' })

    expect(await ui.find({ type: 'Text', text: 'engine ToolUse' })).toBeDefined()
    expect(image?.props).toEqual({
      source: { png: TINY_PNG },
      columns: 2,
      rows: 1,
      alt: 'shot.png · 16×12',
    })
  })

  test('a Read of a JPEG draws its decoded pixels', async ($, on) => {
    engineRow(on)
    const ui = await mountRow($, readRow('jpeg', 'image/jpeg', TINY_JPEG))
    const source = (await ui.find({ type: 'Image' }))?.props.source as {
      rgba: string
      width: number
      height: number
    }

    expect(source.width).toBe(16)
    expect(source.height).toBe(12)
    expect(Uint8Array.fromBase64(source.rgba).length).toBe(16 * 12 * 4)
  })

  test("a Read of a GIF draws its first frame's pixels", async ($, on) => {
    engineRow(on)
    const ui = await mountRow($, readRow('gif', 'image/gif', TINY_GIF))
    const source = (await ui.find({ type: 'Image' }))?.props.source as {
      rgba: string
    }

    expect(Uint8Array.fromBase64(source.rgba).length).toBe(16 * 12 * 4)
  })

  test('a Read of a WebP draws its decoded pixels', async ($, on) => {
    engineRow(on)
    const ui = await mountRow($, readRow('webp', 'image/webp', WEBPS.LOSSLESS, '/work/a.webp'))
    const image = await ui.find({ type: 'Image' })

    expect(image?.props.alt).toBe('a.webp · 2×2')
    expect(Uint8Array.fromBase64((image?.props.source as { rgba: string }).rgba).length).toBe(2 * 2 * 4)
  })

  test('a type without a decoder says why it is not drawn', async ($, on) => {
    engineRow(on)
    const ui = await mountRow($, readRow('tiff', 'image/tiff', TINY_PNG, '/work/a.tiff'))

    expect(await ui.find({ type: 'Image' })).toBeUndefined()
    expect((await ui.find({ type: 'Text', text: /a\.tiff not drawn/ }))?.text).toBe(
      'a.tiff not drawn: no decoder for image/tiff here',
    )
  })

  test('a JPEG that does not decode says so', async ($, on) => {
    engineRow(on)
    const ui = await mountRow($, readRow('bad', 'image/jpeg', 'AAAA', '/work/bad.jpg'))

    expect(await ui.find({ type: 'Text', text: /^bad\.jpg not drawn: it did not decode/ })).toBeDefined()
  })

  test('a Read of text draws the row alone', async ($, on) => {
    engineRow(on)
    const ui = await mountRow($, {
      ...readRow('text', 'image/png', TINY_PNG),
      output: { type: 'text', file: { content: 'hi' } },
    })

    expect(await ui.drawn()).toMatchObject({ type: 'Text', children: ['engine ToolUse'] })
  })

  test('the desktop draws its own row, untouched', async ($, on) => {
    engineRow(on)
    const ui = await mountRow($, readRow('desk', 'image/png', TINY_PNG), 'desktop')

    expect(await ui.drawn()).toMatchObject({ type: 'Text', children: ['engine ToolUse'] })
  })

  test("a collapsed group draws each Read's picture under its line", async ($, on) => {
    engineRow(on)
    const calls = [
      readRow('one', 'image/png', TINY_PNG),
      { ...readRow('two', 'image/png', TINY_PNG), tool: 'Grep', output: { numFiles: 0 } },
      readRow('three', 'image/gif', TINY_GIF),
    ]

    const ui = await $.ui.mount({
      plugin: 'images',
      surface: 'terminal',
      component: 'ToolGroup',
      props: { calls, isActive: false, isExpanded: false },
      viewport: VIEWPORT,
    })

    expect((await ui.findAll({ type: 'Image' })).map((image) => image.props.alt)).toEqual([
      'one.img · 16×12',
      'three.img · 16×12',
    ])
  })

  test("a group's pictures share one drawing's 2 MiB of source", async ($, on) => {
    engineRow(on)
    const calls = ['one', 'two', 'three'].map((id) => readRow(id, 'image/jpeg', MEDIUM_JPEG))

    const ui = await $.ui.mount({
      plugin: 'images',
      surface: 'terminal',
      component: 'ToolGroup',
      props: { calls, isActive: false, isExpanded: false },
      viewport: VIEWPORT,
    })

    const bytes = (await ui.findAll({ type: 'Image' })).map(
      (image) => Uint8Array.fromBase64((image.props.source as { rgba: string }).rgba).length,
    )

    expect(bytes).toHaveLength(3)
    expect(bytes.reduce((sum, each) => sum + each, 0)).toBeLessThanOrEqual(MAX_SOURCE_BYTES)
  })

  test('pressing the caption hides the picture, and again shows it', async ($, on) => {
    engineRow(on)
    const ui = await mountRow($, readRow('shot', 'image/png', TINY_PNG, '/work/shot.png'))

    await ui.press({ key: 'shot#0' })

    expect(await ui.find({ type: 'Image' })).toBeUndefined()
    expect((await ui.find({ type: 'Button' }))?.text).toBe('▸ shot.png · 16×12')

    await ui.press({ key: 'shot#0' })

    expect(await ui.find({ type: 'Image' })).toBeDefined()
    expect((await ui.find({ type: 'Button' }))?.text).toBe('▾ shot.png · 16×12')
  })

  test('pressing expand grows the picture to the chat window, and shrink fits it back', async ($, on) => {
    engineRow(on)
    const ui = await mountRow($, readRow('shot', 'image/png', TINY_PNG, '/work/shot.png'))

    await ui.press({ key: 'shot#0:expand' })

    expect((await ui.find({ type: 'Image' }))?.props).toMatchObject({ columns: 91, rows: 34 })
    expect((await ui.find({ type: 'Button', key: 'shot#0:expand' }))?.text).toBe('⤡ shrink')

    await ui.press({ key: 'shot#0:expand' })

    expect((await ui.find({ type: 'Image' }))?.props).toMatchObject({ columns: 2, rows: 1 })
    expect((await ui.find({ type: 'Button', key: 'shot#0:expand' }))?.text).toBe('⤢ expand')
  })

  test('a hidden picture offers no expand', async ($, on) => {
    engineRow(on)
    const ui = await mountRow($, readRow('shot', 'image/png', TINY_PNG, '/work/shot.png'))

    expect(await ui.find({ type: 'Button', key: 'shot#0:expand' })).toBeDefined()

    await ui.press({ key: 'shot#0' })

    expect(await ui.find({ type: 'Button', key: 'shot#0:expand' })).toBeUndefined()
  })

  test("a picture hidden under a group's line stays hidden on its call's row", async ($, on) => {
    engineRow(on)
    const row = readRow('both', 'image/png', TINY_PNG)

    const group = await $.ui.mount({
      plugin: 'images',
      surface: 'terminal',
      component: 'ToolGroup',
      props: { calls: [row], isActive: false, isExpanded: false },
      viewport: VIEWPORT,
    })

    await group.press({ key: 'both#0' })

    expect(await (await mountRow($, row)).find({ type: 'Image' })).toBeUndefined()
  })

  test("an MCP tool's image blocks draw under its row, each named for the tool", async ($, on) => {
    engineRow(on)
    const image = { type: 'image', source: { type: 'base64', media_type: 'image/png', data: TINY_PNG } }

    const ui = await mountRow($, {
      ...readRow('mcp', 'image/png', TINY_PNG),
      tool: 'mcp__shots__screenshot',
      output: [{ type: 'text', text: 'two shots' }, image, image],
    })

    expect((await ui.findAll({ type: 'Image' })).map((found) => found.props.alt)).toEqual([
      'screenshot 1 · 16×12',
      'screenshot 2 · 16×12',
    ])
  })

  test('an image pasted into a prompt draws under it', async ($, on) => {
    engineRow(on)
    on('session.messages', () => ({
      value: [
        { role: 'user' as const, content: [{ type: 'text', text: 'earlier' }] },
        {
          role: 'user' as const,
          content: [
            { type: 'text', text: '[Image #1] what is this?' },
            { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: TINY_JPEG } },
          ],
        },
      ],
    }))

    const ui = await $.ui.mount({
      plugin: 'images',
      surface: 'terminal',
      component: 'UserMessage',
      requestId: 'message-1',
      props: { text: '[Image #1] what is this?', origin: { kind: 'composer' }, isExpanded: false },
      viewport: VIEWPORT,
    })

    expect((await ui.find({ type: 'Image' }))?.props.alt).toBe('Image #1 · 16×12')
    expect((await ui.find({ type: 'Button' }))?.key).toBe('message-1#0')
  })

  test("pasted images are named by their prompt's markers, in the paste order the blocks keep", async ($, on) => {
    engineRow(on)
    const text = '[Image #4] after [Image #3], compare these'
    on('session.messages', () => ({
      value: [
        {
          role: 'user' as const,
          content: [
            { type: 'text', text },
            { type: 'image', source: { type: 'base64', media_type: 'image/png', data: TINY_PNG } },
            { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: TINY_JPEG } },
          ],
        },
      ],
    }))

    const ui = await $.ui.mount({
      plugin: 'images',
      surface: 'terminal',
      component: 'UserMessage',
      requestId: 'message-3',
      props: { text, origin: { kind: 'composer' }, isExpanded: false },
      viewport: VIEWPORT,
    })

    expect((await ui.findAll({ type: 'Image' })).map((image) => image.props.alt)).toEqual([
      'Image #3 · 16×12',
      'Image #4 · 16×12',
    ])
  })

  test('a WebP pasted into a prompt draws under it', async ($, on) => {
    engineRow(on)
    on('session.messages', () => ({
      value: [
        {
          role: 'user' as const,
          content: [
            { type: 'text', text: '[Image #1] this one' },
            { type: 'image', source: { type: 'base64', media_type: 'image/webp', data: WEBPS.LOSSY } },
          ],
        },
      ],
    }))

    const ui = await $.ui.mount({
      plugin: 'images',
      surface: 'terminal',
      component: 'UserMessage',
      requestId: 'message-webp',
      props: { text: '[Image #1] this one', origin: { kind: 'composer' }, isExpanded: false },
      viewport: VIEWPORT,
    })

    expect((await ui.find({ type: 'Image' }))?.props.alt).toBe('Image #1 · 16×12')
  })

  test('a prompt whose message is not stored yet draws its row alone', async ($, on) => {
    engineRow(on)
    on('session.messages', () => ({ value: [] }))

    const ui = await $.ui.mount({
      plugin: 'images',
      surface: 'terminal',
      component: 'UserMessage',
      props: { text: '[Image #1] what is this?', origin: { kind: 'composer' }, isExpanded: false },
      viewport: VIEWPORT,
    })

    expect(await ui.drawn()).toMatchObject({ type: 'Text', children: ['engine UserMessage'] })
  })

  test('the session registers /images', async ($, on) => {
    const registered: string[] = []
    on('session.start', ($, e) => ({ cwd: e.cwd }))
    on('command.register', ($, e) => {
      registered.push(e.name)

      return { value: { command: e.name } }
    })
    on('tool.register', ($, e) => ({ value: { tool: `mcp__images__${e.name}` } }))

    await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

    expect(registered).toEqual(['images'])
  })

  test('/images off draws every row alone, and /images turns them back on', async ($, on) => {
    engineRow(on)
    const run = (args: string) =>
      $.command.run({ command: 'images', args, origin: { kind: 'composer' }, presentation: PRESENTATION })

    expect((await run('off')).text).toBe('Pictures are off for this session.')

    const ui = await mountRow($, readRow('off', 'image/png', TINY_PNG))

    expect(await ui.drawn()).toMatchObject({ type: 'Text', children: ['engine ToolUse'] })
    expect((await run('')).text).toBe('Pictures are on.')
    expect(await ui.find({ type: 'Image' })).toBeDefined()
  })

  test('/images with another argument says how to use it and changes nothing', async ($, on) => {
    engineRow(on)
    const { text } = await $.command.run({
      command: 'images',
      args: 'maybe',
      origin: { kind: 'composer' },
      presentation: PRESENTATION,
    })

    expect(text).toBe('Usage: /images [on|off]. "maybe" is neither.')
    expect(await (await mountRow($, readRow('kept', 'image/png', TINY_PNG))).find({ type: 'Image' })).toBeDefined()
  })

  test('an expanded group leaves the pictures to its rows', async ($, on) => {
    engineRow(on)
    const ui = await $.ui.mount({
      plugin: 'images',
      surface: 'terminal',
      component: 'ToolGroup',
      props: { calls: [readRow('one', 'image/png', TINY_PNG)], isActive: false, isExpanded: true },
      viewport: VIEWPORT,
    })

    expect(await ui.findAll({ type: 'Image' })).toEqual([])
  })
})
