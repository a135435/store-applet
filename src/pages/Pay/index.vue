<template>
    <view class="cashierDesk" >
        <view class="hearder" >
            <view class="hearderNum" >
                <text class="totalMoneyIcon">￥</text> <text class="moneyNumber">34.60</text>
            </view>
            <view class="hearderText" >需付款</view>
            <!-- 支付方式是支付定金时 -->
            <view class="viewDetails" @click="payDetailShow = true" >【查看详情】</view>
        </view>

        <view class="payStyle">
            <view class="payStyleTitle" >支付方式</view>
            <view class="payStyleContent" >
                <van-cell-group :border="false" >
                    <van-cell title="在线支付" :icon="OnlinePay" clickable @click="payTypeChange(PayTypeEnum.OnlinePay)" >
                        <van-radio use-icon-slot :value="payType"  #right-icon >
                            <view :class="PayTypeEnum.OnlinePay == payType ? 'radioIconCheck' : 'radioIcon'" slot="icon"></view>
                        </van-radio>
                    </van-cell>
                    <van-cell title="物流代收" :icon="LogisticsPay" use-label-slot clickable @click="payTypeChange(PayTypeEnum.LogisticsPay)" >
                        <van-radio use-icon-slot :value="payType"  #right-icon >
                            <view :class="PayTypeEnum.LogisticsPay == payType ? 'radioIconCheck' : 'radioIcon'" slot="icon"></view>
                        </van-radio>
                        <template #label>
                            <view class="label" >将由物流公司代收款项￥34.60</view>
                        </template>
                    </van-cell>
                    <van-cell title="支付定金" :icon="EarnestPay" use-label-slot clickable @click="payTypeChange(PayTypeEnum.EarnestPay)" >
                        <van-radio use-icon-slot :value="payType"  #right-icon >
                            <view :class="PayTypeEnum.EarnestPay == payType ? 'radioIconCheck' : 'radioIcon'" slot="icon"></view>
                        </van-radio>
                        <template #label>
                            <view class="label" >可先支付￥10.00,余款￥24.6 将由物流公司代收</view>
                        </template>
                    </van-cell>
                </van-cell-group>
            </view>
        </view>

        <!-- 提示弹窗 -->
        <van-popup :show="hintShow" round closeable close-icon="close" position="bottom" @close="hintShow = false">
            <view class="hintPopup" >
                <view class="popupTitle" >提示</view>
                <view class="hintText" >
                    线上付款金额￥0,余款￥34.6将由物流公司送货上门时收取。
                </view>
                <view class="button" >
                    <van-button type="primary" @click="confirmPay"  round block>我知道了</van-button>
                </view>
            </view>
        </van-popup>

        <!-- 付款详情弹窗 -->
        <van-popup :show="payDetailShow" round closeable close-icon="close" position="bottom" @close="payDetailShow = false">
            <view class="payDetailPopup" >
                <view class="popupTitle" >付款详情</view>
                <view class="payDetailBox" >
                    <view class="goodsDetail" >
                        <view class="goodsDetailItem" v-for="item in 2" >
                            <view class="GoodsTitle" >商品1:黄医生体质调理疗法套餐</view>
                            <view class="GoodsInfo" >
                                <view class="GoodsInfoTitle" >预付定金</view>
                                <view class="GoodsInfoTitleMoney" >￥1.00</view>
                            </view>
                        </view>
                    </view>
                    <view class="freight" >
                        <view class="freightTitle" >运费</view>
                        <view class="freightMoney" >￥6.00</view>
                    </view>
                </view>

                <view class="button" >
                    <van-button type="primary" @click="confirmPay"  round block>我知道了</van-button>
                </view>
            </view>
        </van-popup>

        <view class="footer">
            <van-button type="primary" @click="confirmPay"  round block>确认</van-button>
        </view>
    </view>
</template>
<script lang="ts" setup >
import { ref } from 'vue'
import { PayTypeEnum } from './type'
import EarnestPay from '@/static/images/pay/EarnestPay.png'
import OnlinePay from '@/static/images/pay/OnlinePay.png'
import LogisticsPay from '@/static/images/pay/LogisticsPay.png'

const payType = ref<PayTypeEnum>(PayTypeEnum.OnlinePay);

// 支付方式切换
const payTypeChange = (type:PayTypeEnum)=>{
    payType.value = type
}

// 确认支付
const confirmPay = ()=>{

}

const payDetailShow = ref(true)

const hintShow = ref(false)

</script>

<style lang="scss" scoped >
    .cashierDesk{
        width: 100%;
        height: 100%;
        background-color: #FFFFFF;
        padding: 24rpx;
        box-sizing: border-box;
        .hearder{
            text-align: center;
            padding: 32rpx;
            box-sizing: border-box;
            .hearderNum{
                .totalMoneyIcon{
                    font-size: 28rpx;
                }
                .moneyNumber{
                    font-size: 88rpx;
                }
            }
            .hearderText{
                color: #666666;
                font-size: 28rpx;
                margin: 16rpx 0rpx;
            }
            .viewDetails{
                color: var(--primary-color);
                font-size: 28rpx;
            }
        }
        .payStyle{
            .payStyleTitle{
                font-size: 32rpx;
                padding: 20rpx 20rpx 0rpx 25rpx;
                margin-bottom: 36rpx;
            }
            :deep(.payStyleContent){
                .van-cell__title{
                    margin-left: 24rpx;
                    font-size: 28rpx;
                    color: #333333;
                }
                .van-cell__label{
                    font-size: 20rpx;
                }
                .van-icon--image{
                    width: 40rpx;
                    height: 40rpx;
                
                }
            }
        }
        .popupTitle{
            font-size: 32rpx;
            height: 80rpx;
            line-height: 80rpx;
            text-align: center;
            font-weight: 600;
        }
        .button{
            position: fixed;
            bottom: 0rpx;
            left: 0rpx;
            width: 100%;
            padding: 20rpx;
            box-sizing: border-box
        }
        // 提示弹窗
        .hintPopup{
            height: 432rpx;
            padding: 20rpx;
            box-sizing: border-box;
            .hintText{
                font-size: 32rpx;
                line-height: 56rpx;
                padding: 64rpx;
                height: calc(100% - 80rpx - 112rpx - 96rpx );
            }
        }
        .payDetailPopup{
            min-height:656rpx ;
            padding: 20rpx;
            padding-bottom: 80rpx;
            box-sizing: border-box;
            .payDetailBox{
                .goodsDetail{
                    .goodsDetailItem{
                        padding: 32rpx 0rpx;
                        border-bottom: 1rpx solid #EEEEEE ;
                        .GoodsTitle{
                            font-size: 28rpx;
                            font-weight: 500;
                            margin-bottom: 32rpx;
                        }
                        .GoodsInfo{
                            display: flex;
                            justify-content: space-between;
                            .GoodsInfoTitle{
                                font-size: 28rpx;
                                color: #666666;
                            font-weight: 400;

                            }
                            .GoodsInfoTitleMoney{
                            font-weight: 500;

                                font-size: 28rpx;
                                color: #666666;
                            }
                        }
                    }
                
                }
            }
            .freight{
                display: flex;
                justify-content: space-between;
                padding: 32rpx 0rpx;
                .freightTitle{
                    font-size: 28rpx;
                }
                .freightMoney{
                    font-size: 28rpx;
                    color: #666666;
                }
            }
        }
        .footer{
        position: fixed;
        bottom: 0rpx;
        left: 0rpx;
        width: 100%;
        padding: 20rpx;
        box-sizing: border-box;
    }
    }

    

    // 单选按钮
    .radioIconCheck {
        width: 24rpx;
        height: 24rpx;
        border-radius: 50%;
        background-color: #ffffff !important;
        /* 边框颜色 */
        border: 1px solid var(--primary-color);
        text-align: center;
        position: relative;
        &::before {
            /* 将对号去掉 */
            content: '';
            display: inline-block;
            /*实心圆圈的大小*/
            width: 15rpx;
            height: 15rpx;
            /*将圆角设置成50%才是一个圆*/
            border-radius: 50%;
            /*圆圈颜色*/
            background-color: var(--primary-color);
            // 水平垂直居中
            position: absolute;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            
        }
    }
    .radioIcon {
        width: 24rpx;
        height: 24rpx;
        border-radius: 50%;
        background-color: #ffffff !important;
        /* 边框颜色 */
        border: 1px solid #8d8d8d;
    }
</style>