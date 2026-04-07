---
name: 移除视频播放器插件改用原生video
overview: 将 `vision-player` 和 `vod-player` 插件全部替换为原生 `<video>` 组件，删除相关插件配置和 requirePlugin 逻辑。
todos:
  - id: remove-vod-player-config
    content: 删除 s.map.ts 中 vod-player 插件配置
    status: completed
  - id: remove-vision-player-config
    content: 删除 pagesConfig.ts 中 vision-player 全局组件配置
    status: completed
  - id: replace-vision-player
    content: 替换 JMedia/index.vue 中 vision-player 为原生 video
    status: completed
    dependencies:
      - remove-vod-player-config
      - remove-vision-player-config
  - id: adapt-use-media
    content: 适配 useMedia.ts 中的原生 video API
    status: completed
    dependencies:
      - replace-vision-player
  - id: test-playback
    content: 测试播放功能：播放/暂停/进度/倍速/全屏
    status: completed
    dependencies:
      - adapt-use-media
---

## 产品概述

将小程序项目中使用的视频播放器插件（vod-player、vision-player）替换为原生 `<video>` 组件，简化依赖、提升可维护性。

## 核心功能

- 移除 `vod-player` 插件配置（s.map.ts）
- 移除 `vision-player` 全局组件配置（pagesConfig.ts）
- 将 `JMedia/index.vue` 中的 `<vision-player>` 替换为原生 `<video>`
- 删除 `requirePlugin` 逻辑，改用 `ref` 直接获取 video 元素
- 调整 `useMedia.ts` 中的播放器 API 调用，适配原生 video

## 视觉效果

播放器外观保持一致，功能无变化（播放/暂停/进度条/全屏等）。

## 技术栈

- 框架：UniApp + Vue 3 + TypeScript
- 平台：微信小程序
- 播放器：原生 `<video>` 组件（小程序内置）

## 实现方案

### 改造点分析

| 文件 | 当前实现 | 目标实现 |
| --- | --- | --- |
| `s.map.ts:10-14` | `vod-player` 插件配置 | 删除 |
| `pagesConfig.ts:252` | `vision-player` 全局组件 | 删除 |
| `JMedia/index.vue:49-71` | `<vision-player>` | 原生 `<video>` |
| `JMedia/index.vue:336-342` | `requirePlugin()` | `ref<HTMLVideoElement>` |
| `useMedia.ts` | 插件 API（`.seek()`, `.playbackRate()`） | 原生 API（`.currentTime`, `.playbackRate`） |


### 关键差异

**小程序原生 video vs vision-player 插件**：

- 获取实例：原生用 `uni.createVideoContext()` 或 `ref`，插件用 `requirePlugin().getContext()`
- 跳转：原生 `video.currentTime = x` 或 `videoContext.seek(x)`，插件 `player.seek(x)`
- 倍速：原生 `video.playbackRate = x`，插件 `player.playbackRate(x)`

### 已有参考代码

`JMedia/index.vue:72-90` 已有注释掉的原生 `<video>` 实现，可直接参考。

## 目录结构

```
src/
├── routes/maps/s.map.ts                          # [MODIFY] 删除 vod-player 配置
├── config/pagesConfig.ts                         # [MODIFY] 删除 vision-player 全局组件
├── subPackages/S/components/JMedia/
│   ├── index.vue                                 # [MODIFY] 替换 vision-player 为原生 video
│   └── hooks/useMedia.ts                         # [MODIFY] 适配原生 video API
```

## 架构设计

```mermaid
flowchart LR
    A[vision-player 插件] --> B[requirePlugin]
    B --> C[插件实例]
    
    D[原生 video] --> E[ref / createVideoContext]
    E --> F[原生实例]
    
    style A fill:#f99
    style D fill:#9f9
```

改造后移除插件依赖，直接使用小程序原生能力。

## 实现细节

### 1. s.map.ts 改造

删除 `mp-weixin.usingComponents.vod-player` 配置块。

### 2. pagesConfig.ts 改造

删除全局组件 `"vision-player": "plugin://visionPlayer/vision-player"`。

### 3. JMedia/index.vue 改造

- 模板：`<vision-player>` → `<video>`，保持相同属性和事件绑定
- 脚本：删除 `requirePlugin` 逻辑，改用 `ref` 获取 video 元素
- 删除 `vePlayerRawVideoElRef` 相关的 `setInterval` 轮询

### 4. useMedia.ts 改造

- `changeTime()`: `.seek(time)` → `.currentTime = time`（原生 video 直接赋值）
- `changeMediaSpeed()`: `.playbackRate(speed)` → `.playbackRate = speed`
- 事件监听：小程序 `<video>` 通过 `@timeupdate` 等事件绑定，无需 `addEventListener`