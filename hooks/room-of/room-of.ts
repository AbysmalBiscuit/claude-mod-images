import type { RenderViewport } from 'claude-code'

import type { Cells } from '../cells-of'
import { EXPANDED_RESERVED_ROWS, INDENT_COLUMNS, UNMEASURED_COLUMNS, UNMEASURED_ROWS } from '../limits'

/**
 * The most cells a picture's image may take under a transcript row: the
 * width past the indent, and `maxRows` or half the terminal's height,
 * whichever is less, less the caption's row.
 *
 * @param viewport the terminal's size, from `e.viewport`
 * @param maxRows the `maxRows` option
 * @param indent the cells left of the picture
 * @returns the room, never under 1 row
 */
export const roomOf = (viewport: RenderViewport | undefined, maxRows: number, indent = INDENT_COLUMNS): Cells => ({
  columns: (viewport?.columns ?? UNMEASURED_COLUMNS) - indent,
  rows: Math.max(1, Math.min(maxRows, Math.floor((viewport?.rows ?? UNMEASURED_ROWS) / 2)) - 1),
})

/**
 * The most cells an expanded picture's image may take: the width past the
 * indent, and the terminal's height less the prompt, the footer and the
 * caption. `maxRows` does not cap it.
 *
 * @param viewport the terminal's size, from `e.viewport`
 * @param indent the cells left of the picture
 * @returns the room, never under 1 row
 */
export const expandedRoomOf = (viewport: RenderViewport | undefined, indent = INDENT_COLUMNS): Cells => ({
  columns: (viewport?.columns ?? UNMEASURED_COLUMNS) - indent,
  rows: Math.max(1, (viewport?.rows ?? UNMEASURED_ROWS) - EXPANDED_RESERVED_ROWS),
})
