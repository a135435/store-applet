import {computed} from "vue";

export default function () {
    // 原因
    const cause = [
        '拍错/多拍',
        '不想要了',
        '无快递信息',
        '包裹为空',
        '已拒签包裹',
        '快递长时间未送达',
        '与商品描述不符',
        '质量问题',
        '卖家发错货',
        '三无产品',
        '假冒产品',
        '其他',
    ]

    const refundObj = {
        code:'',
        status:1,
        payType:1,
        money:0,
        payedMoney:0,
        cashOnDelivery:0,
        onlinePayment:0,
        mobile:''
    }

    // 退款金额
    const refund_Status = ((val,data) => {
        // val 退款方式
        switch (data.payType) {
                // 在线支付
                case 1:
                    return (data.onlinePayment/100).toFixed(2)
                // 物流代收
                case 2:
                    return (data.cashOnDelivery/100).toFixed(2)
                // 支付定金
                case 3:
                    switch (data.status) {
                        // 代发货
                        case 2:
                            return (data.onlinePayment/100).toFixed(2)
                        // 待收货
                        case 3:
                            // 仅退款
                            if (val == '1'){
                                return (data.onlinePayment/100).toFixed(2)
                            }else if(val == '2'){
                                return (data.money/100).toFixed(2)
                            }else {
                                return 0.00
                            }
                        // 已完成
                        case 4:
                            return (data.money/100).toFixed(2)
                    }
            }
    })

    // 金额拼接
    const money_str = computed(()=>{
        return (val)=>{
            return '￥' + val
        }
    })
    // 退款原因状态
    // const refund_Status = computed(() => {
    //     let current = true
    //     let status_list1 = ['1',]
    //     let status_list2 = []
    //     let status_list3 = []
    //     return(val,item)=>{
    //         switch (val) {
    //             case '1':
    //                 current = status_list1.includes(item)
    //                 break
    //             case '2':
    //                 current = status_list2.includes(item)
    //                 break
    //             case '3':
    //                 current = status_list3.includes(item)
    //                 break
    //         }
    //         return current;
    //     }
    // })
    // 取消订单提交表单
    const CancelFrom = {
        cause:1,
        causeName:'',
        specificReason:'',
        phone:'',
        sale:'1',
        refundAmount:0
    }

    return {
        cause,
        CancelFrom,
        refundObj,
        refund_Status,
        money_str
    }
}