const { spawn, exec } = require('node:child_process')
const path = require('node:path')

const PROJECT_DIR = path.join(__dirname, '..', '..')
const SCRIPT_PATH = path.join(__dirname, 'server.js')
const PORT = 9520

let serverProcess = null
let restartCount = 0
const MAX_RESTARTS = 5

console.log('\n========================================')
console.log('🚀 静态资源服务器守护进程')
console.log('========================================\n')

function killPort(port) {
  return new Promise((resolve, reject) => {
    if (process.platform === 'win32') {
      exec(`netstat -ano | findstr :${port}`, (error, stdout, stderr) => {
        if (error && error.code !== 1) {
          reject(error)
          return
        }

        if (!stdout || !stdout.trim()) {
          resolve([])
          return
        }

        const lines = stdout.trim().split('\n')
        const pids = new Set()

        lines.forEach((line) => {
          const match = line.match(/\s+(\d+)\s*$/)
          if (match) {
            pids.add(match[1])
          }
        })

        if (pids.size === 0) {
          resolve([])
          return
        }

        const killPromises = Array.from(pids).map((pid) => {
          return new Promise((resolve) => {
            exec(`taskkill /F /PID ${pid}`, (error, stdout, stderr) => {
              resolve()
            })
          })
        })

        Promise.all(killPromises).then(() => {
          setTimeout(() => resolve(Array.from(pids)), 1000)
        })
      })
    }
    else {
      exec(`lsof -ti:${port}`, (error, stdout, stderr) => {
        if (error) {
          resolve([])
          return
        }

        if (!stdout || !stdout.trim()) {
          resolve([])
          return
        }

        const pids = stdout.trim().split('\n')

        if (pids.length === 0) {
          resolve([])
          return
        }

        const killPromises = pids.map((pid) => {
          return new Promise((resolve) => {
            exec(`kill -9 ${pid}`, (error, stdout, stderr) => {
              resolve()
            })
          })
        })

        Promise.all(killPromises).then(() => {
          setTimeout(() => resolve(pids), 1000)
        })
      })
    }
  })
}

async function startServer() {
  console.log(`📁 项目目录: ${PROJECT_DIR}`)
  console.log(`📝 启动脚本: ${SCRIPT_PATH}`)
  console.log(`🔄 重启次数: ${restartCount}/${MAX_RESTARTS}`)
  console.log()

  try {
    console.log(`🔍 检查端口 ${PORT}...`)
    const killedPids = await killPort(PORT)
    if (killedPids.length > 0) {
      console.log(`✅ 已清理 ${killedPids.length} 个占用端口的进程`)
    }
    else {
      console.log(`✅ 端口 ${PORT} 可用`)
    }
    console.log()
  }
  catch (error) {
    console.error(`❌ 清理端口失败: ${error.message}`)
  }

  serverProcess = spawn('node', [SCRIPT_PATH], {
    cwd: PROJECT_DIR,
    stdio: 'inherit',
    env: { ...process.env },
  })

  serverProcess.on('error', (error) => {
    console.error(`❌ 启动失败: ${error.message}`)
    if (restartCount < MAX_RESTARTS) {
      restartCount++
      console.log(`⏳ 3秒后重启...`)
      setTimeout(startServer, 3000)
    }
    else {
      console.error(`❌ 已达到最大重启次数 (${MAX_RESTARTS})，停止尝试`)
      process.exit(1)
    }
  })

  serverProcess.on('exit', (code, signal) => {
    if (signal === 'SIGINT' || signal === 'SIGTERM') {
      console.log('\n========================================')
      console.log('✅ 服务器已停止')
      console.log('========================================\n')
      process.exit(0)
    }

    if (code !== 0 && restartCount < MAX_RESTARTS) {
      console.log(`\n⚠️  服务器异常退出 (退出码: ${code})`)
      restartCount++
      console.log(`⏳ 3秒后重启...`)
      setTimeout(startServer, 3000)
    }
    else if (code !== 0) {
      console.error(`\n❌ 已达到最大重启次数 (${MAX_RESTARTS})，停止尝试`)
      process.exit(1)
    }
    else {
      console.log('\n========================================')
      console.log('✅ 服务器已停止')
      console.log('========================================\n')
      process.exit(0)
    }
  })
}

startServer()

process.on('SIGINT', () => {
  console.log('\n\n⚠️  收到停止信号，正在关闭服务器...')
  if (serverProcess) {
    serverProcess.kill('SIGINT')
  }
  else {
    process.exit(0)
  }
})

process.on('SIGTERM', () => {
  console.log('\n\n⚠️  收到停止信号，正在关闭服务器...')
  if (serverProcess) {
    serverProcess.kill('SIGTERM')
  }
  else {
    process.exit(0)
  }
})
