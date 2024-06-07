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
        status:null,
        payType:'',
        money:0,
        payedMoney:0,
        cashOnDelivery:0,
        onlinePayment:0,
        mobile:''
    }

    // 退款金额
    const refund_Status = computed(() => {
        return(val,data)=>{
            switch (val) {
                case '1':
                    return data
                case '2':
                    return '物流代收金额'
                case '3':
                    return '在线支付金额'
            }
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
        cause:0,
        causeName:'',
        specificReason:'',
        phone:''
    }

    return {
        cause,
        CancelFrom,
        refundObj
    }
}