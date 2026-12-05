import type { RenderPropsOf } from 'claude-code'
import { describe, type Engine, expect, test, tier } from 'claude-code/testing'

import { engineRow, TINY_PNG, VIEWPORT } from './fixtures'

tier('user')

const REPLY = 'The flow:\n\n```mermaid\ngraph TD\n  A-->B\n```\n\nThen more.'

const mountReply = ($: Engine, text: string, requestId = 'reply-1') =>
  $.ui.mount({
    plugin: 'images',
    surface: 'terminal',
    component: 'AssistantMessage',
    requestId,
    props: { text, isFirstOfReply: true } satisfies RenderPropsOf['AssistantMessage'],
    viewport: VIEWPORT,
  })

describe('mermaid', () => {
  test('a mermaid block draws as its diagram, with the text around it', async ($, on) => {
    const runs: { argv: readonly string[]; stdin?: string }[] = []
    on('ui.render', ($, e) => {
      const { Text } = $.ui.resolve(e)

      return <Text key="row">{`engine ${e.component === 'AssistantMessage' ? e.props.text : ''}`}</Text>
    })
    on('process.run', ($, e) => {
      runs.push({ argv: e.argv, stdin: e.init?.stdin })

      return { value: { exitCode: 0, stdout: `${TINY_PNG}\n`, stderr: '' } }
    })

    const ui = await mountReply($, REPLY)

    expect(runs.map((run) => run.stdin)).toEqual(['graph TD\n  A-->B'])
    expect(await ui.find({ type: 'Text', text: 'engine The flow:' })).toBeDefined()
    expect((await ui.find({ type: 'Image' }))?.props).toMatchObject({
      source: { png: TINY_PNG },
      alt: 'mermaid diagram · 16×12',
    })
    expect(await ui.find({ type: 'Markdown', text: 'Then more.' })).toBeDefined()
    expect(await ui.find({ type: 'Code' })).toBeUndefined()
  })

  test("pressing the caption shows the diagram's source under it, and again hides it", async ($, on) => {
    engineRow(on)
    on('process.run', () => ({ value: { exitCode: 0, stdout: TINY_PNG, stderr: '' } }))

    const ui = await mountReply($, REPLY)

    expect((await ui.find({ type: 'Button' }))?.text).toBe('▸ mermaid source')

    await ui.press({ key: 'reply-1#mermaid0' })

    expect((await ui.find({ type: 'Code' }))?.props).toMatchObject({ source: 'graph TD\n  A-->B', language: 'mermaid' })
    expect(await ui.find({ type: 'Image' })).toBeDefined()
    expect((await ui.find({ type: 'Button' }))?.text).toBe('▾ mermaid source')

    await ui.press({ key: 'reply-1#mermaid0' })

    expect(await ui.find({ type: 'Code' })).toBeUndefined()
  })

  test('pressing expand grows the diagram to the chat window, and shrink fits it back', async ($, on) => {
    engineRow(on)
    on('process.run', () => ({ value: { exitCode: 0, stdout: TINY_PNG, stderr: '' } }))

    const ui = await mountReply($, REPLY)
    const before = (await ui.find({ type: 'Image' }))?.props

    await ui.press({ key: 'reply-1#mermaid0:expand' })

    expect((await ui.find({ type: 'Image' }))?.props).toMatchObject({ columns: 91, rows: 34 })
    expect((await ui.find({ type: 'Button', key: 'reply-1#mermaid0:expand' }))?.text).toBe('⤡ shrink')

    await ui.press({ key: 'reply-1#mermaid0:expand' })

    expect((await ui.find({ type: 'Image' }))?.props).toEqual(before)
  })

  test('a diagram mmdc cannot draw shows its source and why', async ($, on) => {
    engineRow(on)
    on('process.run', () => ({ value: { exitCode: 0, stdout: '', stderr: 'Parse error on line 2\n' } }))

    const ui = await mountReply($, REPLY)

    expect(await ui.find({ type: 'Image' })).toBeUndefined()
    expect((await ui.find({ type: 'Code' }))?.props).toMatchObject({ source: 'graph TD\n  A-->B' })
    expect((await ui.find({ type: 'Text', text: /^mermaid not drawn/ }))?.text).toBe(
      'mermaid not drawn: Parse error on line 2',
    )
  })

  test('a reply without a mermaid block draws as the engine draws it', async ($, on) => {
    engineRow(on)
    const ui = await mountReply($, 'Just text.')

    expect(await ui.drawn()).toMatchObject({ type: 'Text', children: ['engine AssistantMessage'] })
  })

  test('/images off draws the reply as the engine draws it', async ($, on) => {
    engineRow(on)
    on('process.run', () => ({ value: { exitCode: 0, stdout: TINY_PNG, stderr: '' } }))
    await $.command.run({
      command: 'images',
      args: 'off',
      origin: { kind: 'composer' },
      presentation: { isFullscreen: true, columns: 100 },
    })

    const ui = await mountReply($, REPLY)

    expect(await ui.drawn()).toMatchObject({ type: 'Text', children: ['engine AssistantMessage'] })
  })
})
