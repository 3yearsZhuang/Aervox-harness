import { expect, it } from 'vitest';
import { resolveConfig } from 'electron-vite';
import { build } from 'vite';

it('bundles workspace imports before the sandboxed preload exposes the desktop API', async () => {
  const { config } = await resolveConfig({ logLevel: 'silent' }, 'build', 'production');
  const preload = config?.preload;
  if (!preload) throw new Error('Missing desktop preload configuration');
  const result = await build({
    ...preload, logLevel: 'silent',
    build: { ...preload.build, write: false, emptyOutDir: false },
  });
  const chunks = [result].flat().flatMap(bundle => 'output' in bundle ? bundle.output : []);
  const entry = chunks.find(chunk => chunk.type === 'chunk' && chunk.isEntry);
  if (entry?.type !== 'chunk') throw new Error('Missing desktop preload bundle');
  expect(entry.imports).toContain('electron');
  expect([...entry.imports, ...entry.dynamicImports].filter(name => name.startsWith('@aervox/'))).toEqual([]);
});
