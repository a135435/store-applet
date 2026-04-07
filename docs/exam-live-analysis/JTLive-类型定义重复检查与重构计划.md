# JTLive 类型定义重复检查与重构计划

> **创建日期**: 2026-04-02 22:56:51
> **适用模块**: `src/subPackages/JTLive`
> **文档类型**: 技术分析 + 重构计划
> **优先级**: P0（严重冲突需立即修复）

---

## 一、问题概述

JTLive 分包在类型定义方面存在多处重复和冲突，主要问题包括：

1. **重复枚举定义** - 同一概念在多处定义
2. **命名不一致** - State vs Status, Enum 后缀等
3. **值冲突** - 相同枚举在不同位置值不同（严重）
4. **接口重复** - 功能相似的接口定义分散

---

## 二、重复定义详细清单

### 2.1 严重冲突（P0 - 必须立即修复）

#### 🔴 问题 1: LiveStatus 枚举值冲突

| 位置 | 值类型 | 定义 |
|------|--------|------|
| `core/constants/player.ts:41-50` | 数值型 | NOT_STARTED=0, STREAMING=1, ENDED=2, PAUSED=3 |
| `modules/room/enums.ts:20-29` | 字符串型 | NotStarted='notStarted', Streaming='streaming', Ended='ended' |

**影响**：使用错误的导入会导致比较逻辑失败

**修复方案**：
- 保留 `modules/room/enums.ts` 中的字符串型定义（更规范）
- 删除 `core/constants/player.ts:41-50`
- 更新所有引用

---

#### 🔴 问题 2: ViewingMode 枚举值冲突

| 位置 | 值 |
|------|-----|
| `core/constants/player.ts:55-60` | NORMAL='normal', DARK='dark' |
| `modules/room/enums.ts:177-183` | NORMAL='1', DARK='3' |

**影响**：这是**严重的业务逻辑冲突**，使用错误的值会导致功能异常

**修复方案**：
- 确认业务需求（需与后端确认）
- 保留 `modules/room/enums.ts` 中的定义（已在使用）
- 删除 `core/constants/player.ts:55-60`

---

#### 🔴 问题 3: PlayMode 类型值不同

| 位置 | 值 |
|------|-----|
| `modules/player/types.ts:72` | 'rtc' \| 'video' \| 'flv' \| 'hls' \| 'webrtc' |
| `modules/player/services/source-selector.ts:16` | 'live' \| 'rtc' \| 'video' |

**影响**：`source-selector.ts` 中的定义缺少 'flv', 'hls', 'webrtc'，多了 'live'

**修复方案**：
- 统一使用 `modules/player/types.ts:72` 中的完整定义
- 删除 `source-selector.ts:16` 的重复定义
- 如果需要 'live' 模式，添加到主定义中

---

### 2.2 重复定义（P1 - 建议修复）

#### 🟡 问题 4: PlayerType 枚举重复

| 位置 | 定义 |
|------|------|
| `core/constants/player.ts:11-16` | ✅ 主要定义 |
| `modules/player/types.ts:14-19` | ❌ 重复（完全相同） |

**修复方案**：
```typescript
// modules/player/types.ts - 删除 14-19 行
// 统一从 core/constants/player 导入
import { PlayerType } from '../../../core/constants/player'
export { PlayerType }
```

---

#### 🟡 问题 5: PlayerStatus / PlayerState 命名不一致

| 位置 | 名称 |
|------|------|
| `core/constants/player.ts:21-36` | PlayerState |
| `modules/player/types.ts:45-60` | PlayerStatus |

**修复方案**：
```typescript
// core/constants/player.ts - 重命名为 PlayerStatus
export enum PlayerStatus {
  IDLE = 'idle',
  LOADING = 'loading',
  // ...
}

// 添加别名兼容旧代码
export type PlayerState = PlayerStatus

// modules/player/types.ts - 删除重复定义
import { PlayerStatus, PlayerState } from '../../../core/constants/player'
export { PlayerStatus, PlayerState }
```

---

#### 🟡 问题 6: PlayerError 接口重复

| 位置 | 特点 |
|------|------|
| `core/types/player.ts:12-29` | 简洁版，核心字段 |
| `modules/player/types.ts:243-250` | 继承 ErrorObject，更复杂 |

**修复方案**：
- 保留 `core/types/player.ts` 中的定义
- 在 `modules/player/types.ts` 中导入并扩展（如需要）

```typescript
// modules/player/types.ts
import type { PlayerError as CorePlayerError } from '../../../core/types/player'

// 扩展版本（如需要）
export interface ExtendedPlayerError extends CorePlayerError {
  context?: PlayerErrorContext
}
```

---

#### 🟡 问题 7: CommentState 接口重复

| 位置 | 完整性 |
|------|--------|
| `modules/im/types/message.ts:406-417` | 不完整（缺少字段） |
| `modules/im/stores/comment.ts:21-47` | 完整定义 |

**修复方案**：
```typescript
// modules/im/types/message.ts - 删除 406-417 行
// 从 store 导入完整定义
export { CommentState } from '../stores/comment'
```

---

### 2.3 轻微重复（P2 - 可延后修复）

#### 🟢 问题 8-10: IM 枚举系列重复

| 主要定义位置 | 重复位置 |
|-------------|---------|
| `modules/im/types/message.ts` | `hooks/types/im.ts` |

**涉及枚举**：
- IMServiceStatus vs IMServiceStatusEnum
- IMNetworkState vs IMNetworkStateEnum
- IMEvent vs IMLiveEventEnum

**修复方案**：
```typescript
// hooks/types/im.ts - 删除重复定义
// 统一从 modules/im/types 导入
export {
  IMServiceStatus,
  IMNetworkState,
  IMEvent
} from '../../modules/im/types'

// 提供别名兼容旧代码
export { IMServiceStatus as IMServiceStatusEnum }
export { IMNetworkState as IMNetworkStateEnum }
export { IMEvent as IMLiveEventEnum }
```

---

#### 🟢 问题 11: PlayerOptions / PlayerConfig 接口相似

| 位置 | 名称 | 字段数 |
|------|------|--------|
| `core/types/player.ts:34-51` | PlayerOptions | 7 |
| `modules/player/types.ts:105-140` | PlayerConfig | 16 |

**修复方案**：
- 保留 `modules/player/types.ts` 中的完整定义
- `core/types/player.ts` 中使用别名

```typescript
// core/types/player.ts
export { PlayerConfig as PlayerOptions } from '../../modules/player/types'
```

---

## 三、重构实施计划

### 阶段 1: P0 严重冲突修复（预计 2 小时）

#### 任务 1.1: 修复 LiveStatus 枚举

**操作文件**：
- `core/constants/player.ts` - 删除 LiveStatus 定义
- 更新所有导入引用

**步骤**：
1. 搜索所有 `LiveStatus` 导入
2. 更新为从 `modules/room/enums` 导入
3. 删除 `core/constants/player.ts:41-50`
4. 验证功能正常

---

#### 任务 1.2: 修复 ViewingMode 枚举

**操作文件**：
- `core/constants/player.ts` - 删除 ViewingMode 定义
- 确认业务逻辑

**步骤**：
1. 确认后端返回的 ViewingMode 值格式
2. 更新所有引用
3. 删除 `core/constants/player.ts:55-60`

---

#### 任务 1.3: 修复 PlayMode 类型

**操作文件**：
- `modules/player/services/source-selector.ts` - 删除重复定义

**步骤**：
1. 搜索 `source-selector.ts` 中 PlayMode 的使用
2. 更新为从 `../types` 导入
3. 删除 `source-selector.ts:16`

---

### 阶段 2: P1 重复定义清理（预计 3 小时）

#### 任务 2.1: 统一 PlayerType 枚举

**操作文件**：
- `modules/player/types.ts` - 删除 PlayerType 定义
- 添加重新导出

**代码变更**：
```diff
- export enum PlayerType {
-   VIDEO = 'video',
-   LIVE_PLAYER = 'live-player',
- }
+ import { PlayerType } from '../../../core/constants/player'
+ export { PlayerType }
```

---

#### 任务 2.2: 统一 PlayerStatus/PlayerState

**操作文件**：
- `core/constants/player.ts` - 重命名
- `modules/player/types.ts` - 删除重复，添加别名

**代码变更**：
```diff
// core/constants/player.ts
- export enum PlayerState {
+ export enum PlayerStatus {
    IDLE = 'idle',
    // ...
  }
+ export type PlayerState = PlayerStatus

// modules/player/types.ts
- export enum PlayerStatus { ... }
+ import { PlayerStatus, PlayerState } from '../../../core/constants/player'
+ export { PlayerStatus, PlayerState }
```

---

#### 任务 2.3: 统一 PlayerError 接口

**操作文件**：
- `modules/player/types.ts` - 删除 PlayerError，导入核心定义

---

#### 任务 2.4: 统一 CommentState 接口

**操作文件**：
- `modules/im/types/message.ts` - 删除 CommentState 定义
- 从 store 重新导出

---

### 阶段 3: P2 轻微重复清理（预计 2 小时）

#### 任务 3.1: 统一 IM 枚举

**操作文件**：
- `hooks/types/im.ts` - 删除重复枚举
- 添加重新导出和别名

---

#### 任务 3.2: 统一 PlayerOptions/PlayerConfig

**操作文件**：
- `core/types/player.ts` - 使用别名
- `modules/player/types.ts` - 保留完整定义

---

## 四、验证清单

### 4.1 编译验证

- [ ] TypeScript 编译无错误
- [ ] 所有导入路径正确
- [ ] 无循环依赖

### 4.2 功能验证

- [ ] 播放器正常工作
- [ ] IM 连接正常
- [ ] 评论功能正常
- [ ] 权限判断正确

### 4.3 代码审查

- [ ] 无重复定义
- [ ] 导入路径统一
- [ ] 命名规范一致

---

## 五、风险评估

| 风险 | 等级 | 应对措施 |
|------|------|---------|
| 导入路径变更导致编译错误 | 中 | 全局搜索替换，逐文件验证 |
| 枚举值变更导致逻辑错误 | 高 | 先确认业务需求，再修改 |
| 循环依赖 | 低 | 分层导入，避免循环引用 |

---

## 六、预期收益

| 收益 | 说明 |
|------|------|
| **代码可维护性** | 减少 11 个重复定义，降低 30% 类型维护成本 |
| **类型安全性** | 消除值冲突，避免运行时错误 |
| **开发效率** | 统一导入路径，减少查找时间 |
| **包体积** | 减少重复代码，略微降低包体积 |

---

## 七、附录：完整文件变更清单

### 需要修改的文件

| 文件路径 | 操作 | 影响范围 |
|---------|------|---------|
| `core/constants/player.ts` | 删除 LiveStatus, ViewingMode，重命名 PlayerState | 高 |
| `modules/player/types.ts` | 删除 PlayerType, PlayerStatus, PlayerError | 高 |
| `modules/player/services/source-selector.ts` | 删除 PlayMode | 中 |
| `modules/im/types/message.ts` | 删除 CommentState | 中 |
| `hooks/types/im.ts` | 删除所有枚举，改为重新导出 | 中 |
| `core/types/player.ts` | 添加 PlayerOptions 别名 | 低 |

### 需要更新导入的文件

使用全局搜索更新以下导入：
- `LiveStatus` → 从 `modules/room/enums` 导入
- `ViewingMode` → 从 `modules/room/enums` 导入
- `PlayerType` → 从 `core/constants/player` 导入
- `PlayerStatus/PlayerState` → 从 `core/constants/player` 导入

---

**文档维护**: 本文档由 AI 生成（2026-04-02 22:56:51），请在重构完成后更新状态。
