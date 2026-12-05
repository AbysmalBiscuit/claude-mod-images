import type { ToolSpec } from 'claude-code'

import type { Drawable } from '../drawable-of'
import { MAX_READ_BYTES } from '../limits'

/**
 * The tool that draws an image file for the person and hands the model text.
 */
export const SHOW_IMAGE_TOOL = {
  name: 'show_image',
  description:
    'Draws an image file in the terminal, under this call, for the user to see. The image is not sent to you: you get its name and pixel size only. Use it to show the user a chart, a screenshot or a picture; use Read instead when you need to see the image yourself. Draws PNG, JPEG, GIF (its first frame), WebP and BMP files up to 4 MiB.',
  inputSchema: {
    type: 'object',
    properties: {
      path: { type: 'string', description: 'The image file: absolute, or relative to the working directory.' },
    },
    required: ['path'],
  },
} satisfies ToolSpec

/**
 * The name the model calls the tool by.
 */
export const SHOW_IMAGE = 'mcp__images__show_image'

const SIGNATURES: ReadonlyArray<{ mediaType: string; at: number; bytes: ReadonlyArray<number> }> = [
  { mediaType: 'image/png', at: 0, bytes: [0x89, 0x50, 0x4e, 0x47] },
  { mediaType: 'image/jpeg', at: 0, bytes: [0xff, 0xd8, 0xff] },
  { mediaType: 'image/gif', at: 0, bytes: [0x47, 0x49, 0x46, 0x38] },
  { mediaType: 'image/webp', at: 8, bytes: [0x57, 0x45, 0x42, 0x50] },
  { mediaType: 'image/bmp', at: 0, bytes: [0x42, 0x4d] },
]

/**
 * The MIME type a file's first bytes name, whatever its file name says.
 *
 * @param bytes the file, or at least its first 12 bytes
 * @returns `image/png`, `image/jpeg`, `image/gif`, `image/webp`, `image/bmp`, or null
 */
export const mediaTypeOf = (bytes: Uint8Array): string | null =>
  SIGNATURES.find(({ at, bytes: signature }) => signature.every((byte, offset) => bytes[at + offset] === byte))
    ?.mediaType ?? null

const LABELS: Record<string, string> = {
  'image/png': 'PNG',
  'image/jpeg': 'JPEG',
  'image/gif': 'GIF',
  'image/webp': 'WebP',
  'image/bmp': 'BMP',
}

/**
 * The text the model reads for a file it asked to show: what was drawn and
 * its size, or why nothing was.
 */
export const shownText = {
  missing: (path: string) => `No file at ${path}.`,
  notFile: (path: string) => `${path} is not a file.`,
  tooLarge: (name: string, bytes: number) =>
    `${name} is ${(bytes / 1024 / 1024).toFixed(1)} MiB; show_image reads files up to ${MAX_READ_BYTES / 1024 / 1024} MiB, so it is not drawn.`,
  unreadable: (name: string, error: unknown) =>
    `${name} could not be read: ${error instanceof Error ? error.message : String(error)}.`,
  notImage: (name: string) => `${name} is not a PNG, JPEG, GIF, WebP or BMP file, so it is not drawn.`,
  drawn: (name: string, mediaType: string, drawable: Drawable, isOff: boolean) => {
    if ('reason' in drawable) {
      return `${name} is not drawn: ${drawable.reason}.`
    }

    const size = `${name} (${drawable.width}×${drawable.height} ${LABELS[mediaType] ?? mediaType})`

    return isOff
      ? `Pictures are off for this session (/images off), so ${size} was not drawn.`
      : `Drew ${size} for the user under this call. The image was not sent to you.`
  },
}
