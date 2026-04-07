# 静态资源服务器

独立的静态资源服务器模块，用于开发和测试环境。

## 📁 目录结构

```
static-server/
├── config.js              # 配置文件
├── index.js               # 主入口文件
├── package.json           # 模块配置
├── web/                  # Web 资源目录
│   └── static/          # 静态资源文件（直接在此目录维护）
│       ├── css/          # 样式文件
│       ├── images/       # 图片资源
│       └── ...
├── scripts/               # 脚本目录
│   ├── daemon.js          # 守护进程脚本
│   ├── server.js          # 服务器核心代码
│   └── kill-port.js      # 端口清理脚本
└── README.md             # 本文档
```

## 🚀 快速开始

### 在主项目中使用

```bash
# 启动服务器（使用守护进程）
npm run serve:static

# 直接启动服务器（无守护进程）
npm run serve:static:direct

# 清理端口
npm run kill:port
```

### 在 static-server 目录中使用

```bash
cd static-server

# 启动服务器（使用守护进程）
npm start

# 直接启动服务器
npm run server

# 清理端口
npm run kill-port
```

## ⚙️ 配置

编辑 `config.js` 文件来自定义配置：

```javascript
module.exports = {
  server: {
    port: 9520, // 服务器端口
    host: '0.0.0.0', // 服务器主机
    staticDir: './web/static', // 静态资源目录
  },
  daemon: {
    maxRestarts: 5, // 最大重启次数
    restartDelay: 3000, // 重启延迟（毫秒）
  },
}
```

## 📦 静态资源管理

### 资源位置

所有静态资源文件应直接放在 `static-server/web/static/` 目录中：

```
static-server/web/static/
├── css/                    # 样式文件
│   ├── common.scss
│   ├── animate.css
│   └── ...
├── images/                 # 图片资源
│   ├── storeHome/
│   ├── storeGoods/
│   └── ...
└── ...
```

### 添加新资源

1. 直接将文件复制到 `static-server/web/static/` 对应目录
2. 重启服务器（如果需要）
3. 通过 `http://localhost:9520/static/...` 访问

### 目录结构建议

```
web/static/
├── css/                    # 所有样式文件
├── images/                 # 所有图片资源
│   ├── storeHome/         # 首页相关图片
│   ├── storeGoods/         # 商品相关图片
│   ├── storeUser/         # 用户相关图片
│   └── ...
├── js/                     # JavaScript 文件
├── fonts/                  # 字体文件
└── ...
```

## 🔧 功能特性

### 服务器核心 (server.js)

- ✅ 静态文件服务
- ✅ MIME 类型自动识别
- ✅ 目录浏览
- ✅ 优雅退出处理
- ✅ 错误处理

### 守护进程 (daemon.js)

- 🔄 自动重启（最多5次）
- 🛡️ 优雅退出
- 📊 状态监控
- ⚡ 轻量级实现
- 🔍 **自动端口清理** - 启动前自动清理占用端口

### 端口管理 (kill-port.js)

- 🔍 端口占用检测
- 🗑️ 自动清理占用进程
- 🌐 跨平台支持（Windows/macOS/Linux）

## 🌐 访问地址

服务器启动后，可以访问：

- `http://localhost:9520` - 主页
- `http://localhost:9520/static/css/...` - 样式文件
- `http://localhost:9520/static/images/...` - 图片资源
- `http://localhost:9520/static/js/...` - JavaScript 文件

## 📝 使用示例

### 启动服务器

```bash
# 使用守护进程（推荐）
npm run serve:static

# 输出示例：
# ========================================
# 🚀 静态资源服务器已启动
# ========================================
# 📁 静态目录: E:\oukeye\code\ss-mobile\static-server\web\static
# 🌐 访问地址: http://localhost:9520
# ========================================
```

### 停止服务器

按 `Ctrl+C` 停止服务器，守护进程会安全关闭所有连接。

### 清理端口

如果端口被占用：

```bash
npm run kill:port

# 输出示例：
# ========================================
# 🔍 检查端口 9520
# ========================================
# 🔑 找到 1 个进程: 12345
# ✅ 已终止进程 12345
# ✅ 端口清理完成
```

## 🛠️ 开发

### 修改配置

1. 编辑 `static-server/config.js`
2. 重启服务器

### 添加新功能

1. 在 `scripts/` 目录中添加新脚本
2. 在 `index.js` 中导出新功能
3. 更新 `package.json` 中的脚本命令

### 资源文件管理

- 直接在 `web/static/` 目录中维护资源文件
- 无需同步脚本，服务器直接读取此目录
- 建议按功能模块组织图片目录

## 🐛 故障排除

### 端口被占用

```bash
npm run kill:port
npm run serve:static
```

### 服务器无法启动

1. 检查端口是否被占用
2. 检查 Node.js 版本（建议 v14+）
3. 检查 `web/static` 目录是否存在
4. 查看错误日志

### 频繁重启

如果服务器频繁重启，可能存在以下问题：

- 端口冲突
- 文件权限问题
- 配置错误
- 代码错误

检查服务器日志以获取更多信息。

### 资源无法访问

1. 确认文件在 `web/static/` 目录中
2. 检查文件路径是否正确
3. 确认服务器正在运行
4. 检查浏览器控制台错误信息

## 📄 许可证

MIT
