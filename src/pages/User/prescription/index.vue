<template>
  <view class="list">
      <scroll-view v-if="infoData.length" :scroll-y="true" class="card-list" @scrolltolower="handleLoad">
        <view class="pres-wrapper" v-for="item in infoData">
            <prescriptionCard :info="item"/>
        </view>
    </scroll-view>  
    <!-- <van-empty description="暂无处方" v-else /> -->
  </view>
</template>
<script lang="ts" setup >
import { ref, reactive ,computed, onMounted } from 'vue'
import prescriptionCard from "../components/prescriptionCard.vue"
import { MyPrescript } from '@/services/api/prescription';
import { onShow } from '@dcloudio/uni-app';
const isNextPageFinishedRef = ref(false)
const infoData = ref([])
const coursePageVO = {
    current:1,
    size:20,
    total:1
}
// onMounted(()=>{
//     myPrescriptList()
// })
async function onRefresh(){
    coursePageVO.current = 1
    coursePageVO.total = 1
    infoData.value = []
    isNextPageFinishedRef.value = false
    await myPrescriptList()
}
onShow(()=>{
  wx.showLoading({
        title: '加载中',
    })
    setTimeout(function () {
        wx.hideLoading()
    }, 2000)
   onRefresh()
})
async function myPrescriptList(){
		try{
			const resp = await MyPrescript({
              data:{
                // customerId:
              },
              pageVO: coursePageVO,
			})
      const _tempList = infoData.value
      infoData.value = [
            ..._tempList,...resp.records
        ]
      // infoData.value = resp.records
      coursePageVO.current = Number(resp.current)
      coursePageVO.size = Number(resp.size)
      coursePageVO.total = Number(resp.total)
		}
		catch(e){
			console.log(e);
		}
		
	}
  function handleLoad(){
    let currentSize = coursePageVO.current * coursePageVO.size
    let shouldIncrement = currentSize < coursePageVO.total ? true : false; 
    if(shouldIncrement){
        coursePageVO.current++
        myPrescriptList()
    }
}
</script>
<style scoped lang="scss" >
.list{
		box-sizing: border-box;
		width: 100vw;
		height: 100vh;
    background-color: #F8F8F8;
    padding-bottom: 30rpx;
  .card-list {
      height: 100%;
}
}
  .pres-wrapper{
    padding: 20rpx 20rpx 0rpx 20rpx;
    box-sizing: border-box;
  }
</style>