<template>
    <view class="card-list">
        <view class="card-item" v-for="item in otcData" :key="item.id">
            <view class="header-box">
                <MaskBanner v-if="item.stock == 0" :is-use-type-mask="true" type="stock"></MaskBanner>
                <van-image width="100%" height="350rpx" :src="item.img" :lazy-load="true" />
            </view>
            <view class="content-box">
                【{{item.commonName}}】{{ item.name }} {{ item.sku }}
            </view>
            <view class="footer-box">
                <view class="price">
                    <text>￥</text>
                    <text>{{ item.price }}</text>
                </view>
            </view>
        </view>
    </view>
</template>

<script setup lang="ts">
import { ref,onMounted } from "vue";
import MaskBanner from "@/components/MaskBanner/index.vue";
import { useCommon } from "@/hooks";
const { jumpToUrl } = useCommon()
const otcData = ref<any>([
        {
            id:1,
            img:"https://img2.baidu.com/it/u=3597756135,179698068&fm=253&app=120&size=w931&n=0&f=JPEG&fmt=auto?sec=1715101200&t=bd5af90967ad93f49b60c3655ad79a2c",
            name:"李红医生藏红花草本沐足包舒肝解气",
            commonName:'前列斯通胶囊',
            sku:"0.34g*180片/盒",
            stock:"2000",
            sale:"1000",
            price:"12.99",
        },
        {
            id:2,
            type:"疗法类型",
            img:"https://img2.baidu.com/it/u=3597756135,179698068&fm=253&app=120&size=w931&n=0&f=JPEG&fmt=auto?sec=1715101200&t=bd5af90967ad93f49b60c3655ad79a2c",
            name:"艾草藏红花益母草老生姜泡脚药包助眠祛寒湿草asd艾草藏红花益母草老生姜泡脚药包助眠祛寒湿草",
            commonName:'前列斯通胶囊',
            sku:"0.34g*180片/盒",
            stock:"2000",
            sale:"1000",
            price:"12.99",
        },
        {
            id:3,
            type:"体质调理",
            img:"https://img2.baidu.com/it/u=3597756135,179698068&fm=253&app=120&size=w931&n=0&f=JPEG&fmt=auto?sec=1715101200&t=bd5af90967ad93f49b60c3655ad79a2c",
            name:"李红医生藏红花草本沐足包舒肝解气",
            commonName:'前列斯通胶囊',
            sku:"0.34g*180片/盒",
            stock:"2000",
            sale:"1000",
            price:"12.99",
        },
        {
            id:4,
            img:"https://img2.baidu.com/it/u=3597756135,179698068&fm=253&app=120&size=w931&n=0&f=JPEG&fmt=auto?sec=1715101200&t=bd5af90967ad93f49b60c3655ad79a2c",
            name:"艾草藏红花益母草老生姜泡脚药包助眠祛寒湿草asd艾草藏红花益母草老生姜泡脚药包助眠祛寒湿草",
            commonName:'前列斯通胶囊',
            sku:"0.34g*180片/盒",
            stock:"2000",
            sale:"1000",
            price:"12.99",
        },
        {
            id:5,
            img:"https://img2.baidu.com/it/u=3597756135,179698068&fm=253&app=120&size=w931&n=0&f=JPEG&fmt=auto?sec=1715101200&t=bd5af90967ad93f49b60c3655ad79a2c",
            name:"李红医生藏红花草本沐足包舒肝解气",
            commonName:'前列斯通胶囊',
            sku:"0.34g*180片/盒",
            stock:"2000",
            sale:"1000",
            price:"12.99",
        },
        {
            id:6,
            img:"https://img2.baidu.com/it/u=3597756135,179698068&fm=253&app=120&size=w931&n=0&f=JPEG&fmt=auto?sec=1715101200&t=bd5af90967ad93f49b60c3655ad79a2c",
            name:"艾草藏红花益母草老生姜泡脚药包助眠祛寒湿草asd艾草藏红花益母草老生姜泡脚药包助眠祛寒湿草",
            commonName:'前列斯通胶囊',
            sku:"0.34g*180片/盒",
            stock:0,
            sale:"1000",
            price:"12.99",
        },
    ])
    const getOtcData = async () => {
        try {
            
        } catch (error) {
            uni.showToast({
                title: `获取失败：${error}`,
                mask: true,
                icon: "none",
            });
        }
    }
</script>

<style scoped lang="scss">
.card-list {
    box-sizing: border-box;
    width: 100%;
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;

    .card-item {
        box-sizing: border-box;
        width: calc(100% / 2.1);
        margin-bottom: 20rpx;

        .header-box {
            position: relative;
        }

        .content-box {
            margin: 20rpx 0;
            display: -webkit-box;
            -webkit-box-orient: vertical;
            -webkit-line-clamp: 2;
            overflow: hidden;
            text-overflow: ellipsis;
            font-size: 28rpx;
            font-weight: bold;
        }

        .footer-box {
            display: flex;
            justify-content: space-between;
            align-items: center;
            font-size: 24rpx;

            .price {
                font-size: 24rpx;
                font-weight: bold;
                color: var(--primary-color);
                text{
                    &:nth-child(2){
                        font-size: 30rpx;
                        font-weight: bold;
                    }
                }
            }
        }
        &:nth-last-child(-n+2) {
            margin-bottom: 0;
        }
    }
}
</style>