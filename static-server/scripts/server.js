const fs = require('node:fs')
const http = require('node:http')
const path = require('node:path')
const url = require('node:url')

const PORT = 9520
const STATIC_DIR = path.join(__dirname, '..', 'web', 'static')

const MIME_TYPES = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.eot': 'application/vnd.ms-fontobject',
}

function getMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase()
  return MIME_TYPES[ext] || 'application/octet-stream'
}

function serveStaticFile(req, res, filePath) {
  fs.readFile(filePath, (err, data) => {
    if (err) {
      if (err.code === 'ENOENT') {
        res.writeHead(404, { 'Content-Type': 'text/plain' })
        res.end('404 Not Found')
      }
      else {
        res.writeHead(500, { 'Content-Type': 'text/plain' })
        res.end('500 Internal Server Error')
      }
      return
    }

    const mimeType = getMimeType(filePath)
    res.writeHead(200, { 'Content-Type': mimeType })
    res.end(data)
  })
}

const server = http.createServer((req, res) => {
  const parsedUrl = url.parse(req.url)
  let pathname = parsedUrl.pathname

  let filePath = path.join(STATIC_DIR, pathname)

  if (parsedUrl.pathname === '/') {
    filePath = path.join(STATIC_DIR, 'index.html')
  }

  fs.stat(filePath, (err, stats) => {
    if (err) {
      if (err.code === 'ENOENT') {
        res.writeHead(404, { 'Content-Type': 'text/plain' })
        res.end('404 Not Found')
      }
      else {
        res.writeHead(500, { 'Content-Type': 'text/plain' })
        res.end('500 Internal Server Error')
      }
      return
    }

    if (stats.isDirectory()) {
      const indexPath = path.join(filePath, 'index.html')
      fs.access(indexPath, fs.constants.F_OK, (err) => {
        if (!err) {
          serveStaticFile(req, res, indexPath)
        }
        else {
          res.writeHead(200, { 'Content-Type': 'application/json' })
          fs.readdir(filePath, (err, files) => {
            if (err) {
              res.writeHead(500)
              res.end(JSON.stringify({ error: 'Unable to scan directory' }))
              return
            }
            res.end(JSON.stringify({ files }))
          })
        }
      })
    }
    else {
      serveStaticFile(req, res, filePath)
    }
  })
})

process.on('SIGINT', () => {
  console.log('\n\n========================================')
  console.log('🛑 正在停止服务器...')
  console.log('========================================\n')

  server.close(() => {
    console.log('✅ 服务器已安全停止')
    console.log('👋 所有连接已关闭')
    console.log('🚪 进程即将退出\n')
    process.exit(0)
  })

  setTimeout(() => {
    console.log('⚠️  强制退出')
    process.exit(1)
  }, 5000)
})

process.on('SIGTERM', () => {
  console.log('\n\n========================================')
  console.log('🛑 收到终止信号')
  console.log('========================================\n')

  server.close(() => {
    console.log('✅ 服务器已安全停止')
    process.exit(0)
  })

  setTimeout(() => {
    process.exit(1)
  }, 5000)
})

server.listen(PORT, () => {
  console.log(`\n========================================`)
  console.log(`🚀 静态资源服务器已启动`)
  console.log(`========================================`)
  console.log(`📁 静态目录: ${STATIC_DIR}`)
  console.log(`🌐 访问地址: http://localhost:${PORT}`)
  console.log(`🌐 本地访问: http://127.0.0.1:${PORT}`)
  console.log(`========================================\n`)
  console.log(`💡 提示:`)
  console.log(`   - 访问 http://localhost:${PORT}/static/images/... 查看图片`)
  console.log(`   - 访问 http://localhost:${PORT}/static/css/... 查看样式`)
  console.log(`   - 按 Ctrl+C 停止服务器\n`)
})

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`❌ 端口 ${PORT} 已被占用，请检查是否有其他服务正在运行`)
  }
  else {
    console.error('❌ 服务器启动失败:', err)
  }
  process.exit(1)
})
