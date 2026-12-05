/*
@stacksjs/ts-webp ships no LICENSE file; its package.json and README declare MIT.

MIT License

Copyright (c) Chris Breuer

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
/*
MIT License

Copyright (c) 2026 nktkas

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/

// node_modules/@nktkas/webp/esm/src/argb.js
function alpha(pixel) {
  return pixel >>> 24 & 255;
}
function red(pixel) {
  return pixel >>> 16 & 255;
}
function green(pixel) {
  return pixel >>> 8 & 255;
}
function blue(pixel) {
  return pixel & 255;
}
function pack(a, r, g, b) {
  return ((a & 255) << 24 | (r & 255) << 16 | (g & 255) << 8 | b & 255) >>> 0;
}
var SWAR_ADD_MASK = 16711935;
function addPixels(first, second) {
  const rb = (first & SWAR_ADD_MASK) + (second & SWAR_ADD_MASK) & SWAR_ADD_MASK;
  const ag = (first >>> 8 & SWAR_ADD_MASK) + (second >>> 8 & SWAR_ADD_MASK) & SWAR_ADD_MASK;
  return (ag << 8 | rb) >>> 0;
}
function spreadGreen(pixel) {
  const g = pixel >>> 8 & 255;
  return g << 16 | g;
}
function clamp(value) {
  return Math.max(0, Math.min(255, value));
}
function addClampedGradient(pixel, left, top, topLeft) {
  const pa = pixel >>> 24 & 255;
  const pr = pixel >>> 16 & 255;
  const pg = pixel >>> 8 & 255;
  const pb = pixel & 255;
  const ga = clamp((left >>> 24 & 255) + (top >>> 24 & 255) - (topLeft >>> 24 & 255));
  const gr = clamp((left >>> 16 & 255) + (top >>> 16 & 255) - (topLeft >>> 16 & 255));
  const gg = clamp((left >>> 8 & 255) + (top >>> 8 & 255) - (topLeft >>> 8 & 255));
  const gb = clamp((left & 255) + (top & 255) - (topLeft & 255));
  return pack(pa + ga & 255, pr + gr & 255, pg + gg & 255, pb + gb & 255);
}
function clampHalf(value, reference) {
  return clamp(value + ((value - reference) / 2 | 0));
}
function toRgba(pixels) {
  const output = new Uint8Array(pixels.length * 4);
  const view = new DataView(output.buffer);
  for (let i = 0;i < pixels.length; i++) {
    const pixel = pixels[i];
    view.setUint32(i * 4, (pixel << 8 | pixel >>> 24) >>> 0);
  }
  return output;
}

// node_modules/@nktkas/webp/esm/src/riff.js
var MIN_HEADER_SIZE = 12;
var CHUNK_HEADER_SIZE = 8;
function extractVp8l(data) {
  if (data.length < MIN_HEADER_SIZE) {
    throw new Error("Data too short for a RIFF container");
  }
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const riffMagic = ascii(data, 0, 4);
  if (riffMagic !== "RIFF") {
    throw new Error(`Expected RIFF magic, got "${riffMagic}"`);
  }
  const formType = ascii(data, 8, 4);
  if (formType !== "WEBP") {
    throw new Error(`Expected WEBP form type, got "${formType}"`);
  }
  const riffSize = view.getUint32(4, true);
  const riffEnd = 8 + riffSize;
  let offset = MIN_HEADER_SIZE;
  while (offset + CHUNK_HEADER_SIZE <= riffEnd && offset + CHUNK_HEADER_SIZE <= data.length) {
    const fourcc = ascii(data, offset, 4);
    const size = view.getUint32(offset + 4, true);
    const payloadStart = offset + CHUNK_HEADER_SIZE;
    if (fourcc === "VP8L") {
      return data.subarray(payloadStart, payloadStart + size);
    }
    offset = payloadStart + size + (size & 1);
  }
  throw new Error("No VP8L chunk found");
}
function ascii(data, offset, length) {
  let result = "";
  for (let i = 0;i < length; i++) {
    result += String.fromCharCode(data[offset + i]);
  }
  return result;
}

// node_modules/@nktkas/webp/esm/src/bit_reader.js
class BitReader {
  view;
  bitLength;
  bitOffset = 0;
  constructor(data) {
    const padded = new Uint8Array(data.length + 4);
    padded.set(data);
    this.view = new DataView(padded.buffer);
    this.bitLength = data.length * 8;
  }
  read(count) {
    if (this.bitOffset + count > this.bitLength) {
      throw new Error("Unexpected end of bitstream");
    }
    const value = this.peekPadded(count);
    this.bitOffset += count;
    return value;
  }
  peekPadded(count) {
    const bytePos = this.bitOffset >>> 3;
    const bitPos = this.bitOffset & 7;
    const raw = this.view.getUint32(bytePos, true);
    return raw >>> bitPos & (1 << count) - 1;
  }
  advance(count) {
    this.bitOffset += count;
  }
}

// node_modules/@nktkas/webp/esm/src/vp8l/huffman.js
var CL_ORDER = new Uint8Array([
  17,
  18,
  0,
  1,
  2,
  3,
  4,
  5,
  16,
  6,
  7,
  8,
  9,
  10,
  11,
  12,
  13,
  14,
  15
]);
var CL_ALPHABET = 19;
var MAX_CODE_LENGTH = 15;
var CL_REPEAT_PREVIOUS = 16;
var CL_REPEAT_ZERO_SHORT = 17;
var CL_REPEAT_ZERO_LONG = 18;
var DEFAULT_CODE_LENGTH = 8;
var PRIMARY_BITS = 10;

class HuffmanTree {
  table;
  primarySize;
  maxBits;
  onlySymbol;
  constructor(table, primarySize, maxBits, onlySymbol) {
    this.table = table;
    this.primarySize = primarySize;
    this.maxBits = maxBits;
    this.onlySymbol = onlySymbol;
  }
  decode(reader) {
    if (this.onlySymbol !== null)
      return this.onlySymbol;
    const bits = reader.peekPadded(this.maxBits);
    let entry = this.table[bits & this.primarySize - 1];
    if (entry < 0) {
      const secBits = entry >>> 16 & 15;
      const secStart = this.primarySize + (entry & 65535);
      entry = this.table[secStart + (bits >>> PRIMARY_BITS & (1 << secBits) - 1)];
    }
    reader.advance(entry >>> 16);
    return entry & 65535;
  }
}
function readCodeGroup(reader, sizes) {
  return {
    green: buildTree(readLengths(reader, sizes.green)),
    red: buildTree(readLengths(reader, sizes.red)),
    blue: buildTree(readLengths(reader, sizes.blue)),
    alpha: buildTree(readLengths(reader, sizes.alpha)),
    distance: buildTree(readLengths(reader, sizes.distance))
  };
}
function buildTree(lengths) {
  let maxLength = 0;
  let symbolCount = 0;
  for (let i = 0;i < lengths.length; i++) {
    if (lengths[i] > 0) {
      symbolCount++;
      if (lengths[i] > maxLength)
        maxLength = lengths[i];
    }
  }
  if (symbolCount === 0) {
    return new HuffmanTree(new Int32Array(0), 0, 0, null);
  }
  if (symbolCount === 1) {
    for (let i = 0;i < lengths.length; i++) {
      if (lengths[i] > 0) {
        return new HuffmanTree(new Int32Array(0), 0, 0, i);
      }
    }
  }
  const counts = new Uint32Array(maxLength + 1);
  for (let i = 0;i < lengths.length; i++) {
    if (lengths[i] > 0)
      counts[lengths[i]]++;
  }
  let slots = 1;
  for (let length = 1;length <= maxLength; length++) {
    slots = (slots << 1) - counts[length];
  }
  if (slots < 0) {
    throw new Error("Over-subscribed Huffman code table");
  }
  const firstCode = new Uint32Array(maxLength + 1);
  let code = 0;
  for (let length = 1;length <= maxLength; length++) {
    code = code + counts[length - 1] << 1;
    firstCode[length] = code;
  }
  const codes = [];
  for (let symbol = 0;symbol < lengths.length; symbol++) {
    const length = lengths[symbol];
    if (length === 0)
      continue;
    const canonical = firstCode[length]++;
    let reversed = 0;
    let temp = canonical;
    for (let i = 0;i < length; i++) {
      reversed = reversed << 1 | temp & 1;
      temp >>>= 1;
    }
    codes.push({ symbol, length, reversed });
  }
  const effectivePrimary = Math.min(PRIMARY_BITS, maxLength);
  const primarySize = 1 << effectivePrimary;
  const primaryMask = primarySize - 1;
  if (maxLength <= PRIMARY_BITS) {
    const table = new Int32Array(primarySize);
    for (const { symbol, length, reversed } of codes) {
      const entry = length << 16 | symbol;
      const step = 1 << length;
      for (let pos = reversed;pos < primarySize; pos += step) {
        table[pos] = entry;
      }
    }
    return new HuffmanTree(table, primarySize, maxLength, null);
  }
  const secBitsPerPrefix = new Uint8Array(primarySize);
  for (const { length, reversed } of codes) {
    if (length > PRIMARY_BITS) {
      const prefix = reversed & primaryMask;
      const secBits = length - PRIMARY_BITS;
      if (secBits > secBitsPerPrefix[prefix])
        secBitsPerPrefix[prefix] = secBits;
    }
  }
  let totalSecondary = 0;
  const secOffsets = new Uint32Array(primarySize);
  for (let i = 0;i < primarySize; i++) {
    if (secBitsPerPrefix[i] > 0) {
      secOffsets[i] = totalSecondary;
      totalSecondary += 1 << secBitsPerPrefix[i];
    }
  }
  const table = new Int32Array(primarySize + totalSecondary);
  for (const { symbol, length, reversed } of codes) {
    if (length <= PRIMARY_BITS) {
      const entry = length << 16 | symbol;
      const step = 1 << length;
      for (let pos = reversed;pos < primarySize; pos += step) {
        table[pos] = entry;
      }
    }
  }
  for (let i = 0;i < primarySize; i++) {
    if (secBitsPerPrefix[i] > 0) {
      table[i] = 2147483648 | secBitsPerPrefix[i] << 16 | secOffsets[i] | 0;
    }
  }
  for (const { symbol, length, reversed } of codes) {
    if (length > PRIMARY_BITS) {
      const prefix = reversed & primaryMask;
      const secBits = secBitsPerPrefix[prefix];
      const secSize = 1 << secBits;
      const secIndex = reversed >>> PRIMARY_BITS;
      const entry = length << 16 | symbol;
      const step = 1 << length - PRIMARY_BITS;
      const base = primarySize + secOffsets[prefix];
      for (let pos = secIndex;pos < secSize; pos += step) {
        table[base + pos] = entry;
      }
    }
  }
  return new HuffmanTree(table, primarySize, maxLength, null);
}
function readLengths(reader, alphabetSize) {
  const isSimple = reader.read(1) === 1;
  return isSimple ? readSimpleLengths(reader, alphabetSize) : readComplexLengths(reader, alphabetSize);
}
function readSimpleLengths(reader, alphabetSize) {
  const output = new Uint8Array(alphabetSize);
  const symbolCount = reader.read(1) + 1;
  const isWide = reader.read(1) === 1;
  const firstSymbol = reader.read(isWide ? 8 : 1);
  output[firstSymbol] = 1;
  if (symbolCount === 2) {
    const secondSymbol = reader.read(8);
    output[secondSymbol] = 1;
  }
  return output;
}
function readComplexLengths(reader, alphabetSize) {
  const numCodeLengths = reader.read(4) + 4;
  const codeLengthLengths = new Uint8Array(CL_ALPHABET);
  for (let i = 0;i < numCodeLengths; i++) {
    codeLengthLengths[CL_ORDER[i]] = reader.read(3);
  }
  const codeLengthTree = buildTree(codeLengthLengths);
  let maxSymbols = alphabetSize;
  if (reader.read(1) === 1) {
    const numBits = 2 + 2 * reader.read(3);
    maxSymbols = 2 + reader.read(numBits);
  }
  const output = new Uint8Array(alphabetSize);
  let prevNonZero = DEFAULT_CODE_LENGTH;
  let index = 0;
  let remaining = maxSymbols;
  while (index < alphabetSize) {
    if (remaining === 0)
      break;
    remaining--;
    const symbol = codeLengthTree.decode(reader);
    if (symbol <= MAX_CODE_LENGTH) {
      output[index] = symbol;
      index++;
      if (symbol !== 0)
        prevNonZero = symbol;
      continue;
    }
    let repeat;
    let value;
    if (symbol === CL_REPEAT_PREVIOUS) {
      repeat = 3 + reader.read(2);
      value = prevNonZero;
    } else if (symbol === CL_REPEAT_ZERO_SHORT) {
      repeat = 3 + reader.read(3);
      value = 0;
    } else if (symbol === CL_REPEAT_ZERO_LONG) {
      repeat = 11 + reader.read(7);
      value = 0;
    } else {
      throw new Error(`Unknown code-length symbol: ${symbol}`);
    }
    const end = Math.min(index + repeat, alphabetSize);
    output.fill(value, index, end);
    index = end;
  }
  return output;
}

// node_modules/@nktkas/webp/esm/src/vp8l/entropy.js
var NUM_LITERAL = 256;
var NUM_LENGTH_CODES = 24;
var NUM_DISTANCE_CODES = 40;
var COLOR_CACHE_MULTIPLIER = 506832829;
var DISTANCE_OFFSETS = [
  [0, 1],
  [1, 0],
  [1, 1],
  [-1, 1],
  [0, 2],
  [2, 0],
  [1, 2],
  [-1, 2],
  [2, 1],
  [-2, 1],
  [2, 2],
  [-2, 2],
  [0, 3],
  [3, 0],
  [1, 3],
  [-1, 3],
  [3, 1],
  [-3, 1],
  [2, 3],
  [-2, 3],
  [3, 2],
  [-3, 2],
  [0, 4],
  [4, 0],
  [1, 4],
  [-1, 4],
  [4, 1],
  [-4, 1],
  [3, 3],
  [-3, 3],
  [2, 4],
  [-2, 4],
  [4, 2],
  [-4, 2],
  [0, 5],
  [3, 4],
  [-3, 4],
  [4, 3],
  [-4, 3],
  [5, 0],
  [1, 5],
  [-1, 5],
  [5, 1],
  [-5, 1],
  [2, 5],
  [-2, 5],
  [5, 2],
  [-5, 2],
  [4, 4],
  [-4, 4],
  [3, 5],
  [-3, 5],
  [5, 3],
  [-5, 3],
  [0, 6],
  [6, 0],
  [1, 6],
  [-1, 6],
  [6, 1],
  [-6, 1],
  [2, 6],
  [-2, 6],
  [6, 2],
  [-6, 2],
  [4, 5],
  [-4, 5],
  [5, 4],
  [-5, 4],
  [3, 6],
  [-3, 6],
  [6, 3],
  [-6, 3],
  [0, 7],
  [7, 0],
  [1, 7],
  [-1, 7],
  [5, 5],
  [-5, 5],
  [7, 1],
  [-7, 1],
  [4, 6],
  [-4, 6],
  [6, 4],
  [-6, 4],
  [2, 7],
  [-2, 7],
  [7, 2],
  [-7, 2],
  [3, 7],
  [-3, 7],
  [7, 3],
  [-7, 3],
  [5, 6],
  [-5, 6],
  [6, 5],
  [-6, 5],
  [8, 0],
  [4, 7],
  [-4, 7],
  [7, 4],
  [-7, 4],
  [8, 1],
  [8, 2],
  [6, 6],
  [-6, 6],
  [8, 3],
  [5, 7],
  [-5, 7],
  [7, 5],
  [-7, 5],
  [8, 4],
  [6, 7],
  [-6, 7],
  [7, 6],
  [-7, 6],
  [8, 5],
  [7, 7],
  [-7, 7],
  [8, 6],
  [8, 7]
];
function decodeImage(reader, width, height, isMain) {
  const total = width * height;
  const hasCache = reader.read(1) === 1;
  const cacheBits = hasCache ? reader.read(4) : 0;
  const cache = hasCache ? new Uint32Array(1 << cacheBits) : null;
  const meta = isMain ? readMetaPrefix(reader, width, height) : null;
  const numGroups = meta ? meta.numGroups : 1;
  const groups = readCodeGroups(reader, numGroups, cacheBits, hasCache);
  const output = new Uint32Array(total);
  let index = 0;
  while (index < total) {
    const x = index % width;
    const y = Math.trunc(index / width);
    const group = pickGroup(groups, meta, x, y);
    const symbol = group.green.decode(reader);
    if (symbol < NUM_LITERAL) {
      const greenValue = symbol;
      const redValue = group.red.decode(reader);
      const blueValue = group.blue.decode(reader);
      const alphaValue = group.alpha.decode(reader);
      const pixel = pack(alphaValue, redValue, greenValue, blueValue);
      output[index] = pixel;
      index++;
      if (cache)
        insertCache(cache, cacheBits, pixel);
      continue;
    }
    if (symbol < NUM_LITERAL + NUM_LENGTH_CODES) {
      const length = decodeLz77(symbol - NUM_LITERAL, reader);
      const distanceSymbol = group.distance.decode(reader);
      const distance = resolveDistance(decodeLz77(distanceSymbol, reader), width);
      for (let k = 0;k < length; k++) {
        const pixel = index >= distance ? output[index - distance] : 0;
        output[index] = pixel;
        index++;
        if (cache)
          insertCache(cache, cacheBits, pixel);
      }
      continue;
    }
    if (!cache)
      throw new Error("Color cache reference without cache");
    const cacheIndex = symbol - NUM_LITERAL - NUM_LENGTH_CODES;
    const pixel = cache[cacheIndex];
    output[index] = pixel;
    index++;
    insertCache(cache, cacheBits, pixel);
  }
  return output;
}
function insertCache(table, bits, pixel) {
  const hash = Math.imul(COLOR_CACHE_MULTIPLIER, pixel >>> 0) >>> 32 - bits;
  table[hash] = pixel;
}
function readCodeGroups(reader, count, cacheBits, hasCache) {
  const sizes = {
    green: NUM_LITERAL + NUM_LENGTH_CODES + (hasCache ? 1 << cacheBits : 0),
    red: NUM_LITERAL,
    blue: NUM_LITERAL,
    alpha: NUM_LITERAL,
    distance: NUM_DISTANCE_CODES
  };
  return Array.from({ length: count }, () => readCodeGroup(reader, sizes));
}
function pickGroup(groups, meta, x, y) {
  if (!meta)
    return groups[0];
  const blockCol = x >>> meta.bits;
  const blockRow = y >>> meta.bits;
  return groups[meta.ids[blockRow * meta.width + blockCol]];
}
function readMetaPrefix(reader, imageWidth, imageHeight) {
  if (reader.read(1) === 0)
    return null;
  const bits = reader.read(3) + 2;
  const blockSize = 1 << bits;
  const width = Math.ceil(imageWidth / blockSize);
  const height = Math.ceil(imageHeight / blockSize);
  const pixels = decodeImage(reader, width, height, false);
  const ids = new Uint16Array(pixels.length);
  let maxId = 0;
  for (let i = 0;i < pixels.length; i++) {
    const id = pixels[i] >>> 8 & 65535;
    ids[i] = id;
    if (id > maxId)
      maxId = id;
  }
  return { bits, width, ids, numGroups: maxId + 1 };
}
function decodeLz77(prefix, reader) {
  if (prefix < 4)
    return prefix + 1;
  const extra = prefix - 2 >>> 1;
  const base = 2 + (prefix & 1) << extra;
  return base + reader.read(extra) + 1;
}
function resolveDistance(code, width) {
  if (code > DISTANCE_OFFSETS.length)
    return code - DISTANCE_OFFSETS.length;
  const [deltaX, deltaY] = DISTANCE_OFFSETS[code - 1];
  return Math.max(1, deltaX + deltaY * width);
}

// node_modules/@nktkas/webp/esm/src/vp8l/transforms.js
function readTransforms(reader, width, height) {
  const transforms = [];
  let effectiveWidth = width;
  while (reader.read(1) === 1) {
    const type = reader.read(2);
    switch (type) {
      case 0:
        transforms.push(readPredictor(reader, effectiveWidth, height));
        break;
      case 1:
        transforms.push(readColor(reader, effectiveWidth, height));
        break;
      case 2:
        transforms.push({ kind: "subtract_green" });
        break;
      case 3: {
        const indexing = readColorIndexing(reader, effectiveWidth);
        effectiveWidth = indexing.subsampledWidth;
        transforms.push(indexing);
        break;
      }
      default:
        throw new Error(`Unknown transform type: ${type}`);
    }
  }
  return { transforms, effectiveWidth };
}
function applyInverse(pixels, transforms, originalWidth, effectiveWidth, height) {
  let currentWidth = effectiveWidth;
  let currentPixels = pixels;
  for (let i = transforms.length - 1;i >= 0; i--) {
    const transform = transforms[i];
    switch (transform.kind) {
      case "predictor":
        invertPredictor(currentPixels, currentWidth, height, transform);
        break;
      case "color":
        invertColor(currentPixels, currentWidth, height, transform);
        break;
      case "subtract_green":
        invertSubtractGreen(currentPixels);
        break;
      case "color_indexing":
        currentPixels = invertColorIndexing(currentPixels, currentWidth, height, originalWidth, transform);
        currentWidth = originalWidth;
        break;
    }
  }
  return currentPixels;
}
function readBlockSubImage(reader, width, height) {
  const bits = reader.read(3) + 2;
  const blockSize = 1 << bits;
  const blockCols = Math.ceil(width / blockSize);
  const blockRows = Math.ceil(height / blockSize);
  const pixels = decodeImage(reader, blockCols, blockRows, false);
  return { bits, blockCols, pixels };
}
function readPredictor(reader, width, height) {
  const { bits, blockCols, pixels } = readBlockSubImage(reader, width, height);
  const modes = new Uint8Array(pixels.length);
  for (let i = 0;i < pixels.length; i++) {
    modes[i] = green(pixels[i]);
  }
  return { kind: "predictor", bits, blockWidth: blockCols, modes };
}
function invertPredictor(pixels, width, height, transform) {
  const { bits, blockWidth, modes } = transform;
  pixels[0] = addPixels(pixels[0], 4278190080);
  for (let x = 1;x < width; x++) {
    pixels[x] = addPixels(pixels[x], pixels[x - 1]);
  }
  for (let y = 1;y < height; y++) {
    const rowStart = y * width;
    const blockRow = (y >>> bits) * blockWidth;
    pixels[rowStart] = addPixels(pixels[rowStart], pixels[rowStart - width]);
    for (let x = 1;x < width; x++) {
      const i = rowStart + x;
      const mode = modes[blockRow + (x >>> bits)];
      const left = pixels[i - 1];
      const top = pixels[i - width];
      const topLeft = pixels[i - width - 1];
      let predicted;
      switch (mode) {
        case 0:
          predicted = 4278190080;
          break;
        case 1:
          predicted = left;
          break;
        case 2:
          predicted = top;
          break;
        case 3: {
          const topRight = x < width - 1 ? pixels[i - width + 1] : pixels[rowStart];
          predicted = topRight;
          break;
        }
        case 4:
          predicted = topLeft;
          break;
        case 5: {
          const topRight = x < width - 1 ? pixels[i - width + 1] : pixels[rowStart];
          predicted = avg(avg(left, topRight), top);
          break;
        }
        case 6:
          predicted = avg(left, topLeft);
          break;
        case 7:
          predicted = avg(left, top);
          break;
        case 8:
          predicted = avg(topLeft, top);
          break;
        case 9: {
          const topRight = x < width - 1 ? pixels[i - width + 1] : pixels[rowStart];
          predicted = avg(top, topRight);
          break;
        }
        case 10: {
          const topRight = x < width - 1 ? pixels[i - width + 1] : pixels[rowStart];
          predicted = avg(avg(left, topLeft), avg(top, topRight));
          break;
        }
        case 11:
          predicted = select(left, top, topLeft);
          break;
        case 12:
          pixels[i] = addClampedGradient(pixels[i], left, top, topLeft);
          continue;
        case 13:
          predicted = halfGradient(avg(left, top), topLeft);
          break;
        default:
          throw new Error(`Unknown predictor mode: ${mode}`);
      }
      pixels[i] = addPixels(pixels[i], predicted);
    }
  }
}
var SWAR_AVG_MASK = 4278124286;
function avg(first, second) {
  return (((first ^ second) & SWAR_AVG_MASK) >>> 1) + (first & second) >>> 0;
}
function select(left, top, topLeft) {
  const predictedAlpha = alpha(left) + alpha(top) - alpha(topLeft);
  const predictedRed = red(left) + red(top) - red(topLeft);
  const predictedGreen = green(left) + green(top) - green(topLeft);
  const predictedBlue = blue(left) + blue(top) - blue(topLeft);
  const distToLeft = Math.abs(predictedAlpha - alpha(left)) + Math.abs(predictedRed - red(left)) + Math.abs(predictedGreen - green(left)) + Math.abs(predictedBlue - blue(left));
  const distToTop = Math.abs(predictedAlpha - alpha(top)) + Math.abs(predictedRed - red(top)) + Math.abs(predictedGreen - green(top)) + Math.abs(predictedBlue - blue(top));
  return distToLeft < distToTop ? left : top;
}
function halfGradient(average, reference) {
  return pack(clampHalf(alpha(average), alpha(reference)), clampHalf(red(average), red(reference)), clampHalf(green(average), green(reference)), clampHalf(blue(average), blue(reference)));
}
function readColor(reader, width, height) {
  const { bits, blockCols, pixels } = readBlockSubImage(reader, width, height);
  const greenToRed = new Int8Array(pixels.length);
  const greenToBlue = new Int8Array(pixels.length);
  const redToBlue = new Int8Array(pixels.length);
  for (let i = 0;i < pixels.length; i++) {
    const pixel = pixels[i];
    greenToRed[i] = signed8(blue(pixel));
    greenToBlue[i] = signed8(green(pixel));
    redToBlue[i] = signed8(red(pixel));
  }
  return {
    kind: "color",
    bits,
    blockWidth: blockCols,
    greenToRed,
    greenToBlue,
    redToBlue
  };
}
function invertColor(pixels, width, height, transform) {
  const { bits, blockWidth, greenToRed, greenToBlue, redToBlue } = transform;
  for (let y = 0;y < height; y++) {
    const rowStart = y * width;
    const blockRow = (y >>> bits) * blockWidth;
    for (let x = 0;x < width; x++) {
      const i = rowStart + x;
      const bi = blockRow + (x >>> bits);
      const pixel = pixels[i];
      const greenValue = green(pixel);
      let redValue = red(pixel);
      let blueValue = blue(pixel);
      redValue = redValue + colorDelta(greenToRed[bi], greenValue) & 255;
      blueValue = blueValue + colorDelta(greenToBlue[bi], greenValue) + colorDelta(redToBlue[bi], redValue) & 255;
      pixels[i] = pack(alpha(pixel), redValue, greenValue, blueValue);
    }
  }
}
function signed8(value) {
  return value << 24 >> 24;
}
function colorDelta(coeff, channel) {
  return coeff * signed8(channel) >> 5;
}
function invertSubtractGreen(pixels) {
  for (let i = 0;i < pixels.length; i++) {
    pixels[i] = addPixels(pixels[i], spreadGreen(pixels[i]));
  }
}
function readColorIndexing(reader, width) {
  const paletteSize = reader.read(8) + 1;
  const deltas = decodeImage(reader, paletteSize, 1, false);
  const palette = new Uint32Array(paletteSize);
  let accumulated = 0;
  for (let i = 0;i < paletteSize; i++) {
    accumulated = addPixels(accumulated, deltas[i]);
    palette[i] = accumulated;
  }
  let bitsPerIndex;
  if (paletteSize <= 2)
    bitsPerIndex = 1;
  else if (paletteSize <= 4)
    bitsPerIndex = 2;
  else if (paletteSize <= 16)
    bitsPerIndex = 4;
  else
    bitsPerIndex = 8;
  const packing = Math.log2(8 / bitsPerIndex);
  const subsampledWidth = Math.ceil(width / (1 << packing));
  return {
    kind: "color_indexing",
    palette,
    packing,
    subsampledWidth
  };
}
function invertColorIndexing(pixels, inputWidth, height, originalWidth, transform) {
  const output = new Uint32Array(originalWidth * height);
  const indicesPerByte = 1 << transform.packing;
  for (let y = 0;y < height; y++) {
    for (let packedX = 0;packedX < inputWidth; packedX++) {
      const greenByte = green(pixels[y * inputWidth + packedX]);
      const baseX = packedX * indicesPerByte;
      for (let k = 0;k < indicesPerByte; k++) {
        const outputX = baseX + k;
        if (outputX >= originalWidth)
          break;
        const paletteIndex = extractIndex(greenByte, transform.packing, k);
        output[y * originalWidth + outputX] = paletteIndex < transform.palette.length ? transform.palette[paletteIndex] : 0;
      }
    }
  }
  return output;
}
function extractIndex(greenByte, packing, position) {
  const bitsPerIndex = 8 >>> packing;
  const mask = (1 << bitsPerIndex) - 1;
  return greenByte >>> bitsPerIndex * position & mask;
}

// node_modules/@nktkas/webp/esm/src/vp8l/decode.js
var SIGNATURE = 47;
var OPAQUE_ALPHA_MASK = 4278190080;
function decodeVp8l(payload) {
  const reader = new BitReader(payload);
  const signature = reader.read(8);
  if (signature !== SIGNATURE) {
    throw new Error(`Invalid VP8L signature: expected 0x2f, got 0x${signature.toString(16)}`);
  }
  const width = reader.read(14) + 1;
  const height = reader.read(14) + 1;
  const isAlphaUsed = reader.read(1) === 1;
  const version = reader.read(3);
  if (version !== 0) {
    throw new Error(`Unsupported VP8L version: ${version}`);
  }
  const { transforms, effectiveWidth } = readTransforms(reader, width, height);
  let pixels = decodeImage(reader, effectiveWidth, height, true);
  pixels = applyInverse(pixels, transforms, width, effectiveWidth, height);
  if (!isAlphaUsed) {
    for (let i = 0;i < pixels.length; i++) {
      pixels[i] = (pixels[i] | OPAQUE_ALPHA_MASK) >>> 0;
    }
  }
  return { width, height, pixels };
}

// node_modules/@nktkas/webp/esm/mod.js
function decode(webp) {
  const payload = extractVp8l(webp);
  const { width, height, pixels } = decodeVp8l(payload);
  return { width, height, data: toRgba(pixels) };
}
// node_modules/@stacksjs/ts-webp/dist/index.js
class Qt {
  data;
  pos = 0;
  acc = 0;
  accBits = 0;
  bitPos = 0;
  constructor(t) {
    this.data = t;
  }
  fill() {
    while (this.accBits <= 24 && this.pos < this.data.length)
      this.acc |= this.data[this.pos++] << this.accBits, this.accBits += 8;
  }
  peek(t) {
    if (this.accBits < t)
      this.fill();
    return this.acc & (1 << t) - 1;
  }
  consume(t) {
    this.acc >>>= t, this.accBits -= t, this.bitPos += t;
  }
  readBit() {
    if (this.accBits < 1)
      this.fill();
    let t = this.acc & 1;
    return this.acc >>>= 1, this.accBits -= 1, this.bitPos += 1, t;
  }
  readBits(t) {
    if (t === 0)
      return 0;
    if (t > 24)
      throw Error(`readBits: max 24 bits at a time, got ${t}`);
    if (this.accBits < t)
      this.fill();
    let e = this.acc & (1 << t) - 1;
    return this.acc >>>= t, this.accBits -= t, this.bitPos += t, e;
  }
  alignToByte() {
    let t = this.bitPos & 7;
    if (t)
      this.consume(8 - t);
  }
  getBitPosition() {
    return this.bitPos;
  }
  getBytePosition() {
    return this.bitPos >> 3;
  }
  hasMore() {
    return this.accBits > 0 || this.pos < this.data.length;
  }
}
var vt = 40;
var It = new Uint8Array([0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15, 16, 16, 17, 17, 18, 18]);
var jt = new Uint32Array([1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577, 32769, 49153, 65537, 98305, 131073, 196609, 262145, 393217, 524289, 786433]);
var Bn = jt[39] + (1 << It[39]) - 1;
function Ue(t, e) {
  if (t < 0 || t >= 40)
    throw Error(`distanceFromCode: code ${t} out of range`);
  if (t < 4)
    return t + 1;
  return jt[t] + e;
}
var Yt = 120;
var wn = new Uint8Array([24, 7, 23, 25, 40, 6, 39, 41, 22, 26, 38, 42, 56, 5, 55, 57, 21, 27, 54, 58, 37, 43, 72, 4, 71, 73, 20, 28, 53, 59, 70, 74, 36, 44, 88, 69, 75, 52, 60, 3, 87, 89, 19, 29, 86, 90, 35, 45, 68, 76, 85, 91, 51, 61, 104, 2, 103, 105, 18, 30, 102, 106, 34, 46, 84, 92, 67, 77, 101, 107, 50, 62, 120, 1, 119, 121, 83, 93, 17, 31, 100, 108, 66, 78, 118, 122, 33, 47, 117, 123, 49, 63, 99, 109, 82, 94, 0, 116, 124, 65, 79, 16, 32, 98, 110, 48, 115, 125, 81, 95, 64, 114, 126, 97, 111, 80, 113, 127, 96, 112]);
var Zr = (() => {
  let t = new Map;
  for (let e = 0;e < Yt; e++)
    t.set(wn[e], e + 1);
  return t;
})();
function Pe(t, e) {
  if (e > Yt)
    return e - Yt;
  let n = wn[e - 1], r = n >>> 4, o = 8 - (n & 15), i = r * t + o;
  return i >= 1 ? i : 1;
}
var _e = new Int32Array([17, 18, 0, 1, 2, 3, 4, 5, 16, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
function K(t) {
  let e = t.length, n = new Uint32Array(e), r = 0;
  for (let a = 0;a < e; a++)
    if (t[a] > r)
      r = t[a];
  if (r === 0)
    return n;
  let o = new Uint32Array(r + 1);
  for (let a = 0;a < e; a++)
    if (t[a] > 0)
      o[t[a]]++;
  let i = new Uint32Array(r + 1), s = 0;
  for (let a = 1;a <= r; a++)
    s = s + o[a - 1] << 1, i[a] = s;
  for (let a = 0;a < e; a++) {
    let c = t[a];
    if (c > 0)
      n[a] = i[c]++;
  }
  return n;
}
function Tt(t, e) {
  let n = 0;
  for (let r = 0;r < e; r++)
    n = n << 1 | t >> r & 1;
  return n;
}
class Ee {
  lut;
  lutBits = 8;
  built = false;
  buildFromLengths(t) {
    let e = t.length, n = 0, r = 0, o = -1, i = 1;
    for (let l = 0;l < e; l++) {
      let b = t[l];
      if (b > 0) {
        if (r++, b > n)
          n = b;
        if (o < 0)
          o = l, i = b;
      }
    }
    if (r === 0) {
      this.lutBits = 1, this.lut = new Int32Array(2).fill(-1), this.built = true;
      return;
    }
    if (r === 1) {
      this.lutBits = 1, this.lut = new Int32Array(2);
      let l = 0 | o;
      this.lut[0] = l, this.lut[1] = l, this.built = true;
      return;
    }
    this.lutBits = n <= 8 ? Math.max(1, n) : 8;
    let s = 1 << this.lutBits, a = new Uint8Array(s);
    if (n > this.lutBits) {
      let l = K(t instanceof Uint8Array ? t : new Uint8Array(t));
      for (let b = 0;b < e; b++) {
        let p = t[b];
        if (p <= this.lutBits)
          continue;
        let h = Tt(l[b], p) & s - 1, x = p - this.lutBits;
        if (x > a[h])
          a[h] = x;
      }
    }
    let c = s, u = new Int32Array(s).fill(-1);
    for (let l = 0;l < s; l++)
      if (a[l] > 0)
        u[l] = c, c += 1 << a[l];
    this.lut = new Int32Array(c).fill(-1);
    for (let l = 0;l < s; l++)
      if (a[l] > 0)
        this.lut[l] = 2147483648 | a[l] << 24 | u[l] & 16777215 | 0;
    let m = K(t instanceof Uint8Array ? t : new Uint8Array(t));
    for (let l = 0;l < e; l++) {
      let b = t[l];
      if (b === 0)
        continue;
      let p = m[l];
      if (b <= this.lutBits) {
        let d = Tt(p, b), h = 1 << this.lutBits - b, x = b << 16 | l;
        for (let y = 0;y < h; y++)
          this.lut[d | y << b] = x;
      } else {
        let d = Tt(p, b), h = d & s - 1, x = u[h], y = a[h], A = b - this.lutBits, P = d >>> this.lutBits, _ = 1 << y - A, F = A << 16 | l;
        for (let w = 0;w < _; w++)
          this.lut[x + (P | w << A)] = F;
      }
    }
    this.built = true;
  }
  readSymbol(t) {
    if (!this.built)
      throw Error("HuffmanTree.readSymbol called before buildFromLengths");
    let e = t.peek(this.lutBits), n = this.lut[e];
    if (n >= 0) {
      let c = n >>> 16 & 255;
      return t.consume(c), n & 65535;
    }
    let r = n >>> 24 & 127, o = n & 16777215;
    t.consume(this.lutBits);
    let i = t.peek(r), s = this.lut[o + i];
    if (s < 0)
      throw Error("Invalid Huffman code: subtable miss");
    let a = s >>> 16 & 255;
    return t.consume(a), s & 65535;
  }
}
function tt(t, e) {
  let n = new Ee;
  if (t.readBit()) {
    let b = t.readBit() + 1, p = t.readBit(), d = t.readBits(p ? 8 : 1);
    if (b === 1) {
      let h = new Uint8Array(e);
      if (d < e)
        h[d] = 1;
      n.buildFromLengths(h);
    } else {
      let h = t.readBits(8), x = new Uint8Array(e);
      if (d < e)
        x[d] = 1;
      if (h < e)
        x[h] = 1;
      n.buildFromLengths(x);
    }
    return n;
  }
  let o = 4 + t.readBits(4), i = new Uint8Array(19);
  for (let b = 0;b < o; b++)
    i[_e[b]] = t.readBits(3);
  let s = new Ee;
  s.buildFromLengths(i);
  let a = t.readBit(), c = e;
  if (a) {
    let b = 2 + 2 * t.readBits(3);
    if (c = 2 + t.readBits(b), c > e)
      c = e;
  }
  let u = new Uint8Array(e), m = 8, l = 0;
  while (l < e) {
    if (c-- === 0)
      break;
    let b = s.readSymbol(t);
    if (b < 16) {
      if (u[l++] = b, b !== 0)
        m = b;
    } else if (b === 16) {
      let p = 3 + t.readBits(2);
      for (let d = 0;d < p && l < e; d++)
        u[l++] = m;
    } else if (b === 17) {
      let p = 3 + t.readBits(3);
      for (let d = 0;d < p && l < e; d++)
        u[l++] = 0;
    } else {
      let p = 11 + t.readBits(7);
      for (let d = 0;d < p && l < e; d++)
        u[l++] = 0;
    }
  }
  return n.buildFromLengths(u), n;
}
var mt = 24;
var Ot = new Uint8Array([0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10]);
var ge = new Uint16Array([1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073]);
var Ce = ge[23] + (1 << Ot[23]) - 1;
function Se(t, e) {
  if (t < 0 || t >= 24)
    throw Error(`lengthFromCode: code ${t} out of range`);
  return ge[t] + e;
}
function bt(t, e) {
  let n = t << 24 >> 24, r = e << 24 >> 24;
  return n * r >> 5;
}
function _n(t, e, n, r, o, i) {
  for (let s = 0;s < n; s++) {
    let a = s >>> r;
    for (let c = 0;c < e; c++) {
      let u = c >>> r, m = o[a * i + u], l = m >>> 16 & 255, b = m >>> 8 & 255, p = m & 255, d = s * e + c, h = t[d], x = h & 4278190080, y = h >>> 16 & 255, A = h >>> 8 & 255, P = h & 255, _ = y + bt(A, l) & 255, F = P + bt(A, b) + bt(_, p) & 255;
      t[d] = (x | _ << 16 | A << 8 | F) >>> 0;
    }
  }
}
function Wt(t) {
  if (t <= 2)
    return 8;
  if (t <= 4)
    return 4;
  if (t <= 16)
    return 2;
  return 1;
}
function Sn(t, e, n, r, o) {
  let i = Wt(o.length), s = 8 / i, a = (1 << s) - 1, c = new Uint32Array(n * r);
  for (let u = 0;u < r; u++)
    for (let m = 0;m < e; m++) {
      let l = t[u * e + m] >>> 8 & 255;
      for (let b = 0;b < i; b++) {
        let p = m * i + b;
        if (p >= n)
          break;
        let d = l >>> b * s & a;
        c[u * n + p] = d < o.length ? o[d] : -16777216;
      }
    }
  return c;
}
function Ln(t) {
  let e = new Uint32Array(t.length);
  e[0] = t[0];
  for (let n = 1;n < t.length; n++)
    e[n] = Qr(t[n], e[n - 1]);
  return e;
}
function Qr(t, e) {
  return (((t >>> 24) + (e >>> 24) & 255) << 24 | ((t >>> 16) + (e >>> 16) & 255) << 16 | ((t >>> 8) + (e >>> 8) & 255) << 8 | t + e & 255) >>> 0;
}
function In(t, e, n, r, o) {
  switch (t) {
    case 0:
      return -16777216;
    case 1:
      return e;
    case 2:
      return n;
    case 3:
      return o;
    case 4:
      return r;
    case 5:
      return rt(rt(e, o), n);
    case 6:
      return rt(e, r);
    case 7:
      return rt(e, n);
    case 8:
      return rt(r, n);
    case 9:
      return rt(n, o);
    case 10:
      return rt(rt(e, r), rt(n, o));
    case 11:
      return Yr(e, n, r);
    case 12:
      return jr(e, n, r);
    case 13:
      return Jr(rt(e, n), r);
    default:
      throw Error(`Unknown predictor mode: ${t}`);
  }
}
function rt(t, e) {
  let n = t & 255, r = t >>> 8 & 255, o = t >>> 16 & 255, i = t >>> 24 & 255, s = e & 255, a = e >>> 8 & 255, c = e >>> 16 & 255, u = e >>> 24 & 255;
  return (i + u >>> 1 << 24 | o + c >>> 1 << 16 | r + a >>> 1 << 8 | n + s >>> 1) >>> 0;
}
function Yr(t, e, n) {
  let r = 0;
  for (let o = 0;o < 32; o += 8) {
    let i = t >>> o & 255, s = e >>> o & 255, a = n >>> o & 255;
    r += Math.abs(i - a) - Math.abs(s - a);
  }
  return r <= 0 ? e : t;
}
function Tn(t) {
  return t < 0 ? 0 : t > 255 ? 255 : t;
}
function jr(t, e, n) {
  let r = 0;
  for (let o = 0;o < 32; o += 8) {
    let i = t >>> o & 255, s = e >>> o & 255, a = n >>> o & 255;
    r |= Tn(i + s - a) << o;
  }
  return r >>> 0;
}
function Jr(t, e) {
  let n = 0;
  for (let r = 0;r < 32; r += 8) {
    let o = t >>> r & 255, i = e >>> r & 255, s = o - i, a = Math.trunc(s / 2);
    n |= Tn(o + a) << r;
  }
  return n >>> 0;
}
function Rn(t, e, n, r, o, i) {
  let s = 1 << r;
  for (let a = 0;a < n; a++)
    for (let c = 0;c < e; c++) {
      let u = a * e + c, m;
      if (c === 0 && a === 0)
        m = -16777216;
      else if (a === 0)
        m = t[u - 1];
      else if (c === 0)
        m = t[u - e];
      else {
        let l = (a >>> r) * i + (c >>> r), b = o[l] >>> 8 & 15, p = t[u - 1], d = t[u - e], h = t[u - e - 1], x = t[u - e + 1];
        m = In(b, p, d, h, x);
      }
      t[u] = t2(t[u], m);
    }
}
function t2(t, e) {
  return (((t >>> 24) + (e >>> 24) & 255) << 24 | ((t >>> 16) + (e >>> 16) & 255) << 16 | ((t >>> 8) + (e >>> 8) & 255) << 8 | t + e & 255) >>> 0;
}
var Mn = 47;
var ot = 256;
var Wn = 11;
var te = 506832829;
var Vn = 0;
var Hn = 1;
var kn = 2;
var On = 3;
function ee(t) {
  let e = new Qt(t), n = e.readBits(8);
  if (n !== Mn)
    throw Error(`Invalid VP8L signature: expected 0x${Mn.toString(16)}, got 0x${n.toString(16)}`);
  let r = e2(e), o = Gn(e, r), i = r.width * r.height, s = new Uint8Array(i * 4);
  for (let a = 0;a < i; a++) {
    let c = o[a], u = a * 4;
    s[u] = c >>> 16 & 255, s[u + 1] = c >>> 8 & 255, s[u + 2] = c & 255, s[u + 3] = c >>> 24 & 255;
  }
  return { data: s, width: r.width, height: r.height, hasAlpha: r.hasAlpha };
}
function zn(t, e, n) {
  let r = new Qt(t);
  return Gn(r, { width: e, height: n, hasAlpha: false, version: 0 });
}
function e2(t) {
  let e = t.readBits(14), n = t.readBits(14), r = t.readBit() === 1, o = t.readBits(3);
  if (o !== 0)
    throw Error(`Unsupported VP8L version: ${o}`);
  return { width: e + 1, height: n + 1, hasAlpha: r, version: o };
}
function Gn(t, e) {
  let n = [], r = e.width;
  while (t.readBit() === 1) {
    if (n.length >= 4)
      throw Error("VP8L: more than 4 transforms");
    let h = t.readBits(2);
    if (h === kn)
      n.push({ type: h });
    else if (h === Vn) {
      let x = t.readBits(3) + 2, y = r + (1 << x) - 1 >>> x, A = e.height + (1 << x) - 1 >>> x, P = Jt(t, y, A);
      n.push({ type: h, bits: x, modeImage: P, modeWidth: y, modeHeight: A });
    } else if (h === Hn) {
      let x = t.readBits(3) + 2, y = r + (1 << x) - 1 >>> x, A = e.height + (1 << x) - 1 >>> x, P = Jt(t, y, A);
      n.push({ type: h, bits: x, modeImage: P, modeWidth: y, modeHeight: A });
    } else if (h === On) {
      let x = t.readBits(8) + 1, y = Jt(t, x, 1), A = Ln(y), P = Wt(x), _ = (r + P - 1) / P | 0;
      r = _, n.push({ type: h, palette: A, encodedWidth: _ });
    } else
      throw Error(`VP8L: unknown transform type ${h}`);
  }
  let o = 0;
  if (t.readBit() === 1) {
    if (o = t.readBits(4), o < 1 || o > Wn)
      throw Error(`Invalid color cache bits: ${o}`);
  }
  let i = o > 0 ? 1 << o : 0, s = i > 0 ? new Uint32Array(i) : null, a = 0, c = null, u = 0, m = 1;
  if (t.readBit() === 1) {
    a = t.readBits(3) + 2, u = r + (1 << a) - 1 >>> a;
    let h = e.height + (1 << a) - 1 >>> a;
    c = Jt(t, u, h);
    let x = 0;
    for (let y = 0;y < c.length; y++) {
      let A = c[y], P = (A >>> 16 & 255) * 256 + (A >>> 8 & 255);
      if (P > x)
        x = P;
    }
    m = x + 1;
  }
  let l = ot + mt + i, b = [];
  for (let h = 0;h < m; h++)
    b.push({ green: tt(t, l), red: tt(t, 256), blue: tt(t, 256), alpha: tt(t, 256), distance: tt(t, vt) });
  let p;
  if (c)
    p = n2(t, b, r, e.height, a, c, u, o, s);
  else {
    let h = b[0];
    p = qn(t, h.green, h.red, h.blue, h.alpha, h.distance, r, e.height, o, s);
  }
  let d = r;
  for (let h = n.length - 1;h >= 0; h--) {
    let x = n[h];
    if (x.type === kn)
      r2(p);
    else if (x.type === Vn)
      Rn(p, d, e.height, x.bits, x.modeImage, x.modeWidth);
    else if (x.type === Hn)
      _n(p, d, e.height, x.bits, x.modeImage, x.modeWidth);
    else if (x.type === On) {
      let y = x.palette, A = Wt(y.length), P = d * A, _ = Math.min(P, e.width);
      p = Sn(p, d, _, e.height, y), d = _;
    }
  }
  return p;
}
function Jt(t, e, n) {
  let r = 0;
  if (t.readBit() === 1) {
    if (r = t.readBits(4), r < 1 || r > Wn)
      throw Error(`Invalid sub-image color cache bits: ${r}`);
  }
  let o = r > 0 ? 1 << r : 0, i = o > 0 ? new Uint32Array(o) : null, s = ot + mt + o, a = tt(t, s), c = tt(t, 256), u = tt(t, 256), m = tt(t, 256), l = tt(t, vt);
  return qn(t, a, c, u, m, l, e, n, r, i);
}
function qn(t, e, n, r, o, i, s, a, c, u) {
  let m = u ? u.length : 0, l = s * a, b = new Uint32Array(l), p = 0;
  while (p < l) {
    let d = e.readSymbol(t);
    if (d < ot) {
      let h = d, x = n.readSymbol(t), y = r.readSymbol(t), P = (o.readSymbol(t) & 255) << 24 | (x & 255) << 16 | (h & 255) << 8 | y & 255;
      if (b[p++] = P, u) {
        let _ = Math.imul(P, te) >>> 32 - c & m - 1;
        u[_] = P;
      }
    } else if (d < ot + mt) {
      let h = d - ot, x = Se(h, t.readBits(Ot[h])), y = i.readSymbol(t), A = Ue(y, t.readBits(It[y])), P = Pe(s, A);
      if (p - P < 0)
        throw Error(`VP8L: backreference distance ${P} > position ${p}`);
      let F = Math.min(p + x, l);
      for (let w = p;w < F; w++) {
        let f = b[w - P];
        if (b[w] = f, u) {
          let B = Math.imul(f, te) >>> 32 - c & m - 1;
          u[B] = f;
        }
      }
      p = F;
    } else {
      if (!u)
        throw Error("VP8L: color-cache code with no cache");
      let h = d - ot - mt;
      if (h >= m)
        throw Error(`VP8L: color-cache index ${h} out of range`);
      b[p++] = u[h];
    }
  }
  return b;
}
function n2(t, e, n, r, o, i, s, a, c) {
  let u = c ? c.length : 0, m = n * r, l = new Uint32Array(m), b = 0, p = -1, d = -1, h = e[0];
  while (b < m) {
    let x = b % n, y = b / n | 0, A = x >>> o, P = y >>> o;
    if (A !== p || P !== d) {
      p = A, d = P;
      let F = i[P * s + A], w = (F >>> 16 & 255) * 256 + (F >>> 8 & 255);
      if (w >= e.length)
        throw Error(`VP8L: meta-Huffman group index ${w} out of range`);
      h = e[w];
    }
    let _ = h.green.readSymbol(t);
    if (_ < ot) {
      let F = _, w = h.red.readSymbol(t), f = h.blue.readSymbol(t), C = (h.alpha.readSymbol(t) & 255) << 24 | (w & 255) << 16 | (F & 255) << 8 | f & 255;
      if (l[b++] = C, c) {
        let L = Math.imul(C, te) >>> 32 - a & u - 1;
        c[L] = C;
      }
    } else if (_ < ot + mt) {
      let F = _ - ot, w = Se(F, t.readBits(Ot[F])), f = h.distance.readSymbol(t), B = Ue(f, t.readBits(It[f])), C = Pe(n, B);
      if (b - C < 0)
        throw Error(`VP8L: backreference distance ${C} > position ${b}`);
      let v = Math.min(b + w, m);
      for (let N = b;N < v; N++) {
        let T = l[N - C];
        if (l[N] = T, c) {
          let k = Math.imul(T, te) >>> 32 - a & u - 1;
          c[k] = T;
        }
      }
      b = v;
    } else {
      if (!c)
        throw Error("VP8L: color-cache code with no cache");
      let F = _ - ot - mt;
      if (F >= u)
        throw Error(`VP8L: color-cache index ${F} out of range`);
      l[b++] = c[F];
    }
  }
  return l;
}
function r2(t) {
  for (let e = 0;e < t.length; e++) {
    let n = t[e], r = n & 4278190080, o = n >>> 16 & 255, i = n >>> 8 & 255, s = n & 255, a = o + i & 255, c = s + i & 255;
    t[e] = (r | a << 16 | i << 8 | c) >>> 0;
  }
}
function ne(t, e, n) {
  if (t.length < 1)
    throw Error("ts-webp: ALPH chunk shorter than 1-byte header");
  let r = t[0], o = r & 3, i = r >> 2 & 3, s = r >> 4 & 3, a = r >> 6 & 3;
  if (a !== 0)
    throw Error(`ts-webp: ALPH header reserved bits must be 0 (got ${a})`);
  if (o !== 0 && o !== 1)
    throw Error(`ts-webp: ALPH unsupported compression method ${o}`);
  let c = o === 0 ? o2(t.subarray(1), e, n) : i2(t.subarray(1), e, n);
  return s2(c, e, n, i, s);
}
function o2(t, e, n) {
  let r = e * n;
  if (t.length < r)
    throw Error(`ts-webp: ALPH uncompressed payload ${t.length} < ${r}`);
  return t.subarray(0, r);
}
function i2(t, e, n) {
  let r = zn(t, e, n), o = new Uint8Array(e * n);
  for (let i = 0;i < e * n; i++)
    o[i] = r[i] >>> 8 & 255;
  return o;
}
function s2(t, e, n, r, o) {
  let i = new Uint8Array(e * n);
  for (let s = 0;s < n; s++) {
    let a = s * e, c = s > 0 ? (s - 1) * e : -1;
    De(t, a, c >= 0 ? i : null, c, i, a, e, r);
  }
  return i;
}
function De(t, e, n, r, o, i, s, a) {
  switch (a) {
    case 0:
      for (let c = 0;c < s; c++)
        o[i + c] = t[e + c];
      return;
    case 1: {
      let c = n !== null ? n[r] : 0;
      for (let u = 0;u < s; u++)
        o[i + u] = c + t[e + u] & 255, c = o[i + u];
      return;
    }
    case 2:
      if (n === null) {
        De(t, e, null, 0, o, i, s, 1);
        return;
      }
      for (let c = 0;c < s; c++)
        o[i + c] = n[r + c] + t[e + c] & 255;
      return;
    case 3: {
      if (n === null) {
        De(t, e, null, 0, o, i, s, 1);
        return;
      }
      let c = n[r], u = c;
      for (let m = 0;m < s; m++) {
        let l = n[r + m], b = u + l - c, p = b < 0 ? 0 : b > 255 ? 255 : b;
        u = t[e + m] + p & 255, o[i + m] = u, c = l;
      }
    }
  }
}
function zt(t) {
  if (t.length < 12)
    throw Error("Invalid RIFF file: shorter than 12-byte container header");
  let e = new DataView(t.buffer, t.byteOffset, t.byteLength);
  if (t[0] !== 82 || t[1] !== 73 || t[2] !== 70 || t[3] !== 70)
    throw Error("Invalid RIFF file: missing RIFF signature");
  if (t[8] !== 87 || t[9] !== 69 || t[10] !== 66 || t[11] !== 80)
    throw Error("Invalid WebP file: missing WEBP signature");
  let n = [], r = 12;
  while (r + 8 <= t.length) {
    let o = String.fromCharCode(t[r], t[r + 1], t[r + 2], t[r + 3]), i = e.getUint32(r + 4, true), s = r + 8, a = Math.min(s + i, t.length);
    n.push({ fourCC: o, size: i, data: t.subarray(s, a), offset: s });
    let c = i + (i & 1), u = r + 8 + c;
    if (u <= r)
      break;
    r = u;
  }
  return n;
}
function m2(t) {
  let e = 0;
  while (t >= 2)
    t >>>= 1, e++;
  return e;
}

class Et {
  buf;
  bufPos;
  bufEnd;
  rangeM1;
  value;
  bitsLeft;
  eof;
  constructor(t, e = 0, n) {
    this.buf = t, this.bufPos = e, this.bufEnd = n === undefined ? t.length : Math.min(e + n, t.length), this.rangeM1 = 254, this.value = 0, this.bitsLeft = -8, this.eof = false, this.loadFinalBytes();
  }
  loadFinalBytes() {
    if (this.bufPos < this.bufEnd)
      this.bitsLeft += 8, this.value = this.buf[this.bufPos++] + this.value * 256;
    else if (!this.eof)
      this.value *= 256, this.bitsLeft += 8, this.eof = true;
    else
      this.bitsLeft = 0;
  }
  readBit(t) {
    if (this.bitsLeft < 0)
      this.loadFinalBytes();
    let e = this.rangeM1 + 1, n = this.bitsLeft, r = (e - 1) * t >>> 8, o = Math.floor(this.value / 2 ** n), i, s;
    if (o > r)
      i = e - (r + 1), this.value -= (r + 1) * 2 ** n, s = 1;
    else
      i = r + 1, s = 0;
    if (i < 128) {
      let a = 7 - m2(i);
      i <<= a, this.bitsLeft -= a;
    }
    return this.rangeM1 = i - 1, s;
  }
  readSigned(t) {
    if (this.bitsLeft < 0)
      this.loadFinalBytes();
    let e = this.bitsLeft, n = this.rangeM1, r = n >>> 1, i = Math.floor(this.value / 2 ** e) > r ? -1 : 0;
    this.bitsLeft -= 1;
    let s = n + i;
    if (s |= 1, i !== 0)
      this.value -= (r + 1) * 2 ** e;
    return this.rangeM1 = s, i !== 0 ? -t : t;
  }
  readLiteral(t) {
    let e = 0;
    while (t-- > 0)
      e |= this.readBit(128) << t;
    return e;
  }
  readSignedLiteral(t) {
    let e = this.readLiteral(t);
    return this.readBit(128) ? -e : e;
  }
  position() {
    return this.bufPos;
  }
  isEof() {
    return this.eof;
  }
}
var Kn = 4;
var xt = 8;
var pt = new Uint8Array([0, 1, 2, 3, 6, 4, 5, 6, 6, 6, 6, 6, 6, 6, 6, 7, 0]);
var re = new Uint8Array([0, 1, 4, 8, 5, 2, 3, 6, 9, 12, 13, 10, 7, 11, 14, 15]);
var Le = new Uint8Array([173, 148, 140, 0]);
var ve = new Uint8Array([176, 155, 140, 135, 0]);
var Ie = new Uint8Array([180, 157, 141, 134, 130, 0]);
var Te = new Uint8Array([254, 254, 243, 230, 196, 177, 153, 140, 133, 130, 129, 0]);
var Zn = [Le, ve, Ie, Te];
var yt = (() => {
  let t = new Uint8Array(1056), e = [[[[128, 128, 128, 128, 128, 128, 128, 128, 128, 128, 128], [128, 128, 128, 128, 128, 128, 128, 128, 128, 128, 128], [128, 128, 128, 128, 128, 128, 128, 128, 128, 128, 128]], [[253, 136, 254, 255, 228, 219, 128, 128, 128, 128, 128], [189, 129, 242, 255, 227, 213, 255, 219, 128, 128, 128], [106, 126, 227, 252, 214, 209, 255, 255, 128, 128, 128]], [[1, 98, 248, 255, 236, 226, 255, 255, 128, 128, 128], [181, 133, 238, 254, 221, 234, 255, 154, 128, 128, 128], [78, 134, 202, 247, 198, 180, 255, 219, 128, 128, 128]], [[1, 185, 249, 255, 243, 255, 128, 128, 128, 128, 128], [184, 150, 247, 255, 236, 224, 128, 128, 128, 128, 128], [77, 110, 216, 255, 236, 230, 128, 128, 128, 128, 128]], [[1, 101, 251, 255, 241, 255, 128, 128, 128, 128, 128], [170, 139, 241, 252, 236, 209, 255, 255, 128, 128, 128], [37, 116, 196, 243, 228, 255, 255, 255, 128, 128, 128]], [[1, 204, 254, 255, 245, 255, 128, 128, 128, 128, 128], [207, 160, 250, 255, 238, 128, 128, 128, 128, 128, 128], [102, 103, 231, 255, 211, 171, 128, 128, 128, 128, 128]], [[1, 152, 252, 255, 240, 255, 128, 128, 128, 128, 128], [177, 135, 243, 255, 234, 225, 128, 128, 128, 128, 128], [80, 129, 211, 255, 194, 224, 128, 128, 128, 128, 128]], [[1, 1, 255, 128, 128, 128, 128, 128, 128, 128, 128], [246, 1, 255, 128, 128, 128, 128, 128, 128, 128, 128], [255, 128, 128, 128, 128, 128, 128, 128, 128, 128, 128]]], [[[198, 35, 237, 223, 193, 187, 162, 160, 145, 155, 62], [131, 45, 198, 221, 172, 176, 220, 157, 252, 221, 1], [68, 47, 146, 208, 149, 167, 221, 162, 255, 223, 128]], [[1, 149, 241, 255, 221, 224, 255, 255, 128, 128, 128], [184, 141, 234, 253, 222, 220, 255, 199, 128, 128, 128], [81, 99, 181, 242, 176, 190, 249, 202, 255, 255, 128]], [[1, 129, 232, 253, 214, 197, 242, 196, 255, 255, 128], [99, 121, 210, 250, 201, 198, 255, 202, 128, 128, 128], [23, 91, 163, 242, 170, 187, 247, 210, 255, 255, 128]], [[1, 200, 246, 255, 234, 255, 128, 128, 128, 128, 128], [109, 178, 241, 255, 231, 245, 255, 255, 128, 128, 128], [44, 130, 201, 253, 205, 192, 255, 255, 128, 128, 128]], [[1, 132, 239, 251, 219, 209, 255, 165, 128, 128, 128], [94, 136, 225, 251, 218, 190, 255, 255, 128, 128, 128], [22, 100, 174, 245, 186, 161, 255, 199, 128, 128, 128]], [[1, 182, 249, 255, 232, 235, 128, 128, 128, 128, 128], [124, 143, 241, 255, 227, 234, 128, 128, 128, 128, 128], [35, 77, 181, 251, 193, 211, 255, 205, 128, 128, 128]], [[1, 157, 247, 255, 236, 231, 255, 255, 128, 128, 128], [121, 141, 235, 255, 225, 227, 255, 255, 128, 128, 128], [45, 99, 188, 251, 195, 217, 255, 224, 128, 128, 128]], [[1, 1, 251, 255, 213, 255, 128, 128, 128, 128, 128], [203, 1, 248, 255, 255, 128, 128, 128, 128, 128, 128], [137, 1, 177, 255, 224, 255, 128, 128, 128, 128, 128]]], [[[253, 9, 248, 251, 207, 208, 255, 192, 128, 128, 128], [175, 13, 224, 243, 193, 185, 249, 198, 255, 255, 128], [73, 17, 171, 221, 161, 179, 236, 167, 255, 234, 128]], [[1, 95, 247, 253, 212, 183, 255, 255, 128, 128, 128], [239, 90, 244, 250, 211, 209, 255, 255, 128, 128, 128], [155, 77, 195, 248, 188, 195, 255, 255, 128, 128, 128]], [[1, 24, 239, 251, 218, 219, 255, 205, 128, 128, 128], [201, 51, 219, 255, 196, 186, 128, 128, 128, 128, 128], [69, 46, 190, 239, 201, 218, 255, 228, 128, 128, 128]], [[1, 191, 251, 255, 255, 128, 128, 128, 128, 128, 128], [223, 165, 249, 255, 213, 255, 128, 128, 128, 128, 128], [141, 124, 248, 255, 255, 128, 128, 128, 128, 128, 128]], [[1, 16, 248, 255, 255, 128, 128, 128, 128, 128, 128], [190, 36, 230, 255, 236, 255, 128, 128, 128, 128, 128], [149, 1, 255, 128, 128, 128, 128, 128, 128, 128, 128]], [[1, 226, 255, 128, 128, 128, 128, 128, 128, 128, 128], [247, 192, 255, 128, 128, 128, 128, 128, 128, 128, 128], [240, 128, 255, 128, 128, 128, 128, 128, 128, 128, 128]], [[1, 134, 252, 255, 255, 128, 128, 128, 128, 128, 128], [213, 62, 250, 255, 255, 128, 128, 128, 128, 128, 128], [55, 93, 255, 128, 128, 128, 128, 128, 128, 128, 128]], [[128, 128, 128, 128, 128, 128, 128, 128, 128, 128, 128], [128, 128, 128, 128, 128, 128, 128, 128, 128, 128, 128], [128, 128, 128, 128, 128, 128, 128, 128, 128, 128, 128]]], [[[202, 24, 213, 235, 186, 191, 220, 160, 240, 175, 255], [126, 38, 182, 232, 169, 184, 228, 174, 255, 187, 128], [61, 46, 138, 219, 151, 178, 240, 170, 255, 216, 128]], [[1, 112, 230, 250, 199, 191, 247, 159, 255, 255, 128], [166, 109, 228, 252, 211, 215, 255, 174, 128, 128, 128], [39, 77, 162, 232, 172, 180, 245, 178, 255, 255, 128]], [[1, 52, 220, 246, 198, 199, 249, 220, 255, 255, 128], [124, 74, 191, 243, 183, 193, 250, 221, 255, 255, 128], [24, 71, 130, 219, 154, 170, 243, 182, 255, 255, 128]], [[1, 182, 225, 249, 219, 240, 255, 224, 128, 128, 128], [149, 150, 226, 252, 216, 205, 255, 171, 128, 128, 128], [28, 108, 170, 242, 183, 194, 254, 223, 255, 255, 128]], [[1, 81, 230, 252, 204, 203, 255, 192, 128, 128, 128], [123, 102, 209, 247, 188, 196, 255, 233, 128, 128, 128], [20, 95, 153, 243, 164, 173, 255, 203, 128, 128, 128]], [[1, 222, 248, 255, 216, 213, 128, 128, 128, 128, 128], [168, 175, 246, 252, 235, 205, 255, 255, 128, 128, 128], [47, 116, 215, 255, 211, 212, 255, 255, 128, 128, 128]], [[1, 121, 236, 253, 212, 214, 255, 255, 128, 128, 128], [141, 84, 213, 252, 201, 202, 255, 219, 128, 128, 128], [42, 80, 160, 240, 162, 185, 255, 205, 128, 128, 128]], [[1, 1, 255, 128, 128, 128, 128, 128, 128, 128, 128], [244, 1, 255, 128, 128, 128, 128, 128, 128, 128, 128], [238, 1, 255, 128, 128, 128, 128, 128, 128, 128, 128]]]], n = 0;
  for (let r = 0;r < 4; r++)
    for (let o = 0;o < 8; o++)
      for (let i = 0;i < 3; i++)
        for (let s = 0;s < 11; s++)
          t[n++] = e[r][o][i][s];
  return t;
})();
var oe = (() => {
  let t = new Uint8Array(1056), e = [[[[255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255], [255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255], [255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255]], [[176, 246, 255, 255, 255, 255, 255, 255, 255, 255, 255], [223, 241, 252, 255, 255, 255, 255, 255, 255, 255, 255], [249, 253, 253, 255, 255, 255, 255, 255, 255, 255, 255]], [[255, 244, 252, 255, 255, 255, 255, 255, 255, 255, 255], [234, 254, 254, 255, 255, 255, 255, 255, 255, 255, 255], [253, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255]], [[255, 246, 254, 255, 255, 255, 255, 255, 255, 255, 255], [239, 253, 254, 255, 255, 255, 255, 255, 255, 255, 255], [254, 255, 254, 255, 255, 255, 255, 255, 255, 255, 255]], [[255, 248, 254, 255, 255, 255, 255, 255, 255, 255, 255], [251, 255, 254, 255, 255, 255, 255, 255, 255, 255, 255], [255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255]], [[255, 253, 254, 255, 255, 255, 255, 255, 255, 255, 255], [251, 254, 254, 255, 255, 255, 255, 255, 255, 255, 255], [254, 255, 254, 255, 255, 255, 255, 255, 255, 255, 255]], [[255, 254, 253, 255, 254, 255, 255, 255, 255, 255, 255], [250, 255, 254, 255, 254, 255, 255, 255, 255, 255, 255], [254, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255]], [[255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255], [255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255], [255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255]]], [[[217, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255], [225, 252, 241, 253, 255, 255, 254, 255, 255, 255, 255], [234, 250, 241, 250, 253, 255, 253, 254, 255, 255, 255]], [[255, 254, 255, 255, 255, 255, 255, 255, 255, 255, 255], [223, 254, 254, 255, 255, 255, 255, 255, 255, 255, 255], [238, 253, 254, 254, 255, 255, 255, 255, 255, 255, 255]], [[255, 248, 254, 255, 255, 255, 255, 255, 255, 255, 255], [249, 254, 255, 255, 255, 255, 255, 255, 255, 255, 255], [255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255]], [[255, 253, 255, 255, 255, 255, 255, 255, 255, 255, 255], [247, 254, 255, 255, 255, 255, 255, 255, 255, 255, 255], [255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255]], [[255, 253, 254, 255, 255, 255, 255, 255, 255, 255, 255], [252, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255], [255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255]], [[255, 254, 254, 255, 255, 255, 255, 255, 255, 255, 255], [253, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255], [255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255]], [[255, 254, 253, 255, 255, 255, 255, 255, 255, 255, 255], [250, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255], [254, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255]], [[255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255], [255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255], [255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255]]], [[[186, 251, 250, 255, 255, 255, 255, 255, 255, 255, 255], [234, 251, 244, 254, 255, 255, 255, 255, 255, 255, 255], [251, 251, 243, 253, 254, 255, 254, 255, 255, 255, 255]], [[255, 253, 254, 255, 255, 255, 255, 255, 255, 255, 255], [236, 253, 254, 255, 255, 255, 255, 255, 255, 255, 255], [251, 253, 253, 254, 254, 255, 255, 255, 255, 255, 255]], [[255, 254, 254, 255, 255, 255, 255, 255, 255, 255, 255], [254, 254, 254, 255, 255, 255, 255, 255, 255, 255, 255], [255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255]], [[255, 254, 255, 255, 255, 255, 255, 255, 255, 255, 255], [254, 254, 255, 255, 255, 255, 255, 255, 255, 255, 255], [254, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255]], [[255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255], [254, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255], [255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255]], [[255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255], [255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255], [255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255]], [[255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255], [255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255], [255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255]], [[255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255], [255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255], [255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255]]], [[[248, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255], [250, 254, 252, 254, 255, 255, 255, 255, 255, 255, 255], [248, 254, 249, 253, 255, 255, 255, 255, 255, 255, 255]], [[255, 253, 253, 255, 255, 255, 255, 255, 255, 255, 255], [246, 253, 253, 255, 255, 255, 255, 255, 255, 255, 255], [252, 254, 251, 254, 254, 255, 255, 255, 255, 255, 255]], [[255, 254, 252, 255, 255, 255, 255, 255, 255, 255, 255], [248, 254, 253, 255, 255, 255, 255, 255, 255, 255, 255], [253, 255, 254, 254, 255, 255, 255, 255, 255, 255, 255]], [[255, 251, 254, 255, 255, 255, 255, 255, 255, 255, 255], [245, 251, 254, 255, 255, 255, 255, 255, 255, 255, 255], [253, 253, 254, 255, 255, 255, 255, 255, 255, 255, 255]], [[255, 251, 253, 255, 255, 255, 255, 255, 255, 255, 255], [252, 253, 254, 255, 255, 255, 255, 255, 255, 255, 255], [255, 254, 255, 255, 255, 255, 255, 255, 255, 255, 255]], [[255, 252, 255, 255, 255, 255, 255, 255, 255, 255, 255], [249, 255, 254, 255, 255, 255, 255, 255, 255, 255, 255], [255, 255, 254, 255, 255, 255, 255, 255, 255, 255, 255]], [[255, 255, 253, 255, 255, 255, 255, 255, 255, 255, 255], [250, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255], [255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255]], [[255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255], [254, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255], [255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255]]]], n = 0;
  for (let r = 0;r < 4; r++)
    for (let o = 0;o < 8; o++)
      for (let i = 0;i < 3; i++)
        for (let s = 0;s < 11; s++)
          t[n++] = e[r][o][i][s];
  return t;
})();
var At = new Uint16Array([4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 60, 62, 64, 66, 68, 70, 72, 74, 76, 78, 80, 82, 84, 86, 88, 90, 92, 94, 96, 98, 100, 102, 104, 106, 108, 110, 112, 114, 116, 119, 122, 125, 128, 131, 134, 137, 140, 143, 146, 149, 152, 155, 158, 161, 164, 167, 170, 173, 177, 181, 185, 189, 193, 197, 201, 205, 209, 213, 217, 221, 225, 229, 234, 239, 245, 249, 254, 259, 264, 269, 274, 279, 284]);
var Bt = new Uint16Array([4, 5, 6, 7, 8, 9, 10, 10, 11, 12, 13, 14, 15, 16, 17, 17, 18, 19, 20, 20, 21, 21, 22, 22, 23, 23, 24, 25, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 91, 93, 95, 96, 98, 100, 101, 102, 104, 106, 108, 110, 112, 114, 116, 118, 122, 124, 126, 128, 130, 132, 134, 136, 138, 140, 143, 145, 148, 151, 154, 157]);
function q(t) {
  return t < 0 ? 0 : t > 127 ? 127 : t;
}
var Ft = 0;
var Gt = 2;
var qt = 3;
var Kt = 1;
var b2 = 10;
var Zt = 0;
var Re = 1;
var Ne = 2;
var Me = 3;
var Ve = 4;
var He = 5;
var ke = 6;
var Oe = 7;
var We = 8;
var ze = 9;
var it = 10;
var Y1 = new Int8Array([-b2, 2, 4, 6, -Ft, -Gt, -qt, -Kt]);
var j1 = new Uint8Array([145, 156, 163, 128]);
var J1 = new Int8Array([-Ft, 2, -Gt, 4, -qt, -Kt]);
var t5 = new Uint8Array([142, 114, 183]);
var e5 = new Int8Array([-Zt, 2, -Re, 4, -Ne, 6, 8, 12, -Me, 10, -Ve, -He, -ke, 14, -Oe, 16, -We, -ze]);
var $n = (() => {
  let t = [[[231, 120, 48, 89, 115, 113, 120, 152, 112], [152, 179, 64, 126, 170, 118, 46, 70, 95], [175, 69, 143, 80, 85, 82, 72, 155, 103], [56, 58, 10, 171, 218, 189, 17, 13, 152], [114, 26, 17, 163, 44, 195, 21, 10, 173], [121, 24, 80, 195, 26, 62, 44, 64, 85], [144, 71, 10, 38, 171, 213, 144, 34, 26], [170, 46, 55, 19, 136, 160, 33, 206, 71], [63, 20, 8, 114, 114, 208, 12, 9, 226], [81, 40, 11, 96, 182, 84, 29, 16, 36]], [[134, 183, 89, 137, 98, 101, 106, 165, 148], [72, 187, 100, 130, 157, 111, 32, 75, 80], [66, 102, 167, 99, 74, 62, 40, 234, 128], [41, 53, 9, 178, 241, 141, 26, 8, 107], [74, 43, 26, 146, 73, 166, 49, 23, 157], [65, 38, 105, 160, 51, 52, 31, 115, 128], [104, 79, 12, 27, 217, 255, 87, 17, 7], [87, 68, 71, 44, 114, 51, 15, 186, 23], [47, 41, 14, 110, 182, 183, 21, 17, 194], [66, 45, 25, 102, 197, 189, 23, 18, 22]], [[88, 88, 147, 150, 42, 46, 45, 196, 205], [43, 97, 183, 117, 85, 38, 35, 179, 61], [39, 53, 200, 87, 26, 21, 43, 232, 171], [56, 34, 51, 104, 114, 102, 29, 93, 77], [39, 28, 85, 171, 58, 165, 90, 98, 64], [34, 22, 116, 206, 23, 34, 43, 166, 73], [107, 54, 32, 26, 51, 1, 81, 43, 31], [68, 25, 106, 22, 64, 171, 36, 225, 114], [34, 19, 21, 102, 132, 188, 16, 76, 124], [62, 18, 78, 95, 85, 57, 50, 48, 51]], [[193, 101, 35, 159, 215, 111, 89, 46, 111], [60, 148, 31, 172, 219, 228, 21, 18, 111], [112, 113, 77, 85, 179, 255, 38, 120, 114], [40, 42, 1, 196, 245, 209, 10, 25, 109], [88, 43, 29, 140, 166, 213, 37, 43, 154], [61, 63, 30, 155, 67, 45, 68, 1, 209], [100, 80, 8, 43, 154, 1, 51, 26, 71], [142, 78, 78, 16, 255, 128, 34, 197, 171], [41, 40, 5, 102, 211, 183, 4, 1, 221], [51, 50, 17, 168, 209, 192, 23, 25, 82]], [[138, 31, 36, 171, 27, 166, 38, 44, 229], [67, 87, 58, 169, 82, 115, 26, 59, 179], [63, 59, 90, 180, 59, 166, 93, 73, 154], [40, 40, 21, 116, 143, 209, 34, 39, 175], [47, 15, 16, 183, 34, 223, 49, 45, 183], [46, 17, 33, 183, 6, 98, 15, 32, 183], [57, 46, 22, 24, 128, 1, 54, 17, 37], [65, 32, 73, 115, 28, 128, 23, 128, 205], [40, 3, 9, 115, 51, 192, 18, 6, 223], [87, 37, 9, 115, 59, 77, 64, 21, 47]], [[104, 55, 44, 218, 9, 54, 53, 130, 226], [64, 90, 70, 205, 40, 41, 23, 26, 57], [54, 57, 112, 184, 5, 41, 38, 166, 213], [30, 34, 26, 133, 152, 116, 10, 32, 134], [39, 19, 53, 221, 26, 114, 32, 73, 255], [31, 9, 65, 234, 2, 15, 1, 118, 73], [75, 32, 12, 51, 192, 255, 160, 43, 51], [88, 31, 35, 67, 102, 85, 55, 186, 85], [56, 21, 23, 111, 59, 205, 45, 37, 192], [55, 38, 70, 124, 73, 102, 1, 34, 98]], [[125, 98, 42, 88, 104, 85, 117, 175, 82], [95, 84, 53, 89, 128, 100, 113, 101, 45], [75, 79, 123, 47, 51, 128, 81, 171, 1], [57, 17, 5, 71, 102, 57, 53, 41, 49], [38, 33, 13, 121, 57, 73, 26, 1, 85], [41, 10, 67, 138, 77, 110, 90, 47, 114], [115, 21, 2, 10, 102, 255, 166, 23, 6], [101, 29, 16, 10, 85, 128, 101, 196, 26], [57, 18, 10, 102, 102, 213, 34, 20, 43], [117, 20, 15, 36, 163, 128, 68, 1, 26]], [[102, 61, 71, 37, 34, 53, 31, 243, 192], [69, 60, 71, 38, 73, 119, 28, 222, 37], [68, 45, 128, 34, 1, 47, 11, 245, 171], [62, 17, 19, 70, 146, 85, 55, 62, 70], [37, 43, 37, 154, 100, 163, 85, 160, 1], [63, 9, 92, 136, 28, 64, 32, 201, 85], [75, 15, 9, 9, 64, 255, 184, 119, 16], [86, 6, 28, 5, 64, 255, 25, 248, 1], [56, 8, 17, 132, 137, 255, 55, 116, 128], [58, 15, 20, 82, 135, 57, 26, 121, 40]], [[164, 50, 31, 137, 154, 133, 25, 35, 218], [51, 103, 44, 131, 131, 123, 31, 6, 158], [86, 40, 64, 135, 148, 224, 45, 183, 128], [22, 26, 17, 131, 240, 154, 14, 1, 209], [45, 16, 21, 91, 64, 222, 7, 1, 197], [56, 21, 39, 155, 60, 138, 23, 102, 213], [83, 12, 13, 54, 192, 255, 68, 47, 28], [85, 26, 85, 85, 128, 128, 32, 146, 171], [18, 11, 7, 63, 144, 171, 4, 4, 246], [35, 27, 10, 146, 174, 171, 12, 26, 128]], [[190, 80, 35, 99, 180, 80, 126, 54, 45], [85, 126, 47, 87, 176, 51, 41, 20, 32], [101, 75, 128, 139, 118, 146, 116, 128, 85], [56, 41, 15, 176, 236, 85, 37, 9, 62], [71, 30, 17, 119, 118, 255, 17, 18, 138], [101, 38, 60, 138, 55, 70, 43, 26, 142], [146, 36, 19, 30, 171, 255, 97, 27, 20], [138, 45, 61, 62, 219, 1, 81, 188, 64], [32, 41, 20, 117, 151, 142, 20, 21, 163], [112, 19, 12, 61, 195, 128, 48, 4, 24]]], e = new Uint8Array(it * it * (it - 1)), n = 0;
  for (let r = 0;r < it; r++)
    for (let o = 0;o < it; o++)
      for (let i = 0;i < it - 1; i++)
        e[n++] = t[r][o][i];
  return e;
})();
var Xn = 0;
var Qn = 1;
var Yn = 2;
var jn = 3;
function x2(t, e) {
  let n;
  if (!t.readBit(e[3]))
    if (!t.readBit(e[4]))
      n = 2;
    else
      n = 3 + t.readBit(e[5]);
  else if (!t.readBit(e[6]))
    if (!t.readBit(e[7]))
      n = 5 + t.readBit(159);
    else
      n = 7 + 2 * t.readBit(165), n += t.readBit(145);
  else {
    let r = t.readBit(e[8]), o = t.readBit(e[9 + r]), i = 2 * r + o, s = Zn[i];
    n = 0;
    for (let a = 0;s[a] !== 0; a++)
      n += n + t.readBit(s[a]);
    n += 3 + (8 << i);
  }
  return n;
}
function Ge(t, e, n, r) {
  let o = e * xt * 3 * 11 + n * 3 * 11 + r * 11;
  return t.subarray(o, o + 11);
}
function ie(t, e, n, r, o, i, s, a) {
  let c = o, u = Ge(i, n, pt[c], r);
  for (;c < 16; c++) {
    if (!t.readBit(u[0]))
      return c;
    while (!t.readBit(u[1])) {
      if (c++, c === 16)
        return 16;
      u = Ge(i, n, pt[c], 0);
    }
    let m, l;
    if (!t.readBit(u[2]))
      m = 1, l = 1;
    else
      m = x2(t, u), l = 2;
    let b = c > 0 ? a : s;
    if (e[re[c]] = t.readSigned(m) * b, c + 1 < 16)
      u = Ge(i, n, pt[c + 1], l);
  }
  return 16;
}
var se = 4;
var Jn = 4;
var tr = 4;
var er = 3;
function nr(t) {
  if (t.length < 10)
    throw Error("VP8: chunk shorter than 10-byte frame header");
  let e = t[0] | t[1] << 8 | t[2] << 16;
  if ((e & 1) !== 0)
    throw Error("VP8: only keyframes are supported (WebP never embeds inter-frames)");
  let r = e >> 1 & 7;
  if (r > 3)
    throw Error(`VP8: unknown profile ${r}`);
  let o = (e >> 4 & 1) === 1;
  if (!o)
    throw Error("VP8: frame is not displayable");
  let i = e >> 5 & 524287;
  if (t[3] !== 157 || t[4] !== 1 || t[5] !== 42)
    throw Error("VP8: invalid keyframe start code");
  let s = t[6] | t[7] << 8, a = t[8] | t[9] << 8, c = s & 16383, u = a & 16383, m = s >> 14, l = a >> 14;
  if (c === 0 || u === 0)
    throw Error("VP8: zero dimension");
  let b = 10;
  if (b + i > t.length)
    throw Error("VP8: declared first-partition size exceeds chunk length");
  let p = new Et(t, b, i), d = p.readBit(128), h = p.readBit(128), x = p2(p), y = f2(p), A = 1 << p.readLiteral(2), P = b + i, _ = d2(p, x);
  p.readBit(128);
  let F = new Uint8Array(yt);
  for (let f = 0;f < Kn; f++)
    for (let B = 0;B < xt; B++)
      for (let C = 0;C < 3; C++)
        for (let L = 0;L < 11; L++) {
          let v = f * xt * 3 * 11 + B * 3 * 11 + C * 11 + L;
          if (p.readBit(oe[v]) === 1)
            F[v] = p.readLiteral(8);
        }
  let w = null;
  if (p.readBit(128) === 1)
    w = p.readLiteral(8);
  return { frame: { keyframe: true, version: r, showFrame: o, firstPartSize: i, width: c, height: u, xScale: m, yScale: l }, numPartitions: A, partitionsOffset: P, colorSpace: d, clampType: h, segmentation: x, filter: y, quant: _, bool: p, probSkipFalse: w, coefProbs: F };
}
function p2(t) {
  let e = [];
  for (let s = 0;s < se; s++)
    e.push({ quantiser: 0, filterStrength: 0 });
  let n = new Uint8Array(er);
  n.fill(255);
  let r = t.readBit(128) === 1, o = false, i = true;
  if (r) {
    if (o = t.readBit(128) === 1, t.readBit(128) === 1) {
      i = t.readBit(128) === 1;
      for (let s = 0;s < se; s++)
        e[s].quantiser = t.readBit(128) === 1 ? t.readSignedLiteral(7) : 0;
      for (let s = 0;s < se; s++)
        e[s].filterStrength = t.readBit(128) === 1 ? t.readSignedLiteral(6) : 0;
    }
    if (o)
      for (let s = 0;s < er; s++)
        n[s] = t.readBit(128) === 1 ? t.readLiteral(8) : 255;
  }
  return { useSegment: r, updateMap: o, absoluteDelta: i, segments: e, segmentTreeProbs: n };
}
function f2(t) {
  let e = t.readBit(128) === 1, n = t.readLiteral(6), r = t.readLiteral(3), o = t.readBit(128) === 1, i = new Int8Array(Jn), s = new Int8Array(tr);
  if (o) {
    if (t.readBit(128) === 1) {
      for (let c = 0;c < Jn; c++)
        if (t.readBit(128) === 1)
          i[c] = t.readSignedLiteral(6);
      for (let c = 0;c < tr; c++)
        if (t.readBit(128) === 1)
          s[c] = t.readSignedLiteral(6);
    }
  }
  return { simple: e, level: n, sharpness: r, useLfDelta: o, refLfDelta: i, modeLfDelta: s, filterType: n === 0 ? 0 : e ? 1 : 2 };
}
function d2(t, e) {
  let n = t.readLiteral(7), r = t.readBit(128) === 1 ? t.readSignedLiteral(4) : 0, o = t.readBit(128) === 1 ? t.readSignedLiteral(4) : 0, i = t.readBit(128) === 1 ? t.readSignedLiteral(4) : 0, s = t.readBit(128) === 1 ? t.readSignedLiteral(4) : 0, a = t.readBit(128) === 1 ? t.readSignedLiteral(4) : 0, c = [];
  for (let u = 0;u < se; u++) {
    let m;
    if (e.useSegment) {
      if (m = e.segments[u].quantiser, !e.absoluteDelta)
        m += n;
    } else {
      if (u > 0) {
        c.push({ y1: [c[0].y1[0], c[0].y1[1]], y2: [c[0].y2[0], c[0].y2[1]], uv: [c[0].uv[0], c[0].uv[1]], uvQuant: c[0].uvQuant });
        continue;
      }
      m = n;
    }
    let l = Bt[q(m + r)], b = At[q(m)], p = Bt[q(m + o)] * 2, d = At[q(m + i)] * 101581 >> 16;
    if (d < 8)
      d = 8;
    let h = m + s, x = Bt[h < 0 ? 0 : h > 117 ? 117 : h], y = At[q(m + a)];
    c.push({ y1: [l, b], y2: [p, d], uv: [x, y], uvQuant: m + a });
  }
  return c;
}
function ae(t) {
  return Math.imul(t, 85627) >> 16;
}
function ce(t) {
  return Math.imul(t, 35468) >> 16;
}
function wt(t) {
  return t < 0 ? 0 : t > 255 ? 255 : t;
}
function st(t, e, n, r) {
  let o = new Int32Array(16);
  for (let i = 0;i < 4; i++) {
    let s = t[i + 0] + t[i + 8], a = t[i + 0] - t[i + 8], c = ce(t[i + 4]) - ae(t[i + 12]), u = ae(t[i + 4]) + ce(t[i + 12]);
    o[i * 4 + 0] = s + u, o[i * 4 + 1] = a + c, o[i * 4 + 2] = a - c, o[i * 4 + 3] = s - u;
  }
  for (let i = 0;i < 4; i++) {
    let s = o[i] + 4, a = s + o[i + 8], c = s - o[i + 8], u = ce(o[i + 4]) - ae(o[i + 12]), m = ae(o[i + 4]) + ce(o[i + 12]), l = r + i * n;
    e[l + 0] = wt(e[l + 0] + (a + m >> 3)), e[l + 1] = wt(e[l + 1] + (c + u >> 3)), e[l + 2] = wt(e[l + 2] + (c - u >> 3)), e[l + 3] = wt(e[l + 3] + (a - m >> 3));
  }
}
function ue(t) {
  let e = new Int32Array(16);
  for (let n = 0;n < 4; n++) {
    let r = t[n + 0] + t[n + 12], o = t[n + 4] + t[n + 8], i = t[n + 4] - t[n + 8], s = t[n + 0] - t[n + 12];
    e[n + 0] = r + o, e[n + 8] = r - o, e[n + 4] = s + i, e[n + 12] = s - i;
  }
  for (let n = 0;n < 4; n++) {
    let r = e[0 + n * 4] + 3, o = r + e[3 + n * 4], i = e[1 + n * 4] + e[2 + n * 4], s = e[1 + n * 4] - e[2 + n * 4], a = r - e[3 + n * 4];
    t[0 + n * 4] = o + i >> 3, t[1 + n * 4] = a + s >> 3, t[2 + n * 4] = o - i >> 3, t[3 + n * 4] = a - s >> 3;
  }
}
function Nt(t, e, n, r) {
  let o = t[0] + 4 >> 3;
  for (let i = 0;i < 4; i++) {
    let s = r + i * n;
    e[s + 0] = wt(e[s + 0] + o), e[s + 1] = wt(e[s + 1] + o), e[s + 2] = wt(e[s + 2] + o), e[s + 3] = wt(e[s + 3] + o);
  }
}
var E = 32;
var rr = 4;
var or = 5;
var ir = 6;
function h2(t) {
  return t < 0 ? 0 : t > 255 ? 255 : t;
}
function y2(t, e) {
  for (let n = 0;n < 16; n++)
    for (let r = 0;r < 16; r++)
      t[e + n * 32 + r] = t[e - 32 + r];
}
function A2(t, e) {
  for (let n = 0;n < 16; n++) {
    let r = t[e + n * 32 - 1];
    for (let o = 0;o < 16; o++)
      t[e + n * 32 + o] = r;
  }
}
function le(t, e, n) {
  for (let r = 0;r < 16; r++)
    for (let o = 0;o < 16; o++)
      e[n + r * 32 + o] = t;
}
function B2(t, e) {
  let n = 16;
  for (let r = 0;r < 16; r++)
    n += t[e - 1 + r * 32] + t[e + r - 32];
  le(n >> 5, t, e);
}
function F2(t, e) {
  let n = 8;
  for (let r = 0;r < 16; r++)
    n += t[e - 1 + r * 32];
  le(n >> 4, t, e);
}
function w2(t, e) {
  let n = 8;
  for (let r = 0;r < 16; r++)
    n += t[e + r - 32];
  le(n >> 4, t, e);
}
function U2(t, e) {
  le(128, t, e);
}
function P2(t, e) {
  Ke(t, e, 16);
}
function sr(t, e, n) {
  switch (t) {
    case 0:
      B2(e, n);
      break;
    case 2:
      y2(e, n);
      break;
    case 3:
      A2(e, n);
      break;
    case 1:
      P2(e, n);
      break;
    case 4:
      F2(e, n);
      break;
    case 5:
      w2(e, n);
      break;
    case 6:
      U2(e, n);
      break;
  }
}
function me(t, e, n) {
  for (let r = 0;r < 8; r++)
    for (let o = 0;o < 8; o++)
      e[n + r * 32 + o] = t;
}
function _2(t, e) {
  let n = 8;
  for (let r = 0;r < 8; r++)
    n += t[e + r - 32] + t[e - 1 + r * 32];
  me(n >> 4, t, e);
}
function E2(t, e) {
  let n = 4;
  for (let r = 0;r < 8; r++)
    n += t[e - 1 + r * 32];
  me(n >> 3, t, e);
}
function g2(t, e) {
  let n = 4;
  for (let r = 0;r < 8; r++)
    n += t[e + r - 32];
  me(n >> 3, t, e);
}
function C2(t, e) {
  me(128, t, e);
}
function S2(t, e) {
  for (let n = 0;n < 8; n++)
    for (let r = 0;r < 8; r++)
      t[e + n * 32 + r] = t[e - 32 + r];
}
function D2(t, e) {
  for (let n = 0;n < 8; n++) {
    let r = t[e + n * 32 - 1];
    for (let o = 0;o < 8; o++)
      t[e + n * 32 + o] = r;
  }
}
function L2(t, e) {
  Ke(t, e, 8);
}
function qe(t, e, n) {
  switch (t) {
    case 0:
      _2(e, n);
      break;
    case 2:
      S2(e, n);
      break;
    case 3:
      D2(e, n);
      break;
    case 1:
      L2(e, n);
      break;
    case 4:
      E2(e, n);
      break;
    case 5:
      g2(e, n);
      break;
    case 6:
      C2(e, n);
      break;
  }
}
function Ke(t, e, n) {
  let r = e - 1 - 32, o = t[r];
  for (let i = 0;i < n; i++) {
    let s = t[e + i * 32 - 1];
    for (let a = 0;a < n; a++)
      t[e + i * 32 + a] = h2(t[e - 32 + a] + s - o);
  }
}
var R = (t, e) => t + e + 1 >> 1;
var g = (t, e, n) => t + 2 * e + n + 2 >> 2;
function v2(t, e) {
  Ke(t, e, 4);
}
function I2(t, e) {
  let n = t[e - 32 - 1], r = t[e - 32 + 0], o = t[e - 32 + 1], i = t[e - 32 + 2], s = t[e - 32 + 3], a = t[e - 32 + 4], c = g(n, r, o), u = g(r, o, i), m = g(o, i, s), l = g(i, s, a);
  for (let b = 0;b < 4; b++) {
    let p = e + b * 32;
    t[p + 0] = c, t[p + 1] = u, t[p + 2] = m, t[p + 3] = l;
  }
}
function T2(t, e) {
  let n = t[e - 1 - 32], r = t[e - 1], o = t[e - 1 + 32], i = t[e - 1 + 64], s = t[e - 1 + 96], a = g(n, r, o), c = g(r, o, i), u = g(o, i, s), m = g(i, s, s);
  for (let l = 0;l < 4; l++)
    t[e + 0 + l] = a;
  for (let l = 0;l < 4; l++)
    t[e + 32 + l] = c;
  for (let l = 0;l < 4; l++)
    t[e + 64 + l] = u;
  for (let l = 0;l < 4; l++)
    t[e + 96 + l] = m;
}
function R2(t, e) {
  let n = 4;
  for (let r = 0;r < 4; r++)
    n += t[e + r - 32] + t[e - 1 + r * 32];
  n >>= 3;
  for (let r = 0;r < 4; r++)
    for (let o = 0;o < 4; o++)
      t[e + r * 32 + o] = n;
}
function U(t, e, n, r, o) {
  t[e + n + r * 32] = o;
}
function N2(t, e) {
  let n = t[e - 1 + 0], r = t[e - 1 + 32], o = t[e - 1 + 64], i = t[e - 1 + 96], s = t[e - 1 - 32], a = t[e + 0 - 32], c = t[e + 1 - 32], u = t[e + 2 - 32], m = t[e + 3 - 32];
  U(t, e, 0, 3, g(r, o, i)), U(t, e, 0, 2, g(n, r, o)), U(t, e, 1, 3, g(n, r, o)), U(t, e, 0, 1, g(s, n, r)), U(t, e, 1, 2, g(s, n, r)), U(t, e, 2, 3, g(s, n, r)), U(t, e, 0, 0, g(a, s, n)), U(t, e, 1, 1, g(a, s, n)), U(t, e, 2, 2, g(a, s, n)), U(t, e, 3, 3, g(a, s, n)), U(t, e, 1, 0, g(c, a, s)), U(t, e, 2, 1, g(c, a, s)), U(t, e, 3, 2, g(c, a, s)), U(t, e, 2, 0, g(u, c, a)), U(t, e, 3, 1, g(u, c, a)), U(t, e, 3, 0, g(m, u, c));
}
function M2(t, e) {
  let n = t[e + 0 - 32], r = t[e + 1 - 32], o = t[e + 2 - 32], i = t[e + 3 - 32], s = t[e + 4 - 32], a = t[e + 5 - 32], c = t[e + 6 - 32], u = t[e + 7 - 32];
  U(t, e, 0, 0, g(n, r, o)), U(t, e, 1, 0, g(r, o, i)), U(t, e, 0, 1, g(r, o, i)), U(t, e, 2, 0, g(o, i, s)), U(t, e, 1, 1, g(o, i, s)), U(t, e, 0, 2, g(o, i, s)), U(t, e, 3, 0, g(i, s, a)), U(t, e, 2, 1, g(i, s, a)), U(t, e, 1, 2, g(i, s, a)), U(t, e, 0, 3, g(i, s, a)), U(t, e, 3, 1, g(s, a, c)), U(t, e, 2, 2, g(s, a, c)), U(t, e, 1, 3, g(s, a, c)), U(t, e, 3, 2, g(a, c, u)), U(t, e, 2, 3, g(a, c, u)), U(t, e, 3, 3, g(c, u, u));
}
function V2(t, e) {
  let n = t[e - 1 + 0], r = t[e - 1 + 32], o = t[e - 1 + 64], i = t[e - 1 - 32], s = t[e + 0 - 32], a = t[e + 1 - 32], c = t[e + 2 - 32], u = t[e + 3 - 32];
  U(t, e, 0, 0, R(i, s)), U(t, e, 1, 2, R(i, s)), U(t, e, 1, 0, R(s, a)), U(t, e, 2, 2, R(s, a)), U(t, e, 2, 0, R(a, c)), U(t, e, 3, 2, R(a, c)), U(t, e, 3, 0, R(c, u)), U(t, e, 0, 3, g(o, r, n)), U(t, e, 0, 2, g(r, n, i)), U(t, e, 0, 1, g(n, i, s)), U(t, e, 1, 3, g(n, i, s)), U(t, e, 1, 1, g(i, s, a)), U(t, e, 2, 3, g(i, s, a)), U(t, e, 2, 1, g(s, a, c)), U(t, e, 3, 3, g(s, a, c)), U(t, e, 3, 1, g(a, c, u));
}
function H2(t, e) {
  let n = t[e + 0 - 32], r = t[e + 1 - 32], o = t[e + 2 - 32], i = t[e + 3 - 32], s = t[e + 4 - 32], a = t[e + 5 - 32], c = t[e + 6 - 32], u = t[e + 7 - 32];
  U(t, e, 0, 0, R(n, r)), U(t, e, 1, 0, R(r, o)), U(t, e, 0, 2, R(r, o)), U(t, e, 2, 0, R(o, i)), U(t, e, 1, 2, R(o, i)), U(t, e, 3, 0, R(i, s)), U(t, e, 2, 2, R(i, s)), U(t, e, 0, 1, g(n, r, o)), U(t, e, 1, 1, g(r, o, i)), U(t, e, 0, 3, g(r, o, i)), U(t, e, 2, 1, g(o, i, s)), U(t, e, 1, 3, g(o, i, s)), U(t, e, 3, 1, g(i, s, a)), U(t, e, 2, 3, g(i, s, a)), U(t, e, 3, 2, g(s, a, c)), U(t, e, 3, 3, g(a, c, u));
}
function k2(t, e) {
  let n = t[e - 1 + 0], r = t[e - 1 + 32], o = t[e - 1 + 64], i = t[e - 1 + 96];
  U(t, e, 0, 0, R(n, r)), U(t, e, 2, 0, R(r, o)), U(t, e, 0, 1, R(r, o)), U(t, e, 2, 1, R(o, i)), U(t, e, 0, 2, R(o, i)), U(t, e, 1, 0, g(n, r, o)), U(t, e, 3, 0, g(r, o, i)), U(t, e, 1, 1, g(r, o, i)), U(t, e, 3, 1, g(o, i, i)), U(t, e, 1, 2, g(o, i, i)), U(t, e, 3, 2, i), U(t, e, 2, 2, i), U(t, e, 0, 3, i), U(t, e, 1, 3, i), U(t, e, 2, 3, i), U(t, e, 3, 3, i);
}
function O2(t, e) {
  let n = t[e - 1 + 0], r = t[e - 1 + 32], o = t[e - 1 + 64], i = t[e - 1 + 96], s = t[e - 1 - 32], a = t[e + 0 - 32], c = t[e + 1 - 32], u = t[e + 2 - 32];
  U(t, e, 0, 0, R(n, s)), U(t, e, 2, 1, R(n, s)), U(t, e, 0, 1, R(r, n)), U(t, e, 2, 2, R(r, n)), U(t, e, 0, 2, R(o, r)), U(t, e, 2, 3, R(o, r)), U(t, e, 0, 3, R(i, o)), U(t, e, 3, 0, g(a, c, u)), U(t, e, 2, 0, g(s, a, c)), U(t, e, 1, 0, g(n, s, a)), U(t, e, 3, 1, g(n, s, a)), U(t, e, 1, 1, g(r, n, s)), U(t, e, 3, 2, g(r, n, s)), U(t, e, 1, 2, g(o, r, n)), U(t, e, 3, 3, g(o, r, n)), U(t, e, 1, 3, g(i, o, r));
}
function ar(t, e, n) {
  switch (t) {
    case 0:
      R2(e, n);
      break;
    case 1:
      v2(e, n);
      break;
    case 2:
      I2(e, n);
      break;
    case 3:
      T2(e, n);
      break;
    case 6:
      M2(e, n);
      break;
    case 4:
      N2(e, n);
      break;
    case 5:
      V2(e, n);
      break;
    case 7:
      H2(e, n);
      break;
    case 8:
      O2(e, n);
      break;
    case 9:
      k2(e, n);
      break;
  }
}
function Q(t) {
  return t < 0 ? 0 : t > 255 ? 255 : t;
}
function Ze(t) {
  return t < -128 ? -128 : t > 127 ? 127 : t;
}
function be(t) {
  return t < -16 ? -16 : t > 15 ? 15 : t;
}
function X(t) {
  return t < 0 ? -t : t;
}
function xe(t, e, n) {
  let r = t[e - 2 * n], o = t[e - n], i = t[e], s = t[e + n], a = 3 * (i - o) + Ze(r - s), c = be(a + 4 >> 3), u = be(a + 3 >> 3);
  t[e - n] = Q(o + u), t[e] = Q(i - c);
}
function W2(t, e, n) {
  let r = t[e - 2 * n], o = t[e - n], i = t[e], s = t[e + n], a = 3 * (i - o), c = be(a + 4 >> 3), u = be(a + 3 >> 3), m = c + 1 >> 1;
  t[e - 2 * n] = Q(r + m), t[e - n] = Q(o + u), t[e] = Q(i - c), t[e + n] = Q(s - m);
}
function z2(t, e, n) {
  let r = t[e - 3 * n], o = t[e - 2 * n], i = t[e - n], s = t[e], a = t[e + n], c = t[e + 2 * n], u = Ze(3 * (s - i) + Ze(o - a)), m = 27 * u + 63 >> 7, l = 18 * u + 63 >> 7, b = 9 * u + 63 >> 7;
  t[e - 3 * n] = Q(r + b), t[e - 2 * n] = Q(o + l), t[e - n] = Q(i + m), t[e] = Q(s - m), t[e + n] = Q(a - l), t[e + 2 * n] = Q(c - b);
}
function cr(t, e, n, r) {
  let o = t[e - 2 * n], i = t[e - n], s = t[e], a = t[e + n];
  return X(o - i) > r || X(a - s) > r;
}
function ur(t, e, n, r) {
  let o = t[e - 2 * n], i = t[e - n], s = t[e], a = t[e + n];
  return 4 * X(i - s) + X(o - a) <= r;
}
function lr(t, e, n, r, o) {
  let i = t[e - 4 * n], s = t[e - 3 * n], a = t[e - 2 * n], c = t[e - n], u = t[e], m = t[e + n], l = t[e + 2 * n], b = t[e + 3 * n];
  if (4 * X(c - u) + X(a - m) > r)
    return false;
  return X(i - s) <= o && X(s - a) <= o && X(a - c) <= o && X(b - l) <= o && X(l - m) <= o && X(m - u) <= o;
}
function Mt(t, e, n, r, o, i, s, a) {
  let c = 2 * i + 1;
  while (o-- > 0) {
    if (lr(t, e, n, c, s))
      if (cr(t, e, n, a))
        xe(t, e, n);
      else
        z2(t, e, n);
    e += r;
  }
}
function Vt(t, e, n, r, o, i, s, a) {
  let c = 2 * i + 1;
  while (o-- > 0) {
    if (lr(t, e, n, c, s))
      if (cr(t, e, n, a))
        xe(t, e, n);
      else
        W2(t, e, n);
    e += r;
  }
}
function $e(t, e, n, r) {
  let o = 2 * r + 1;
  for (let i = 0;i < 16; i++)
    if (ur(t, e + i, n, o))
      xe(t, e + i, n);
}
function Xe(t, e, n, r) {
  let o = 2 * r + 1;
  for (let i = 0;i < 16; i++)
    if (ur(t, e + i * n, 1, o))
      xe(t, e + i * n, 1);
}
function mr(t, e, n, r) {
  for (let o = 3;o > 0; o--)
    e += 4 * n, $e(t, e, n, r);
}
function br(t, e, n, r) {
  for (let o = 3;o > 0; o--)
    e += 4, Xe(t, e, n, r);
}
function xr(t, e, n, r, o, i) {
  Mt(t, e, n, 1, 16, r, o, i);
}
function pr(t, e, n, r, o, i) {
  Mt(t, e, 1, n, 16, r, o, i);
}
function fr(t, e, n, r, o, i) {
  for (let s = 3;s > 0; s--)
    e += 4 * n, Vt(t, e, n, 1, 16, r, o, i);
}
function dr(t, e, n, r, o, i) {
  for (let s = 3;s > 0; s--)
    e += 4, Vt(t, e, 1, n, 16, r, o, i);
}
function hr(t, e, n, r, o, i, s, a) {
  Mt(t, e, o, 1, 8, i, s, a), Mt(n, r, o, 1, 8, i, s, a);
}
function yr(t, e, n, r, o, i, s, a) {
  Mt(t, e, 1, o, 8, i, s, a), Mt(n, r, 1, o, 8, i, s, a);
}
function Ar(t, e, n, r, o, i, s, a) {
  Vt(t, e + 4 * o, o, 1, 8, i, s, a), Vt(n, r + 4 * o, o, 1, 8, i, s, a);
}
function Br(t, e, n, r, o, i, s, a) {
  Vt(t, e + 4, 1, o, 8, i, s, a), Vt(n, r + 4, 1, o, 8, i, s, a);
}
function Qe(t, e, n, r, o, i) {
  let s = t;
  if (e) {
    if (s += n, i)
      s += r;
  }
  if (s = s < 0 ? 0 : s > 63 ? 63 : s, s === 0)
    return { iLevel: 0, limit: 0, hevThresh: 0, inner: i };
  let a = s;
  if (o > 0) {
    if (o > 4)
      a >>= 2;
    else
      a >>= 1;
    if (a > 9 - o)
      a = 9 - o;
  }
  if (a < 1)
    a = 1;
  let c = 2 * s + a, u = s >= 40 ? 2 : s >= 15 ? 1 : 0;
  return { iLevel: a, limit: c, hevThresh: u, inner: i };
}
function Fr(t, e, n, r, o, i, s, a) {
  if (e.updateMap) {
    let c = e.segmentTreeProbs;
    a.segment = !t.readBit(c[0]) ? t.readBit(c[1]) : t.readBit(c[2]) + 2;
  } else
    a.segment = 0;
  if (n)
    a.skip = t.readBit(r) === 1;
  if (a.isI4x4 = !t.readBit(145), !a.isI4x4) {
    let c = t.readBit(156) ? t.readBit(128) ? Kt : qt : t.readBit(163) ? Gt : Ft;
    a.imodes[0] = c;
    for (let u = 0;u < 4; u++)
      o[i + u] = c, s[u] = c;
  } else {
    let c = 0;
    for (let u = 0;u < 4; u++) {
      let m = s[u];
      for (let l = 0;l < 4; l++) {
        let b = q2(o[i + l], m);
        m = G2(t, b), o[i + l] = m, a.imodes[c++] = m;
      }
      s[u] = m;
    }
  }
  a.uvMode = !t.readBit(142) ? Ft : !t.readBit(114) ? Gt : t.readBit(183) ? Kt : qt;
}
function G2(t, e) {
  if (!t.readBit(e[0]))
    return Zt;
  if (!t.readBit(e[1]))
    return Re;
  if (!t.readBit(e[2]))
    return Ne;
  if (!t.readBit(e[3])) {
    if (!t.readBit(e[4]))
      return Me;
    return t.readBit(e[5]) ? He : Ve;
  }
  if (!t.readBit(e[6]))
    return ke;
  if (!t.readBit(e[7]))
    return Oe;
  return t.readBit(e[8]) ? ze : We;
}
function q2(t, e) {
  let n = (t * it + e) * (it - 1);
  return $n.subarray(n, n + (it - 1));
}
var gr = E + 8;
var Cr = gr + E * 16 + E;
var Sr = Cr + 16;
var K2 = Sr + E * 8;
var wr = new Uint16Array([0 + 0 * E, 4 + 0 * E, 8 + 0 * E, 12 + 0 * E, 0 + 4 * E, 4 + 4 * E, 8 + 4 * E, 12 + 4 * E, 0 + 8 * E, 4 + 8 * E, 8 + 8 * E, 12 + 8 * E, 0 + 12 * E, 4 + 12 * E, 8 + 12 * E, 12 + 12 * E]);
function Ur(t, e, n) {
  let r = t << 2 >>> 0;
  return r |= e > 3 ? 3 : e > 1 ? 2 : n, r >>> 0;
}
function pe(t) {
  let e = nr(t), n = e.frame.width, r = e.frame.height, o = n + 15 >> 4, i = r + 15 >> 4, s = o * 16, a = o * 8, c = new Uint8Array(s * i * 16), u = new Uint8Array(a * i * 8), m = new Uint8Array(a * i * 8), l = { y: new Uint8Array(o * 16), u: new Uint8Array(o * 8), v: new Uint8Array(o * 8) }, b = new Uint8Array(K2), p = new Uint8Array(o * 4), d = new Uint8Array(4), h = [];
  for (let f = 0;f < o; f++)
    h.push({ segment: 0, skip: false, isI4x4: false, imodes: new Uint8Array(16), uvMode: 0, coeffs: new Int16Array(384), nonZeroY: 0, nonZeroUV: 0, nonZeroDc: 0 });
  let x = [];
  for (let f = 0;f < o; f++)
    x.push({ nz: 0, nzDc: 0 });
  let y = { nz: 0, nzDc: 0 }, A = Z2(t, e.partitionsOffset, e.numPartitions), P = e.probSkipFalse !== null, _ = e.probSkipFalse ?? 0, F = [];
  for (let f = 0;f < 4; f++) {
    let B;
    if (e.segmentation.useSegment) {
      if (B = e.segmentation.segments[f].filterStrength, !e.segmentation.absoluteDelta)
        B += e.filter.level;
    } else
      B = e.filter.level;
    let C = Qe(B, e.filter.useLfDelta, e.filter.refLfDelta[0], e.filter.modeLfDelta[0], e.filter.sharpness, false), L = Qe(B, e.filter.useLfDelta, e.filter.refLfDelta[0], e.filter.modeLfDelta[0], e.filter.sharpness, true);
    F.push([C, L]);
  }
  for (let f = 0;f < i; f++) {
    d.fill(Zt), y.nz = 0, y.nzDc = 0;
    for (let C = 0;C < o; C++)
      Fr(e.bool, e.segmentation, P, _, p, C * 4, d, h[C]);
    let B = A[f % e.numPartitions];
    for (let C = 0;C < o; C++)
      $2(B, h[C], y, x[C], P, e.coefProbs, e.quant);
    if (X2(f, o, i, h, b, l, c, u, m, s, a), e.filter.filterType > 0)
      Q2(f, o, i, h, F, e.filter.filterType, c, u, m, s, a);
  }
  let w = new Uint8Array(n * r * 4);
  return e1(c, u, m, s, a, n, r, w), { data: w, width: n, height: r, hasAlpha: false };
}
function Z2(t, e, n) {
  let r = [];
  if (n === 1)
    return r.push(new Et(t, e, t.length - e)), r;
  let i = e + (n - 1) * 3;
  for (let s = 0;s < n - 1; s++) {
    let a = e + s * 3, c = t[a] | t[a + 1] << 8 | t[a + 2] << 16;
    if (i + c > t.length)
      throw Error(`VP8: partition ${s} size ${c} overruns buffer`);
    r.push(new Et(t, i, c)), i += c;
  }
  return r.push(new Et(t, i, t.length - i)), r;
}
function $2(t, e, n, r, o, i, s) {
  let a = o ? e.skip : false;
  if (e.coeffs.fill(0), a) {
    if (n.nz = r.nz = 0, !e.isI4x4)
      n.nzDc = r.nzDc = 0;
    e.nonZeroY = 0, e.nonZeroUV = 0;
    return;
  }
  let c = s[e.segment], u = 0, m = 0, l = 0, b, p;
  if (!e.isI4x4) {
    let A = new Int16Array(16), P = r.nzDc + n.nzDc, _ = ie(t, A, Qn, P, 0, i, c.y2[0], c.y2[1]);
    if (r.nzDc = n.nzDc = _ > 0 ? 1 : 0, _ > 1) {
      ue(A);
      for (let F = 0;F < 16; F++)
        e.coeffs[F * 16] = A[F];
    } else {
      let F = A[0] + 3 >> 3;
      for (let w = 0;w < 16; w++)
        e.coeffs[w * 16] = F;
    }
    b = 1, p = Xn;
  } else
    b = 0, p = jn;
  let d = r.nz & 15, h = n.nz & 15;
  for (let A = 0;A < 4; A++) {
    let P = h & 1, _ = 0;
    for (let F = 0;F < 4; F++) {
      let w = P + (d & 1), f = ie(t, e.coeffs.subarray(u, u + 16), p, w, b, i, c.y1[0], c.y1[1]);
      P = f > b ? 1 : 0, d = (d >> 1 | P << 7) & 255;
      let B = e.coeffs[u] !== 0 ? 1 : 0;
      _ = Ur(_, f, B), u += 16;
    }
    d >>= 4, h = (h >> 1 | P << 7) & 255, m = (m << 8 | _) >>> 0;
  }
  let x = d & 15, y = h >> 4 & 15;
  for (let A = 0;A < 4; A += 2) {
    let P = 0, _ = r.nz >> 4 + A & 15, F = n.nz >> 4 + A & 15;
    for (let w = 0;w < 2; w++) {
      let f = F & 1;
      for (let B = 0;B < 2; B++) {
        let C = f + (_ & 1), L = ie(t, e.coeffs.subarray(u, u + 16), Yn, C, 0, i, c.uv[0], c.uv[1]);
        f = L > 0 ? 1 : 0, _ = (_ >> 1 | f << 3) & 15;
        let v = e.coeffs[u] !== 0 ? 1 : 0;
        P = Ur(P, L, v), u += 16;
      }
      _ >>= 2, F = (F >> 1 | f << 5) & 255;
    }
    l = (l | P << 4 * A) >>> 0, x |= (_ & 15) << 4 << A, y |= (F & 240) << A;
  }
  e.nonZeroY = m, e.nonZeroUV = l, r.nz = x & 255, n.nz = y & 255;
}
function X2(t, e, n, r, o, i, s, a, c, u, m) {
  let l = gr, b = Cr, p = Sr;
  for (let d = 0;d < 16; d++)
    o[l + d * E - 1] = 129;
  for (let d = 0;d < 8; d++)
    o[b + d * E - 1] = 129, o[p + d * E - 1] = 129;
  if (t > 0)
    o[l - 1 - E] = 129, o[b - 1 - E] = 129, o[p - 1 - E] = 129;
  else {
    for (let d = -1;d < 20; d++)
      o[l + d - E] = 127;
    for (let d = -1;d < 8; d++)
      o[b + d - E] = 127, o[p + d - E] = 127;
  }
  for (let d = 0;d < e; d++) {
    let h = r[d];
    if (d > 0) {
      for (let x = -1;x < 16; x++)
        for (let y = 0;y < 4; y++)
          o[l + x * E - 4 + y] = o[l + x * E + 12 + y];
      for (let x = -1;x < 8; x++)
        for (let y = 0;y < 4; y++)
          o[b + x * E - 4 + y] = o[b + x * E + 4 + y], o[p + x * E - 4 + y] = o[p + x * E + 4 + y];
    }
    if (t > 0) {
      for (let x = 0;x < 16; x++)
        o[l - E + x] = i.y[d * 16 + x];
      for (let x = 0;x < 8; x++)
        o[b - E + x] = i.u[d * 8 + x], o[p - E + x] = i.v[d * 8 + x];
    }
    if (h.isI4x4) {
      if (t > 0)
        if (d >= e - 1)
          for (let y = 0;y < 4; y++)
            o[l - E + 16 + y] = i.y[d * 16 + 15];
        else
          for (let y = 0;y < 4; y++)
            o[l - E + 16 + y] = i.y[(d + 1) * 16 + y];
      for (let y = 0;y < 4; y++) {
        let A = l - E + 16 + y;
        for (let P = 1;P < 4; P++)
          o[l + P * 4 * E - E + 16 + y] = o[A];
      }
      let x = h.nonZeroY >>> 0;
      for (let y = 0;y < 16; y++) {
        let A = l + wr[y];
        ar(h.imodes[y], o, A), _r(x, h.coeffs, y * 16, o, A), x = x << 2 >>> 0;
      }
    } else {
      let x = Pr(d, t, h.imodes[0]);
      sr(x, o, l);
      let y = h.nonZeroY >>> 0;
      if (y !== 0)
        for (let A = 0;A < 16; A++)
          _r(y, h.coeffs, A * 16, o, l + wr[A]), y = y << 2 >>> 0;
    }
    {
      let x = h.nonZeroUV >>> 0, y = Pr(d, t, h.uvMode);
      qe(y, o, b), qe(y, o, p), Er(x >>> 0, h.coeffs, 256, o, b), Er(x >>> 8 >>> 0, h.coeffs, 320, o, p);
    }
    if (t < n - 1) {
      for (let x = 0;x < 16; x++)
        i.y[d * 16 + x] = o[l + 15 * E + x];
      for (let x = 0;x < 8; x++)
        i.u[d * 8 + x] = o[b + 7 * E + x], i.v[d * 8 + x] = o[p + 7 * E + x];
    }
    for (let x = 0;x < 16; x++) {
      let y = t * 16 * u + d * 16 + x * u;
      for (let A = 0;A < 16; A++)
        s[y + A] = o[l + x * E + A];
    }
    for (let x = 0;x < 8; x++) {
      let y = t * 8 * m + d * 8 + x * m;
      for (let A = 0;A < 8; A++)
        a[y + A] = o[b + x * E + A], c[y + A] = o[p + x * E + A];
    }
  }
}
function Pr(t, e, n) {
  if (n === Ft) {
    if (t === 0)
      return e === 0 ? ir : or;
    return e === 0 ? rr : Ft;
  }
  return n;
}
function _r(t, e, n, r, o) {
  switch (t >>> 30 & 3) {
    case 3:
      st(e.subarray(n, n + 16), r, E, o);
      break;
    case 2:
      st(e.subarray(n, n + 16), r, E, o);
      break;
    case 1:
      Nt(e.subarray(n, n + 16), r, E, o);
      break;
    default:
      break;
  }
}
function Er(t, e, n, r, o) {
  if ((t & 255) === 0)
    return;
  if ((t & 170) !== 0)
    st(e.subarray(n + 0, n + 16), r, E, o), st(e.subarray(n + 16, n + 32), r, E, o + 4), st(e.subarray(n + 32, n + 48), r, E, o + 4 * E), st(e.subarray(n + 48, n + 64), r, E, o + 4 * E + 4);
  else {
    if (e[n + 0])
      Nt(e.subarray(n + 0, n + 16), r, E, o);
    if (e[n + 16])
      Nt(e.subarray(n + 16, n + 32), r, E, o + 4);
    if (e[n + 32])
      Nt(e.subarray(n + 32, n + 48), r, E, o + 4 * E);
    if (e[n + 48])
      Nt(e.subarray(n + 48, n + 64), r, E, o + 4 * E + 4);
  }
}
function Q2(t, e, n, r, o, i, s, a, c, u, m) {
  for (let l = 0;l < e; l++) {
    let b = r[l], p = o[b.segment][b.isI4x4 ? 1 : 0];
    if (p.limit === 0)
      continue;
    let d = p.inner || (b.nonZeroY !== 0 || b.nonZeroUV !== 0), h = t * 16 * u + l * 16, x = p.limit + 4, y = p.limit;
    if (i === 1) {
      if (l > 0)
        Xe(s, h, u, x);
      if (d)
        br(s, h, u, y);
      if (t > 0)
        $e(s, h, u, x);
      if (d)
        mr(s, h, u, y);
    } else {
      let A = t * 8 * m + l * 8, P = t * 8 * m + l * 8, { hevThresh: _, iLevel: F } = p;
      if (l > 0)
        pr(s, h, u, x, F, _), yr(a, A, c, P, m, x, F, _);
      if (d)
        dr(s, h, u, y, F, _), Br(a, A, c, P, m, y, F, _);
      if (t > 0)
        xr(s, h, u, x, F, _), hr(a, A, c, P, m, x, F, _);
      if (d)
        fr(s, h, u, y, F, _), Ar(a, A, c, P, m, y, F, _);
    }
  }
}
var Dr = 6;
var Y2 = (256 << Dr) - 1;
function gt(t, e) {
  return t * e >> 8;
}
function je(t) {
  return (t & ~Y2) === 0 ? t >> Dr : t < 0 ? 0 : 255;
}
function j2(t, e) {
  return je(gt(t, 19077) + gt(e, 26149) - 14234);
}
function J2(t, e, n) {
  return je(gt(t, 19077) - gt(e, 6419) - gt(n, 13320) + 8708);
}
function t1(t, e) {
  return je(gt(t, 19077) + gt(e, 33050) - 17685);
}
function Ut(t, e, n, r, o) {
  r[o] = j2(t, n), r[o + 1] = J2(t, e, n), r[o + 2] = t1(t, e), r[o + 3] = 255;
}
function Ye(t, e, n, r, o, i, s, a, c, u, m, l, b, p, d, h, x) {
  let A = x - 1 >> 1, P = o[i + 0], _ = s[a + 0], F = c[u + 0], w = m[l + 0];
  {
    let f = 3 * P + F + 2 >> 2, B = 3 * _ + w + 2 >> 2;
    Ut(t[e + 0], f, B, b, p + 0);
  }
  if (n !== null && d !== null) {
    let f = 3 * F + P + 2 >> 2, B = 3 * w + _ + 2 >> 2;
    Ut(n[r + 0], f, B, d, h + 0);
  }
  for (let f = 1;f <= A; f++) {
    let B = o[i + f], C = s[a + f], L = c[u + f], v = m[l + f], N = P + B + F + L + 8, T = _ + C + w + v + 8, k = N + 2 * (B + F) >> 3, D = T + 2 * (C + w) >> 3, ct = N + 2 * (P + L) >> 3, _t = T + 2 * (_ + v) >> 3;
    {
      let dt = k + P >> 1, Y = D + _ >> 1, ut = ct + B >> 1, I = _t + C >> 1;
      Ut(t[e + 2 * f - 1], dt, Y, b, p + (2 * f - 1) * 4), Ut(t[e + 2 * f - 0], ut, I, b, p + (2 * f - 0) * 4);
    }
    if (n !== null && d !== null) {
      let dt = ct + F >> 1, Y = _t + w >> 1, ut = k + L >> 1, I = D + v >> 1;
      Ut(n[r + 2 * f - 1], dt, Y, d, h + (2 * f - 1) * 4), Ut(n[r + 2 * f + 0], ut, I, d, h + (2 * f + 0) * 4);
    }
    P = B, _ = C, F = L, w = v;
  }
  if ((x & 1) === 0) {
    {
      let f = 3 * P + F + 2 >> 2, B = 3 * _ + w + 2 >> 2;
      Ut(t[e + x - 1], f, B, b, p + (x - 1) * 4);
    }
    if (n !== null && d !== null) {
      let f = 3 * F + P + 2 >> 2, B = 3 * w + _ + 2 >> 2;
      Ut(n[r + x - 1], f, B, d, h + (x - 1) * 4);
    }
  }
}
function e1(t, e, n, r, o, i, s, a) {
  let c = i * 4;
  Ye(t, 0, null, 0, e, 0, n, 0, e, 0, n, 0, a, 0, null, 0, i);
  for (let u = 0;u + 4 <= s + 2; u += 2) {
    if (u >= s - 2)
      break;
    let m = u >> 1, l = m + 1;
    if (l >= Math.ceil(s / 2))
      break;
    let b = u + 1, p = u + 2;
    Ye(t, b * r, t, p * r, e, m * o, n, m * o, e, l * o, n, l * o, a, b * c, a, p * c, i);
  }
  if ((s & 1) === 0) {
    let u = s - 1, m = (s >> 1) - 1;
    Ye(t, u * r, null, 0, e, m * o, n, m * o, e, m * o, n, m * o, a, u * c, null, 0, i);
  }
}
function Je(t, e = {}) {
  let n = t instanceof ArrayBuffer ? new Uint8Array(t) : t, r = zt(n), o = r.find((s) => s.fourCC === "VP8L");
  if (o) {
    let s = ee(o.data);
    if (e.format === "rgb")
      s.data = Lr(s.data);
    return s;
  }
  let i = r.find((s) => s.fourCC === "VP8 ");
  if (i) {
    let s = pe(i.data), a = r.find((c) => c.fourCC === "ALPH");
    if (a) {
      let c = ne(a.data, s.width, s.height), u = s.width * s.height;
      for (let m = 0;m < u; m++)
        s.data[m * 4 + 3] = c[m];
      s.hasAlpha = true;
    }
    if (e.format === "rgb")
      s.data = Lr(s.data);
    return s;
  }
  throw Error("ts-webp: no VP8 or VP8L chunk found in WebP container");
}
function Lr(t) {
  let e = t.length >>> 2, n = new Uint8Array(e * 3);
  for (let r = 0;r < e; r++) {
    let o = r * 4, i = r * 3;
    n[i] = t[o], n[i + 1] = t[o + 1], n[i + 2] = t[o + 2];
  }
  return n;
}
var o1 = new Uint8Array([7, 6, 6, 5, 5, 5, 5, 4, 4, 4, 4, 4, 4, 4, 4, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0]);
var vr = new Uint8Array([127, 127, 191, 127, 159, 191, 223, 127, 143, 159, 175, 191, 207, 223, 239, 127, 135, 143, 151, 159, 167, 175, 183, 191, 199, 207, 215, 223, 231, 239, 247, 127, 131, 135, 139, 143, 147, 151, 155, 159, 163, 167, 171, 175, 179, 183, 187, 191, 195, 199, 203, 207, 211, 215, 219, 223, 227, 231, 235, 239, 243, 247, 251, 127, 129, 131, 133, 135, 137, 139, 141, 143, 145, 147, 149, 151, 153, 155, 157, 159, 161, 163, 165, 167, 169, 171, 173, 175, 177, 179, 181, 183, 185, 187, 189, 191, 193, 195, 197, 199, 201, 203, 205, 207, 209, 211, 213, 215, 217, 219, 221, 223, 225, 227, 229, 231, 233, 235, 237, 239, 241, 243, 245, 247, 249, 251, 253, 127]);
var sn = 256;
var ye = sn + mt;
export {
  decode as decodeLossless,
  Je as decodeLossy
};
