/*
 * @Date: 2026-06-03 17:38:07
 * @Author: yuancheng
 * @LastEditors: yuancheng
 * @LastEditTime: 2026-06-03 17:39:46
 */
/**
 * 直播线路接口
 *
 * @description
 * 获取直播课程的多线路（多拉流）播放地址。
 * 入参 courseTplId 来自 answerDetail 接口响应，为 null 时不调用。
 */

import { JRequest } from '@/services'
import { sPlatformUrl } from '@/utils/S/urlUtils'

/** 后端多拉流地址结果 */
export interface MultPullUrlResult {
  /** 是否默认线路：1=默认 */
  isDefault?: number
  /** 线路名称 */
  name?: string
  /** 拉流地址 */
  pullUrl?: string
}

/** 前端消费的线路模型 */
export interface StreamLine {
  /** 线路标识（pullUrl 作为唯一标识） */
  lineId: string
  /** 线路展示名称 */
  label: string
  /** 播放地址 */
  url: string
  /** 是否默认线路 */
  isDefault?: boolean
}

/**
 * 获取直播课程的多拉流线路列表。
 *
 * @param courseTplId 课程模板 ID（来自 answerDetail 响应）
 * @returns 线路列表，空数组表示无多线路数据
 */
export async function fetchStreamLines(courseTplId: string): Promise<StreamLine[]> {
  if (!courseTplId) return []

  const resp = await JRequest.post<MultPullUrlResult[]>({
    url: sPlatformUrl(`/applet/live/multPullUrl?courseTplId=${courseTplId}`),
  })

  const list = Array.isArray(resp) ? resp : []
  if (list.length === 0) return []

  return list
    .filter(item => item.pullUrl)
    .map(item => ({
      lineId: item.pullUrl!,
      label: item.name || '线路',
      url: item.pullUrl!,
      isDefault: item.isDefault === 1,
    }))
}
