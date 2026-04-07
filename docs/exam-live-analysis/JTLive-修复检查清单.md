# JTLive 类型定义修复检查清单

> **创建日期**: 2026-04-02
> **状态**: 待修复
> **总问题数**: 11 个

---

## 🔴 P0 - 严重冲突（必须立即修复）

### [ ] 1. LiveStatus 枚举值冲突
- **位置**: `core/constants/player.ts:41-50` vs `modules/room/enums.ts:20-29`
- **问题**: 数值型 vs 字符串型
- **操作**: 删除 `core/constants/player.ts` 中的定义
- **验证**: 搜索所有 LiveStatus 导入并更新

### [ ] 2. ViewingMode 枚举值冲突
- **位置**: `core/constants/player.ts:55-60` vs `modules/room/enums.ts:177-183`
- **问题**: 值完全不同（'normal'/'dark' vs '1'/'3'）
- **操作**: 删除 `core/constants/player.ts` 中的定义
- **验证**: 确认业务逻辑使用正确的值

### [ ] 3. PlayMode 类型值不同
- **位置**: `modules/player/services/source-selector.ts:16`
- **问题**: 值范围不一致
- **操作**: 删除重复定义，从 `../types` 导入
- **验证**: 播放器功能正常

---

## 🟡 P1 - 重复定义（建议修复）

### [ ] 4. PlayerType 枚举重复
- **位置**: `modules/player/types.ts:14-19`
- **操作**: 删除，从 `core/constants/player` 导入
- **代码**:
  ```typescript
  // modules/player/types.ts
  - export enum PlayerType { ... }
  + import { PlayerType } from '../../../core/constants/player'
  + export { PlayerType }
  ```

### [ ] 5. PlayerStatus/PlayerState 命名不一致
- **位置**: `core/constants/player.ts:21-36`
- **操作**: 重命名为 PlayerStatus，添加别名
- **代码**:
  ```typescript
  // core/constants/player.ts
  - export enum PlayerState { ... }
  + export enum PlayerStatus { ... }
  + export type PlayerState = PlayerStatus
  ```

### [ ] 6. PlayerError 接口重复
- **位置**: `modules/player/types.ts:243-250`
- **操作**: 删除，从 `core/types/player` 导入

### [ ] 7. CommentState 接口重复
- **位置**: `modules/im/types/message.ts:406-417`
- **操作**: 删除，从 `../stores/comment` 导入

---

## 🟢 P2 - 轻微重复（可延后修复）

### [ ] 8. IMServiceStatus 重复
- **位置**: `hooks/types/im.ts:10-15`
- **操作**: 删除，从 `modules/im/types/message` 导入

### [ ] 9. IMNetworkState 重复
- **位置**: `hooks/types/im.ts:20-25`
- **操作**: 删除，从 `modules/im/types/message` 导入

### [ ] 10. IMLiveEventEnum 重复
- **位置**: `hooks/types/im.ts:30-45`
- **操作**: 删除，从 `modules/im/types/message` 导入

### [ ] 11. PlayerOptions/PlayerConfig 重复
- **位置**: `core/types/player.ts:34-51`
- **操作**: 使用别名导出
- **代码**:
  ```typescript
  // core/types/player.ts
  + export { PlayerConfig as PlayerOptions } from '../../modules/player/types'
  ```

---

## ✅ 验证清单

### 编译验证
- [ ] `npm run type-check` 无错误
- [ ] 无 TypeScript 红色波浪线
- [ ] 无循环依赖警告

### 功能验证
- [ ] 播放器正常播放
- [ ] IM 连接成功
- [ ] 评论发送/接收正常
- [ ] 权限判断正确
- [ ] 课程状态显示正确

### 代码审查
- [ ] 无重复定义
- [ ] 导入路径统一
- [ ] IDE 自动补全正常

---

## 📊 进度统计

| 优先级 | 总数 | 已完成 | 进度 |
|--------|------|--------|------|
| P0 | 3 | 0 | 0% |
| P1 | 4 | 0 | 0% |
| P2 | 4 | 0 | 0% |
| **总计** | **11** | **0** | **0%** |

---

## 📁 相关文档

- [类型定义重复检查与重构计划](./JTLive-类型定义重复检查与重构计划.md)
- [直播间功能分段任务跟踪](./JTLive-直播间功能分段任务跟踪.md)
- [架构分析文档](./01-architecture.md)
