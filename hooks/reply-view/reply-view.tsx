import type { Elements, RenderElement } from 'claude-code'

import { type Cells, cellsOf } from '../cells-of'
import type { Drawable } from '../drawable-of'
import { REPLY_INDENT_COLUMNS } from '../limits'

/**
 * One mermaid diagram of a reply: its id, its source, what it drew to
 * (undefined while mmdc runs), whether its source shows under it, and what
 * pressing its caption does.
 */
export type Diagram = {
  id: string
  source: string
  drawable: Drawable | undefined
  isSourceShown: boolean
  onToggle: () => void
}

/**
 * A piece of the reply under its first: markdown, or a diagram.
 */
export type Part = { kind: 'markdown'; text: string } | { kind: 'mermaid'; diagram: Diagram }

type Ui = Pick<Elements['terminal'], 'Box' | 'Button' | 'Text' | 'Image' | 'Code' | 'Markdown'>

const diagramView = (ui: Ui, { id, source, drawable, isSourceShown, onToggle }: Diagram, room: Cells) => {
  const { Box, Button, Text, Image, Code } = ui
  const code = <Code source={source} language="mermaid" />

  if (!drawable || 'reason' in drawable) {
    return (
      <Box flexDirection="column">
        {code}
        <Text dimColor>{drawable ? `mermaid not drawn: ${drawable.reason}` : 'drawing the diagram'}</Text>
      </Box>
    )
  }

  const caption = `mermaid diagram · ${drawable.width}×${drawable.height}`

  return (
    <Box flexDirection="column">
      <Image source={drawable.source} {...cellsOf(drawable.width, drawable.height, room)} alt={caption} />
      <Button key={id} plain dimColor label={`${isSourceShown ? '▾' : '▸'} mermaid source`} onPress={onToggle} />
      {isSourceShown ? code : null}
    </Box>
  )
}

/**
 * A reply with its mermaid fences drawn as diagrams: the engine's drawing of
 * its first piece (the bullet with it), then each piece after it.
 *
 * @param ui the terminal's elements, from `$.ui.resolve(e)`
 * @param head the engine's drawing of the reply's first piece
 * @param parts the pieces after it, in order
 * @param room the most cells each diagram may take (`roomOf`)
 * @returns the drawing that stands for the reply
 */
export const replyView = (ui: Ui, head: RenderElement, parts: ReadonlyArray<Part>, room: Cells): RenderElement => {
  const { Box, Markdown } = ui

  return (
    <Box flexDirection="column">
      {head}
      {parts.map((part) => (
        <Box paddingLeft={REPLY_INDENT_COLUMNS} marginTop={1}>
          {part.kind === 'markdown' ? <Markdown text={part.text} /> : diagramView(ui, part.diagram, room)}
        </Box>
      ))}
    </Box>
  )
}
