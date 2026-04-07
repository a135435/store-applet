# 13 - 小程序技术选型

> **目标**: 提供小程序技术栈选型建议

---

## 一、整体技术栈

### 1.1 推荐方案

| 分类 | 技术选型 | 版本 |
|------|---------|------|
| **框架** | uni-app | 3.x |
| **语言** | Vue 3 + TypeScript | 3.3+ |
| **状态管理** | Pinia | 2.x |
| **UI 组件** | uni-ui + 自定义 | - |
| **HTTP 请求** | uni.request 封装 | - |
| **构建工具** | Vite | 4.x |

### 1.2 选型理由

| 技术 | 选型理由 |
|------|---------|
| **uni-app** | 一套代码多端发布，生态成熟 |
| **Vue 3** | 与 H5 项目一致，降低学习成本 |
| **Pinia** | 比 Vuex 更简洁，TypeScript 支持好 |
| **TypeScript** | 类型安全，减少运行时错误 |

---

## 二、播放器选型

### 2.1 直播播放器

#### 方案 A: 小程序原生 live-player

```vue
<template>
  <live-player
    :src="streamUrl"
    mode="live"
    :autoplay="true"
    @statechange="onStateChange"
    @error="onError"
  />
</template>
```

**优点**:
- 原生组件，性能最优
- 无需额外 SDK
- 兼容性好

**缺点**:
- 功能相对简单
- 需要小程序类目支持

**适用场景**: 简单直播播放

#### 方案 B: 火山引擎小程序播放器

```typescript
import { VePlayer } from '@volcengine/veplayer-miniprogram'

const player = new VePlayer({
  id: 'live-player',
  url: streamUrl,
  // ...
})
```

**优点**:
- 功能完整
- 与 H5 SDK 统一
- 支持多协议

**缺点**:
- 需要付费
- 包体积增加

**适用场景**: 功能复杂、需要统一体验

### 2.2 点播播放器

```vue
<template>
  <video
    :src="videoUrl"
    :autoplay="true"
    :controls="true"
    :show-progress="true"
    @timeupdate="onTimeUpdate"
    @ended="onEnded"
  />
</template>
```

**推荐**: 使用小程序原生 `video` 组件

---

## 三、IM SDK 选型

### 3.1 腾讯 IM 小程序版

```typescript
// 安装
// npm install tim-wx-sdk tim-upload-plugin

import TIM from 'tim-wx-sdk'
import TIMUploadPlugin from 'tim-upload-plugin'

// 创建实例
const tim = TIM.create({ SDKAppID: xxx })

// 注册插件 (小程序必需)
tim.registerPlugin({ 'tim-upload-plugin': TIMUploadPlugin })
```

### 3.2 API 差异

| H5 API | 小程序 API | 说明 |
|--------|-----------|------|
| `tim-js-sdk` | `tim-wx-sdk` | SDK 不同 |
| 无需插件 | `tim-upload-plugin` | 上传需要插件 |
| DOM 操作 | 无 | 不能操作 DOM |

### 3.3 注意事项

1. **必须注册上传插件**
2. **不支持 DOM 操作**
3. **部分 API 需要用户授权**

---

## 四、WebSocket 选型

### 4.1 uni.connectSocket

```typescript
// 连接
const socketTask = uni.connectSocket({
  url: 'wss://example.com/ws',
  success: () => {
    console.log('连接成功')
  }
})

// 监听消息
socketTask.onMessage((res) => {
  const data = JSON.parse(res.data as string)
  handleMessage(data)
})

// 发送消息
socketTask.send({
  data: JSON.stringify({ type: 'ping' })
})

// 关闭连接
socketTask.close()
```

### 4.2 封装建议

```typescript
// services/websocket/index.ts
export class WebSocketService {
  private task: UniApp.SocketTask | null = null
  private reconnectTimer: number | null = null
  private isConnecting = false

  connect(url: string) {
    if (this.isConnecting) return

    this.isConnecting = true
    this.task = uni.connectSocket({ url })

    this.task.onOpen(() => {
      this.isConnecting = false
      console.log('WebSocket 已连接')
    })

    this.task.onClose(() => {
      this.isConnecting = false
      this.reconnect(url)
    })

    this.task.onError((err) => {
      this.isConnecting = false
      console.error('WebSocket 错误', err)
      this.reconnect(url)
    })
  }

  private reconnect(url: string) {
    if (this.reconnectTimer) return

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null
      this.connect(url)
    }, 3000) as unknown as number
  }

  send(data: any) {
    if (this.task) {
      this.task.send({ data: JSON.stringify(data) })
    }
  }

  close() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
    if (this.task) {
      this.task.close()
      this.task = null
    }
  }
}
```

---

## 五、RTC 连麦选型

### 5.1 火山 RTC 小程序 SDK

```typescript
// 安装
// npm install @volcengine/rtc-miniprogram

import { RTCEngine } from '@volcengine/rtc-miniprogram'

const engine = new RTCEngine()

// 加入房间
await engine.joinRoom({
  appId: 'xxx',
  roomId: 'xxx',
  token: 'xxx',
  uid: 'xxx'
})

// 发布流
await engine.startPreview()

// 订阅远端流
engine.on('onUserJoined', (event) => {
  engine.startRemotePreview(event.uid)
})
```

### 5.2 注意事项

1. **需要小程序类目支持** (教育、直播等)
2. **需要申请相关权限**
3. **iOS 和 Android 表现可能有差异**

---

## 六、UI 组件选型

### 6.1 uni-ui

```bash
npm install @dcloudio/uni-ui
```

**优点**:
- 官方维护
- 多端兼容
- 轻量

**缺点**:
- 组件较少
- 样式定制有限

### 6.2 自定义组件

针对直播间场景，建议自定义以下组件：

| 组件 | 说明 |
|------|------|
| `LivePlayer` | 直播播放器封装 |
| `CommentPanel` | 评论面板 |
| `InteractionBar` | 互动栏 (点赞、分享等) |
| `LotteryWheel` | 抽奖转盘 |
| `LuckBagPanel` | 福袋面板 |
| `StorePanel` | 商城面板 |
| `BasePopup` | 基础弹窗 |
| `BaseModal` | 基础模态框 |

---

## 七、项目配置

### 7.1 manifest.json

```json
{
  "name": "社群直播",
  "appid": "xxx",
  "description": "社群直播小程序",
  "versionName": "1.0.0",
  "versionCode": 100,
  "transformPx": false,
  "mp-weixin": {
    "appid": "wx xxx",
    "setting": {
      "urlCheck": false,
      "es6": true,
      "postcss": true,
      "minified": true
    },
    "usingComponents": true,
    "requiredPrivateInfos": [
      "chooseAddress",
      "getLocation"
    ],
    "permission": {
      "scope.userLocation": {
        "desc": "用于展示附近内容"
      }
    }
  }
}
```

### 7.2 pages.json

```json
{
  "pages": [
    {
      "path": "pages/live/index",
      "style": {
        "navigationBarTitleText": "直播",
        "navigationStyle": "custom",
        "enablePullDownRefresh": false
      }
    },
    {
      "path": "pages/order/detail",
      "style": {
        "navigationBarTitleText": "订单详情"
      }
    }
  ],
  "globalStyle": {
    "navigationBarTextStyle": "black",
    "navigationBarTitleText": "社群",
    "navigationBarBackgroundColor": "#ffffff",
    "backgroundColor": "#f8f8f8"
  }
}
```

### 7.3 服务器域名配置

在微信公众平台配置以下域名：

| 类型 | 域名 | 用途 |
|------|------|------|
| request | `https://api.example.com` | API 请求 |
| socket | `wss://ws.example.com` | WebSocket |
| uploadFile | `https://upload.example.com` | 文件上传 |
| downloadFile | `https://download.example.com` | 文件下载 |

---

## 八、性能优化建议

### 8.1 图片优化

```vue
<template>
  <image
    :src="imageUrl + '?x-oss-process=image/resize,w_200'"
    mode="aspectFill"
    lazy-load
  />
</template>
```

### 8.2 列表优化

```vue
<template>
  <scroll-view scroll-y :lower-threshold="100" @scrolltolower="loadMore">
    <view v-for="item in list" :key="item.id">
      <!-- 使用 v-if 控制渲染 -->
      <template v-if="isVisible(item)">
        <!-- 内容 -->
      </template>
    </view>
  </scroll-view>
</template>
```

### 8.3 分包加载

```json
// pages.json
{
  "subPackages": [
    {
      "root": "pages/live",
      "pages": [
        {
          "path": "index"
        }
      ]
    },
    {
      "root": "pages/store",
      "pages": [
        {
          "path": "index"
        },
        {
          "path": "detail"
        }
      ]
    }
  ]
}
```

---

## 九、开发工具

| 工具 | 用途 |
|------|------|
| HBuilderX | uni-app 官方 IDE |
| VS Code + uni-app 插件 | 代码编辑 |
| 微信开发者工具 | 调试预览 |
| Chrome DevTools | H5 调试 |

---

## 十、参考资源

- [uni-app 官方文档](https://uniapp.dcloud.net.cn/)
- [Vue 3 官方文档](https://cn.vuejs.org/)
- [Pinia 官方文档](https://pinia.vuejs.org/zh/)
- [微信小程序官方文档](https://developers.weixin.qq.com/miniprogram/dev/framework/)
- [腾讯 IM 小程序版](https://cloud.tencent.com/document/product/269/64506)
- [火山引擎播放器](https://www.volcengine.com/docs/6208)
