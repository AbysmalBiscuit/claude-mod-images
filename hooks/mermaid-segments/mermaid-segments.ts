/**
 * A piece of a reply's markdown: text the engine draws as markdown, or the
 * source of one closed `mermaid` fence.
 */
export type Segment = { kind: 'markdown'; text: string } | { kind: 'mermaid'; source: string }

const OPENING = /^ {0,3}(`{3,}|~{3,})(.*)$/

const closes = (line: string, fence: string) => {
  const closing = /^ {0,3}(`{3,}|~{3,})\s*$/.exec(line)?.[1]

  return closing !== undefined && closing[0] === fence[0] && closing.length >= fence.length
}

/**
 * The reply's text cut at each closed `mermaid` fence, in order. A fence
 * still open (a reply mid-stream) and a fence quoted inside another fence
 * stay markdown.
 *
 * @param text the reply's markdown
 * @returns the segments, with no blank markdown segment
 */
export const segmentsOf = (text: string): Segment[] => {
  const lines = text.split('\n')
  const segments: Segment[] = []
  let markdown: string[] = []

  const pushMarkdown = () => {
    const joined = markdown.join('\n').trim()

    if (joined) {
      segments.push({ kind: 'markdown', text: joined })
    }

    markdown = []
  }

  for (let at = 0; at < lines.length; ) {
    const [, fence, info = ''] = OPENING.exec(lines[at]!) ?? []
    const end = fence ? lines.findIndex((line, index) => index > at && closes(line, fence)) : -1

    if (!fence || end < 0) {
      markdown.push(lines[at]!)
      at++
      continue
    }

    if (info.trim().toLowerCase() === 'mermaid') {
      pushMarkdown()
      segments.push({ kind: 'mermaid', source: lines.slice(at + 1, end).join('\n') })
    } else {
      markdown.push(...lines.slice(at, end + 1))
    }

    at = end + 1
  }

  pushMarkdown()

  return segments
}
