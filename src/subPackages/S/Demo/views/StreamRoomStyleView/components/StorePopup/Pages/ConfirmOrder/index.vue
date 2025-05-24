<template>
        <confirmOrder :pageParams="pageParams" :courseInfo="{courseId,title:courseTitle}"  ></confirmOrder>
</template>

<script setup lang="ts">
import { ref, reactive, toRefs, onMounted} from 'vue'
import confirmOrder from "./components/confirmOrder.vue"

interface OrderParams{
    show:boolean
    pageParams:any
    courseId:string
    courseTitle:string
}
const props = withDefaults(defineProps<OrderParams>(),{
    show:false,
    pageParams:{},
    courseId:'',
    courseTitle:''
})

const emits = defineEmits<{
    (e:'update:show',value:boolean):void
}>()

function closePopup(){
    emits('update:show',false)
}

</script>
<style scoped lang="scss">
.headBox{
    height: 100rpx;
    width: 100%;
    display: flex;
    justify-content: center;
    position: relative;
    align-items: center;
    .leftIcon{
        position: absolute;
        left: 20rpx;
    }
    .title{
        font-weight: bold;
        font-size: 36rpx;
    }
}
</style>