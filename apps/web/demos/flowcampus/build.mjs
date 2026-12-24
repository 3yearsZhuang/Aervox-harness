import { createHash } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { build } from 'vite'

// An independent entry keeps the sample day out of the Web and APK bundles.
const root = fileURLToPath(new URL('.', import.meta.url))
const result = await build({
  root, configFile: false, envFile: false, publicDir: false,
  plugins: [vue()],
  define: { 'process.env.NODE_ENV': '"production"' },
  build: {
    write: false,
    target: 'es2022',
    lib: { entry: root + 'main.ts', formats: ['iife'], name: 'FlowCampus' },
  },
})
const files = [result].flat().flatMap(bundle => bundle.output)
const script = files.find(file => file.type === 'chunk' && file.isEntry)
const style = files.find(file => file.type === 'asset' && file.fileName.endsWith('.css'))
if (files.length !== 2 || !script || !style) throw new Error('Expected only an inline script and stylesheet')
const js = script.code.replace(/<\/script/gi, '<\\/script')
const css = String(style.source)
const hash = content => "'sha256-" + createHash('sha256').update(content).digest('base64') + "'"
const policy = [
  "default-src 'none'", "base-uri 'none'", "form-action 'none'",
  'script-src ' + hash(js), 'style-src ' + hash(css),
].join('; ')
const html = [
  '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">',
  '<meta http-equiv="Content-Security-Policy" content="' + policy + '">',
  '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">',
  '<title>只争朝夕 · FlowCampus | Aervox 移动端演示</title>',
  '<style>' + css + '</style></head><body><div id="app"></div>',
  '<script>' + js + '</script></body></html>',
].join('\n')
const output = new URL('../../../../artifacts/demos/', import.meta.url)
await mkdir(output, { recursive: true })
await writeFile(new URL('flowcampus.html', output), html)
console.log('Open artifacts/demos/flowcampus.html in a browser.')
