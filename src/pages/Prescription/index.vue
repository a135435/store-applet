<template>
  <view class="prescription-box">
    <Header title="补充开发信息"></Header>
    <Step static=2></Step>
    <view class="prescription-subject">
      <view class="title" style="font-size: 32rpx;color: #333333;line-height: 40rpx;font-weight: 550;padding: 0 24rpx">
        <text>
          用药人信息
        </text>
      </view>
      <view>
        <van-field  :border="false" :value="form.name"
                    placeholder="输入姓名" :error-message="errors.name">
          <view slot="label" class="label">
            <text class="requiredIcon">*</text> 收件人
          </view>
        </van-field>
        <van-field  :border="false" :value="form.relation" :error-message="errors.relation">
          <view slot="label" class="label"> <text class="requiredIcon">*</text> 与您关系</view>
          <view slot="right-icon"><van-icon name="arrow" @click="onClickshow1"/></view>
          <view slot="input" class="phoneInput">
            <input type="text" disabled placeholder="本人" @click="onClickshow1">
          </view>
        </van-field>
        <van-field  :border="false" :value="form.name"
                    placeholder="输入身份证号码" :error-message="errors.name">
          <view slot="label" class="label">
            <text class="requiredIcon">*</text> 身份证号码
          </view>
        </van-field>
        <van-field  :border="false" :value="form.name"
                    placeholder="输入姓名" :error-message="errors.name">
          <view slot="label" class="label">
            <text class="requiredIcon">*</text> 手机号码
          </view>
          <view slot="input" class="phoneInput">
            <view>+86</view>
            <input type="text" placeholder="输入号码">
          </view>
        </van-field>
      </view>
      <view class="title" style="font-size: 32rpx;color: #333333;line-height: 40rpx;font-weight: 550;padding: 0 24rpx">
        <text>
          病史与当前阶段
        </text>
      </view>
      <view>
        <van-field :border="false" :value="form.relation" :error-message="errors.relation">
          <view slot="label" class="label">
            <text class="requiredIcon">*</text> 疾病史
          </view>
          <view slot="right-icon"><van-icon name="arrow" @click="onClickshow2"/></view>
          <view slot="input" class="phoneInput">
            <input type="text" disabled @click="onClickshow2">
          </view>
        </van-field>
        <view class="field">
          <view class="label">
            <text class="requiredIcon">*</text> 当前阶段
            <view class="box">
              <view class="button check">
                无特殊情况
              </view>
              <view class="button">
                备孕
              </view>
              <view class="button">
                妊娠(怀孕中)
              </view>
              <view class="button">
                哺乳期
              </view>
            </view>
          </view>
        </view>
      </view>
      <view class="title" style="font-size: 32rpx;color: #333333;line-height: 40rpx;font-weight: 550;padding: 0 24rpx">
        <text>
          商品相关病症
        </text>
        <text>
          商品:{{2}}
        </text>
      </view>
      <view class="card"
            v-for="(card,card_index) in data"
            :key="card_index">
        <view class="card-top">
          <view class="card-left">
            <van-image width="120rpx" fit="contain" height="120rpx" src="../../../static/images/复制.png" />
          </view>
          <view class="card-right">
            <view class="card-text">
              <view class="item-title" style="margin-right: auto">
                <text>{{card.name}}</text>
              </view>
            </view>
            <view class="card-text">
              <view class="item-desc" style="margin-right: auto">
                <text>{{card.desc}}</text>
              </view>
            </view>
          </view>
        </view>
        <view >
          <view class="card-desc check">高脂血症及动脉粥样硬化引起的辅助治疗</view>
          <view class="card-desc">高脂血症及动脉粥样硬化引起的辅助治疗</view>
          <view class="card-desc">高脂血症及动脉粥样硬化引起的辅助治疗</view>
        </view>
      </view>
    </view>
    <view class="prescription-operation">
      <view class="prescription-button">
        <van-button color="linear-gradient(90deg,#FF8B03 0%,#FF4E01 100%)" round type="default">提交信息并开方</van-button>
      </view>
    </view>
    <van-popup :show="show1" round position="bottom" :zIndex="999" :close="onClose1">
      <van-picker :columns="columns" @confirm="onFinish1" @cancel="onClose1" show-toolbar="true" title="请选择关系"/>
    </van-popup>
<!--    <van-popup :show="show1" round position="bottom" :zIndex="999" :close="onClose1">-->
<!--      <van-cascader-->
<!--          v-if="show1"-->
<!--          title="请选择与本人的关系"-->
<!--          :options="options"-->
<!--          active-color="#ee0a24"-->
<!--          :close="onClose1"-->
<!--          :finish="onFinish1"-->
<!--      />-->
<!--    </van-popup>-->
    <van-action-sheet :show="show2" title="疾病史" :zIndex="999" @close="onClose2">
      <view  class="medical_history_box">
        <view class="box">
          <view class="left">过往病史</view>
          <view class="right">
            <van-radio-group direction="horizontal">
              <van-radio checked-color="#FF4D00" name="true">有</van-radio>
              <van-radio checked-color="#FF4D00" name="false">无</van-radio>
            </van-radio-group>
          </view>
        </view>
        <view class="box">
          <view class="left">过敏史</view>
          <view class="right">
            <van-radio-group direction="horizontal">
              <van-radio checked-color="#FF4D00" name="true">有</van-radio>
              <van-radio checked-color="#FF4D00" name="false">无</van-radio>
            </van-radio-group>
          </view>
        </view>
        <view class="box">
          <view class="left">家族病史</view>
          <view class="right">
            <van-radio-group direction="horizontal">
              <van-radio checked-color="#FF4D00" name="true">有</van-radio>
              <van-radio checked-color="#FF4D00" name="false">无</van-radio>
            </van-radio-group>
          </view>
        </view>
        <view class="box">
          <view class="left">肝功能</view>
          <view class="right">
            <van-radio-group direction="horizontal">
              <van-radio checked-color="#FF4D00" name="1">有</van-radio>
              <van-radio checked-color="#FF4D00" name="2">无</van-radio>
            </van-radio-group>
          </view>
        </view>
        <view class="box">
          <view class="left">肾功能</view>
          <view class="right">
            <van-radio-group direction="horizontal">
              <van-radio checked-color="#FF4D00" name="true">有</van-radio>
              <van-radio checked-color="#FF4D00" name="false">无</van-radio>
            </van-radio-group>
          </view>
        </view>
      </view>
    </van-action-sheet>
  </view>
</template>
<script setup lang="ts">
import { ref } from "vue"
import Header from "@/pages/Prescription/components/Header.vue";
import Step from "@/pages/Prescription/components/Step.vue";
// 表单信息
const form = ref({
  name:'',
  relation:'',
  active:1,
  showModal:false
})
const options = ref([
  {
    text: '浙江省',
    value: '330000',
    children: [{ text: '杭州市', value: '330100' }],
  },
  {
    text: '江苏省',
    value: '320000',
    children: [{ text: '南京市', value: '320100' }],
  },
])
const data = ref(
    [
      {
        images:"../../../static/images/success.png",
        name:"商品名称XXX",
        unit:50,
        quantity:2,
        desc:"两盒一疗程"
      },
      {
        images:"../../../static/images/success.png",
        name:"商品名称",
        unit:50,
        quantity:2,
        desc:"两盒一疗程"
      },
      {
        images:"../../../static/images/success.png",
        name:"商品名称",
        unit:50,
        quantity:2,
        desc:"两盒一疗程"
      }
    ]
)
const columns = ref([
    '本人',
    '他人',
    '亲属'
])
const show1 = ref(false)
const show2 = ref(false)
// 错误信息
const errors = {
  name:'',
  relation:'',
}
const showModal = ref<boolean>(false)
const showModelClick = () =>{
  console.log(showModal.value)
  showModal.value = true
}
const jumpBack = () => {
  console.log('订单详情')
  uni.navigateBack()
}
const onClickshow1 = () => {
  show1.value = true
}
const onClickshow2 = () => {
  show2.value = true
}
const onFinish1 = (event) => {
  const { picker, value, index } = event.detail;
  console.log(`当前值：${value}, 当前索引：${index}`);
  show1.value = false
}
const onFinish2 = (event) => {
  const { picker, value, index } = event.detail;
  console.log(`当前值：${value}, 当前索引：${index}`);
  show2.value = false
}
const onClose1 = () => {
  show1.value = false
}
const onClose2 = () => {
  show2.value = false
}
</script>

<style lang="scss" scoped>
$bot:108rpx;
$top:90rpx;
.prescription-box{
  width: 100vw;
  height: 100vh;
  z-index: -999;
  background-image: linear-gradient(to bottom, #FFECD7, #ffffff);;
}
.prescription-subject{
  position: fixed;
  background: #FFFFFF;
  border-radius: 32rpx 32rpx 0 0;
  width: 100vw;
  height: calc(100% - 208rpx - 120rpx);
  padding: 24rpx 0 121rpx 0;
  top: 248rpx;
  overflow: auto;
  z-index: 200;
}
.prescription-operation{
  z-index: 200;
  position: fixed;
  width: 100vw;
  bottom: 0;
}
.commodity-message{
  background-color: #FFFFFF;
  border-radius: 20rpx;
  padding: 16rpx 24rpx;
  margin: 20rpx 24rpx;
}
.commodity-message view{
  margin: 10rpx 0;
  padding: 12rpx 0;
}
.prescription-message{
  display: flex;
  align-items: center; /* 垂直居中 */
  justify-content: center; /* 水平居中（如果需要） */
  background-color: #FFFFFF;
  color: #333333;
  font-size: 24rpx;
  border-radius: 20rpx;
  padding: 16rpx 24rpx;
  margin: 20rpx 24rpx;
}
.prescription-button{
  position: fixed;
  left: 0;
  bottom: 0;
  width: 100%;
  box-sizing: border-box;
  padding:20rpx;
  background: #fff;
  ::v-deep button{
    width: 100%;
    height: 80rpx;
    color: #fff !important;
  }
}

.red-icon{
  width: 16rpx;
  height: 16rpx;
  margin-left: 6rpx;
  background: #FF4D00;
  border-radius: 16rpx;
}
.label {
  line-height: 80rpx;
  .requiredIcon {
    color: #FF4D00;
  }
}
.prescription-subject{
  .field{
    padding: 20rpx 32rpx;
    line-height: 40px;
    font-size: 28rpx;
    .box{
      display: flex;
      .button{
        font-size: 24rpx;
        padding: 14rpx 24rpx;
        line-height: 32rpx;
        margin-right: 16rpx;
        background: #F8F8F8;
        color: #333333;
        border-radius: 8rpx;
      }

    }
  }
  .phoneInput {
    display: flex;
    align-items: center;
    view {
      margin-right: 20rpx;
    }
    input {
      line-height: 80rpx !important;
      height: 80rpx;
    }
  }
  .detailAddress {
    ::v-deep textarea{
      line-height: 80rpx;
      background: #F8F8F8;
      padding: 20rpx;

    }
  }
  .defaultSet{
    font-size: 28rpx;
    display: flex;
    justify-content: space-between;
    padding: 20rpx;

  }
  ::v-deep .van-field__body--text {
    height: 80rpx;
    background: #F8F8F8;
    padding: 20rpx;
    width: 90%;
    box-sizing: border-box;
  }

  ::v-deep .van-field__label {
    line-height: 80rpx !important;
  }
  ::v-deep .van-cell-index--van-cell{
    padding: unset;
    padding: 20rpx 0rpx;
  }
}
.medical_history_box{
  width: 90%;
  padding: 0 5%;
  .box{
    width: 100%;
    height: 48rpx;
    margin: 48rpx 0;
    color: #333333 ;
    .left{
      float: left;
    }
    .right{
      float: right;
    }
  }
}
.card{
  display: flex;
  flex-direction: column;
  margin: 10rpx 12rpx;
  .card-top{
    display: flex;
    justify-content: space-between;
    margin: 10rpx 12rpx;
    width: 100%;
    .card-right{
      display: flex;
      width: 80%;
      flex-direction: column;
      .card-text{
        width:100%;
        margin-bottom: 10rpx;
        display: flex;
        justify-content: space-between;
      }
      .item-title{
        font-size: 26rpx;
        font-weight: 600;
      }
      .item-desc{
        font-size: 22rpx;
        font-weight: 600;
        color: #C4C4C4;
      }
    }
    .card-left{
      display: flex;
      width: 20%;
      flex-direction: column;
    }
  }
  .card-desc{
    width: calc(100% - 64rpx) ;
    margin: 16rpx 24rpx;
    padding: 16rpx 0 24rpx 16rpx;
    background: #F8F8F8;
    border-radius: 8rpx;
    color: #333333;
    font-size: 24rpx;

  }
}
.check{
  background-color: #FFEDE5 !important;
  color: #FF4D00 !important;
  border: 2rpx solid #FF4D00;
}
</style>