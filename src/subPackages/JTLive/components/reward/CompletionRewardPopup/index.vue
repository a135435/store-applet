<!--
 * @module components/reward/CompletionRewardPopup
 * @description 完播奖励弹窗组件（已废弃，合并到 RedPacketPopup）
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 直播间完播奖励弹窗，用于展示积分奖励（已被 RedPacketPopup 组件合并）：
 * - 首次观看礼积分
 * - 今日完播积分
 * - 连续完播积分
 *
 * @features
 * - 多类型展示：首次观看/今日完播/连续完播三种类型
 * - 积分金额：显示到账积分数量
 * - 自动关闭：点击按钮关闭弹窗
 * - 类型文案：根据类型显示不同的提示文案
 * - 动态背景：根据奖励数量切换背景图（V2/V3/V4）
 * - 动态高度：根据奖励项数量调整弹窗高度
 * - 加载状态：奖励同步时显示加载提示
 * - 空状态处理：无奖励时显示提示文案
 *
 * @note
 * 本组件功能已合并到 RedPacketPopup 组件，通过 showCompletionRewardPopup 条件渲染
 * 完播奖励数据通过 pageContext.rewardData 获取，包含：
 * - firstTimeViewingPoint: 首次观看礼积分
 * - completionPoint: 今日完播积分
 * - continuousCompletionPoint: 连续完播积分
 * - continuousCompletionDay: 连续完播天数
 -->
    <view class="overlay-center">
      <view class="count-down-time-popup popup-container">
        <view
          class="reward-container"
          :style="{
            backgroundImage: `url(${popupBg})`,
            height: popupHeight,
          }"
        >
          <template v-if="popupLoading">
            <view class="hb_tit">观看奖励</view>
            <view class="hb_get">
              <view class="hb_get_info reward-empty">奖励同步中...</view>
            </view>
            <view class="konw">
              <view class="knowBtn" @tap.stop="closePopup">继续观看</view>
            </view>
          </template>

          <template v-else-if="!rows.length">
            <view class="hb_tit">观看奖励</view>
            <view class="hb_get">
              <view class="hb_get_info reward-empty">
                {{ popupStatusText || '当前暂无新的积分奖励' }}
              </view>
            </view>
            <view class="konw">
              <view class="knowBtn" @tap.stop="closePopup">继续观看</view>
            </view>
          </template>

          <template v-else-if="rows.length === 1">
            <view class="hb_tit">观看奖励</view>
            <view class="hb_get">
              <view class="hb_get_info">{{ singleRewardNotice }}</view>
              <view class="hb_get_money">
                <text class="money-amount">{{ rows[0].value }}</text>
                <text class="hb_get_money_unit">积分</text>
              </view>
            </view>
            <view class="konw">
              <view class="knowBtn" @tap.stop="closePopup">开心收下</view>
            </view>
          </template>

          <template v-else>
            <view class="hb_tit">积分奖励</view>
            <view class="hb_get reward-detail-get" :style="{ height: detailBodyHeight }">
              <view class="hb_get_info">恭喜您获得积分奖励</view>
              <view class="hb-detail-container1" :style="{ marginTop: rows.length >= 3 ? '10px' : '5px' }">
                <view
                  v-for="item in rows"
                  :key="item.label"
                  class="hb-detail-wrapper"
                  :style="{ marginTop: item.first ? '0' : '11px' }"
                >
                  <view class="hb-detail-money">
                    <text class="hb-detial-money-number">{{ item.value }}</text>
                    <text class="hb-detail-money-point">积分</text>
                  </view>
                  <view class="hb-detail-money-point-desc">
                    <text class="hb-detail-money-point-desc-text">{{ item.label }}</text>
                    <text class="hb-detail-money-desc-text">{{ item.description }}</text>
                  </view>
                </view>
              </view>
            </view>
            <view class="konw">
              <view class="knowBtn" @tap.stop="closePopup">开心收下</view>
            </view>
          </template>
        </view>

        <view class="clearable1-icon">
          <image class="clearable1-icon-img" :src="ClearableIcon1Src" mode="aspectFit" @tap="closePopup" />
        </view>
      </view>
    </view>
  </van-overlay>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useLiveRoomPageContext } from '@/subPackages/JTLive/pages/index/hooks/useLiveRoomPageContext'
import ClearableIcon1Src from '@/static/images/opt/clearable1.png'
import LiveBgHbV2 from '@/static/images/opt/liveBgHb_V2.png'
import LiveBgHbV3 from '@/static/images/opt/liveBgHb_V3.png'
import LiveBgHbV4 from '@/static/images/opt/liveBgHb_V4.png'

const pageContext = useLiveRoomPageContext()
const popupShow = computed(() => pageContext.showRewardPopup.value)
const popupLoading = computed(() => pageContext.isRewardLoading.value)
const popupStatusText = computed(() => pageContext.rewardStatusText.value)
const popupRewardData = computed(() => pageContext.rewardData.value)

function closePopup() {
  pageContext.handleRewardPopupVisibleChange(false)
}

const rows = computed(() => {
  const result: Array<{
    label: string
    value: number
    description: string
    first: boolean
  }> = []

  if (Number(popupRewardData.value.firstTimeViewingPoint || 0) > 0) {
    result.push({
      label: '首次观看礼',
      value: Number(popupRewardData.value.firstTimeViewingPoint || 0),
      description: '积分可前往个人中心/商城进行查看',
      first: result.length === 0,
    })
  }

  if (Number(popupRewardData.value.completionPoint || 0) > 0) {
    result.push({
      label: '今日完播',
      value: Number(popupRewardData.value.completionPoint || 0),
      description: '积分可前往个人中心/商城进行查看',
      first: result.length === 0,
    })
  }

  if (Number(popupRewardData.value.continuousCompletionPoint || 0) > 0) {
    result.push({
      label: `连续完播${Number(popupRewardData.value.continuousCompletionDay || 0)}天`,
      value: Number(popupRewardData.value.continuousCompletionPoint || 0),
      description: '积分可前往个人中心/商城进行查看',
      first: result.length === 0,
    })
  }

  return result.map((item, index) => ({
    ...item,
    first: index === 0,
  }))
})

const singleRewardNotice = computed(() => {
  const [firstRow] = rows.value
  if (!firstRow) {
    return '恭喜您获得积分奖励'
  }

  if (firstRow.label === '首次观看礼') {
    return '恭喜您获得首次观看礼积分'
  }

  if (firstRow.label.startsWith('连续完播')) {
    return `恭喜您获得${firstRow.label}积分`
  }

  return '恭喜您获得积分奖励'
})

const popupBg = computed(() => {
  if (popupLoading.value || rows.value.length <= 1) {
    return LiveBgHbV2
  }

  if (rows.value.length === 2) {
    return LiveBgHbV3
  }

  return LiveBgHbV4
})

const popupHeight = computed(() => {
  if (rows.value.length >= 3) {
    return '365px'
  }

  return '294px'
})

const detailBodyHeight = computed(() => {
  return rows.value.length >= 3 ? '240px' : '220px'
})
</script>

<style scoped lang="less">
.popup-container {
  padding: 0;
  background: transparent;
  overflow: initial;
}

.overlay-center {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
}

.count-down-time-popup {
  background: none;
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  align-items: center;
  position: relative;
}

.reward-container {
  width: 235px;
  display: flex;
  flex-direction: column;
  align-items: center;
  background-repeat: no-repeat;
  background-size: 100% 100%;
  box-sizing: border-box;
  position: relative;
}

.hb_tit {
  position: absolute;
  top: 0;
  height: 25px;
  color: #C97017;
  font-size: 14px;
  font-weight: 500;
  line-height: 25px;
  text-align: center;
}

.hb_get {
  width: 100%;
  height: 160px;
  margin-top: 35px;
  padding: 0 30px;
  display: flex;
  flex-direction: column;
  align-items: center;
  box-sizing: border-box;
}

.reward-detail-get {
  justify-content: flex-start;
}

.hb_get_info {
  width: 100%;
  color: #6F333E;
  font-size: 16px;
  font-weight: 500;
  line-height: 20px;
  letter-spacing: 1px;
  text-align: center;
}

.reward-empty {
  height: 122px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.hb_get_money {
  width: 100%;
  display: flex;
  align-items: baseline;
  justify-content: center;
  color: #FF4444;
  font-weight: 500;
}

.money-amount {
  max-width: 200px;
  font-size: 64px;
  line-height: 60px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hb_get_money_unit {
  margin-left: 2px;
  color: #FE2B54;
  font-size: 32px;
  text-align: center;
}

.hb-detail-container1 {
  width: 190px;
  color: #FE2B54;
}

.hb-detail-wrapper {
  min-height: 48px;
  display: flex;
  align-items: center;
}

.hb-detail-money {
  width: 63px;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.hb-detial-money-number {
  max-width: 48px;
  color: #FE2B54;
  font-size: 28px;
  font-weight: bold;
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hb-detail-money-point {
  width: 10px;
  height: 24px;
  margin-left: 5px;
  color: #FE2B54;
  font-size: 11px;
  font-weight: 500;
  line-height: 13px;
  text-align: center;
}

.hb-detail-money-point-desc {
  flex: 1;
  height: 100%;
  padding: 0 10px;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.hb-detail-money-point-desc-text {
  min-height: 12px;
  color: #8D1E33;
  font-size: 12px;
  font-weight: 500;
  line-height: 12px;
  text-align: left;
}

.hb-detail-money-desc-text {
  font-size: 11px;
  font-weight: 500;
  line-height: 14px;
  text-align: left;
}

.konw {
  width: 100%;
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.knowBtn {
  width: 80%;
  height: 48px;
  padding: 0 30px;
  border-radius: 38px;
  box-sizing: border-box;
  background: linear-gradient(90deg, #FFE2CD 0%, #FFFAF5 100%);
  color: #EB1937;
  font-size: 16px;
  font-weight: 600;
  line-height: 48px;
  text-align: center;
}

.clearable1-icon {
  position: absolute;
  right: 50%;
  bottom: -70px;
  transform: translateX(50%);
}

.clearable1-icon-img {
  width: 34px;
  height: 34px;
}
</style>
