/**
 * Comment Mock - 评论模拟测试工具
 *
 * @description
 * 独立的 Mock 功能模块，用于模拟高频评论消息场景
 * 可以与 CommentStore 配合使用，进行性能测试
 *
 * @author LiveCore Team
 * @version 1.0.0
 * @since 2026-03-18
 */

import type { UseCommentStoreReturn } from '@/subPackages/JTLive/modules/im/stores/comment'
import type { Comment } from '@/subPackages/JTLive/modules/im/types'

/**
 * Mock 配置接口
 */
export interface MockConfig {
  /** 运行时长（秒），0 表示无限运行 */
  duration: number;
  /** 间隔时间（毫秒） */
  interval: number;
  /** 每次最少消息数 */
  minMessages: number;
  /** 每次最多消息数 */
  maxMessages: number;
  /** 是否启用日志 */
  enableLog: boolean;
}

/**
 * Mock 统计信息
 */
export interface MockStats {
  /** 运行时长（秒） */
  duration: number;
  /** 总批次次数 */
  totalBatches: number;
  /** 总消息数 */
  totalMessages: number;
  /** 平均每批消息数 */
  avgMessagesPerBatch: number;
  /** 消息速率（条/秒） */
  messagesPerSecond: number;
}

/**
 * Comment Mock 类
 *
 * @description
 * 管理评论消息的模拟生成和发送
 */
export class CommentMock {
  private timer: ReturnType<typeof setInterval> | null = null;
  private store: UseCommentStoreReturn;
  private config: MockConfig;
  private stats = {
    totalBatches: 0,
    totalMessages: 0,
    startTime: 0
  };

  private globalMessageIndex = 0; // 全局消息序号

  /**
   * 构造函数
   *
   * @param store CommentStore 实例
   * @param config Mock 配置
   */
  constructor(store: UseCommentStoreReturn, config?: Partial<MockConfig>) {
    this.store = store;

    // 默认配置
    this.config = {
      duration: 120, // 120 秒
      interval: 1000, // 每秒 1 批，模拟生产 IM 批量推送
      minMessages: 20, // 20-50 条/秒
      maxMessages: 50,
      enableLog: true,
      ...config
    };
  }

  /**
   * 生成 Mock 消息
   *
   * @param count 消息数量
   * @param batchIndex 批次索引
   * @returns 消息数组
   */
  private generateMessages(count: number, batchIndex: number): Comment[] {
    const messages: Comment[] = [];
    const nicknames = ['张三', '李四', '王五', '赵六', '小明', '小红', '小刚', '小李', '小王', '小陈'];
    const commentTexts = [
      '主播讲得真好！',
      '太棒了！',
      '学习了',
      '支持主播',
      '点赞支持',
      '听得真认真',
      '受益匪浅',
      '感谢分享',
      '讲得很清楚',
      '继续加油',
      '期待更多内容',
      '非常实用',
      '收获满满',
      '干货满满',
      '讲得不错'
    ];

    for (let i = 0; i < count; i++) {
      const memberId = Math.floor(Math.random() * 1000);
      const now = new Date();

      // 基础评论内容
      const baseComment = commentTexts[Math.floor(Math.random() * commentTexts.length)];

      // 递增序号
      this.globalMessageIndex++;

      const message: Comment = {
        id: `mock_msg_${batchIndex}_${i}_${Date.now()}`,
        courseId: 'mock_course',
        comment: `${baseComment} #${this.globalMessageIndex}`, // ✅ 添加序号
        type: 1,
        nickname: nicknames[Math.floor(Math.random() * nicknames.length)],
        img: '',
        memberId: `mock_user_${memberId}`,
        createTime: now.toISOString(),
        customData: {
          mockIndex: this.globalMessageIndex // 附加序号到 customData
        }
      }

      messages.push(message);
    }

    return messages;
  }

  /**
   * 日志输出
   */
  private log(message: string, ...args: any[]): void {
    if (this.config.enableLog) {
      console.log(`[🧪 CommentMock] ${message}`, ...args);
    }
  }

  /**
   * 启动 Mock
   *
   * @param config 可选的配置覆盖
   * @returns 停止函数
   */
  start(config?: Partial<MockConfig>): () => void {
    // 如果已有 Mock 在运行，先停止
    if (this.timer) {
      this.stop();
    }

    // 合并配置
    if (config) {
      this.config = { ...this.config, ...config };
    }

    // 验证配置
    if (this.config.minMessages > this.config.maxMessages) {
      console.error('[CommentMock] minMessages 不能大于 maxMessages');
      return () => {};
    }

    if (this.config.minMessages < 1) {
      console.error('[CommentMock] minMessages 必须大于 0');
      return () => {};
    }

    // 重置统计
    this.stats = {
      totalBatches: 0,
      totalMessages: 0,
      startTime: Date.now()
    };

    // 重置全局序号
    this.globalMessageIndex = 0;

    // 启动定时器
    this.timer = setInterval(() => {
      // 随机生成消息数量
      const messageCount =
        Math.floor(Math.random() * (this.config.maxMessages - this.config.minMessages + 1)) + this.config.minMessages;

      // 生成消息
      const newMessages = this.generateMessages(messageCount, this.stats.totalBatches);

      // 添加到 Store
      this.store.addMessages(newMessages);

      // 更新统计
      this.stats.totalBatches++;
      this.stats.totalMessages += messageCount;

      // 输出日志
      this.log(`批次 #${this.stats.totalBatches}`, {
        消息数: messageCount,
        显示: this.store.messages.length,
        缓冲区: this.store._getBufferState().bufferCount
      });

      // 检查是否达到时长限制
      const elapsed = (Date.now() - this.stats.startTime) / 1000;
      if (this.config.duration > 0 && elapsed >= this.config.duration) {
        this.stop();
      }
    }, this.config.interval);

    this.log('Mock 已启动', {
      时长: this.config.duration > 0 ? `${this.config.duration}秒` : '无限',
      间隔: `${this.config.interval}ms`,
      消息数: `${this.config.minMessages}-${this.config.maxMessages}条/次`
    });

    // 返回停止函数
    return () => this.stop();
  }

  /**
   * 停止 Mock
   */
  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;

      const elapsed = ((Date.now() - this.stats.startTime) / 1000).toFixed(2);
      this.log('Mock 已停止', {
        运行时长: `${elapsed}秒`,
        总批次: this.stats.totalBatches,
        总消息: this.stats.totalMessages,
        平均速率:
          this.stats.totalMessages > 0
            ? `${(this.stats.totalMessages / Number.parseFloat(elapsed)).toFixed(2)} 条/秒`
            : '0 条/秒'
      });
    }
  }

  /**
   * 检查是否正在运行
   */
  isRunning(): boolean {
    return this.timer !== null;
  }

  /**
   * 获取统计信息
   */
  getStats(): MockStats {
    const elapsed = (Date.now() - this.stats.startTime) / 1000;
    return {
      duration: elapsed,
      totalBatches: this.stats.totalBatches,
      totalMessages: this.stats.totalMessages,
      avgMessagesPerBatch: this.stats.totalBatches > 0 ? this.stats.totalMessages / this.stats.totalBatches : 0,
      messagesPerSecond: elapsed > 0 ? this.stats.totalMessages / elapsed : 0
    };
  }

  /**
   * 清理资源
   */
  dispose(): void {
    this.stop();
  }
}

/**
 * 创建 Comment Mock 实例的工厂函数
 *
 * @param store CommentStore 实例
 * @param config Mock 配置
 * @returns CommentMock 实例
 *
 * @example
 * ```typescript
 * import { useCommentStore } from '@/subPackages/JTLive/livecore-core'
 * import { createCommentMock } from '@/subPackages/JTLive/utils/mock'
 *
 * const commentStore = useCommentStore()
 * const mock = createCommentMock(commentStore, {
 *   duration: 60,
 *   minMessages: 5,
 *   maxMessages: 20
 * })
 *
 * // 启动
 * const stop = mock.start()
 *
 * // 停止
 * stop()
 * ```
 */
export function createCommentMock(store: UseCommentStoreReturn, config?: Partial<MockConfig>): CommentMock {
  return new CommentMock(store, config);
}

/**
 * 自动启动 Mock（便捷函数）
 *
 * @param store CommentStore 实例
 * @param config Mock 配置
 * @returns 清理函数
 *
 * @example
 * ```typescript
 * import { useCommentStore } from '@/subPackages/JTLive/livecore-core'
 * import { autoStartMock } from '@/subPackages/JTLive/utils/mock'
 *
 * const commentStore = useCommentStore()
 * const cleanup = autoStartMock(commentStore, {
 *   duration: 60
 * })
 *
 * // 页面卸载时清理
 * onUnmounted(() => {
 *   cleanup()
 * })
 * ```
 */
export function autoStartMock(store: UseCommentStoreReturn, config?: Partial<MockConfig>): () => void {
  const mock = createCommentMock(store, config);
  return mock.start();
}
