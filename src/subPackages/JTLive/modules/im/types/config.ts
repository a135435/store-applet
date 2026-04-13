/**
 * @module modules/im/types/config
 * @description IM 配置与 API 类型定义 - SDK配置、管理器配置、API参数响应
 * @author LiveCore Team
 * @date 2026-04-06
 * @version 2.0.0
 *
 * @description
 * IM Module 的配置类型和 API 类型定义（合并版）。
 * 包含 SDK 配置、管理器配置、API 请求参数、API 响应类型。
 *
 * @features
 * - SDK配置：SDKConfig 定义 IM SDK 初始化参数
 * - 管理器配置：CommentManagerOptions 定义评论管理器参数
 * - 登录配置：IMLoginConfig 兼容多种字段命名
 * - API参数：IMSendCommentParams/BindUserIdParams/SendCommentParams 等
 * - API响应：IMUserSignResponse/BannedMember 等
 *
 * @interface SDKConfig
 * - SDKAppID: SDK 应用 ID
 * - userID/userSig: 用户 ID 和签名
 * - imGroupId: IM 群组 ID
 * - userInfo: 用户信息（昵称、头像）
 *
 * @interface CommentManagerOptions
 * - mode: 评论模式（轮询/IM）
 * - interval: 轮询间隔
 * - maxCount: 最大保留评论数
 *
 * @interface IMLoginConfig
 * - 兼容字段：SDKAppID/sdkAppId、userID/userId
 * - userSig: 用户签名
 * - userInfo: 用户信息
 *
 * @interface IMUserSignResponse
 * - imUserId: IM 用户 ID
 * - userSig: 用户签名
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
