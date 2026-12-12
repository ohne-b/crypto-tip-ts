import { createHash } from 'node:crypto';
import { expect, test } from 'vitest';
import { templates } from '../src/editor/project';
import { readmeSVG } from '../src/renderer/scene';
import original from './gallery-hashes.json';

test('all original gallery designs have identical stacked SVG output', () => {
  const actual = Object.fromEntries(
    templates.map(({ id, config }) => [id, createHash('sha256').update(readmeSVG(config)).digest('hex')]),
  );
  expect(actual).toEqual(original);
});
