/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * IETF RFC 8785: JSON Canonicalization Scheme (JCS)
 * Zero-dependency, byte-deterministic canonical serializer for high-assurance cryptographic hashing.
 */

export function canonicalize(data: unknown): string {
  if (data === null) {
    return 'null';
  }

  const type = typeof data;

  if (type === 'boolean') {
    return data ? 'true' : 'false';
  }

  if (type === 'number') {
    if (!Number.isFinite(data)) {
      throw new TypeError('RFC 8785 does not permit NaN or Infinity in JSON values');
    }
    // Handle -0: in RFC 8785, -0 is serialized as "0"
    if (Object.is(data, -0)) {
      return '0';
    }
    return JSON.stringify(data);
  }

  if (type === 'string') {
    return JSON.stringify(data);
  }

  if (type === 'bigint') {
    return (data as bigint).toString(10);
  }

  if (Array.isArray(data)) {
    const serializedElements = data.map((item) => {
      if (item === undefined || typeof item === 'symbol' || typeof item === 'function') {
        return 'null';
      }
      return canonicalize(item);
    });
    return `[${serializedElements.join(',')}]`;
  }

  if (type === 'object') {
    const obj = data as Record<string, unknown>;
    // In RFC 8785, object property keys MUST be sorted by UTF-16 code units.
    // Javascript's default sort() on strings performs lexicographical UTF-16 code unit comparison.
    const keys = Object.keys(obj).sort();
    const serializedPairs: string[] = [];

    for (const key of keys) {
      const val = obj[key];
      // Skip undefined, functions, and symbols as per JSON serialization specification
      if (val === undefined || typeof val === 'symbol' || typeof val === 'function') {
        continue;
      }
      const serializedKey = JSON.stringify(key);
      const serializedValue = canonicalize(val);
      serializedPairs.push(`${serializedKey}:${serializedValue}`);
    }

    return `{${serializedPairs.join(',')}}`;
  }

  throw new TypeError(`RFC 8785: Unsupported type '${type}' encountered during canonicalization`);
}

/**
 * Returns canonical UTF-8 bytes for cryptographic digest computation.
 */
export function canonicalBytes(data: unknown): Uint8Array {
  const jsonStr = canonicalize(data);
  return new TextEncoder().encode(jsonStr);
}
