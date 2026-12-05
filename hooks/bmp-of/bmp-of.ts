import type { Rgba } from '../fit-rgba'

const BI_RGB = 0
const BI_RLE8 = 1
const BI_RLE4 = 2
const BI_BITFIELDS = 3
const BI_ALPHABITFIELDS = 6

const FILE_HEADER_BYTES = 14
const INFO_HEADER_BYTES = 40
const MASKS_AT = FILE_HEADER_BYTES + INFO_HEADER_BYTES
const DEPTHS = [1, 4, 8, 16, 24, 32]

// A channel's mask as a reader of its value, scaled to 8 bits.
const channelOf = (mask: number) => {
  let shift = 0

  while (((mask >>> shift) & 1) === 0) {
    shift++
  }

  const max = mask >>> shift

  return (pixel: number) => Math.round((((pixel & mask) >>> shift) * 255) / max)
}

/**
 * A BMP's pixels as RGBA: 1, 4 and 8-bit palettes, 16 and 32-bit pixels by
 * their masks (5-5-5 and 8-8-8 when none are given), and 24-bit, stored
 * bottom-up or top-down.
 *
 * @param bytes the whole file
 * @returns the pixels
 * @throws on an OS/2 header, RLE or another compression, or a file cut short
 */
export const bmpOf = (bytes: Uint8Array): Rgba => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)

  if (bytes.length < MASKS_AT || bytes[0] !== 0x42 || bytes[1] !== 0x4d) {
    throw new Error('the file is not a BMP')
  }

  const dataAt = view.getUint32(10, true)
  const headerBytes = view.getUint32(14, true)

  if (headerBytes < INFO_HEADER_BYTES) {
    throw new Error('OS/2 BMP headers are not read here')
  }

  const width = view.getInt32(18, true)
  const storedHeight = view.getInt32(22, true)
  const depth = view.getUint16(28, true)
  const compression = view.getUint32(30, true)
  const height = Math.abs(storedHeight)

  if (compression === BI_RLE8 || compression === BI_RLE4) {
    throw new Error('RLE-compressed BMPs are not unpacked here')
  }

  if (![BI_RGB, BI_BITFIELDS, BI_ALPHABITFIELDS].includes(compression)) {
    throw new Error(`BMPs of compression ${compression} are not unpacked here`)
  }

  if (!DEPTHS.includes(depth) || width < 1 || height < 1) {
    throw new Error(`a ${width} by ${height} BMP of ${depth} bits a pixel is not read here`)
  }

  const stride = Math.ceil((width * depth) / 32) * 4

  if (dataAt + stride * height > bytes.length) {
    throw new Error('the BMP is cut short')
  }

  const hasMasks = compression !== BI_RGB
  const hasAlphaMask = compression === BI_ALPHABITFIELDS || (hasMasks && headerBytes >= 56)
  const [red, green, blue] = hasMasks
    ? [0, 4, 8].map((offset) => channelOf(view.getUint32(MASKS_AT + offset, true)))
    : (depth === 16 ? [0x7c00, 0x03e0, 0x001f] : [0xff0000, 0xff00, 0xff]).map(channelOf)
  const alphaMask = hasAlphaMask ? view.getUint32(MASKS_AT + 12, true) : 0
  const alpha = alphaMask === 0 ? () => 255 : channelOf(alphaMask)
  const paletteAt = FILE_HEADER_BYTES + headerBytes
  const data = new Uint8Array(width * height * 4)

  for (let y = 0; y < height; y++) {
    const rowAt = dataAt + (storedHeight < 0 ? y : height - 1 - y) * stride

    for (let x = 0; x < width; x++) {
      const out = (y * width + x) * 4

      if (depth <= 8) {
        const bit = x * depth
        const index = (bytes[rowAt + (bit >> 3)]! >> (8 - depth - (bit & 7))) & ((1 << depth) - 1)
        const entry = paletteAt + index * 4

        data.set([bytes[entry + 2]!, bytes[entry + 1]!, bytes[entry]!, 255], out)
      } else if (depth === 24) {
        const at = rowAt + x * 3

        data.set([bytes[at + 2]!, bytes[at + 1]!, bytes[at]!, 255], out)
      } else {
        const at = rowAt + x * (depth / 8)
        const pixel = depth === 16 ? view.getUint16(at, true) : view.getUint32(at, true)

        data.set([red!(pixel), green!(pixel), blue!(pixel), alpha(pixel)], out)
      }
    }
  }

  return { data, width, height }
}
