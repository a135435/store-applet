<template>
    <view class="card-list">
        <view class="card-item" v-for="item in cureData" :key="item.id">
            <Card :cardInfo="item" />
        </view>
    </view>
</template>

<script setup lang="ts">
import { ref,onMounted } from "vue";
import Card from "./components/Card.vue";
const cureData = ref<any>([
    {
        id: 1,
        type: "体质调理",
        img: "https://img2.baidu.com/it/u=3597756135,179698068&fm=253&app=120&size=w931&n=0&f=JPEG&fmt=auto?sec=1715101200&t=bd5af90967ad93f49b60c3655ad79a2c",
        name: "李红医生藏红花草本沐足包舒肝解气",
        stock: "2000",
        sale: "1000",
        price: "12.99",
    },
    {
        id: 2,
        type: "疗法类型",
        img: "https://img2.baidu.com/it/u=3597756135,179698068&fm=253&app=120&size=w931&n=0&f=JPEG&fmt=auto?sec=1715101200&t=bd5af90967ad93f49b60c3655ad79a2c",
        name: "艾草藏红花益母草老生姜泡脚药包助眠祛寒湿草asd艾草藏红花益母草老生姜泡脚药包助眠祛寒湿草",
        stock: "2000",
        sale: "1000",
        price: "12.99",
    },
    {
        id: 3,
        type: "体质调理",
        img: "https://img2.baidu.com/it/u=3597756135,179698068&fm=253&app=120&size=w931&n=0&f=JPEG&fmt=auto?sec=1715101200&t=bd5af90967ad93f49b60c3655ad79a2c",
        name: "李红医生藏红花草本沐足包舒肝解气",
        stock: "2000",
        sale: "1000",
        price: "12.99",
    },
    {
        id: 4,
        type: "体质调理",
        img: "https://img2.baidu.com/it/u=3597756135,179698068&fm=253&app=120&size=w931&n=0&f=JPEG&fmt=auto?sec=1715101200&t=bd5af90967ad93f49b60c3655ad79a2c",
        name: "艾草藏红花益母草老生姜泡脚药包助眠祛寒湿草asd艾草藏红花益母草老生姜泡脚药包助眠祛寒湿草",
        stock: "2000",
        sale: "1000",
        price: "12.99",
    },
    {
        id: 5,
        type: "疗法类型",
        img: "https://img2.baidu.com/it/u=3597756135,179698068&fm=253&app=120&size=w931&n=0&f=JPEG&fmt=auto?sec=1715101200&t=bd5af90967ad93f49b60c3655ad79a2c",
        name: "李红医生藏红花草本沐足包舒肝解气",
        stock: "2000",
        sale: "1000",
        price: "12.99",
    },
    {
        id: 6,
        type: "体质调理",
        img: "https://img2.baidu.com/it/u=3597756135,179698068&fm=253&app=120&size=w931&n=0&f=JPEG&fmt=auto?sec=1715101200&t=bd5af90967ad93f49b60c3655ad79a2c",
        name: "艾草藏红花益母草老生姜泡脚药包助眠祛寒湿草asd艾草藏红花益母草老生姜泡脚药包助眠祛寒湿草",
        stock: 0,
        sale: "1000",
        price: "12.99",
    },
])
const getCureData = async () => {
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
        width: calc(100% / 2.1);
        margin-bottom: 20rpx;
    }
}
</style>