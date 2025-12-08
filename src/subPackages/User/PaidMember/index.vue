<template>
    <Navigation navBackgroundColor="transparent"  @arrowLeftHander="arrowLeftHander">
        <template #center v-if="isPaidMember || isWaitPayOrAudit" >付费会员</template>
    </Navigation>
	<van-loading v-if='isLoadingRef' type="spinner" style="position: absolute;top:50%;left: 50%;transform: translate(-50%,-50%);"/>
    <template v-else >
    <!-- 未申请 信息填写页 -->
    <view class="paidMember-page" v-if="!isPaidMember && !isWaitPayOrAudit" >
        <image
            :src="paidMemberConfig.headerImageCdn"
            mode="scaleToFill"
            class="paidPageBg"
        />
        <view class="paidMember-content" >
            <view class="from-input-item" >
                <view class="from-input-item-title" >企业名称</view>
                <view class="from-input-item-content" > <input type="text" v-model="form.enterpriseName" maxlength="100" placeholder="请输入企业名称" ></view>
            </view>
            <view class="from-input-item" >
                <view class="from-input-item-title" >法人姓名</view>
                <view class="from-input-item-content" > <input type="text" v-model="form.legalPersonName" maxlength="100" placeholder="请输入法人姓名" ></view>
            </view>
            <view class="from-input-item" >
                <view class="from-input-item-title" >法人身份证</view>
                <view class="from-input-item-content" > <input type="text" v-model="form.legalPersonIdCard" maxlength="100" placeholder="请输入法人身份证号" ></view>
            </view>
            <view class="from-input-item" >
                <view class="from-input-item-title" >法人电话</view>
                <view class="from-input-item-content" > <input type="text" v-model="form.legalPersonPhone" maxlength="100" placeholder="请输入法人电话号" ></view>
            </view>
            <view class="from-input-item" >
                <view class="from-input-item-title" >实际经营人姓名</view>
                <view class="from-input-item-content" > <input type="text" v-model="form.actualOperatorName" maxlength="100" placeholder="请输入实际经营人姓名" ></view>
            </view>
            <view class="from-input-item" >
                <view class="from-input-item-title" >实际经营人身份证号</view>
                <view class="from-input-item-content" > <input type="text" v-model="form.actualOperatorIdCard" maxlength="100" placeholder="请输入实际经营人身份证号" ></view>
            </view>
            <view class="from-input-item" >
                <view class="from-input-item-title" >实际经营人电话</view>
                <view class="from-input-item-content" > <input type="text" v-model="form.actualOperatorPhone" maxlength="100" placeholder="请输入实际经营人电话" ></view>
            </view>
            <view class="from-input-item" >
                <view class="from-input-item-title" >佣金收款银行账号</view>
                <view class="from-input-item-content" > <input type="text" v-model="form.commissionBankAccount" maxlength="100" placeholder="请输入银行账号" ></view>
            </view>
            <view class="from-input-item" >
                <view class="from-input-item-title" >银行名称</view>
                <view class="from-input-item-content" > <input type="text" v-model="form.bankName" maxlength="100" placeholder="请输入开户行名称" ></view>
            </view>
            <view class="from-input-item" >
                <view class="from-input-item-title" >银行账户名</view>
                <view class="from-input-item-content" > <input type="text" v-model="form.bankAccountName" maxlength="100" placeholder="请输入账户名称" ></view>
            </view>
            <view class="from-input-item" >
                <view class="from-input-item-title" >佣金收款人身份证号</view>
                <view class="from-input-item-content" > <input type="text" v-model="form.commissionPayerIdCard" maxlength="100" placeholder="请输入佣金收款人身份证号" ></view>
            </view>
            <view class="from-upLoader-item" >
                <view class="from-upLoader-item-title" >证照上传</view>
                <view class="from-upLoader-item-content-desc" >{{paidMemberConfig.licenseUploadTip}}</view>
                <view class="from-upLoader-item-content" >
                    <van-uploader
                        accept="image"
                        ref="img"
                        max-count="20"
                        :multiple="true"
                        v-model:file-list="form.licensePhotos"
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
                    <text style="color: #1677ff" @click.stop="toAgreement(AgreementEnum.cooperationAgreement)">《推客合作协议》</text>
                    <text style="color: #1677ff" @click.stop="toAgreement(AgreementEnum.recommendationNotice)">《推客承诺书》</text>
                </van-checkbox>
                <view class="submit-btn" >
                    <view class="submit-btn-giftPoints" v-if="paidMemberConfig.giftPoints > 0" >赠送{{ paidMemberConfig.giftPoints }} 积分</view>
                    <view class="submit-btn-content" >
                        <view class="submit-btn-content-left" >
                            <text class="submit-btn-content-left-price" >￥{{ paidMemberConfig.memberFee / 100 }}</text>
                            <text class="submit-btn-content-left-validPeriod" >（有效期{{ paidMemberConfig.validPeriod }}年）</text>
                        </view>
                        <view class="submit-btn-content-right" :style="{backgroundImage: `url(${payButtonBg})`}" @click="submit" >
                            &nbsp;&nbsp;&nbsp;提交申请
                        </view>
                    </view>
                </view>
            </view>
        </view>
    </view>
    <!-- 已申请 会员信息页 -->
    <view class="paidMemberInfo-page" v-if="isPaidMember" :style="customStyle" >
        <view class="paidMemberInfo-content" >
            <view class="paidMemberInfo-content-title" >{{paidMemberInfo.enterpriseName}}</view>
            <view class="paidMemberInfo-content-validPeriod" >
                <view class="paidMemberInfo-content-validPeriod-title" >会员有效期</view>
                <view class="paidMemberInfo-content-validPeriod-time" >开始时间：{{paidMemberInfo.memberValidFromTime}}</view>
                <view class="paidMemberInfo-content-validPeriod-time" >截止时间：{{paidMemberInfo.memberValidToTime}}</view>
            </view>
        </view>

        <view class="paidMemberInfo-content-agreement" >
            <text @click="toAgreement(AgreementEnum.cooperationAgreement)" >《推客合作协议》</text>
            <text @click="toAgreement(AgreementEnum.recommendationNotice)" >《推客承诺书》</text>
        </view>
    </view>
    <!-- 待审核页 -->
    <view class="wait-auth-page" :style="customStyle" v-if="payStatusRef == PaidMemberPayStatusEnum.WaitAudit" >
        <image
            :src="waitAuth"
            mode="scaleToFill"
            class="waitAuthBg"
        />
        <view class="wait-auth-desc" >资料已提交，请等待后台审核</view>
    </view>
    <!-- 待支付页 -->
     <view class="wait-pay-page" v-if="payStatusRef == PaidMemberPayStatusEnum.WaitPay"  >
        <view class="wait-pay-price" >
                <price :price="form.memberFee" large-size="96rpx" smallSize="48rpx" color="black" />
        </view>
        <view class="wait-pay-desc" >会员信息已审核通过，请尽快支付</view>
        <van-button  type="info" round block @click="paidMemberWXPayFn(form.code)" >支付</van-button>
    </view>
    </template>
</template>
<script setup lang="ts">
import { ref, reactive, computed } from 'vue';
import Navigation from "@/components/Navigation/index.vue"
import { navigateBack } from "@/routes/utils/navigateUtils";
import paidPageBg from "@/static/images/user/paidPageBg.png";
import payButtonBg from "@/static/images/user/payButtonBg.png";
import waitAuth from "@/static/images/user/waitAuth.png";
import { uploadImg } from "@/services/api/upload";
import { getPaidMemberConfig, type PaidMemberConfigDTO, createPaidMemberOrder, getPaidMemberPayInfo, getPaidMemberHomePage } from "@/services/api/user";
import { GetRequestNo } from "@/services/api/payment";
import { useRectInfo } from "@/hooks";
import { onLoad } from '@dcloudio/uni-app';
const { rectInfo } = useRectInfo();
import { previewDocumentByUrl } from "@/utils/fileUtils";
import { usePaidMemberPay } from "./hooks/usePaidMemberPay";
import { IsPaidMemberStatusEnum, PaidMemberPayStatusEnum } from "./types";
import price from "@/components/PriceModal/price.vue"
/** 订单支付成功回调 */
const paidMemberOrderSuccess = async () => {
    uni.showToast({
        title: "支付成功",
        icon: "none",
    });
    getHistoryRecord()
    getPaidMemberHomePageFn();
    isPaidMember.value = true
}
const { paidMemberWXPayFn } = usePaidMemberPay(paidMemberOrderSuccess)

const customStyle = computed(() => {
    const { mBSize, rectbtnHeight, mTSize } = rectInfo.value
    return {
        paddingTop: `${mBSize + rectbtnHeight + mTSize}px`,
    }
});

const isLoadingRef = ref(false)

/** 校验表单 */
const validateForm = () => {
    if (!form.msg_active) {
        uni.showToast({
            title: "请阅读并同意协议",
            icon: "none",
        });
        return false;
    }
    const reg = /(^\d{15}$)|(^\d{18}$)|(^\d{17}(\d|X|x)$)/
    const phoneReg = /^1[3456789]\d{9}$/
    /* 任意一项为空都提示 */
    const keys = ["enterpriseName","legalPersonName","legalPersonIdCard","legalPersonPhone","actualOperatorName","actualOperatorIdCard","actualOperatorPhone","commissionBankAccount","bankName","bankAccountName","commissionPayerIdCard"]
    for (let i = 0; i < keys.length; i++) {
        if (!form[keys[i]]) {
            uni.showToast({
                title: "请填写完整信息",
                icon: "none",
            });
            return false;
        }
        // 校验身份证号
        if(keys[i] == 'legalPersonIdCard' || keys[i] == 'actualOperatorIdCard' || keys[i] == 'commissionPayerIdCard'){
            if (!reg.test(form[keys[i]])) {
                uni.showToast({
                    title: "请输入正确的身份证号",
                    icon: "none",
                });
                return false;
            }
        }
        // 校验手机号
        if(keys[i] == 'legalPersonPhone' || keys[i] == 'actualOperatorPhone'){
            if (!phoneReg.test(form[keys[i]])) {
                uni.showToast({
                    title: "请输入正确的手机号",
                    icon: "none",
                });
                return false;
            }
        }
    }
    return true;
}

/** 创建订单 */
const submit = () => {
    const isValidate = validateForm();
    // console.log(form, 'form',isValidate);
    if (!isValidate) return;
    wx.showLoading({
        title: "创建订单中...",
        mask: true,
    });
    GetRequestNo().then((res) => {
        const {
            memberFee,
            enterpriseName,
            legalPersonName,
            legalPersonIdCard,
            legalPersonPhone,
            actualOperatorName,
            actualOperatorIdCard,
            actualOperatorPhone,
            commissionBankAccount,
            bankName,
            bankAccountName,
            commissionPayerIdCard,
        } = form
        const params = {
            memberFee,
            enterpriseName,
            legalPersonName,
            legalPersonIdCard,
            legalPersonPhone,
            actualOperatorName,
            actualOperatorIdCard,
            actualOperatorPhone,
            commissionBankAccount,
            bankName,
            bankAccountName,
            commissionPayerIdCard,
            licensePhotos:form.licensePhotos.join(',')
        }
        // delete params.msg_active;
        // delete params.id;
        // delete params.licensePhotosCdn;
        // delete params.createTime;
        // delete params.updateTime;
        createPaidMemberOrder(params,res).then((res) => {
            const orderCode = res
            // paidMemberWXPayFn(orderCode)
            getHistoryRecord()
        }).catch(err => {
            uni.showToast({
                title: `创建订单失败:${err}`,
                icon: "none",
            });
            wx.hideLoading({noConflict:true})
        }).finally(() => {
            uni.hideLoading()
        })
    })
}

/** 协议书枚举 */
const enum AgreementEnum{
    cooperationAgreement = "cooperationAgreementCdn",
    recommendationNotice = "recommendationNoticeCdn"
}

const isPaidMember = ref(true)
onLoad((e) => {
    isPaidMember.value = e.isPaidMember == IsPaidMemberStatusEnum.Paid
    if (!isPaidMember.value) {
        getHistoryRecord()
    }else{
        getPaidMemberHomePageFn()
    }
});

/** 支付状态 */
const payStatusRef = ref<PaidMemberPayStatusEnum | null>(null)
/** 是否待支付或待审核状态 */
const isWaitPayOrAudit = computed(() => {
    return payStatusRef.value == PaidMemberPayStatusEnum.WaitAudit || payStatusRef.value == PaidMemberPayStatusEnum.WaitPay
})

/** 获取历史填写记录 */
const getHistoryRecord = async () => {
    isLoadingRef.value = true
    try {
        const res = await getPaidMemberPayInfo();
        Object.assign(form, res)
        form.licensePhotos = res?.licensePhotos ? res.licensePhotos.split(',') : []
        if (form?.licensePhotos?.length > 0) {
            setTimeout(() => {
                previewImg()
            }, 1000);
        }
        payStatusRef.value = res?.payStatus
        if (!isWaitPayOrAudit.value ) {
            getPaidMemberConfigFn()
        }
        isLoadingRef.value = false
    } catch (error) {
        console.log(error,'获取历史填写记录失败');
        
        // uni.showToast({
        //     title: `获取历史填写记录失败${error}`,
        //     icon: "none",
        // });
    }
}

/** 获取付费会员配置 */
const paidMemberConfig = ref({} as PaidMemberConfigDTO)
const getPaidMemberConfigFn = async () => {
    try {
        const res = await getPaidMemberConfig()
        paidMemberConfig.value = res
    } catch (error) {
        uni.showToast({
            title: `获取付费会员配置失败${error}`,
            icon: "none",
        });
    }
}

// 已付费会员信息
const paidMemberInfo = ref({} as any)
/** 获取付费会员主页 */
const getPaidMemberHomePageFn = async () => {
    try {
        isLoadingRef.value = true
        const res = await getPaidMemberHomePage();
        Object.assign(paidMemberInfo.value, res);
        isLoadingRef.value = false
    } catch (error) {
        uni.showToast({
            title: `获取付费会员主页失败${error}`,
            icon: "none",
        });
        setTimeout(() => {
            navigateBack()
        }, 1000);
    }
}

const form = reactive({
    // 企业名称
    enterpriseName:'',
    // 法人姓名
    legalPersonName:'',
    // 法人身份证号
    legalPersonIdCard:'',
    // 法人电话号
    legalPersonPhone:'',
    // 实际经营人姓名
    actualOperatorName:'',
    // 实际经营人身份证号
    actualOperatorIdCard:'',
    // 实际经营人电话号
    actualOperatorPhone:'',
    // 佣金收款银行账号
    commissionBankAccount:'',
    // 银行名称
    bankName:'',
    // 银行账户名
    bankAccountName:'',
    // 佣金收款人身份证号
    commissionPayerIdCard:'',
    // 证照上传
    licensePhotos:[],
    // 是否同意协议
    msg_active:false,
    licensePhotosCdn:'',
    memberFee:0
})


const arrowLeftHander  = ()=>{
    navigateBack()
}

const img = ref(null);
const isExceedLimit = computed(() => {
  return form.licensePhotos.length >= 20;
});

// 图片回显
const previewImg = () => {
    // const cdnPrefix = 'https://ktgoyiu.nxbmu3.cn';
    // const lists = ["/store/image/20251119/6e60db5836dff57f15c4c3c7a833547a.jpg"]
    const lists = form.licensePhotosCdn.split(',')
  img.value.data.lists = lists.map((item) => ({
    url: item,
    isImage: true,
    isVideo: false,
    deletable: true,
  }));
  img.value.setData({ lists: img.value.data.lists });
};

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
      form.licensePhotos.push(src);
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
  form.licensePhotos.splice(index, 1);
  img.value.data.lists.splice(index, 1);
  img.value.setData({ lists: img.value.data.lists });
};

/** 跳转协议 */
const toAgreement = async (agreement:AgreementEnum) => {
    const srcEndWith = paidMemberConfig.value[agreement]
    if (!srcEndWith) throw ('暂无内容');
    try{
      await previewDocumentByUrl(JSON.parse(srcEndWith).url)
    }catch(e){
        uni.showToast({
            title: `预览协议失败${e}`,
            icon: "none",
        });
    }
}

</script>
<style scoped lang="scss" >
@import '@/static/css/fonts.scss';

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
                            font-size: 48rpx;
                        }
                        .submit-btn-content-left-validPeriod{
                            font-size: 28rpx;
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

// 等待审核页
.wait-auth-page{
    width: 100%;
    background: #FFFFFF;
    padding: 48rpx 64rpx;
    box-sizing: border-box;
    text-align: center;
    .waitAuthBg{
        width: 492rpx;
        height: 492rpx;
    }
    .wait-auth-desc{
        font-size: 32rpx;
        line-height: 33rpx;    
        margin-bottom: 24rpx;
        text-align: center;
    }
}

// 待支付页
.wait-pay-page{
    width: 100%;
    background: #FFFFFF;
    padding: 400rpx 64rpx 0rpx 64rpx;
    box-sizing: border-box;
    .wait-pay-price{
        font-size: 64rpx;
        color: #333333;
        line-height: 33rpx;    
        margin-bottom: 64rpx;
        text-align: center;
    }
    .wait-pay-desc{
        font-size: 28rpx;
        color: #666666;
        line-height: 33rpx;    
        margin-bottom: 80rpx;
        text-align: center;
    }
    .wait-pay-btn{
        width: 100%;
        height: 88rpx;
        background: #464959;
        border-radius: 20rpx;
        font-size: 32rpx;
        color: #FFFFFF;
        line-height: 33rpx;
        text-align: center;
        line-height: 88rpx;
    }
}
</style>