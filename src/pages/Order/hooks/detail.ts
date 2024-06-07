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

    // 取消订单提交表单
    const CancelFrom = {
        cause:0,
        causeName:'',
        specificReason:'',
        phone:''
    }

    return {
        cause,
        CancelFrom
    }
}