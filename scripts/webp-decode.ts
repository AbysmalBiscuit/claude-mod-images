// The WebP decoders alone: ts-webp for lossy (VP8) frames, which it decodes
// bit-exact with libwebp, and @nktkas/webp for lossless (VP8L) ones, which
// ts-webp gets wrong past small images.
export { decode as decodeLossless } from '@nktkas/webp'
export { decode as decodeLossy } from '@stacksjs/ts-webp'
