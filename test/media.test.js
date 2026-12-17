import test from 'node:test';
import assert from 'node:assert/strict';
import { CHUNK, chunkCount, chunkB64, assemble } from '../js/media.js';

test('lagu dipecah lalu disusun ulang sama persis (ukuran bukan kelipatan potongan)', async () => {
  const bytes = new Uint8Array(CHUNK * 2 + 12345).map((_, i) => (i * 31 + 7) % 256);
  const blob = new Blob([bytes], { type: 'audio/mpeg' });
  assert.equal(chunkCount(blob.size), 3);
  const parts = [];
  for (let i = 0; i < chunkCount(blob.size); i++) parts.push(await chunkB64(blob, i));
  assert.ok(parts[0].length <= Math.ceil(CHUNK / 3) * 4);
  const out = assemble(parts, 'audio/mpeg');
  assert.equal(out.size, blob.size);
  assert.deepEqual(new Uint8Array(await out.arrayBuffer()), bytes);
});
test('berkas kecil satu potongan; kosong nol potongan', async () => {
  assert.equal(chunkCount(1), 1);
  assert.equal(chunkCount(0), 0);
  const blob = new Blob([new Uint8Array([1, 2, 3, 4, 5])]);
  assert.deepEqual(new Uint8Array(await assemble([await chunkB64(blob, 0)]).arrayBuffer()), new Uint8Array([1, 2, 3, 4, 5]));
});
