const { spawn } = require('node:child_process')
const path = require('node:path')

const DAEMON_SCRIPT = path.join(__dirname, 'scripts', 'daemon.js')

function start() {
  const child = spawn('node', [DAEMON_SCRIPT], {
    stdio: 'inherit',
    cwd: __dirname,
    env: { ...process.env },
  })

  child.on('error', (error) => {
    console.error('启动失败:', error)
    process.exit(1)
  })

  process.on('SIGINT', () => {
    child.kill('SIGINT')
  })

  process.on('SIGTERM', () => {
    child.kill('SIGTERM')
  })
}

module.exports = { start }

if (require.main === module) {
  start()
}
