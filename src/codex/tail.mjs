import fs from 'node:fs';

const CHUNK = 1024 * 1024;
const NEWLINE = 0x0a;

/**
 * Reads a growing JSONL file incrementally. Each call to `readNew()` parses only
 * bytes appended since the previous call, keeps a partial trailing line for the
 * next call, and restarts from zero if the file was truncated or replaced.
 */
export class JsonlTail {
  /**
   * @param {string} file
   * @param {{ onRecord: (record: object) => void, prefilter?: (line: string) => boolean }} opts
   */
  constructor(file, { onRecord, prefilter } = {}) {
    this.file = file;
    this.onRecord = onRecord;
    this.prefilter = prefilter;
    this.offset = 0;
    this.inode = null;
    this.remainder = Buffer.alloc(0);
    this.records = 0;
    this.errors = 0;
  }

  /** @returns {number} number of records delivered by this call */
  readNew() {
    let stat;
    try {
      stat = fs.statSync(this.file);
    } catch {
      return 0;
    }
    if (this.inode !== null && stat.ino !== this.inode) this.#reset();
    if (stat.size < this.offset) this.#reset();
    this.inode = stat.ino;
    if (stat.size === this.offset) return 0;

    let delivered = 0;
    const fd = fs.openSync(this.file, 'r');
    try {
      const buf = Buffer.allocUnsafe(CHUNK);
      while (this.offset < stat.size) {
        const want = Math.min(CHUNK, stat.size - this.offset);
        const n = fs.readSync(fd, buf, 0, want, this.offset);
        if (n <= 0) break;
        this.offset += n;
        delivered += this.#consume(buf.subarray(0, n));
      }
    } finally {
      fs.closeSync(fd);
    }
    return delivered;
  }

  #reset() {
    this.offset = 0;
    this.remainder = Buffer.alloc(0);
  }

  #consume(chunk) {
    const data = this.remainder.length ? Buffer.concat([this.remainder, chunk]) : chunk;
    let start = 0;
    let delivered = 0;
    for (let i = 0; i < data.length; i += 1) {
      if (data[i] !== NEWLINE) continue;
      if (i > start) delivered += this.#line(data.toString('utf8', start, i));
      start = i + 1;
    }
    this.remainder = start < data.length ? Buffer.from(data.subarray(start)) : Buffer.alloc(0);
    return delivered;
  }

  #line(line) {
    if (this.prefilter && !this.prefilter(line)) return 0;
    let record;
    try {
      record = JSON.parse(line);
    } catch {
      this.errors += 1;
      return 0;
    }
    this.records += 1;
    try {
      this.onRecord?.(record);
    } catch {
      this.errors += 1;
    }
    return 1;
  }
}
