<template>
    <view class="customer">
        <scroll-view class="customer-list" scroll-y @scrolltolower="getCustomerDrug">
            <view class="customer-item" v-for="item in customerList" @click="handleCustomerDrug" :key="item.id">
                <view class="item-con">
                    <text style="font-weight: bold;">{{ item.name }}</text>
                    <view class="item-icon">
                        <van-image width="32rpx" height="32rpx" fit="contain" :src="Edit" style="margin-right: 16rpx;" @click="handleCustomerDrugUser('edit',item.id)" />
                        <van-image width="32rpx" height="32rpx" fit="contain" :src="Delete" />
                    </view>
                </view>
                <p style="font-size: 24rpx;">{{ item.gender }} {{ item.age+'岁' }}</p>
            </view>
            <LoadLoading :show='customerLoading'/>
            <viwe class="noData" v-if="!customerList.length">
                <van-image width="520rpx" fit="contain" height="520rpx" :src="NotCustomerDrug"/>
                <van-button class="addBtn" @click="handleCustomerDrugUser('add')" round block color="var(--primary-color-gradient)">新增用药人</van-button>
            </viwe>
        </scroll-view>
        <view class="footer" v-if="customerList.length">
            <van-button class="addBtn" @click="handleCustomerDrugUser('add')" round block color="var(--primary-color-gradient)">新增用药人</van-button>
        </view>
    </view>
</template>

<script lang="ts" setup>
import { ref, reactive, computed } from 'vue'
import { onLoad, onShow } from "@dcloudio/uni-app";
import NotCustomerDrug from '@/static/images/drug/notCustomerDrug.png'
import Delete from '@/static/images/user/delete.png'
import Edit from '@/static/images/user/edit.png'
import LoadLoading from "@/components/LoadLoading/index.vue"
import { navigateTo } from '@/routes/utils/navigateUtils';
import { RouteName } from "@/routes/enums/routeNameEnum";
import { userCustomerListData } from './hook/userCustomerListData'

const {
        getCustomerDrugList,
        customerList,
        customerLoading 
    } = userCustomerListData()

const handleCustomerDrug = ()=>{
   console.log("点击用户"); 
}
function handleCustomerDrugUser(type,userId?){
    navigateTo({
        url:RouteName.UserBuyerEdit,
        props:{
            id:userId ?? ''
        }
    })
}
const getCustomerDrug = ()=>{
    console.log('下拉加载');
    // uni.showToast({
    //   title: '没有更多了',
    //   icon: 'success',
    //   duration: 3000
    // })
}
onLoad(()=>{
    // getCustomerDrugList()
})
</script>

<style scoped lang="scss" >
.customer{
    height: 100vh;
    background: #F8F8F8;
    .customer-list{
        box-sizing: border-box;
        height: calc(100vh - 180rpx);
        padding: 24rpx;
        .customer-item{
            height: 134rpx;
            display: flex;
            flex-direction: column;
            justify-content: space-around;
            padding: 24rpx;
            box-sizing: border-box;
            background: #FFFFFF;
            margin-bottom: 16rpx;
            border-radius: 16rpx;
            .item-con{
                display: flex;
                justify-content: space-between;
            }
        }
        .noData{
            display: flex;
            flex-direction: column;
            align-items: center;
            padding-top: 138rpx;
        }
    }
    .addBtn{
        width: 448rpx;
        height: 80rpx;
        margin-top: 48rpx;
    }
    .footer {
        box-sizing: border-box;
        width: 100%;
        position: fixed;
        bottom: 0;
        height: 180rpx;
        background-color: #FFFFFF;
        padding: 24rpx;
    }
}
</style>