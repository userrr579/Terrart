import { defineConfig } from 'vite'

const base = '/GPT/'
const address = { host: '127.0.0.1', port: 6001, strictPort: true }

// 补齐 /GPT 末尾的斜杠，使浏览器按目录解析图片和字体的相对路径。
function redirectToDirectory(server) {
  server.middlewares.use((request, response, next) => {
    const [path] = request.url.split('?')
    if (path !== base.slice(0, -1)) return next()
    response.writeHead(308, { Location: base + request.url.slice(path.length) })
    response.end()
  })
}

export default defineConfig({
  base,
  plugins: [{
    name: 'terrart-subpath-redirect',
    configureServer: redirectToDirectory,
    configurePreviewServer: redirectToDirectory,
  }],
  cacheDir: 'local-only/cache',
  build: {
    outDir: 'local-only/dist',
    rollupOptions: { output: { manualChunks: { three: ['three'] } } },
  },
  preview: address,
  server: {
    ...address,
    fs: { deny: ['.env', '.env.*', '*.{crt,pem,key}', '**/.git/**', '**/local-only/**'] },
    watch: { ignored: ['**/local-only/**'] },
  },
})
