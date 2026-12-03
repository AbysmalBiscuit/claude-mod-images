import { describe, expect, test, tier } from 'claude-code/testing'

import { segmentsOf } from '../hooks/mermaid-segments'

tier('user')

describe('mermaid-segments', () => {
  test('text without a mermaid fence is one markdown segment', () => {
    expect(segmentsOf('Some **text**.\n\n```ts\nconst a = 1\n```')).toEqual([
      { kind: 'markdown', text: 'Some **text**.\n\n```ts\nconst a = 1\n```' },
    ])
  })

  test('a mermaid fence splits the text around it', () => {
    const text = 'The flow:\n\n```mermaid\ngraph TD\n  A--&gt;B\n```\n\nThen more.'

    expect(segmentsOf(text.replaceAll('&gt;', '>'))).toEqual([
      { kind: 'markdown', text: 'The flow:' },
      { kind: 'mermaid', source: 'graph TD\n  A-->B' },
      { kind: 'markdown', text: 'Then more.' },
    ])
  })

  test('tilde fences, a longer fence and any case of the language name count', () => {
    expect(segmentsOf('~~~Mermaid\ngraph LR\n~~~')).toEqual([{ kind: 'mermaid', source: 'graph LR' }])
    expect(segmentsOf('````mermaid\ngraph LR\n```\n````')).toEqual([
      { kind: 'mermaid', source: 'graph LR\n```' },
    ])
  })

  test('a mermaid fence still open is markdown, as a reply streams it', () => {
    expect(segmentsOf('Look:\n```mermaid\ngraph TD')).toEqual([
      { kind: 'markdown', text: 'Look:\n```mermaid\ngraph TD' },
    ])
  })

  test('a mermaid fence quoted inside another fence is markdown', () => {
    const text = '````markdown\n```mermaid\ngraph TD\n```\n````'

    expect(segmentsOf(text)).toEqual([{ kind: 'markdown', text }])
  })
})
