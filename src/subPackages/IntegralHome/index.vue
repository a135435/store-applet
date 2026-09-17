    <template>
        <Navigation :navBackgroundColor="isTopLimit ? 'transparent' : '#FBF2D5'" :showLeft="showBackIcon" @arrowLeftHander="arrowLeftHander">
            <template #center>积分商城</template>
        </Navigation>
        
        <scroll-view scroll-y class="homeContainer" :style="{height:customStyle.height}" :scroll-into-view="targetId" @scrolltolower="scrolltolower"
            scroll-with-animation v-if="getIsShowIntegralStore" @scroll="scrollChange" >
            <!-- <image class="homeBg" :src="integralHomeBG" mode="scaleToFill" /> -->
            <view class="home" :style="{background:`url(${integralHomeBG})`,paddingTop:customStyle.paddingTop}" >

                <!-- <view class="integralHomeHeader" :style="[customStyle, { height: `${rectInfo.rectbtnHeight}px` },]">积分商城
            </view> -->

                <view class="search-box px-24">
                    <view class="search-input"
                        @click="jumpToUrl('Search', { isIntegral: GoodsExistIntegralEnum.Exist })">
                        <image class="customer-icon" :src="searchIcon" mode="aspectFit"></image>
                        <view class="input-warp">请输入商品名称等关键字</view>
                    </view>
                </view>

                <view class="integralBalance">
                    <view class="balance">
                        <view class="balanceTitle">积分余额</view>
                        <view class="balanceNum" v-if="isLogin" >{{ integralBalance }}</view>
                        <view v-else class="noLoginHint" @click="jumpToUrl('Login')" >登录查看</view>
                        <view class="balanceChannel" @click="channelPopupShow = true"
                            v-if="pointChannelData.length > 0">
                            当前渠道：{{ channelName }}<image class="customer-icon" :src="switchover" mode="aspectFit">
                            </image>
                        </view>
                    </view>
                    <view class="rectangle">
                        <view class="rectangleItem" @click="ruleShow = true" v-if="integralConfigMap[IntegralStoreConfigEnum.rule]" >积分规则</view>
                        <view class="rectangleItem" @click="jumpToPage('PointsRecord')" v-if="integralConfigMap[IntegralStoreConfigEnum.pointsRecord]" >积分明细</view>
                        <view class="rectangleItem"
                            @click="jumpToPage('Order', { isIntegral: GoodsExistIntegralEnum.Exist })"
                            v-if="integralConfigMap[IntegralStoreConfigEnum.exchangeRecord]"
                        >
                            兑换记录
                        </view>
                    </view>
                </view>
                <view class="pastHintBox" >
                    <view class="pastHint" v-if="!isEmpty(hintText) && !isNullOrUnDef(hintText)" >
                        <image class="customer-icon" :src="tip" mode="aspectFit"></image>
                        <view>{{ hintText }}</view>
                    </view>
                </view>
                <view class="mainContainer">
                    <view v-if="isLogin && isUseLevel">
                        <view class="levelTitle">会员等级</view>
                        <level-swiper :currentRef="currentRef" :levels="levels" :downGradeRule="downGradeRule" :validEndTime="validEndTime" />
                    </view>
                    <view class="mainContainerContent px-24">
                        <!-- 分类 -->
                        <BannerContainer custom-style="margin: 16rpx 0rpx;" :is-show-title="false">
                            <view class="classifyContainer">
                                <view class="classifyItem" v-for="(item, index) in categoryData" :key="index"
                                    @click="slideTo(item.id)">
                                    <view >
                                        <image :src="item.iconPath" class="item-icon" mode="scaleToFill" />
                                    </view>
                                    <view class="item-info">{{ item.name }}</view>
                                </view>
                            </view>
                        </BannerContainer>
                        <!-- 轮播 -->
                        <view class="swiper" >
                            <slideshow />
                        </view>

                        <!-- 签到赚积分 -->
                        <!-- <BannerContainer custom-style="margin-top: 16rpx" :isShowLine="false" title="签到赚积分">
                        <view class="signInContainer">
                            <view class="signInFlex">
                                <view v-for="(item, index) in signInData" class="signInItem" :key="index">
                                    <view class="iconBox">
                                        <image :src="item.isSigned === true ? achieveIcon : coinIcon"
                                            mode="scaleToFill" />
                                        <view class="signInNum">+{{ item.num }}</view>
                                    </view>
                                    <view class="signInText">{{ item.text }} </view>
                                </view>
                            </view>
                            <view class="signInBtn">
                                <van-button type="warning" round block>立即签到</van-button>
                            </view>
                        </view>
                    </BannerContainer> -->
                        <!-- 任务中心 -->
                        <!-- <BannerContainer custom-style="margin-top: 16rpx" :isShowLine="false" title="任务中心">
                        <view class="taskContainer">
                            <view class="taskList">
                                <view class="taskItem">
                                    <view class="taskInfo">
                                        <image :src="everyday" mode="scaleToFill" />
                                        <view class="taskSynopsis">
                                            <view class="taskTitle">每日来访</view>
                                            <view class="taskWay">登录小程序<text class="colorRed">+10</text>积分</view>
                                        </view>
                                    </view>
                                    <van-button type="warning" round small disabled>已完成</van-button>
                                </view>
                                <view class="taskItem">
                                    <view class="taskInfo">
                                        <image :src="lookGoods" mode="scaleToFill" />
                                        <view class="taskSynopsis">
                                            <view class="taskTitle">每日来访</view>
                                            <view class="taskWay">登录小程序<text class="colorRed">+10</text>积分</view>
                                        </view>
                                    </view>
                                    <van-button type="warning" round small>已完成</van-button>
                                </view>
                            </view>
                            <view class="moreTask">更多任务敬请期待</view>
                        </view>
                    </BannerContainer> -->

                        <template v-for="item in categoryListGoods" :key="item.classifyId">
                            <BannerContainer :id="'jump' + item.classifyId" :bgColor="modelBgColor"
                                :isShowLine="false" v-if="item.goodsData.length > 0" :title="item.title"
                                :isShowMore="item.isHaveMore" :jumpPage="item.jumpPage" :jumpParams="{
                                    id: item.classifyId,
                                    name: item.title,
                                    isIntegral: GoodsExistIntegralEnum.Exist,
                                    channelId: channelId
                                }" @clickMore="clickMoreFn(item)" >
                                <waterfallFlow :goodsList="item.goodsData" class="goodsCard"></waterfallFlow>
                            </BannerContainer>
                        </template>

                        <!-- 我能兑 -->
                        <!-- <BannerContainer id="iCan" custom-style="margin-top: 16rpx" :isShowLine="false" title="我能兑">
                        <goods-card :goodsData="[]" class="goodsCard"></goods-card>
                    </BannerContainer> -->
                        <!-- 范围筛选 -->
                        <BannerContainer custom-style="margin: 8rpx 0rpx;" :bgColor="modelBgColor" id="fan" :is-show-title="false">
                            <filter-goods class="goodsCard" ref="filterGoodsRef" />
                        </BannerContainer>
                    </view>
                </view>

            </view>
            <!-- 渠道选择 -->
            <van-popup :show="channelPopupShow" round position="bottom" @close="closeChannelPopup">
                <van-picker value-key="channelName" :columns="pointChannelData" @confirm="channelConfirm"
                    @cancel="closeChannelPopup" show-toolbar="true" />
            </van-popup>
            <!-- 规则弹窗 -->
            <van-dialog messageAlign="left" :showConfirmButton="false" use-slot :show="ruleShow">
                <view class="dialog-contanier">
                    <view class="context">
                        <template v-for="(item, index) in pointRuleData" :key="item.id">
                            <view>
                                <view class="ruleTitle"> <text>{{ numberToChinese(index + 1) }}、</text> {{ item.noCustom
                                    ?
                                    item.name : item.content }} </view>
                                <view v-if="item.noCustom">
                                    <view v-for="(value, key) in item.content" class="ruleDesc" :key="key">
                                        <text>{{ key }}、</text>{{ value }}
                                    </view>
                                </view>
                            </view>
                        </template>
                    </view>
                    <view class="dialog-button">
                        <van-button type="primary" @click="dialogAffirm" round block>我知道了</van-button>
                    </view>
                </view>
            </van-dialog>
        </scroll-view>
        <view v-else class="notOpen">
            <image :src="integralStoreHide" mode="scaleToFill" />
            <view class="desc">商家暂未启用积分商城模块</view>
        </view>
        <Tabbar />
    </template>

<script setup lang="ts">
import { getIntegralStoreConfig } from "@/services/api/system"
import { ref, computed, watch } from "vue"
import { useCommon } from "@/hooks";
const { jumpToUrl, contactUs , jumpSwitchUrl , jumpLaunchUrl } = useCommon();
import searchIcon from "@/static/images/home/search.png";
import switchover from "@/static/images/integralHome/switchover.png"
import tip from "@/static/images/common/tip.png";
import integralHomeBG from "@/static/images/integralHome/integralHomeBG.png"
import integralStoreHide from "@/static/images/integralHome/integralStoreHide.png"
import coinIcon from "@/static/images/integralHome/coinIcon.png"
import achieveIcon from "@/static/images/integralHome/achieveIcon.png"
import everyday from "@/static/images/integralHome/everyday.png"
import lookGoods from "@/static/images/integralHome/lookGoods.png"
import BannerContainer from "@/components/BannerContainer/index.vue";
import slideshow from "./components/slideshow.vue"
// import goodsCard from "./components/goodsCard.vue";
import waterfallFlow from "./components/waterfallFlow/index.vue"
import levelSwiper from "./components/levelSwiper.vue"
import filterGoods from "./components/filterGoods.vue"
import { GoodsExistIntegralEnum } from "@/enum/goodsTypeEnum"
import { IntegralStoreConfigEnum } from "@/enum/systemConfigEnum";
import { onHide, onLoad, onShareAppMessage, onShow } from "@dcloudio/uni-app";
import { systemStore } from "@/stores/modules/system";
import distributeCover from "@/static/images/distribution/distributeCover.png";
import { storeToRefs } from "pinia";
const { isShowIntegralStore , getIsShowIntegralStore } = storeToRefs(systemStore());
import { useNumberToChinese, usePointRule, useIntegralInfo, useClassification } from "./hooks/index"
import useLevel from "@/pages/User/hooks/useLevel";
import { isEmpty, isNullOrUnDef } from "@/utils/isUtils";
import Navigation from "@/components/Navigation/index.vue"
import Tabbar from "@/components/Tabbar/index.vue"
import { useTabbar } from "@/components/Tabbar/hooks/useTabbar";
import { useSystemStoreWithoutSetup } from '@/stores/modules/system';
const {navigationConfigList} = useSystemStoreWithoutSetup();

const { setSelectedTabKey,setTabbarDisplay,isHiddenTabbar,navigationListRef } = useTabbar()

const { numberToChinese } = useNumberToChinese();
const { pointRuleData } = usePointRule(getIsShowIntegralStore);
const { categoryData, categoryListGoods, getExchangeGoods } = useClassification(getIsShowIntegralStore);
const { hintText, pointChannelData, integralBalance, getBalance , channelPopupShow , closeChannelPopup ,channelConfirm , channelId , channelName } = useIntegralInfo(getIsShowIntegralStore,getExchangeGoods);
const { currentRef , levels , isUseLevel , getLevelInfo, downGradeRule, validEndTime } = useLevel();

const modelBgColor = ref("linear-gradient(180deg, #FFE0BD 0rpx, #FFFFFF 100rpx ,rgba(0,0,0,0) 300rpx)")

import { useUserInfoStoreWithoutSetup } from '@/stores/modules/user';
const userStore = useUserInfoStoreWithoutSetup();
watch(() => integralBalance.value, (newV) => {
    getLevelInfo();
})

import { useRectInfo } from "@/hooks"
import { routesMap } from "@/routes/maps";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { navigateBack } from "@/routes/utils/navigateUtils";
import { buildSharePath } from "@/utils/sharePath";
const { rectInfo } = useRectInfo()
onShareAppMessage(()=>{
    return {
      title: '点击进入小程序',
      path: buildSharePath(routesMap[RouteName.IntegralHome].path),
      imageUrl:distributeCover
    }
}) 
const customStyle = computed(() => {
    const { mBSize, rectbtnHeight, mTSize } = rectInfo.value
    return {
        paddingTop: `${mBSize + rectbtnHeight + mTSize}px`,
        height:isHiddenTabbar.value && '100vh !important'
    }
})

const arrowLeftHander = () => {
    navigateBack()
}

const filterGoodsRef = ref(null)
const scrolltolower = ()=>{
    filterGoodsRef.value.scrolltolower()
}

const isTopLimit = ref(true)
const scrollChange = (e)=>{
    const { scrollTop } = e.detail
    if (scrollTop > 0) isTopLimit.value = false;
    else isTopLimit.value = true;
}

const isLogin = computed(() => {
    return !isEmpty(userStore.token) && !isNullOrUnDef(userStore.token)
})

const clickMoreFn = (item)=>{
    const jump = item.jumpPage == "Cate" ? jumpLaunchUrl : jumpToUrl ;
    
    jump(item.jumpPage,{
        id: item.classifyId,
        name: item.title,
        isIntegral: GoodsExistIntegralEnum.Exist,
        channelId: channelId.value,
        backUrl:'IntegralHome'
    })
}


const targetId = ref('')
const slideTo = (id) => {
    if (!isLogin.value) return jumpToUrl('Login')
    const targetItem = categoryListGoods.value.find(item => item.classifyId == id)
    if (targetItem.goodsData.length == 0) {
        uni.showToast({
            title: '当前暂无符合兑换商品',
            icon: 'none'
        })
        return
    }

    targetId.value = "jump" + id
    setTimeout(() => {
        targetId.value = ''
    }, 1000);
}
const jumpToPage =(url,params?)=>{
    if (!isLogin.value) return jumpToUrl('Login');
    jumpToUrl(url,params)
}

const ruleShow = ref(false)
const dialogAffirm = () => {
    ruleShow.value = false
}

const showBackIcon = ref<boolean>(false)

const integralConfigMap = ref({
    [IntegralStoreConfigEnum.rule]:false,
    [IntegralStoreConfigEnum.pointsRecord]:false,
    [IntegralStoreConfigEnum.exchangeRecord]:false
})
const getIntegralConfig = ()=>{
    getIntegralStoreConfig().then(res=>{
        integralConfigMap.value = res.reduce((acc,cur)=>{
            acc[cur.key] = cur.value == 1
            return acc
        },{})
    }).catch(err=>{
        console.log(err,'获取积分商城配置失败');
    })
}

onShow(()=>{
    getIntegralConfig()
    setSelectedTabKey(routesMap[RouteName.IntegralHome].path)
    const isTabbar = navigationConfigList.some(item=>item.pagePath == routesMap[RouteName.IntegralHome].path )
    setTabbarDisplay(isTabbar);
    showBackIcon.value = !isTabbar

})
onHide(()=>{
    setTabbarDisplay(true);
})

</script>
<style scoped lang="scss">
@import '@/components/Tabbar/style.scss';
.notOpen {
    width: 100%;
    height: 100%;
    background: #F8F8F8;
    padding-top: 332rpx;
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

.homeContainer {
    height: calc(100vh - $tabber-height);
    box-sizing: border-box;

    .homeBg {
        width: 100%;
        height: 70%;
        position: absolute;
        top: -80px;
        left: 0px;
        z-index: -1;
    }

    .home {
        // --warning-background-color-gradient: linear-gradient(270deg, #FFA317 0%, #FFC13A 50%, #FFE05C 100%);
        // --button-warning-background-color: var(--warning-background-color-gradient);
        // --button-warning-border-color: var(--warning-background-color-gradient);
        background-size: 100vw !important;


        .integralHomeHeader {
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
                background: rgba(255, 255, 255, 0.8);


                .input-warp {
                    color: #999;
                    font-size: 28rpx;
                    flex: 1;
                }
            }
        }

        .integralBalance {
            margin-top: 48rpx;
            display: flex;
            justify-content: space-between;

            .balance {
                padding: 20rpx 48rpx;
                box-sizing: border-box;

                .balanceTitle {
                    font-weight: bold;
                    font-size: 40rpx;
                    color: #333333;
                }

                .balanceNum {
                    font-weight: bold;
                    font-size: 112rpx;
                    height: 130rpx;
                    background: linear-gradient(to right, #FFE36B, #FFB341);
                    /* 颜色渐变 */
                    -webkit-background-clip: text;
                    color: transparent;
                }
                .noLoginHint{
                    text-align: center;
                    font-size: 28rpx;
                    color: #666666;
                    margin-top: 32rpx;
                }

                .balanceChannel {
                    margin-top: 10rpx;
                    color: #666666;
                    font-size: 20rpx;
                    font-weight: 400;
                    display: flex;
                    align-items: center;

                    .customer-icon {
                        width: 20rpx;
                        height: 20rpx;
                    }
                }
            }

            .rectangle {
                display: flex;
                flex-direction: column;
                gap: 20rpx;
                justify-content: center;
                .rectangleItem {
                    border-radius: 24rpx 0rpx 0rpx 24rpx;
                    color: #FFFFFF;
                    font-size: 20rpx;
                    font-weight: 400;
                    width: 104rpx;
                    height: 48rpx;
                    line-height: 48rpx;
                    text-align: center;
                    background: linear-gradient(270deg, #F8A72D 0%, #FFE05C 100%);
                }
            }
        }
        .pastHintBox{
            height: 62rpx;
            display: flex;
            align-items: center;
            .pastHint {
                display: flex;
                align-items: center;
                color: #999999;
                font-size: 24rpx;
                margin: 0rpx 48rpx;
            }
        }
        

        .mainContainer {
            border-radius: 48rpx 48rpx 0rpx 0rpx;
            background: linear-gradient(180deg, #ffffff 400rpx, #F3F3F3 600rpx, #F3F3F3 100%);

            .levelTitle {
                padding: 32rpx 56rpx 0rpx 56rpx;
                font-size: 32rpx;
                font-weight: bold;
            }

            .mainContainerContent {
                .swiper{
                    margin-bottom: 16rpx;
                }
                .classifyContainer {
                    display: flex;
                    overflow-x: auto;
                    padding: 20rpx;
                    box-sizing: border-box;

                    .classifyItem {
                        flex: 0 0 25%;
                        /* 每个元素占据 25% 的宽度 */
                        display: flex;
                        flex-direction: column;
                        align-items: center;
                        justify-content: center;
                        height: 132rpx;

                        .item-icon {
                            border-radius: 50%;
                            width: 96rpx;
                            height: 96rpx;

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
                .signInContainer {
                    .signInFlex {
                        display: flex;
                        overflow-x: auto;
                        padding: 20rpx 0rpx;
                        box-sizing: border-box;

                        .signInItem {
                            flex: 0 0 18%;
                            display: flex;
                            flex-direction: column;
                            justify-content: center;
                            align-items: center;
                            gap: 12rpx;

                            .iconBox {
                                background: #F8F6F4;
                                border-radius: 16rpx;
                                width: 88rpx;
                                height: 100rpx;
                                display: flex;
                                flex-direction: column;
                                justify-content: space-around;
                                align-items: center;

                                image {
                                    width: 40rpx;
                                    height: 40rpx;
                                }

                                .signInNum {
                                    font-size: 24rpx;
                                    color: #666666;
                                }
                            }

                            .signInText {
                                color: #666666;
                                font-size: 20rpx;
                                font-weight: 400;
                            }
                        }
                    }

                    .signInBtn {
                        width: 100%;
                        padding: 20rpx;
                        box-sizing: border-box
                    }
                }

                // 任务中心
                .taskContainer {
                    .taskList {
                        .taskItem {
                            display: flex;
                            justify-content: space-between;
                            align-items: center;
                            margin: 20rpx;

                            :deep(.van-button--round) {
                                height: 52rpx;
                                line-height: 52rpx;
                            }

                            .taskInfo {
                                display: flex;

                                image {
                                    width: 84rpx;
                                    height: 84rpx
                                }

                                .taskSynopsis {
                                    margin-left: 20rpx;
                                    display: flex;
                                    flex-direction: column;
                                    justify-content: space-around;

                                    .taskTitle {
                                        font-size: 28rpx;
                                        color: #333333;
                                    }

                                    .taskWay {
                                        color: #666666;
                                        font-size: 24rpx;
                                        font-weight: 400;
                                    }
                                }
                            }

                        }
                    }

                    .moreTask {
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
}

// 规则弹窗
.dialog-contanier {
    padding: 38rpx;
    box-sizing: border-box;

    .context {
        padding: 10rpx 0rpx;
        box-sizing: border-box;
        max-height: 400rpx;
        overflow-y: auto;
        margin-bottom: 20rpx;
        .ruleTitle {
            font-size: 32rpx;
            font-weight: bold;
            // word-break: break-all;
            word-wrap: break-word;
        }

        .ruleDesc {
            font-size: 28rpx;
            word-break: break-all;
            word-wrap: break-word;
        }
    }
}

.customer-icon {
    width: 30rpx;
    height: 30rpx;
    margin-right: 10rpx;
}

.px-24 {
    padding: 0rpx 24rpx;
}

.colorRed {
    color: #FF6864;
}

.goodsCard {
    :deep(.van-button--info) {
        height: 56rpx;
        line-height: 56rpx;
        // padding: 0rpx 12rpx !important;
        white-space: nowrap;
        width: 100% !important;
    }
    :deep(.van-tabs__scroll){
        background: transparent;
    }
}
</style>
<style>
page {
    height: 100%;
}
</style>