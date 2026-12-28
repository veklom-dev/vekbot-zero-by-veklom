/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Browser-compatible PKWARE Standard ZIP packager using Uint8Array and DataView.
 * Produces valid uncompressed (Store) ZIP archives directly in the browser.
 */

const CRC32_TABLE: Uint32Array = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c;
  }
  return table;
})();

export function computeCRC32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export interface ClientZipFile {
  filename: string;
  content: string | Uint8Array;
}

export function buildClientZip(files: ClientZipFile[]): Uint8Array {
  const encoder = new TextEncoder();
  const entries: {
    filenameBytes: Uint8Array;
    dataBytes: Uint8Array;
    crc32: number;
    offset: number;
  }[] = [];

  let totalSize = 0;

  for (const file of files) {
    const filenameBytes = encoder.encode(file.filename);
    const dataBytes = typeof file.content === 'string' ? encoder.encode(file.content) : file.content;
    const crc = computeCRC32(dataBytes);

    entries.push({
      filenameBytes,
      dataBytes,
      crc32: crc,
      offset: totalSize,
    });

    // 30 bytes local header + filename + data
    totalSize += 30 + filenameBytes.length + dataBytes.length;
  }

  const centralDirStart = totalSize;
  let centralDirSize = 0;

  for (const entry of entries) {
    // 46 bytes CD header + filename
    centralDirSize += 46 + entry.filenameBytes.length;
  }

  // 22 bytes EOCD
  totalSize += centralDirSize + 22;

  const buffer = new ArrayBuffer(totalSize);
  const view = new DataView(buffer);
  const out = new Uint8Array(buffer);

  let pos = 0;

  // 1. Write Local File Headers
  for (const entry of entries) {
    view.setUint32(pos, 0x04034b50, true); // Local header signature
    view.setUint16(pos + 4, 20, true);          // Version needed (2.0)
    view.setUint16(pos + 6, 0, true);           // General purpose bit flag
    view.setUint16(pos + 8, 0, true);           // Compression: 0 (Store)
    view.setUint16(pos + 10, 0, true);          // Mod time
    view.setUint16(pos + 12, 0, true);          // Mod date
    view.setUint32(pos + 14, entry.crc32, true); // CRC32
    view.setUint32(pos + 18, entry.dataBytes.length, true); // Compressed size
    view.setUint32(pos + 22, entry.dataBytes.length, true); // Uncompressed size
    view.setUint16(pos + 26, entry.filenameBytes.length, true); // Filename length
    view.setUint16(pos + 28, 0, true);          // Extra field length

    pos += 30;
    out.set(entry.filenameBytes, pos);
    pos += entry.filenameBytes.length;
    out.set(entry.dataBytes, pos);
    pos += entry.dataBytes.length;
  }

  // 2. Write Central Directory Headers
  for (const entry of entries) {
    view.setUint32(pos, 0x02014b50, true);  // Central header signature
    view.setUint16(pos + 4, 20, true);           // Version made by
    view.setUint16(pos + 6, 20, true);           // Version needed
    view.setUint16(pos + 8, 0, true);            // Flags
    view.setUint16(pos + 10, 0, true);           // Compression (0)
    view.setUint16(pos + 12, 0, true);           // Mod time
    view.setUint16(pos + 14, 0, true);           // Mod date
    view.setUint32(pos + 16, entry.crc32, true); // CRC32
    view.setUint32(pos + 20, entry.dataBytes.length, true); // Compressed size
    view.setUint32(pos + 24, entry.dataBytes.length, true); // Uncompressed size
    view.setUint16(pos + 28, entry.filenameBytes.length, true); // Filename length
    view.setUint16(pos + 30, 0, true);           // Extra length
    view.setUint16(pos + 32, 0, true);           // Comment length
    view.setUint16(pos + 34, 0, true);           // Disk number start
    view.setUint16(pos + 36, 0, true);           // Internal file attrs
    view.setUint32(pos + 38, 0, true);           // External file attrs
    view.setUint32(pos + 42, entry.offset, true); // Relative offset of local header

    pos += 46;
    out.set(entry.filenameBytes, pos);
    pos += entry.filenameBytes.length;
  }

  // 3. Write End of Central Directory Record
  view.setUint32(pos, 0x06054b50, true); // EOCD signature
  view.setUint16(pos + 4, 0, true);          // Disk number
  view.setUint16(pos + 6, 0, true);          // Disk number with CD
  view.setUint16(pos + 8, entries.length, true);  // Entries on this disk
  view.setUint16(pos + 10, entries.length, true); // Total entries
  view.setUint32(pos + 12, centralDirSize, true); // Size of central directory
  view.setUint32(pos + 16, centralDirStart, true);// Offset of central directory
  view.setUint16(pos + 20, 0, true);         // Comment length

  return out;
}
