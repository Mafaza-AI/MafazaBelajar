import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { SAMPLE_IMAGES, SUBJECT_GROUPS } from './samples';

test('SAMPLE_IMAGES covers 18 unique Indonesian school subjects with valid asset files', () => {
  assert.equal(SAMPLE_IMAGES.length, 18);

  const ids = new Set(SAMPLE_IMAGES.map((s) => s.id));
  assert.equal(ids.size, 18);

  const photoCount = SAMPLE_IMAGES.filter((s) => s.visualKind === 'photo').length;
  const illustrationCount = SAMPLE_IMAGES.filter((s) => s.visualKind === 'illustration').length;
  assert.equal(photoCount, 6);
  assert.equal(illustrationCount, 12);

  for (const sample of SAMPLE_IMAGES) {
    const filePath = sample.src.startsWith('/src/')
      ? path.resolve(process.cwd(), sample.src.slice(1))
      : path.resolve(process.cwd(), 'public', sample.src.replace(/^\/+/, ''));
    assert.equal(fs.existsSync(filePath), true, `Missing asset for ${sample.id}: ${filePath}`);
  }
});

test('SUBJECT_GROUPS partitions all 18 school subjects without orphans', () => {
  const validGroups = new Set(SUBJECT_GROUPS.filter((g) => g.id !== 'all').map((g) => g.id));
  for (const sample of SAMPLE_IMAGES) {
    assert.ok(sample.subjectGroup && validGroups.has(sample.subjectGroup), sample.id);
  }
  const sum = Array.from(validGroups).reduce(
    (acc, groupId) => acc + SAMPLE_IMAGES.filter((s) => s.subjectGroup === groupId).length,
    0,
  );
  assert.equal(sum, SAMPLE_IMAGES.length);
});
