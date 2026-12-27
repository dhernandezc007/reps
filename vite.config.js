import { readFileSync, writeFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Also writes Reps.html: the whole app in one file that opens with a double-click.
const oneFile = {
  name: 'one-file',
  writeBundle(_, bundle) {
    const files = Object.values(bundle)
    const js = files.find((f) => f.type === 'chunk').code.replace(/<\/script/g, '<\\/script')
    const css = files.find((f) => f.fileName.endsWith('.css')).source
    const icon = readFileSync('public/icon-180.png').toString('base64')
    const html = readFileSync('dist/index.html', 'utf8')
      .replace(/<script type="module"[^>]*><\/script>\s*/, '')
      .replace(/<link rel="(manifest|apple-touch-icon|icon)"[^>]*>\s*/g, '')
      .replace(/<link rel="stylesheet"[^>]*>/, () => `<link rel="icon" href="data:image/png;base64,${icon}">\n<style>${css}</style>`)
      .replace('</body>', () => `<script>(function(){${js}\n})()</script>\n</body>`)
    writeFileSync('Reps.html', html)
  },
}

// Safari 14 came out in 2020.
export default defineConfig({ base: './', plugins: [react(), oneFile], build: { target: ['safari14', 'ios14'], cssTarget: ['safari14', 'ios14'], modulePreload: false } })
