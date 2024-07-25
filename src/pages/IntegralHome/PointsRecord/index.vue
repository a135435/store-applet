<template>
    <view class="pointsRecordContainer">
        <view class="tabsBox" >
            <van-tabs :active="active" animated :ellipsis="false" color="#4E96FF" @change="tabsChange" >
                <van-tab title="收入" :name="1" ></van-tab>
                <van-tab title="支出" :name="-1" ></van-tab>
            </van-tabs>
        </view>
        <view class="recordContainer" v-if="recordData.length>0" >
            <view class="recordItem" v-for="item in recordData" :key="item.id">
                <view class="recordInfo">
                    <image :src="getRecordImg(item.source)" mode="scaleToFill"  v-if="active == 1"  />
                    <view class="recordContent">
                        <view class="recordTitle">{{ getRecordName(item.source, item.sourceDetail) }}</view>
                        <view class="recordInfo">
                            <text class="recordChannel" v-if="active == 1" > 渠道：{{ item.channel == 0 ? '商城':'社群' }} </text>
                            <text class="recordTime">{{ item.createTime }}</text>
                        </view>
                    </view>
                </view>
                <view :class=" active==1 ? 'pointsNumAdd' : 'pointsNumSubtract' ">
                   <text>{{active==1 ? '+' : '-'}}</text> {{item.points}}积分
                </view>
            </view>
        </view>
        <view v-else class="empty" >
            <image :src="intergralEmpty" mode="scaleToFill" />
            <view class="desc">积分明细为空</view>
        </view>
        <LoadLoading :show='loading' />
    </view>
</template>

<script setup lang="ts">
import { ref, reactive, toRefs, onMounted, watch } from 'vue'
import { getPointsRecord } from "@/services/api/integralStore"
import { onLoad, onShow , onReachBottom } from '@dcloudio/uni-app';
import pointsRecordChakan from "@/static/images/integralHome/pointsRecord-chakan.png"
import pointsRecordLaifang from "@/static/images/integralHome/pointsRecord-laifang.png"
import pointsRecordNotPay from "@/static/images/integralHome/pointsRecord-notPay.png"
import pointsRecordQiandao from "@/static/images/integralHome/pointsRecord-qiandao.png"
import pointsRecordSocial from "@/static/images/integralHome/pointsRecord-social.png"
import pointsRecordShop from "@/static/images/integralHome/pointsRecord-shop.png"
import LoadLoading from "@/components/LoadLoading/index.vue"
import intergralEmpty from "@/static/images/integralHome/intergralEmpty.png"

const active = ref(1);
onShow(() => {
    page.current = 1
    getPointsRecordFn(1)
})

const recordData = ref([])

const tabsChange =(e)=>{
    active.value = e.detail.name;
    recordData.value = [];
    page.current = 1
    getPointsRecordFn(e.detail.name)
}

const page = reactive({
    current: 1,
    size: 20
})
const total = ref(0)
const loading = ref<boolean>(false)

const getPointsRecordFn = (io) => {
    loading.value = true
    getPointsRecord({
        "data": {
            "io": io
        },
        "pageVO": page
    }).then(res => {
        recordData.value.push(...res.records)
        total.value = res.total
    }).catch(err => {
        const text = err || '获取积分明细错误';
        
        uni.showToast({
            title: text,
            icon: 'none',
            mask: true
        })

    }).finally(()=>{
        loading.value = false
    })
}


onReachBottom(()=>{
    if(recordData.value.length >= total.value ) return
    console.log('触底');
    page.current++;
    getPointsRecordFn(active.value)
})

const getRecordName = (type, detail) => {
    let title = "购物返还奖励"
    switch (type) {
        case 0:
            title = "积分到期未使用"
            break;
        case 1:
            title = "积分购物支出:" + detail
            break;
        case 2:
            title = "购物返还奖励"
            break;
        case 3:
            title = "签到奖励"
            break;
        case 4:
            title = "每日来访奖励"
            break;
        case 5:
            title = "查看商品奖励"
            break;
        case 6:
            title = detail
            break;
        default:
            break;
    }
    return title
}

const getRecordImg = (type)=>{
    let img = pointsRecordShop;
    switch (type) {
        case 0:
            img = null
            break;
        case 1:
            img = null 
            break;
        case 2:
            img = pointsRecordShop
            break;
        case 3:
            img = pointsRecordQiandao
            break;
        case 4:
            img = pointsRecordLaifang
            break;
        case 5:
            img = pointsRecordChakan
            break;
        case 6:
            img = pointsRecordSocial
            break;
        default:
            break;
    }
    return img
}
</script>
<style scoped lang="scss">
.pointsRecordContainer {
    padding: 0rpx 24rpx;
    padding-top: 70rpx;
    .tabsBox{
        width: 100%;
        position: fixed;
        top: 0rpx,
        
    }
    .recordContainer {
        .recordItem {
            padding: 36rpx 0rpx;
            border-bottom: 2rpx solid #EEEEEE;
            display: flex;
            justify-content: space-between;
            align-items: center;

            .recordInfo {
                display: flex;

                image {
                    width: 76rpx;
                    height: 76rpx;
                }

                .recordContent {
                    display: flex;
                    flex-direction: column;
                    justify-content: space-between;

                    .recordTitle {
                        font-size: 28rpx;
                        color: #333333;
                        display: -webkit-box;
                        -webkit-line-clamp: 2;
                        -webkit-box-orient: vertical;
                        overflow: hidden;
                    }

                    .recordInfo {
                        color: #999999;
                        font-size: 24rpx;

                        .recordChannel {
                            padding-right: 16rpx;
                            border-right: 2rpx solid rgba(0, 0, 0, 0.05);
                            margin-right: 16rpx;
                        }

                        
                    }
                }
            }

            .pointsNumAdd {
                font-size: 28rpx;
                color: #4BE092;
            }
            .pointsNumSubtract{
                font-size: 28rpx;
                color: #FF6864;
                word-break: keep-all;
                display: flex;
            }
        }
    }
}
.empty {
    padding-top: 48rpx;
    box-sizing: border-box;
    text-align: center;

    image {
        width: 520rpx;
        height: 520rpx;
    }

    .desc {
        font-weight: 400;
        color: #666666;
        font-size: 28rpx;
    }
}
</style>