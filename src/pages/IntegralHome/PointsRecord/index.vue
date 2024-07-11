<template>
    <view class="pointsRecordContainer">
        <view class="tabsBox" >
            <van-tabs :active="active" animated :ellipsis="false" color="#4E96FF" @change="tabsChange" >
                <van-tab title="收入" :name="1" ></van-tab>
                <van-tab title="支出" :name="-1" ></van-tab>
            </van-tabs>
        </view>
        <view class="recordContainer">
            <view class="recordItem" v-for="item in recordData" :key="item.id">
                <view class="recordInfo">
                    <image :src="pointsRecordChakan" mode="scaleToFill"  v-if="active == 0"  />
                    <view class="recordContent">
                        <view class="recordTitle">{{ getRecordName(item.source, item.sourceDetail) }}</view>
                        <view class="recordInfo">
                            <text class="recordChannel" v-if="active == 0" > 渠道：{{ item.channel == 0 ? '商城':'社群' }} </text>
                            <text class="recordTime">{{ item.createTime }}</text>
                        </view>
                    </view>
                </view>
                <view :class=" active==1 ? 'pointsNumAdd' : 'pointsNumSubtract' ">
                   <text>{{active==1 ? '+' : '-'}}</text> {{item.points}}积分
                </view>
            </view>
        </view>
    </view>
</template>

<script setup lang="ts">
import { ref, reactive, toRefs, onMounted, watch } from 'vue'
import { getPointsRecord } from "@/services/api/integralStore"
import { onLoad, onShow , onReachBottom } from '@dcloudio/uni-app';
import pointsRecordChakan from "@/static/images/integralHome/pointsRecord-chakan.png"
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

const getPointsRecordFn = (io) => {
    getPointsRecord({
        "data": {
            "io": io
        },
        "pageVO": page
    }).then(res => {
        console.log(res, 'res');
        recordData.value.push(...res.records)
        total.value = res.total
    }).catch(err => {
        console.log(err, '积分明细错误');

    })
}


onReachBottom(()=>{
    if(recordData.value.length >= total.value ) return
    console.log('触底');
    page.current++;
    getPointsRecordFn(active.value)
})

const getRecordName = (type, detail) => {
    let title = ""
    switch (type) {
        case 0:
            title = "积分到期未使用"
            break;
        case 1:
            title = "积分购物支出" + detail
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
            title = "过期未使用"
            break;
        default:
            break;
    }
    return title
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
            }
        }
    }
}
</style>