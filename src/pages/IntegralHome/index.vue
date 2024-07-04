<template>
  <view class="home cancel-scrollbar"  > 
    <image
        class="homeBg"
        :src="integralHomeBG"
        mode="scaleToFill"
    />
    <view class="integralHomeHeader" :style="[customStyle,{ height: `${rectInfo.rectbtnHeight}px` },]" >积分商城 </view>

    <view class="search-box px-24">
        <view class="search-input" @click="jumpToUrl('Search')">
            <image class="customer-icon" :src="searchIcon" mode="aspectFit"></image>
            <view class="input-warp">请输入商品名称等关键字</view>
        </view>
    </view>

    <view class="integralBalance" >
        <view class="balance" >
            <view class="balanceTitle" >积分余额</view>
            <view class="balanceNum" >20</view>
            <view class="balanceChannel" >
                当前渠道：商城<image class="customer-icon" :src="switchover" mode="aspectFit"></image>
            </view>
        </view>
        <view class="rectangle" >
            <view class="rectangleItem" >积分规则</view>
            <view class="rectangleItem">积分明细</view>
            <view class="rectangleItem">兑换记录</view>
        </view>
    </view>

    <view class="pastHint" >
        <image class="customer-icon" :src="tip" mode="aspectFit"></image>
        <view>您还有2500积分将在6月1日00:01过期，请尽快使用！ </view>
    </view>
    <view class="mainContainer" >
        <view class="levelTitle" >会员等级</view>
        <view class="levelSwiperContainer" > 
            <swiper
            :current="currentRef"
            class="level-swiper"
            previous-margin="48rpx"
            next-margin="48rpx"
            @change="levelSwiperData"
            >
            <swiper-item class="level-swiper-item" :class="{ 'is-active': currentRef == 0 }">
                <view class="level-view"  @click.stop>
                    <image class="level-view-Bg" :src="vipLevelBG1" mode="scaleToFill"/>
                    <view class="level-view-title colorBronze" >已达成</view>
                    <view class="level-propgress" >
                        <view class="propgress-title colorBronze" >您已达成此等级。</view>
                        <van-progress :percentage="50" stroke-width="8" :show-pivot="false" color="linear-gradient( 90deg, #72D5EC 0%, #89ECF2 100%)" />
                    </view>
                </view>
            </swiper-item>
            <swiper-item class="level-swiper-item" :class="{ 'is-active': currentRef == 1 }">
                <view class="level-view" @click.stop>
                    <image class="level-view-Bg" :src="vipLevelBG2" mode="scaleToFill"/>
                    <view class="level-view-title colorSilver" >当前等级</view>
                    <view class="level-propgress" >
                        <view class="propgress-title colorSilver" >您已达成此等级。</view>
                        <van-progress :percentage="50" stroke-width="8" :show-pivot="false" color="linear-gradient( 90deg, #93A5E2 0%, #89BEEA 68%)" />
                    </view>
                </view>
            </swiper-item>
            <swiper-item class="level-swiper-item" :class="{ 'is-active': currentRef == 2 }">
                <view class="level-view" @click.stop>
                    <image class="level-view-Bg" :src="vipLevelBG3" mode="scaleToFill"/>
                    <view class="level-view-title colorGold" >当前等级</view>
                    <view class="level-propgress" >
                        <view class="propgress-title colorGold" >需达成上一等级解锁。</view>
                        <van-progress :percentage="50" stroke-width="8" :show-pivot="false" color="linear-gradient( 90deg, #FFE285 0%, #FFAF7E 100%)" />
                    </view>
                </view>
            </swiper-item>

            </swiper>
        </view>
        <view class="mainContainerContent px-24" >
            <!-- 分类 -->
            <BannerContainer custom-style="margin: 16rpx 0rpx;" :is-show-title="false" >
                <view class="classifyContainer" >
                    <view class="classifyItem" v-for="(item,index) in classify" :key="index" >
                        <view class="item-icon">
                            <image :src="item.icon" mode="scaleToFill" />
                        </view>
                        <view class="item-info">{{ item.title }}</view>
                    </view>
                </view>
            </BannerContainer>
            <!-- 轮播 -->
            <view v-if="swiperData.length > 0" >
                <slideshow :swiperData="swiperData" ></slideshow>
            </view>
            <!-- 赚积分 -->
            <BannerContainer custom-style="margin-top: 16rpx" :isShowLine="false" title="签到赚积分" >
                <view class="signInContainer" >
                    <view class="signInFlex" >
                        <view v-for="(item,index) in signInData" class="signInItem" :key="index" >
                            <view class="iconBox" >
                                <image
                                    :src="item.isSigned === true ? achieveIcon : coinIcon"
                                    mode="scaleToFill"
                                />
                                <view class="signInNum" >+{{item.num}}</view>
                            </view>
                            <view class="signInText" >{{ item.text }} </view>
                        </view>
                    </view>
                    <view class="signInBtn" >
                        <van-button type="warning" round block >立即签到</van-button>
                    </view>
                </view>
            </BannerContainer>
            <!-- 任务中心 -->
            <BannerContainer custom-style="margin-top: 16rpx" :isShowLine="false" title="任务中心" >
                <view class="taskContainer" >
                    <view class="taskList" >
                        <view class="taskItem" >
                            <view class="taskInfo" >
                                <image
                                    :src="everyday"
                                    mode="scaleToFill"
                                />
                                <view class="taskSynopsis" >
                                    <view class="taskTitle" >每日来访</view>
                                    <view class="taskWay" >登录小程序<text class="colorRed" >+10</text>积分</view>
                                </view>
                            </view>
                            <van-button type="warning" round small disabled >已完成</van-button>
                        </view>
                        <view class="taskItem" >
                            <view class="taskInfo" >
                                <image
                                    :src="lookGoods"
                                    mode="scaleToFill"
                                />
                                <view class="taskSynopsis" >
                                    <view class="taskTitle" >每日来访</view>
                                    <view class="taskWay" >登录小程序<text class="colorRed" >+10</text>积分</view>
                                </view>
                            </view>
                            <van-button type="warning" round small  >已完成</van-button>
                        </view>
                    </view>
                    <view class="moreTask" >更多任务敬请期待</view>
                </view>
            </BannerContainer>
            <!-- 我能兑 -->
            <BannerContainer custom-style="margin-top: 16rpx" :isShowLine="false" title="我能兑" >
                <goods-card :goodsData="[1,2]" class="goodsCard" ></goods-card>
            </BannerContainer>
        </view>
    </view>
    
</view>
</template>

<script setup lang="ts">
import { ref } from "vue"
import { useCommon } from "@/hooks";
const { customStyle, jumpToUrl, rectInfo, contactUs } = useCommon();
import searchIcon from "@/static/images/home/search.png";
import switchover from "@/static/images/integralHome/switchover.png"
import tip from "@/static/images/common/tip.png";
import vipLevelBG1 from "@/static/images/integralHome/vipLevelBG1.png"
import vipLevelBG2 from "@/static/images/integralHome/vipLevelBG2.png"
import vipLevelBG3 from "@/static/images/integralHome/vipLevelBG3.png"
import integralHomeBG from "@/static/images/integralHome/integralHomeBG.png"
import integralImg from "@/static/images/integralHome/integral.png"
import coinIcon from "@/static/images/integralHome/coinIcon.png"
import achieveIcon from "@/static/images/integralHome/achieveIcon.png"
import everyday from "@/static/images/integralHome/everyday.png"
import lookGoods from "@/static/images/integralHome/lookGoods.png"
import BannerContainer from "@/components/BannerContainer/index.vue";
import slideshow from "./components/slideshow.vue"
import goodsCard from "./components/goodsCard.vue"

const currentRef = ref(1)
const levelSwiperData = (event)=>{
    const {current: current, source: source} = event.detail
    console.log(current,source);
    currentRef.value = current
}

const swiperData = [
    {
        imgPath:vipLevelBG1
    },
    {
        imgPath:vipLevelBG2
    },
    {
        imgPath:vipLevelBG3
    }
]

const signInData = ref([
    {
        text:'第一天',
        num:20,
        isSigned:true
    },{
        text:'第二天',
        num:20
    },{
        text:'第三天',
        num:20
    },{
        text:'第四天',
        num:20
    },{
        text:'第五天',
        num:20
    },{
        text:'第六天',
        num:20
    },{
        text:'第七天',
        num:20
    }
])

const classify =[
    {
        icon:integralImg,
        title:'赚积分'
    },{
        icon:integralImg,
        title:'赚积分'
    },{
        icon:integralImg,
        title:'赚积分'
    },{
        icon:integralImg,
        title:'赚积分'
    },{
        icon:integralImg,
        title:'赚积分'
    },{
        icon:integralImg,
        title:'赚积分'
    },{
        icon:integralImg,
        title:'赚积分'
    },{
        icon:integralImg,
        title:'赚积分'
    }
]

</script>
<style scoped lang="scss">
.home{
    --warning-background-color-gradient:linear-gradient( 270deg, #FFA317 0%, #FFC13A 50%, #FFE05C 100%);
    --button-warning-background-color:var(--warning-background-color-gradient);
    --button-warning-border-color:var(--warning-background-color-gradient);
    height: 100%;
    .homeBg{
        width: 100%;
        height: 70%;
        position: absolute;
        top: 0px ;
        left: 0px;
        z-index: -1;
    }
    .integralHomeHeader{
        width: 100%;
        padding-left: 0rpx !important;
        padding-right: 0rpx !important;
        color: #000000;
        text-align: center;
        line-height: 32px;
    }

    .search-box {
        height: 64rpx;
            width: 100%;
            display: flex;
            align-items: center;
            margin: 20rpx 0rpx;
            position: relative;
            box-sizing: border-box;

            .search-input {
                flex: 1;
                height: 100%;
                border-radius: 45rpx;
                box-sizing: border-box;
                display: flex;
                align-items: center;
                padding: 20rpx;
                background: rgba(255,255,255,0.8);

               
                .input-warp{
                    color: #999;
                    font-size: 28rpx;
                    flex: 1;
                }
            }}

    .integralBalance{
        margin-top: 48rpx;
        height: 248rpx;
        display: flex;
        justify-content: space-between;
        .balance{
            padding: 20rpx 48rpx;
            box-sizing: border-box;
            .balanceTitle{
                font-weight: bold;
                font-size: 40rpx;
                color: #333333;
            }
            .balanceNum{
                font-weight: bold;
                font-size: 112rpx;
                height: 130rpx;
                background: linear-gradient(to right, #FFE36B, #FFB341); /* 颜色渐变 */
                -webkit-background-clip: text;
                color: transparent;
            }
            .balanceChannel{
                color: #666666;
                font-size: 20rpx;
                font-weight: 400;
                display: flex;
                align-items: center;
                .customer-icon{
                    width: 20rpx;
                    height: 20rpx;
                }
            }
        }
        .rectangle{
            display: flex;
            flex-direction: column;
            gap: 20rpx;
            .rectangleItem{
                border-radius: 24rpx 0rpx 0rpx 24rpx;
                color: #FFFFFF;
                font-size: 20rpx;
                font-weight: 400;
                width: 104rpx;
                height: 48rpx;
                line-height: 48rpx;
                text-align: center;
                background: linear-gradient( 270deg, #F8A72D 0%, #FFE05C 100%);
            }
        }
    }
    .pastHint{
        display: flex;
        align-items: center;
        color: #999999;
        font-size: 24rpx;
        margin: 40rpx 48rpx;
    }
.mainContainer{
    border-radius: 48rpx 48rpx 0rpx 0rpx;
    background: linear-gradient( 180deg, #ffffff 400rpx,#FCFAE5 600rpx, #FCFAE5 100%);
    .levelTitle{
        padding: 32rpx 56rpx 0rpx 56rpx;
        font-size: 32rpx;
        font-weight: bold;
    }
    .levelSwiperContainer{
        .level-swiper{
            height: 380rpx;
            .level-swiper-item{
                box-sizing: border-box;
                display: flex;
                align-items: center;
                justify-content: center;
                .level-view{
                    position: relative;
                    width: 95%;
                    height: 80%;
                    transition:  width 0.5s ease, height 0.5s ease;
                    // border: 1px solid red;
                    .level-view-Bg{
                        width: 100%;
                        height: 100%;
                        position: absolute;
                        top: 0px ;
                        left: 0px;
                        z-index: -1;
                    }
                    .level-view-title{
                        font-size: 25rpx;
                        position: absolute;
                        top: 33%;
                        left: 32rpx;
                    }
                    .level-propgress{
                        width: 90%;
                        position: absolute;
                        bottom: 12%;
                        left: 32rpx;
                        .propgress-title{
                            font-size: 22rpx;
                            margin: 20rpx 0rpx;
                            display: flex;
                            align-items: center;
                            .customer-icon{
                                width: 20rpx;
                                height: 20rpx;
                            }
                        }
                    }
                }
               
            }
            .is-active>.level-view{
                width: 100%;
                height: 100%;
            }
        }
        
    }
    .mainContainerContent{
        .classifyContainer{
            display: flex;
            overflow-x: auto;
            padding: 20rpx;
            box-sizing: border-box;
            .classifyItem{
                flex: 0 0 25%; /* 每个元素占据 25% 的宽度 */
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                height: 132rpx;

                .item-icon {
                    width: 96rpx;
                    height: 96rpx;

                    image {
                        width: 100%;
                        height: 100%;
                    }
                }

                .item-info {
                    font-weight: 400;
                    color: #666666;
                    font-size: 28rpx;
                    margin-top: 10rpx;
                }
            }
        }   
        // 签到赚积分模块
        .signInContainer{
            .signInFlex{
                display: flex;
                overflow-x: auto;
                padding: 20rpx 0rpx;
                box-sizing: border-box;
                .signInItem{
                    flex: 0 0 18%;
                    display: flex;
                    flex-direction: column;
                    justify-content: center;
                    align-items: center;
                    gap: 12rpx;
                    .iconBox{
                        background: #F8F6F4;
                        border-radius: 16rpx;
                        width: 88rpx;
                        height: 100rpx;
                        display: flex;
                        flex-direction: column;
                        justify-content: space-around;
                        align-items: center;
                        image{
                            width: 40rpx;
                            height: 40rpx;
                        }
                        .signInNum{
                            font-size: 24rpx;
                            color: #666666;
                        }
                    }
                    .signInText{
                        color: #666666;
                        font-size: 20rpx;
                        font-weight: 400;
                    }
                }   
            }
            .signInBtn{
                width: 100%;
                padding: 20rpx;
                box-sizing: border-box
            }
        }
        // 任务中心
        .taskContainer{
            .taskList{
                .taskItem{
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    margin: 20rpx;
                    :deep(.van-button--round){
                        height: 52rpx;
                        line-height: 52rpx;
                    }
                    .taskInfo{
                        display: flex;
                        image{
                            width: 84rpx;
                            height: 84rpx
                        }
                        .taskSynopsis{
                            margin-left: 20rpx;
                            display: flex;
                            flex-direction: column;
                            justify-content: space-around;
                            .taskTitle{
                                font-size: 28rpx;
                                color: #333333;
                            }
                            .taskWay{
                                color: #666666;
                                font-size: 24rpx;
                                font-weight: 400;
                            }
                        }
                    }
                    
                }
            }
            .moreTask{
                border-top: 2rpx solid #EEEEEE; 
                color: #999999;
                font-size: 24rpx;
                width: 85%;
                height: 64rpx;
                line-height: 64rpx;
                text-align: center;
                margin: 0px auto;
            }
        }
    }
}
    
}
.customer-icon {
    width: 30rpx;
    height: 30rpx;
    margin-right: 10rpx;
}
.px-24{
    padding: 0rpx 24rpx;
}
.colorBronze{
    color: #5AB5C5;
}
.colorSilver{
    color: #7785B1;
}
.colorGold{
    color: #EEA61D;
}
.colorRed{
    color: #FF6864;
}
.goodsCard{
    :deep(.van-button--round){
        height: 56rpx;
        line-height: 56rpx;
    }
}
</style>
<style>
page{
    /* background-color:#FCFAE5 ; */
    height: 100%;
    /* background: url("@/static/images/integralHome/integralHomeBG.png"); */
}
</style>