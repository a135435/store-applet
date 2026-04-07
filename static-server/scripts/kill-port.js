const { exec } = require('node:child_process')

const PORT = 9520

console.log(`\n========================================`)
console.log(`🔍 检查端口 ${PORT}`)
console.log(`========================================\n`)

function killPort(port) {
  return new Promise((resolve, reject) => {
    if (process.platform === 'win32') {
      exec(`netstat -ano | findstr :${port}`, (error, stdout, stderr) => {
        if (error && error.code !== 1) {
          reject(error)
          return
        }

        if (!stdout || !stdout.trim()) {
          console.log(`✅ 端口 ${port} 未被占用`)
          resolve([])
          return
        }

        console.log(`\n📋 占用端口的进程:`)
        console.log(stdout)

        const lines = stdout.trim().split('\n')
        const pids = new Set()

        lines.forEach((line) => {
          const match = line.match(/\s+(\d+)\s*$/)
          if (match) {
            pids.add(match[1])
          }
        })

        if (pids.size === 0) {
          console.log(`\n✅ 没有找到占用端口的进程`)
          resolve([])
          return
        }

        console.log(`\n🔑 找到 ${pids.size} 个进程: ${Array.from(pids).join(', ')}`)

        const killPromises = Array.from(pids).map((pid) => {
          return new Promise((resolve) => {
            exec(`taskkill /F /PID ${pid}`, (error, stdout, stderr) => {
              if (error) {
                console.error(`❌ 无法终止进程 ${pid}: ${error.message}`)
                resolve(false)
              }
              else {
                console.log(`✅ 已终止进程 ${pid}`)
                resolve(true)
              }
            })
          })
        })

        Promise.all(killPromises).then((results) => {
          const successCount = results.filter(r => r).length
          console.log(`\n✅ 成功终止 ${successCount}/${pids.size} 个进程`)
          resolve(Array.from(pids))
        })
      })
    }
    else {
      exec(`lsof -ti:${port}`, (error, stdout, stderr) => {
        if (error) {
          console.log(`✅ 端口 ${port} 未被占用`)
          resolve([])
          return
        }

        if (!stdout || !stdout.trim()) {
          console.log(`✅ 端口 ${port} 未被占用`)
          resolve([])
          return
        }

        console.log(`\n📋 占用端口的进程:`)
        console.log(stdout)

        const pids = stdout.trim().split('\n')

        if (pids.length === 0) {
          console.log(`\n✅ 没有找到占用端口的进程`)
          resolve([])
          return
        }

        console.log(`\n🔑 找到 ${pids.length} 个进程: ${pids.join(', ')}`)

        const killPromises = pids.map((pid) => {
          return new Promise((resolve) => {
            exec(`kill -9 ${pid}`, (error, stdout, stderr) => {
              if (error) {
                console.error(`❌ 无法终止进程 ${pid}: ${error.message}`)
                resolve(false)
              }
              else {
                console.log(`✅ 已终止进程 ${pid}`)
                resolve(true)
              }
            })
          })
        })

        Promise.all(killPromises).then((results) => {
          const successCount = results.filter(r => r).length
          console.log(`\n✅ 成功终止 ${successCount}/${pids.length} 个进程`)
          resolve(pids)
        })
      })
    }
  })
}

killPort(PORT)
  .then(() => {
    setTimeout(() => {
      console.log(`\n========================================`)
      console.log(`✅ 端口清理完成`)
      console.log(`========================================\n`)
      console.log(`💡 提示: 现在可以重新启动服务器了`)
      console.log(`   运行: npm run serve:static\n`)
    }, 2000)
  })
  .catch((error) => {
    console.error(`❌ 清理端口时出错: ${error.message}`)
    process.exit(1)
  })
