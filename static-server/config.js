module.exports = {
  server: {
    port: 9520,
    host: '0.0.0.0',
    staticDir: './web/static',
  },
  daemon: {
    maxRestarts: 5,
    restartDelay: 3000,
  },
}
