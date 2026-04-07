/**
 * IM Module - 配置与 API 类型定义（合并版）
 *
 * @description
 * SDK 配置、API 请求响应等类型定义
 *
 * @author LiveCore Team
 * @version 2.0.0 - 合并优化
 */

import type { CommentMode } from './message'

// ============================================
// SDK 配置类型
// ============================================

/**
 * SDK 配置类型
 */
export interface SDKConfig {
  /** SDK 应用 ID */
  SDKAppID: number
  /** 用户 ID */
  userID: string
  /** 用户签名 */
  userSig: string
  /** IM 群组 ID */
  imGroupId: string
  /** IM 群组类型 (默认 AVChatRoom) */
  imGroupType?: string
  /** 用户信息 */
  userInfo?: {
    nickname?: string
    avatar?: string
    [key: string]: any
  }
}

// ============================================
// 管理器配置类型
// ============================================

/**
 * 评论管理器选项
 */
export interface CommentManagerOptions {
  /** 评论模式 */
  mode?: CommentMode
  /** 轮询间隔 (ms) */
  interval?: number
  /** 最大保留评论数 */
  maxCount?: number
}

// ============================================
// API 参数类型
// ============================================

/**
 * IM 登录配置
 */
export interface IMLoginConfig {
  /** SDK 应用 ID (兼容 SDKAppID 和 sdkAppId) */
  SDKAppID?: number
  sdkAppId?: number
  /** 用户 ID (兼容 userID 和 userId) */
  userID?: string
  userId?: string
  /** 用户签名 */
  userSig: string
  /** 用户信息 */
  userInfo?: {
    nickname?: string
    avatar?: string
    [key: string]: any
  }
  [key: string]: any
}

/**
 * IM App 信息
 */
export interface IMAppInfo {
  SDKAppID: number
  imGroupId?: string
  [key: string]: any
}

/**
 * 发送 IM 评论参数
 */
export interface IMSendCommentParams {
  courseTplId: string
  content: string
  [key: string]: any
}

/**
 * 绑定用户 ID 参数
 */
export interface BindUserIdParams {
  courseTplId: string
  imUserId: string
  [key: string]: any
}

/**
 * 发送评论参数
 */
export interface SendCommentParams {
  courseTplId?: string
  courseId?: string
  content?: string
  comment?: string
  [key: string]: any
}

/**
 * 课程评论参数
 */
export interface CourseCommentParams {
  courseId: string
  page?: number
  pageSize?: number
  [key: string]: any
}

/**
 * 直播评论参数
 */
export interface LiveCommentParams {
  courseTplId: string
  lastTime?: number
  [key: string]: any
}

// ============================================
// API 响应类型
// ============================================

/**
 * IM 用户签名响应
 */
export interface IMUserSignResponse {
  imUserId: string
  userSig: string
}

/**
 * 禁言列表项
 */
export interface BannedMember {
  memberId: string
  nickname: string
  img: string
  bannedTime: string
}
