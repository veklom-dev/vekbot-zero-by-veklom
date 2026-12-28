/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * COMPLIANCE: Zero-Dependency PKWARE Standard ZIP Packaging Engine
 * Produces valid uncompressed (Store) ZIP archives for courtroom evidentiary submissions.
 */

// CRC32 table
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

export interface ZipFileInput {
  filename: string;
  content: Uint8Array | string;
}

export function buildZipArchive(files: ZipFileInput[]): Buffer {
  const fileEntries: {
    filenameBytes: Buffer;
    dataBytes: Buffer;
    crc32: number;
    offset: number;
  }[] = [];

  const parts: Buffer[] = [];
  let currentOffset = 0;

  // 1. Write Local File Headers & Data
  for (const file of files) {
    const filenameBytes = Buffer.from(file.filename, 'utf-8');
    const dataBytes = typeof file.content === 'string'
      ? Buffer.from(file.content, 'utf-8')
      : Buffer.from(file.content);
    const crc = computeCRC32(dataBytes);

    const localHeader = Buffer.alloc(30 + filenameBytes.length);
    localHeader.writeUInt32LE(0x04034b50, 0); // Signature
    localHeader.writeUInt16LE(20, 4);          // Version needed (2.0)
    localHeader.writeUInt16LE(0, 6);           // Flags
    localHeader.writeUInt16LE(0, 8);           // Compression: 0 (Store)
    localHeader.writeUInt16LE(0, 10);          // Mod time
    localHeader.writeUInt16LE(0, 12);          // Mod date
    localHeader.writeUInt32LE(crc, 14);        // CRC32
    localHeader.writeUInt32LE(dataBytes.length, 18); // Compressed size
    localHeader.writeUInt32LE(dataBytes.length, 22); // Uncompressed size
    localHeader.writeUInt16LE(filenameBytes.length, 26); // Filename length
    localHeader.writeUInt16LE(0, 28);          // Extra field length
    filenameBytes.copy(localHeader, 30);

    parts.push(localHeader);
    parts.push(dataBytes);

    fileEntries.push({
      filenameBytes,
      dataBytes,
      crc32: crc,
      offset: currentOffset,
    });

    currentOffset += localHeader.length + dataBytes.length;
  }

  // 2. Central Directory
  const centralDirStart = currentOffset;
  let centralDirSize = 0;

  for (const entry of fileEntries) {
    const cdHeader = Buffer.alloc(46 + entry.filenameBytes.length);
    cdHeader.writeUInt32LE(0x02014b50, 0);  // Signature
    cdHeader.writeUInt16LE(20, 4);           // Version made by
    cdHeader.writeUInt16LE(20, 6);           // Version needed
    cdHeader.writeUInt16LE(0, 8);            // Flags
    cdHeader.writeUInt16LE(0, 10);           // Compression: 0 (Store)
    cdHeader.writeUInt16LE(0, 12);           // Mod time
    cdHeader.writeUInt16LE(0, 14);           // Mod date
    cdHeader.writeUInt32LE(entry.crc32, 16); // CRC32
    cdHeader.writeUInt32LE(entry.dataBytes.length, 20); // Comp size
    cdHeader.writeUInt32LE(entry.dataBytes.length, 24); // Uncomp size
    cdHeader.writeUInt16LE(entry.filenameBytes.length, 28); // Filename len
    cdHeader.writeUInt16LE(0, 30);           // Extra len
    cdHeader.writeUInt16LE(0, 32);           // Comment len
    cdHeader.writeUInt16LE(0, 34);           // Disk start
    cdHeader.writeUInt16LE(0, 36);           // Internal attrs
    cdHeader.writeUInt32LE(0, 38);           // External attrs
    cdHeader.writeUInt32LE(entry.offset, 42); // Relative offset
    entry.filenameBytes.copy(cdHeader, 46);

    parts.push(cdHeader);
    centralDirSize += cdHeader.length;
  }

  // 3. End of Central Directory Record
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); // Signature
  eocd.writeUInt16LE(0, 4);          // Disk number
  eocd.writeUInt16LE(0, 6);          // Start disk
  eocd.writeUInt16LE(fileEntries.length, 8);  // Entries on disk
  eocd.writeUInt16LE(fileEntries.length, 10); // Total entries
  eocd.writeUInt32LE(centralDirSize, 12);     // Size of central dir
  eocd.writeUInt32LE(centralDirStart, 16);    // Offset of central dir
  eocd.writeUInt16LE(0, 20);                  // Comment length

  parts.push(eocd);

  return Buffer.concat(parts);
}

/**
 * Lightweight ZIP extractor for zero-dependency test verification.
 */
export function readZipArchive(zipBuffer: Buffer): Map<string, string> {
  const result = new Map<string, string>();
  let offset = 0;

  while (offset < zipBuffer.length - 4) {
    const sig = zipBuffer.readUInt32LE(offset);
    if (sig === 0x04034b50) {
      // Local file header
      const compSize = zipBuffer.readUInt32LE(offset + 18);
      const filenameLen = zipBuffer.readUInt16LE(offset + 26);
      const extraLen = zipBuffer.readUInt16LE(offset + 28);
      const filename = zipBuffer.toString('utf-8', offset + 30, offset + 30 + filenameLen);
      const dataStart = offset + 30 + filenameLen + extraLen;
      const data = zipBuffer.toString('utf-8', dataStart, dataStart + compSize);
      result.set(filename, data);
      offset = dataStart + compSize;
    } else {
      break;
    }
  }

  return result;
}
