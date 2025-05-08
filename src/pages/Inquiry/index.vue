<template>
    <view>
        <text>咨询</text>
    </view>
    <Tabbar />
</template>

<script setup lang="ts">
import Tabbar from "@/components/Tabbar/index.vue"
import { useTabbar } from "@/components/Tabbar/hooks/useTabbar";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { routesMap } from "@/routes/maps";
import { onShow } from "@dcloudio/uni-app";
const { setTabbarDisplay, setSelectedTabKey } = useTabbar()

onShow(()=>{
    setSelectedTabKey(routesMap[RouteName.Inquiry].path)
    setTabbarDisplay(true);
})

</script>

<style lang="scss" scoped>

</style>
