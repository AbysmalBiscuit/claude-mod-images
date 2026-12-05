/**
 * A WebP's first frame as RGBA pixels, 4 bytes each, row by row.
 */
export type DecodedWebp = {
  data: Uint8Array
  width: number
  height: number
}

/**
 * @nktkas/webp's decoder, as `hooks/vendor/webp.js` bundles it: a lossless
 * (VP8L) WebP; throws on a file with no VP8L chunk.
 */
export declare const decodeLossless: (webp: Uint8Array) => DecodedWebp

/**
 * ts-webp's decoder, as `hooks/vendor/webp.js` bundles it: a lossy (VP8)
 * WebP, its ALPH chunk's alpha included.
 */
export declare const decodeLossy: (webp: Uint8Array) => DecodedWebp
