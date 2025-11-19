<template>
    <Navigation navBackgroundColor="transparent"  @arrowLeftHander="arrowLeftHander">
        <template #center v-if="isPaidMember" >付费会员</template>
    </Navigation>
    <view class="paidMember-page" v-if="isPaidMember" >
        <image
            :src="paidPageBg"
            mode="scaleToFill"
            class="paidPageBg"
        />
        <view class="paidMember-content" >
            <view class="from-input-item" >
                <view class="from-input-item-title" >企业名称</view>
                <view class="from-input-item-content" > <input type="text" v-model="form.companyName" placeholder="请输入企业名称" ></view>
            </view>
            <view class="from-input-item" >
                <view class="from-input-item-title" >法人姓名</view>
                <view class="from-input-item-content" > <input type="text" v-model="form.legalPersonName" placeholder="请输入法人姓名" ></view>
            </view>
            <view class="from-input-item" >
                <view class="from-input-item-title" >法人身份证</view>
                <view class="from-input-item-content" > <input type="text" v-model="form.legalPersonIdNo" placeholder="请输入法人身份证号" ></view>
            </view>
            <view class="from-input-item" >
                <view class="from-input-item-title" >法人电话</view>
                <view class="from-input-item-content" > <input type="text" v-model="form.legalPersonMobile" placeholder="请输入法人电话号" ></view>
            </view>
            <view class="from-input-item" >
                <view class="from-input-item-title" >实际经营人姓名</view>
                <view class="from-input-item-content" > <input type="text" v-model="form.actualOperatorName" placeholder="请输入实际经营人姓名" ></view>
            </view>
            <view class="from-input-item" >
                <view class="from-input-item-title" >实际经营人身份证号</view>
                <view class="from-input-item-content" > <input type="text" v-model="form.actualOperatorIdNo" placeholder="请输入实际经营人身份证号" ></view>
            </view>
            <view class="from-input-item" >
                <view class="from-input-item-title" >实际经营人电话</view>
                <view class="from-input-item-content" > <input type="text" v-model="form.actualOperatorMobile" placeholder="请输入实际经营人电话" ></view>
            </view>
            <view class="from-input-item" >
                <view class="from-input-item-title" >佣金收款银行账号</view>
                <view class="from-input-item-content" > <input type="text" v-model="form.actualOperatorMobile" placeholder="请输入银行账号" ></view>
            </view>
            <view class="from-input-item" >
                <view class="from-input-item-title" >银行名称</view>
                <view class="from-input-item-content" > <input type="text" v-model="form.actualOperatorMobile" placeholder="请输入开户行名称" ></view>
            </view>
            <view class="from-input-item" >
                <view class="from-input-item-title" >银行账户名</view>
                <view class="from-input-item-content" > <input type="text" v-model="form.actualOperatorMobile" placeholder="请输入账户名称" ></view>
            </view>
            <view class="from-input-item" >
                <view class="from-input-item-title" >佣金收款人身份证号</view>
                <view class="from-input-item-content" > <input type="text" v-model="form.actualOperatorMobile" placeholder="请输入佣金收款人身份证号" ></view>
            </view>
            <view class="from-upLoader-item" >
                <view class="from-upLoader-item-title" >证照上传</view>
                <view class="from-upLoader-item-content-desc" >请上传营业执照、法人身份证、佣金银行卡、卡主身份证、实际经营人身份证</view>
                <view class="from-upLoader-item-content" >
                    <van-uploader
                        accept="image"
                        ref="img"
                        max-count="20"
                        :multiple="true"
                        v-model:file-list="form.license"
                        @after-read="afterRead"
                        @delete="delImg"
                    >
                        <view class="upload-custom-icon" v-if="!isExceedLimit">
                            <van-icon name="plus" color="#666666" size="32rpx" />
                        </view>
                    </van-uploader>
                </view>
            </view>

            <view class="submit-btn-wrapper" >
                <van-checkbox
                    :value="form.msg_active"
                    @change="form.msg_active = !form.msg_active"
                    icon-size="28rpx"
                    class="submit-btn-checkbox"
                >
                    我已阅读并同意
                    <text style="color: #1677ff" @click="toAgreement">《推客合作协议》</text>
                    <text style="color: #1677ff" @click="toAgreement">《推客承诺书》</text>
                </van-checkbox>
                <view class="submit-btn" >
                    <view class="submit-btn-giftPoints" >赠送2980积分</view>
                    <view class="submit-btn-content" >
                        <view class="submit-btn-content-left" >会员费
                            <text class="submit-btn-content-left-price" >￥298</text>
                            /年
                        </view>
                        <view class="submit-btn-content-right" :style="{backgroundImage: `url(${payButtonBg})`}" >
                            &nbsp;&nbsp;&nbsp;立即支付
                        </view>
                    </view>
                </view>
            </view>
        </view>
    </view>
    <view class="paidMemberInfo-page" v-else :style="customStyle" >
        <view class="paidMemberInfo-content" >
            <view class="paidMemberInfo-content-title" >中粮集团股份有限公司</view>
            <view class="paidMemberInfo-content-validPeriod" >
                <view class="paidMemberInfo-content-validPeriod-title" >会员有效期</view>
                <view class="paidMemberInfo-content-validPeriod-time" >开始时间：2023.01.01-2024.01.01</view>
                <view class="paidMemberInfo-content-validPeriod-time" >截止时间：2023.01.01-2024.01.01</view>
            </view>
        </view>

        <view class="paidMemberInfo-content-agreement" >
            <text>《推客合作协议》</text>
            <text>《推客承诺书》</text>
        </view>
    </view>
</template>
<script setup lang="ts">
import { ref, reactive, computed } from 'vue';
import Navigation from "@/components/Navigation/index.vue"
import { navigateBack } from "@/routes/utils/navigateUtils";
import paidPageBg from "@/static/images/user/paidPageBg.png";
import payButtonBg from "@/static/images/user/payButtonBg.png";
import { uploadImg } from "@/services/api/upload";
import { getPaidMemberConfig, type PaidMemberConfigDTO } from "@/services/api/user";
import { useRectInfo } from "@/hooks";
import { onLoad } from '@dcloudio/uni-app';
const { rectInfo } = useRectInfo()

const customStyle = computed(() => {
    const { mBSize, rectbtnHeight, mTSize } = rectInfo.value
    return {
        paddingTop: `${mBSize + rectbtnHeight + mTSize}px`,
    }
})

const isPaidMember = ref(false)
onLoad((e) => {
    isPaidMember.value = e.isPaidMember == '1'
    getPaidMemberConfigFn()
})

/** 获取付费会员配置 */
const paidMemberConfig = ref({})
const getPaidMemberConfigFn = async () => {
    try {
        const res = await getPaidMemberConfig()
        console.log(res,'获取付费会员配置');
        // paidMemberConfig.value = res
    } catch (error) {
        uni.showToast({
            title: `获取付费会员配置失败${error}`,
            icon: "none",
        });
    }
}

const form = reactive({
    // 企业名称
    companyName:'',
    // 法人姓名
    legalPersonName:'',
    // 法人身份证号
    legalPersonIdNo:'',
    // 法人电话号
    legalPersonMobile:'',
    // 实际经营人姓名
    actualOperatorName:'',
    // 实际经营人身份证号
    actualOperatorIdNo:'',
    // 实际经营人电话号
    actualOperatorMobile:'',
    // 佣金收款银行账号
    bankAccount:'',
    // 银行名称
    bankName:'',
    // 银行账户名
    bankAccountName:'',
    // 佣金收款人身份证号
    bankAccountPersonIdNo:'',
    // 证照上传
    license:[],
    // 是否同意协议
    msg_active:false
})

const arrowLeftHander  = ()=>{
    navigateBack()
}

const img = ref(null);
const isExceedLimit = computed(() => {
  return form.license.length >= 20;
});
/** 上传图片 */
const afterRead = async (event) => {
  console.log(event, "event");
  try {
    uni.showLoading({
      title: "上传中...",
      mask: true,
    });
    const { file } = event.detail;
    for (const e of file) {
      const src = (await uploadImg({
        filePath: e.url,
      })) as string;
      form.license.push(src);
      img.value.data.lists.push({
        url: e.url,
        isImage: true,
        isVideo: false,
        deletable: true,
      });
      img.value.setData({ lists: img.value.data.lists });
    }
    if (img.value.data.lists.length >= 20) {
      img.value.setData({ showUpload: false });
    }
    uni.hideLoading();
  } catch (e) {
    uni.hideLoading();
    uni.showToast({
      title: `上传图片失败${e}`,
      icon: "none",
    });
  }
};
/** 删除图片 */
const delImg = (event: any) => {
  const { index } = event.detail;
  form.license.splice(index, 1);
  img.value.data.lists.splice(index, 1);
  img.value.setData({ lists: img.value.data.lists });
};

/** 跳转协议 */
const toAgreement = () => {

}

</script>
<style scoped lang="scss" >
// 付费页
.paidMember-page{
    .paidPageBg{
        width: 100%;
        height: 500rpx;
    }
    .paidMember-content{
        width: 100%;
        box-sizing: border-box;
        padding:20rpx 32rpx 200rpx 32rpx;
        border-radius: 24rpx 24rpx 0rpx 0rpx;
        position: relative;
        top: -30rpx;
        background: #FFFFFF;
        .from-input-item{
            width: 100%;
            box-sizing: border-box;
            padding: 20rpx 0rpx;
            .from-input-item-title{
                font-size: 32rpx;
                color: #333333;
                line-height: 33rpx;
                margin-bottom: 24rpx;
            }
            .from-input-item-content{
                width: 100%;
                height: 90rpx;
                font-size: 28rpx;
                color: #333333;
                line-height: 33rpx;
                background: #F8F8F8;
                border-radius: 16rpx 16rpx 16rpx 16rpx;
                padding: 24rpx;
                box-sizing: border-box;
            }
        }
        .from-upLoader-item{
            width: 100%;
            box-sizing: border-box;
            padding: 20rpx 0rpx;
            .from-upLoader-item-title{
                font-size: 32rpx;
                color: #333333;
                line-height: 33rpx;
                margin-bottom: 8rpx;
            }
            .from-upLoader-item-content-desc{
                color: #666666;
                font-size: 24rpx;
            }
            .from-upLoader-item-content{
                margin-top: 24rpx;
                .upload-custom-icon {
                    width: 150rpx;
                    height: 150rpx;
                    border: 4rpx dashed #e5e6eb;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    border-radius: 8rpx;
                    font-size: 32rpx;
                    font-weight: bold;
                }
                :deep(.van-uploader__preview-delete) {
                    .van-uploader__preview-delete-icon {
                    font-size: 30rpx;
                    }
                    &::after {
                    content: "";
                    height: 27rpx !important;
                    width: 27rpx !important;
                    border-radius: 50% !important;
                    background: #666666 !important;
                    }
                }
            }
        }
        .submit-btn-wrapper{
            width: calc(100% - 64rpx);
            box-sizing: border-box;
            padding: 20rpx 0rpx;
            position: fixed;
            bottom: 0rpx;
            background: #FFFFFF;
            z-index: 97;
            .submit-btn-checkbox{
                font-size: 24rpx;
                color: #333333;
                line-height: 33rpx;
            }
            .submit-btn{
                width: 100%;
                align-items: center;
                justify-content: space-between;
                box-sizing: border-box;
                position: relative;
                margin-top: 30rpx;
                
                .submit-btn-giftPoints{
                    font-size: 24rpx;
                    color: #FFFFFF;
                    line-height: 33rpx;
                    background: #FF4747;
                    border-radius: 20rpx 20rpx 20rpx 0rpx;
                    position: absolute;
                    padding: 4rpx 30rpx;
                    box-sizing: border-box;
                    top: -20rpx;
                }
                .submit-btn-content{
                    height: 88rpx;
                    background: #464959;
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    border-radius: 20rpx;
                    
                    .submit-btn-content-left{
                        font-size: 24rpx;
                        color: #FFFFFF;
                        line-height: 33rpx;
                        padding: 28rpx ;
                        flex: 1;
                        .submit-btn-content-left-price{
                            font-size: 32rpx;
                        }
                    }
                    .submit-btn-content-right{
                        width: 298rpx;
                        font-size: 32rpx;
                        color: #FFFFFF;
                        line-height: 33rpx;
                        height: 100%;
                        background-size: 100% 100%;
                        background-repeat: no-repeat;
                        background-position: center;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                    }
                }
            }
        }
    }
}

// 已付费 会员信息页
.paidMemberInfo-page{
    width: 100%;
    background: #FFFFFF;
    padding: 48rpx 64rpx;
    box-sizing: border-box;
    .paidMemberInfo-content{
        margin-top: 56rpx;
        width: 100%;
        .paidMemberInfo-content-title{
            font-size: 36rpx;
            color: #333333;
            margin-bottom: 48rpx;
            font-weight: bold;
        }
        .paidMemberInfo-content-validPeriod{
            width: 100%;
            .paidMemberInfo-content-validPeriod-title{
                font-size: 32rpx;
                color: #333333;
                line-height: 33rpx;    
                margin-bottom: 24rpx;
            }
            .paidMemberInfo-content-validPeriod-time{
                font-size: 28rpx;
                line-height: 38rpx;
                color: #666666;
            }
        }
    }
    .paidMemberInfo-content-agreement{
        width: 100%;
        text-align: center;
        font-size: 24rpx;
        color: #1677FF;
        position: fixed;
        bottom: 100rpx;
        left: 0rpx;
    }
}
</style>