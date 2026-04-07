const path = require('path');
const rootDir = path.resolve(__dirname, '../..');

/**
 * 第三方依赖独立打包配置
 * 用于将 node_modules 中的包打包成小程序分包可用的静态资源
 */
module.exports = [
  {
    name: 'TencentCloudChat',
    pkgName: '@tencentcloud/lite-chat',
    // 入口文件路径
    entry: path.resolve(rootDir, 'node_modules/@tencentcloud/lite-chat/standard.js'),
    // 输出目录 (通常是分包的 static 目录)
    outDir: path.resolve(rootDir, 'src/subPackages/S/static'),
    // 输出文件名
    fileName: 'lite-chat.js',
    // 打包格式 (小程序 require 需要 cjs)
    formats: ['cjs'],
    // 外部依赖 (不打包进来的库)
    external: []
  },
  // {
  //   name: 'Html2Canvas',
  //   pkgName: 'html2canvas',
  //   // 入口文件路径
  //   entry: path.resolve(rootDir, 'node_modules/html2canvas/dist/html2canvas.js'),
  //   // 输出目录 (通常是分包的 static 目录)
  //   outDir: path.resolve(rootDir, 'src/subPackages/S/static'),
  //   // 输出文件名
  //   fileName: 'html2canvas.js',
  //   // 打包格式 (小程序 require 需要 cjs)
  //   formats: ['cjs'],
  //   // 外部依赖
  //   external: []
  // }
  // 在此处添加其他第三方包配置...
];
