<template>
    <view class="address">
            <van-list v-model:loading="loading" :finished="finished" finished-text="没有更多了" offset="1" @load="onReachBottom" :immediateCheck="finished" >
                
                <view class="addressItem" v-for="(item, index) in addressArr" :key="index">
                    <view class="itemInfo" @click="addAddress(AddressTypeEnum.edit, item)">
                        <view class="infoUser">
                            <view class="infoLeft">
                                <view class="name">{{ item.name }}</view>
                                <view class="phone">{{ item.mobile }}</view>
                            </view>
                            <view class="editIcon" @click.stop="editAddress(item)">
                                <image :src="editImg" mode="scaleToFill" ></image>
                            </view>
                        </view>
                        <view class="infoDetail">{{ item.province + item.cityName + item.area + item.town + item.address }}
                        </view>
                    </view>
                    <view class="itemOperate">
                        <view :style="placeOrder != '1' ? '' : 'display:none;'" class="defaultAddress" @click="onChange"
                            :data-name=item.id>
                            <!-- <van-radio use-icon-slot :value="radio">
                                <view :class="item.id == radio ? 'radioIconCheck' : 'radioIcon'" slot="icon"></view>
                            </van-radio> -->
                            <view :class="item.id == radio ? 'radioIconCheck' : 'radioIcon'" ></view>
                            <text>默认地址</text>
                        </view>
                        <view></view>
                        <view class="deleteIcon" @click="deleteAddressFn(item.id)">
                            <image :src="deleteImg" mode="scaleToFill" ></image>
                            <text>删除</text>
                        </view>
                    </view>
                </view>
            </van-list>
        <!-- <view style="margin-top: 5px;" class="flex-center" v-if="loading">
            <van-loading size="18px">加载中...</van-loading>
        </view> -->
        <view class="emptyBox" v-if="addressArr.length === 0 && !loading">
            <image :src="emptyAddress" alt="" />
            <view class="emptyNotice">添加地址，开始购物吧！</view>
            <!-- <view class="toLogin" >
				<van-button @click="toLogin" v-if="!userStore.token" type="primary" round block >登录添加新地址</van-button>
			</view> -->
        </view>
        <view class="footerBtn">
            <van-button @click="addAddress(AddressTypeEnum.add)" color="linear-gradient(90deg, #FF8A00 0%, #FF4D00 100%)" round type="primary">添加新地址</van-button>
        </view>
    </view>
</template>

<script lang="ts" setup>
import { ref, reactive, computed, onMounted } from 'vue';
import { getAddressList, deleteAddress, defaultAddress } from '@/services/api/S/address';
import { AddressTypeEnum } from './type';
import emptyAddress from "@/static/images/cart/address/emptyAddress.png";
import type { PageNums } from "../../types";
import { StorePageEnum } from "@/enum/goodsTypeEnum";
import editImg from "@/static/images/cart/address/edit.png";
import deleteImg from "@/static/images/cart/address/delete.png"

const typePath = ref(null)
const placeOrder = ref(null)
onMounted(()=>{
    	typePath.value = props.pageParams.type
	// placeOrder.value = props.placeOrder
        addressArr.value = []
		page.current = 1
		page.total = 0
		// 获取地址列表
		getAddressListFn( page.current , page.size)
		radio.value = 0;

})
interface Props{
    pageParams:{
        type:AddressTypeEnum,
        confirmParams:any
    }
}
const props = withDefaults(defineProps<Props>(), {})



// 触底加载
const onReachBottom=() => {
    if (addressArr.value.length < page.total) {
        page.current++
        getAddressListFn(page.current, page.size)
    }else{
        loading.value = false
    }
}

const radio = ref(1)

const addressArr = ref([])
const page = reactive({
    // 当前页
    current: 1,
    // 每页显示条数
    size: 6,
    // 总条数
    total: 0
})
const loading = ref<boolean>(false)
const finished = ref<boolean>(false)
// 获取地址列表
const getAddressListFn = (current: number, size: number): void => {
    
    loading.value = true
    const params = {
        pageVO: {
            current: current,
            size: size
        },
        data: {
            customerId: ''
        }
    }
    // const getAddressListApi = placeOrder.value == '1' ? getPlaceOrderAddressList : getAddressList

    getAddressList(params).then(res => {
        addressArr.value.push(...res.records)
        page.total = res.total
        // 获取地址中默认地址的id
        if (addressArr.value.length>0)  radio.value = addressArr.value.find(item => item.isDefault == 1)?.id
        loading.value = false
    }).catch(err => {
        uni.showToast({ title: err, icon: 'none', })
        loading.value = false;
    })
}
const onChange = (e) => {
    const id = e.currentTarget.dataset.name
    const data = {
        id: id,
        isDefault: 1
    }
    defaultAddress(data).then(res => {
        radio.value = id
    }).catch(err => {
        console.log(err);
    })
}
// 删除地址
const deleteAddressFn = (id: string) => {
    const data = {
        id: id,
    }
    deleteAddress(data).then(res => {
        if (res) {
            // 删除成功后重新获取数据
            addressArr.value = []
            page.current = 1
            page.total = 0
            getAddressListFn(page.current, page.size)
        } else {
            throw ('删除失败')
        }
    }).catch(err => {
        uni.showToast({title: err,icon: 'none',})
    })
}
const emits = defineEmits<{
	'closePopup': [],
    'jumpBack': [],
    'pushRouteStock': [PageNums],
    'changeParams': [PageNums, any],
    'update:curPage': [any],
}>()

const addAddress = (type:AddressTypeEnum, info:any={}) => {
    console.log(typePath.value,'typePathtypePath',type);
    
    if (typePath.value === AddressTypeEnum.orderAdd && type === AddressTypeEnum.edit) {
        // uni.$emit('getAddress', info)
        // navigateBack()
        delete( info.createTime)
        props.pageParams.confirmParams.orderInfo.customerAddressDTO = info
        emits('changeParams',StorePageEnum.CONFIRMORDER,props.pageParams.confirmParams )
        emits('jumpBack')
        return
    }
    jumpTo(type,info)

}

const editAddress = (info = {}) => {
    jumpTo(AddressTypeEnum.edit,info)
}

const jumpTo = (type:AddressTypeEnum,data:{})=>{
    const info = {
        type,
        data
    }
    emits('changeParams', StorePageEnum.EDITADDRESS, info)
    emits('pushRouteStock', StorePageEnum.ADDRESSLIST)
    emits('update:curPage', StorePageEnum.EDITADDRESS)
}

</script>

<style lang="scss" scoped>
.address {
    padding: 20rpx;
    min-height: calc(100% - 40rpx );
    // border: 1px solid red;
    background-color: #f8f8f8;
    .addressItem {
        margin-bottom: 20rpx;
        background: #fff;
        padding: 20rpx;
        box-sizing: border-box;
        margin-bottom: 20rpx;
        border-radius: 20rpx;

        .itemInfo {
            border-bottom: 1rpx solid #f8f8f8;

            .infoUser {
                display: flex;
                justify-content: space-between;

                .infoLeft {
                    display: flex;

                    .name {
                        max-width: 410rpx;
                        font-weight: 600;
                        font-size: 32rpx;
                        color: #333333;
                        // 溢出显示省略号
                        overflow: hidden;
                        text-overflow: ellipsis;
                        white-space: nowrap;
                    }

                    .phone {
                        width: 210rpx;
                        overflow: hidden;
                        margin-left: 10rpx;
                        font-size: 32rpx;
                        color: #000;
                    }
                }

                .editIcon {
                    width: 32rpx;
                    height: 32rpx;
                    float: right;

                    img {
                        width: 100%;
                        height: 100%;
                    }
                }
            }

            .infoDetail {
                font-size: 26rpx;
                color: #666666;
                padding: 20rpx 0px 20rpx 0px;
            }
        }

        .itemOperate {
            margin-top: 20rpx;
            display: flex;
            justify-content: space-between;

            .defaultAddress {
                font-size: 28rpx;
                color: #666666;
                display: flex;
                align-items: center;
                justify-content: center;

                .radioIconCheck {
                    width: 30rpx;
                    height: 30rpx;
                    background:url(@/static/images/cart/address/radioActive.png) no-repeat 100% 100% ;
                    background-size: cover;
                }

                & text {
                    margin-left: 2.5px;
                }

                .radioIcon {
                    width: 30rpx;
                    height: 30rpx;
                    background:url(@/static/images/cart/address/radioNormal.png) no-repeat 100% 100% ;
                    background-size: cover;
                }

                .disabledRadio {
                    width: 30rpx;
                    height: 30rpx;
                    background-color: #EBEDF0 !important;
                    border: 2rpx solid #8d8d8d;
                    border-radius: 50%;
                    // 不允许点击
                    pointer-events: none;
                }

            }

            .deleteIcon {
                display: flex;
                align-items: center;

                img {
                    width: 32rpx;
                    height: 32rpx;
                }

                text {
                    font-size: 28rpx;
                    color: #666666;
                }
            }
        }

    }

    .emptyBox {
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;
        margin-top: 20rpx;

        image {
            width: 400rpx;
            height: 400rpx;
        }

        .emptyNotice {
            font-size: 28rpx;
            color: #666666;
            margin-top: 20rpx;
        }

        .toLogin {
            margin-top: 48rpx;
            width: 448rpx;
        }

    }

    .footerBtn {
        position: fixed;
        left: 0px;
        bottom: 0px;
        width: 100%;
        background: #fff;
        box-sizing: border-box;
        padding: 20rpx;

        ::v-deep button {
            width: 100%;
            height: 80rpx;
            color: #fff !important;
        }
    }

    .flex-center {
        display: flex;
        justify-content: center;
        align-items: center;

    }
}
</style>
<style>
page {
    background: #F8F8F8;
}
</style>