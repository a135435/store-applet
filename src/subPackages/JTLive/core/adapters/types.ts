/**
 * @module core/adapters/types
 * @description 适配器类型定义 - 依赖注入容器的核心类型
 * @author LiveCore Team
 * @date 2026-04-02
 * @version 0.1.0
 *
 * @description
 * 定义所有适配器的接口和元数据类型，用于依赖注入容器。
 * 支持 HTTP、IM、UserStore 三种核心适配器类型，提供统一的接口规范。
 *
 * @features
 * - 适配器标识：AdapterType/AdapterKey 支持类型标识和扩展
 * - 元数据管理：AdapterMetadata 记录实例信息、初始化状态、依赖关系
 * - 配置管理：AdapterRegistrationConfig 支持工厂函数、单例、延迟初始化
 * - HTTP接口：IHttpAdapter/IHTTPRequestConfig/IHTTPResponse 统一HTTP请求规范
 * - IM接口：IIMAdapter/IIMLoginConfig/IIMState 统一即时通讯规范
 * - UserStore接口：IUserStoreAdapter/IUserInfo 统一用户存储规范
 * - 验证规则：AdapterValidationRules 定义必需方法/属性检查
 *
 * @interface IHttpAdapter
 * - request: 通用请求方法
 * - get/post/put/delete: HTTP方法
 * - setConfig: 设置配置
 * - upload/download: 文件上传下载
 *
 * @interface IIMAdapter
 * - login/logout: 登录登出
 * - enterRoom/exitRoom: 进入/退出房间
 * - sendTextMessage/sendCustomMessage: 发送消息
 * - onMessage/offMessage: 消息监听
 * - state: 连接状态
 *
 * @interface IUserStoreAdapter
 * - getUser/updateUser/clearUser: 用户信息管理
 * - getToken/setToken/clearToken: Token管理
 * - isLoggedIn: 登录状态检查
 */

// ============================================
// 适配器标识符
// ============================================

/**
 * 适配器类型标识符
 */
export type AdapterType = 'http' | 'im' | 'userStore'

/**
 * 适配器键（支持未来扩展）
 */
export type AdapterKey = AdapterType | string

// ============================================
// 适配器元数据
// ============================================

/**
 * 适配器元数据
 */
export interface AdapterMetadata<T = unknown> {
  /** 适配器类型 */
  type: AdapterType
  /** 适配器实例 */
  instance: T
  /** 是否单例 */
  singleton: boolean
  /** 是否已初始化 */
  initialized: boolean
  /** 依赖的其他适配器 */
  dependencies: AdapterType[]
  /** 创建时间戳 */
  createdAt: number
  /** 初始化时间戳 */
  initializedAt?: number
  /** 适配器名称(用于调试) */
  name?: string
}

// ============================================
// 适配器配置
// ============================================

/**
 * 适配器注册配置
 */
export interface AdapterRegistrationConfig<T = unknown> {
  /** 适配器实例或工厂函数 */
  adapter: T | (() => T)
  /** 是否单例(默认 true) */
  singleton?: boolean
  /** 依赖的其他适配器 */
  dependencies?: AdapterType[]
  /** 适配器名称(调试用) */
  name?: string
  /** 自定义初始化函数 */
  initializer?: (instance: T) => Promise<void> | void
  /** 自定义销毁函数 */
  destroyer?: (instance: T) => Promise<void> | void
  /** 是否延迟初始化(默认 false) */
  lazy?: boolean
  /** 优先级(数字越小优先级越高,默认 0) */
  priority?: number
}

// ============================================
// HTTP 适配器接口
// ============================================

/**
 * HTTP 请求配置
 */
export interface IHTTPRequestConfig {
  url: string
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  data?: any
  params?: Record<string, any>
  headers?: Record<string, string>
  baseURL?: string
  timeout?: number
  withToken?: boolean
  loading?: boolean
  loadingText?: string
}

/**
 * HTTP 响应
 */
export interface IHTTPResponse<T = any> {
  data: T
  statusCode: number
  header: Record<string, string>
  errMsg?: string
}

/**
 * HTTP 适配器接口
 */
export interface IHttpAdapter {
  /**
   * 通用请求方法
   */
  request: <T = any>(config: IHTTPRequestConfig) => Promise<IHTTPResponse<T>>

  /**
   * GET 请求
   */
  get: <T = any>(url: string, params?: Record<string, any>) => Promise<T>

  /**
   * POST 请求
   */
  post: <T = any>(url: string, data?: any) => Promise<T>

  /**
   * PUT 请求
   */
  put: <T = any>(url: string, data?: any) => Promise<T>

  /**
   * DELETE 请求
   */
  delete: <T = any>(url: string, params?: Record<string, any>) => Promise<T>

  /**
   * 设置配置
   */
  setConfig?: (config: { baseURL?: string, tokenName?: string }) => void

  /**
   * 上传文件
   */
  upload?: (url: string, filePath: string) => Promise<any>

  /**
   * 下载文件
   */
  download?: (url: string) => Promise<any>
}

// ============================================
// IM 适配器接口
// ============================================

/**
 * IM 登录配置
 */
export interface IIMLoginConfig {
  userId: string
  userSig: string
  /** SDK AppID */
  sdkAppId?: number
  /** 群组 ID */
  groupId?: string
  /** 扩展字段 */
  extras?: Record<string, unknown>
}

/**
 * IM 连接状态
 */
export interface IIMState {
  connected: boolean
  connecting: boolean
  currentRoomId?: string
}

/**
 * IM 适配器接口
 */
export interface IIMAdapter {
  /**
   * 连接状态
   */
  state?: IIMState

  /**
   * 初始化 (可选)
   */
  init?: (config?: any) => Promise<void>

  /**
   * 登录
   */
  login: (config: IIMLoginConfig) => Promise<void>

  /**
   * 登出
   */
  logout: () => Promise<void>

  /**
   * 进入房间
   * @returns joinedStatus - 加群状态: 'JoinedSuccess' | 'AlreadyInGroup'
   */
  enterRoom: (roomId: string) => Promise<{ joinedStatus?: string }>

  /**
   * 退出房间
   */
  exitRoom: () => Promise<void>

  /**
   * 发送文本消息
   */
  sendTextMessage: (text: string) => Promise<void>

  /**
   * 发送自定义消息
   */
  sendCustomMessage?: (message: any) => Promise<void>

  /**
   * 更新个人资料
   */
  updateMyProfile?: (profile: { nick?: string, avatar?: string, customData?: Record<string, unknown> }) => Promise<void>

  /**
   * 监听消息
   */
  onMessage: (callback: (message: any) => void) => void

  /**
   * 取消监听消息
   */
  offMessage: (callback: (message: any) => void) => void

  /**
   * 心跳 (可选)
   */
  heartbeat?: () => void

  /**
   * 销毁 (可选)
   */
  destroy?: () => Promise<void>

  /**
   * 监听事件 (可选)
   */
  on?: (event: string | any, callback: (...args: any[]) => void) => void

  /**
   * 取消监听事件 (可选)
   */
  off?: (event: string | any, callback?: (...args: any[]) => void) => void

  /**
   * 原始 SDK 实例 (可选)
   */
  imsdk?: unknown
}

// ============================================
// UserStore 适配器接口
// ============================================

/**
 * 用户信息
 */
export interface IUserInfo {
  id: string
  name?: string
  nickname?: string
  avatar?: string
  avatarImg?: string
  type?: number
  [key: string]: any
}

/**
 * UserStore 适配器接口
 */
export interface IUserStoreAdapter {
  /**
   * 获取当前用户信息
   */
  getUser: () => IUserInfo | null

  /**
   * 更新用户信息
   */
  updateUser: (user: Partial<IUserInfo>) => void

  /**
   * 清空用户信息
   */
  clearUser: () => void

  /**
   * 获取 Token
   */
  getToken: () => string | null

  /**
   * 设置 Token
   */
  setToken: (token: string) => void

  /**
   * 清空 Token
   */
  clearToken: () => void

  /**
   * 检查是否已登录
   */
  isLoggedIn: () => boolean
}

// ============================================
// 验证规则
// ============================================

/**
 * 适配器验证规则
 */
export interface AdapterValidationRule {
  /** 必需的方法列表 */
  requiredMethods: string[]
  /** 可选的方法列表 */
  optionalMethods?: string[]
  /** 必需的属性列表 */
  requiredProperties?: string[]
  /** 自定义验证函数 */
  customValidator?: (instance: any) => boolean | string
}

/**
 * 所有适配器的验证规则映射
 */
export const AdapterValidationRules: Record<AdapterType, AdapterValidationRule> = {
  http: {
    requiredMethods: ['request', 'get', 'post'],
    optionalMethods: ['put', 'delete', 'setConfig', 'upload', 'download'],
  },
  im: {
    requiredMethods: ['login', 'logout', 'enterRoom', 'exitRoom', 'sendTextMessage'],
    optionalMethods: ['init', 'destroy', 'onMessage', 'offMessage', 'heartbeat'],
    requiredProperties: ['state'],
  },
  userStore: {
    requiredMethods: ['getUser', 'updateUser', 'clearUser', 'getToken', 'setToken'],
    optionalMethods: ['clearToken', 'isLoggedIn'],
  },
}
