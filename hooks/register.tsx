import {
  type EngineInterface,
  type On,
  type PluginOptions,
  read,
  type RenderElement,
  type RenderInput,
  update,
} from 'claude-code'

import { drawableOf, type Drawable } from './drawable-of'
import { IMAGES_COMMAND, isOffAfter } from './images-command'
import {
  MAX_ELEMENT_CHARACTERS,
  MAX_HELD_PICTURES,
  MAX_READ_BYTES,
  MAX_SOURCE_BYTES,
  REPLY_INDENT_COLUMNS,
} from './limits'
import { type MermaidPng, mermaidPng } from './mermaid-png'
import { type Segment, segmentsOf } from './mermaid-segments'
import { maxRowsOf } from './max-rows-of'
import { PASTED_IMAGE_MARKER, pastedPicturesOf } from './pasted-pictures-of'
import { isRecord, type Picture, picturesOf } from './pictures-of'
import { picturesView, type Shown } from './pictures-view'
import { type Part, replyView } from './reply-view'
import { expandedRoomOf, roomOf } from './room-of'
import { mediaTypeOf, SHOW_IMAGE, SHOW_IMAGE_TOOL, shownText } from './show-image'

const IS_HIDDEN = { plugin: 'images', key: 'isHidden' } as const
const IS_EXPANDED = { plugin: 'images', key: 'isExpanded' } as const
const IS_OFF = { plugin: 'images', key: 'isOff' } as const
const IS_SOURCE_SHOWN = { plugin: 'images', key: 'isSourceShown' } as const

/**
 * A diagram mmdc draws once per source: its PNG once drawn.
 */
type Rendering = { png?: MermaidPng }

/**
 * What every drawing of pictures shares for the module's life: the decoded
 * pictures, each prompt's pasted ones, each show_image call's file, and the
 * `maxRows` option.
 */
type Held = {
  drawables: Map<string, Drawable>
  pasted: Map<string, Picture[]>
  files: Map<string, Picture | null>
  renderings: Map<string, Rendering>
  maxRows: number
}

const holdFile = (files: Map<string, Picture | null>, id: string, picture: Picture | null) => {
  files.set(id, picture)

  if (files.size > MAX_HELD_PICTURES) {
    files.delete(files.keys().next().value!)
  }

  return picture
}

// The image file at `path` as the picture of call `id`, or the text that
// says why it is none: missing, not a file, over the read limit, unreadable,
// or not a type the mod decodes.
async function imageFileOf($: EngineInterface, path: string, id: string): Promise<Picture | { text: string }> {
  const name = path.slice(path.lastIndexOf('/') + 1)

  try {
    if (!(await $.fs.exists(path))) {
      return { text: shownText.missing(path) }
    }

    const { kind, size } = await $.fs.stat(path)

    if (kind !== 'file') {
      return { text: shownText.notFile(path) }
    }

    if (size > MAX_READ_BYTES) {
      return { text: shownText.tooLarge(name, size) }
    }

    const { base64 } = await $.fs.read(path, { as: 'bytes' })
    const mediaType = mediaTypeOf(Uint8Array.fromBase64(base64.slice(0, 16)))

    return mediaType ? { id: `${id}#0`, base64, mediaType, name } : { text: shownText.notImage(name) }
  } catch (error) {
    return { text: shownText.unreadable(name, error) }
  }
}

// A finished call's pictures; a show_image call's file is read once per call.
async function callPicturesOf(
  $: EngineInterface,
  files: Map<string, Picture | null>,
  call: Parameters<typeof picturesOf>[0],
): Promise<Picture[]> {
  const { tool_use_id, tool, input, output } = call

  if (tool !== SHOW_IMAGE) {
    return picturesOf(call)
  }

  if (tool_use_id === undefined || output === undefined || !isRecord(input) || typeof input.path !== 'string') {
    return []
  }

  if (!files.has(tool_use_id)) {
    const found = await imageFileOf($, input.path, tool_use_id)

    holdFile(files, tool_use_id, 'text' in found ? null : found)
  }

  const picture = files.get(tool_use_id)

  return picture ? [picture] : []
}

const drawableFor = (drawables: Map<string, Drawable>, picture: Picture, maxBytes: number) => {
  const key = `${maxBytes}:${picture.base64}`
  const drawable = drawables.get(key) ?? drawableOf(picture, maxBytes)

  drawables.delete(key)
  drawables.set(key, drawable)

  if (drawables.size > MAX_HELD_PICTURES) {
    drawables.delete(drawables.keys().next().value!)
  }

  return drawable
}

// Reading `isHidden` and `isExpanded` while drawing subscribes the row, so a
// toggle redraws it.
async function shownOf(
  $: EngineInterface,
  drawables: Map<string, Drawable>,
  pictures: ReadonlyArray<Picture>,
): Promise<Shown[]> {
  const maxBytes = Math.floor(MAX_SOURCE_BYTES / pictures.length)

  return Promise.all(
    pictures.map(async (picture) => ({
      id: picture.id,
      drawable: drawableFor(drawables, picture, maxBytes),
      name: picture.name,
      isHidden: (await read($, { ...IS_HIDDEN, id: picture.id })) ?? false,
      isExpanded: (await read($, { ...IS_EXPANDED, id: picture.id })) ?? false,
      onToggle: () => void update($, { ...IS_HIDDEN, id: picture.id }, (isHidden) => !isHidden),
      onExpand: () => void update($, { ...IS_EXPANDED, id: picture.id }, (isExpanded) => !isExpanded),
    })),
  )
}

// A prompt row's pictures, found once per row: the conversation is read
// again only while no message holds the row's text yet.
async function pastedOf(
  $: EngineInterface,
  pasted: Map<string, Picture[]>,
  requestId: string,
  text: string,
): Promise<Picture[]> {
  const known = pasted.get(requestId)

  if (known) {
    return known
  }

  const found = pastedPicturesOf(await $.session.messages({ as: 'api' }), text, requestId)

  if (found) {
    pasted.set(requestId, found)
  }

  return found ?? []
}

// The row as the engine drew it, with its pictures under it; the row alone
// while there are none or `/images off` holds (read here, so it redraws).
async function withPictures(
  $: EngineInterface,
  e: RenderInput<'ToolUse' | 'ToolGroup' | 'UserMessage', 'terminal'>,
  drawn: RenderElement,
  pictures: ReadonlyArray<Picture>,
  held: Held,
): Promise<RenderElement> {
  if (pictures.length === 0 || (await read($, IS_OFF))) {
    return drawn
  }

  const { Box, Button, Text, Image } = $.ui.resolve(e)
  const shown = await shownOf($, held.drawables, pictures)

  return (
    <Box flexDirection="column">
      {drawn}
      {picturesView({ Box, Button, Text, Image }, shown, roomOf(e.viewport, held.maxRows), expandedRoomOf(e.viewport))}
    </Box>
  )
}

// The diagram's PNG once mmdc has drawn it; until then undefined, with mmdc
// started once and the replies drawn again when it lands.
function pngOf($: EngineInterface, renderings: Map<string, Rendering>, source: string) {
  const known = renderings.get(source)

  if (known) {
    renderings.delete(source)
    renderings.set(source, known)

    return known.png
  }

  const rendering: Rendering = {}

  renderings.set(source, rendering)

  if (renderings.size > MAX_HELD_PICTURES) {
    renderings.delete(renderings.keys().next().value!)
  }

  void mermaidPng($, source).then((png) => {
    rendering.png = png
    $.ui.invalidate('ui.render')
  })

  return undefined
}

const fitsElements = (segment: Segment) =>
  (segment.kind === 'markdown' ? segment.text : segment.source).length <= MAX_ELEMENT_CHARACTERS

// The engine's drawing of the whole reply stands when it has no diagram,
// `/images off` holds, or a piece is too long for one element.
async function withDiagrams(
  $: EngineInterface,
  e: RenderInput<'AssistantMessage', 'terminal'>,
  next: (e: RenderInput<'AssistantMessage', 'terminal'>) => Promise<RenderElement>,
  held: Held,
): Promise<RenderElement> {
  const segments = segmentsOf(e.props.text)
  const sources = segments.flatMap((segment) => (segment.kind === 'mermaid' ? [segment.source] : []))

  if (sources.length === 0 || !segments.every(fitsElements) || (await read($, IS_OFF))) {
    return next(e)
  }

  const [first, ...rest] = segments
  const head = await next({
    ...e,
    props: { ...e.props, text: first?.kind === 'markdown' ? first.text : 'mermaid diagram' },
  })
  const maxBytes = Math.floor(MAX_SOURCE_BYTES / sources.length)
  let place = 0

  const parts = await Promise.all(
    (first?.kind === 'markdown' ? rest : segments).map(async (segment): Promise<Part> => {
      if (segment.kind === 'markdown') {
        return segment
      }

      const id = `${e.requestId}#mermaid${place++}`
      const png = pngOf($, held.renderings, segment.source)
      const drawable =
        png && 'base64' in png
          ? drawableFor(held.drawables, { id, base64: png.base64, mediaType: 'image/png', name: 'mermaid' }, maxBytes)
          : png

      return {
        kind: 'mermaid',
        diagram: {
          id,
          source: segment.source,
          drawable,
          isSourceShown: (await read($, { ...IS_SOURCE_SHOWN, id })) ?? false,
          isExpanded: (await read($, { ...IS_EXPANDED, id })) ?? false,
          onToggle: () => void update($, { ...IS_SOURCE_SHOWN, id }, (isShown) => !isShown),
          onExpand: () => void update($, { ...IS_EXPANDED, id }, (isExpanded) => !isExpanded),
        },
      }
    }),
  )

  return replyView(
    $.ui.resolve(e),
    head,
    parts,
    roomOf(e.viewport, held.maxRows, REPLY_INDENT_COLUMNS),
    expandedRoomOf(e.viewport, REPLY_INDENT_COLUMNS),
  )
}

/**
 * Registers the pictures on the terminal: under a Read, MCP or show_image row
 * and a collapsed group's line, under a prompt for its pasted images, and a
 * reply's mermaid fences as diagrams; also the show_image tool and `/images`.
 *
 * @param on the engine's registrar
 * @param options `maxRows`, the tallest a picture draws, caption included
 */
export function register(on: On, options: PluginOptions) {
  // A row draws many times (running, done, each scroll); decode it once per
  // share, the tree's source bytes split evenly across its pictures.
  const held: Held = {
    drawables: new Map(),
    pasted: new Map(),
    files: new Map(),
    renderings: new Map(),
    maxRows: maxRowsOf(options.maxRows),
  }

  on('session.start', async ($, e, next) => {
    await $.command.register(IMAGES_COMMAND)
    await $.tool.register(SHOW_IMAGE_TOOL)

    return next(e)
  })

  on('tool.call', { tool: 'mcp__images__show_image' }, async ($, e) => {
    const path = typeof e.path === 'string' ? e.path : ''
    const found = await imageFileOf($, path, e.tool_use_id)
    const text =
      'text' in found
        ? found.text
        : shownText.drawn(
            found.name,
            found.mediaType,
            drawableFor(held.drawables, found, MAX_SOURCE_BYTES),
            (await read($, IS_OFF)) ?? false,
          )

    holdFile(held.files, e.tool_use_id, 'text' in found ? null : found)

    return { result: [{ type: 'text' as const, text }] }
  })

  on('command.run', { command: 'images' }, async ($, e) => {
    const isOff = isOffAfter(e.args, (await read($, IS_OFF)) ?? false)

    if (isOff === null) {
      return { text: `Usage: /images [on|off]. "${e.args.trim()}" is neither.` }
    }

    await update($, IS_OFF, () => isOff)

    return { text: isOff ? 'Pictures are off for this session.' : 'Pictures are on.' }
  })

  on('ui.render', { component: 'ToolUse', surface: 'terminal' }, async ($, e, next) =>
    withPictures($, e, await next(e), await callPicturesOf($, held.files, e.props), held),
  )

  on('ui.render', { component: 'ToolGroup', surface: 'terminal', props: { isExpanded: false } }, async ($, e, next) =>
    withPictures(
      $,
      e,
      await next(e),
      (await Promise.all(e.props.calls.map((call) => callPicturesOf($, held.files, call)))).flat(),
      held,
    ),
  )

  on('ui.render', { component: 'AssistantMessage', surface: 'terminal' }, ($, e, next) =>
    withDiagrams($, e, next, held),
  )

  on(
    'ui.render',
    { component: 'UserMessage', surface: 'terminal', props: { origin: { kind: 'composer' } } },
    async ($, e, next) => {
      const drawn = await next(e)

      if (!e.props.text.includes(PASTED_IMAGE_MARKER)) {
        return drawn
      }

      return withPictures($, e, drawn, await pastedOf($, held.pasted, e.requestId, e.props.text), held)
    },
  )
}
