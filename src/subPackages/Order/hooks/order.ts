import {computed, ref} from 'vue'
import {useCommon} from "@/hooks";
import { PrescriptionStatus } from "@/enum/orderTypesEnum";
const { jumpToUrl } = useCommon()
export default function () {
    // 按钮样式
    const customBtn_right = `margin-left: 16rpx;padding: 4rpx 24rpx;
    background-color: #ECF5FF;
    height:48rpx;
    font-size:24rpx;
    line-height:40rpx;
    color: #4DA4FF;
    border: none;
    font-weight:400;
    border-radius: 1998rpx;`

    const customBtn_left = `padding: 4rpx 24rpx;
    background-color: #F8F8F8;
    height:48rpx;
    font-size:24rpx;
    line-height:40rpx;
    color: #333333 ;
    border: none;
    font-weight:400;
    border-radius: 1998rpx;`

    // 订单状态数据列表
    const order_static = [
        {
            name:"",
            desc:"",
            background_image: '',
            images:""
        },
        {
            name:"待付款",
            desc:"你的订单未付款，请及时付款",
            background_image: 'linear-gradient(to bottom, #D3E6FF, #F8F8F8);',
            images:"../../../static/images/order/obligation.png"
        },
        {
            name:"待发货",
            desc:"你的订单正在安排发货",
            background_image: 'linear-gradient(to bottom, #D3E6FF, #F8F8F8);',
            images:"../../../static/images/order/shipments.png"
        },
        {
            name:"已发货",
            desc:"你的商品正在快马加鞭",
            background_image: 'linear-gradient(to bottom, #D3E6FF, #F8F8F8);',
            images:"../../../static/images/order/shipments.png"
        },
        {
            name:"交易成功",
            desc:"你的交易已完成",
            background_image: 'linear-gradient(to bottom, #D3E6FF, #F8F8F8);',
            images:"../../../static/images/order/trade_successfully.png"
        },
        {
            name:"交易取消",
            desc:"您的订单已取消交易",
            background_image: 'linear-gradient(to bottom, #FFDCE0, #F8F8F8);',
            images:"../../../static/images/order/Deal_cancelled.png"
        }
    ]
    // 订单物流轨迹
    const Order_Data_shipTracesDTO = {
        // 轨迹描述
        acceptStation : '',
        // 轨迹发生时间
        acceptTime : '',
        // 创建时间
        createTime : '',
        // 派件快递员
        deliveryMan : '',
        // 派件快递员手机号
        deliveryManTel : '',
        // 主键
        id : 0,
        // 轨迹节点所在城市
        location : '',
        // 订单编号
        orderCode : '',
        // 快递公司编码
        shipCompanyCode : '',
        // 轨迹状态。0=暂无轨迹信息；1=已揽收；2=在途中；3=签收；4=问题件；5=转寄；6=清关
        state : '',
        // 派件网点的名称
        station : '',
        // 派件网点的地址
        stationAdd : '',
        // 派件网点的电话
        stationTel : '',
        // 快递单号
        trackingNo : '',
        // 修改时间
        updateTime : '',
    }
    // 客户下单地址
    const Order_Data_customerAddressDTO = {
        //详细地址
        address:  '',
        //区县名
        area:  '',
        //区县 ID
        areaId:  0,
        //城市 ID
        cityId:  0,
        //城市名
        cityName:  '',
        //国家名
        company:  '',
        //国家 ID
        companyId:  0,
        //创建者
        createBy:  0,
        //创建时间
        createTime:  '',
        //客户 ID
        customerId:  0,
        //主键
        id:  0,
        //是否默认地址
        isDefault:  0,
        //是否快照
        isSnapshot:  0,
        //联系电话
        mobile:  '',
        //收件人姓名
        name:  '',
        //省份名
        province:  '',
        //省份 ID
        provinceId:  0,
        //镇街道名
        town:  '',
        //镇街道ID
        townId:  0,
        //更新人
        updateBy:  0,
        //更新时间
        updateTime:  '',
        // 微信昵称
        csWxNickname: '',
    }
    // 订单项
    const Order_Data_orderItemDTOList = [{
        // 数量
        count: 0,
         // 创建时间
        createTime: '',
        // 主键
        id:  0,
        // 是否处方药
        isPres: 0,
        // 订单 ID
        orderId: 0,
        //单价。单位分
        price: 0,
        // 商品 ID
        productId: 0,
         // 图片路径
        productImgPath: '',
        // 商品名称
        productName: '',
        // 通用名称
        productFrontName:'',
        // 规格 ID
        specId: 0,
        // 规格名称
        specName: '',
        // 积分
        exchangePoints: 0,
        exchangePrice:0,
        // 修改时间
        updateTime: '',
        // 每次购买数量上限
        upper: 0,
        // 商品类型 1=药品；2=疗法；3=普通商品
        type: 0,
        /** 药品类型 1=中药 2=西药 */
        medicineType: 0,
        /** 优惠后价格 */
        couponAfterPrice: 0
    }]
    //订单列表
    const order_List = [{
        code: "", // 订单编号
        id: 0, // 订单ID
        money: 0, // 总价格单位(分)
        wxPayNo: '', // 支付单号
        isShippingInfoPushWx: false, // 发货信息是否推送微信
        orderItemDTOList: Order_Data_orderItemDTOList, // 订单项集合
        presId: 0, // 处方ID，如果该值存在并不为空，则说明是处方药
        status: 0, // 订单状态，订单状态。1=待支付；2=待发货；3=待收货；4=已完成；5=已取消
    }]
    // 订单详情
    const Order_Data = {
        //订单的商品属性。1=实物商品；2=虚拟商品
        attribute:1,
        // 订单类型
        type:1,
        // 客户昵称
        customerNickname:'',
        // 在线支付金额
        onlinePayment:0,
        // 支付积分
        totalPoints:0,
        // 物流代收金额
        cashOnDelivery:0,
        // 商品总额
        goodsAmount:0,
        // 邮费
        shippingFee:0,
        //取消订单时长（分）
        cancellationTime: 0,
        // 取消截至时间
        cancellationDeadline : null,
        timeData:{
            days:0,
            hours:0,
            minutes:0,
            seconds:0
        },
        //收货地址 ID
        addrId: 0,
        //取消时间
        cancelTime:  '',
        //订单编号
        code:  '',
        //签收时间
        completeTime:  '',
        //签收类型。0=未签收；1=已签收；2=拒收；3=丢失；4=退回
        completeType: 0,
        //创建时间
        createTime:  '',
        //客户下单地址
        customerAddressDTO: Order_Data_customerAddressDTO,
        //下单客户 ID
        customerId: 0,
        //客户姓名
        customerName:  '',
        //来源。1=群管分享；2=自然流量
        fromType: 0,
        //主键
        id: 0,
        //订单总金额，单位分
        money: 0,
        //订单项
        orderItemDTOList: Order_Data_orderItemDTOList,
        //已支付金额，单位分
        payedMoney: 0,
        //支付记录 ID
        payRecordId: 0,
        //支付状态。0=未支付；1=支付订金；2=支付全款
        payStatus: 0,
        //支付时间（即页面上的下单时间）
        payTime: '',
        //支付方式。1=全款；2=支付订金
        payType: 0,
        // 是否是新问诊单
        presVersionType: 0,
        //处方 ID
        presId: '',
        //幂等性 ID
        'request-no':  '',
        //快递公司编码
        shipCompanyCode:  '',
        //快递公司名称
        shipCompanyName:  '',
        //发货时间
        shipTime:  '',
        //订单物流轨迹
        shipTracesDTO: Order_Data_shipTracesDTO,
        //订单状态。1=待支付；2=待发货；3=待收货；4=已完成；5=订单取消
        status: 0,
        //售后状态。0=非售后状态；1=待商家受理；2=客户撤回申请；3=商家拒绝退款；4=待客户退货；5=待商家收货；6=退货退款关闭；
        // 7=退款中；8=待打款；9=退款完成；10=商家同意取消订单；11=商家拒绝取消订单
        afterSaleState:0,
        allocationState: 0,
        // 可执行操作集合
        action:[],
        //社群课程 ID
        thirdCourseId: 0,
        //社群课程名称
        thirdCourseName:  '',
        //社群群管 ID
        thirdGroupMgrId: 0,
        //社群群管姓名
        thirdGroupMgrName:  '',
        //快递单号
        trackingNo:  '',
        //修改时间
        updateTime:  '',
        // 退款时间
        refundApplyDeadline: '',
        // 支付单号
        wxPayNo: '',
        // 发货信息是否推送微信
        isShippingInfoPushWx: false,
        // 处方单状态
        presStatus: PrescriptionStatus.NonPrescription,
        // 处方单链接 stores:自研系统
        presLink: '',
        /** 中药单价(每剂) */
        chineseMedicineUnitPrice:0,
        // 是否显示确认收货按钮
        isDisplayConfirmReceiptButton: false,
        // 优惠金额
        totalCouponPrice: 0,
    }
    // 物流状态数据列表
    const order_completeType = [
        {
            name:"",
            desc:"",
            background_image: "",
            images:""
        },
        {
            name:"",
            desc:"",
            background_image: "",
            images:""
        },
        {
            name:"交易失败",
            desc:"您的商品已拒收",
            background_image: 'linear-gradient(to bottom, #FFDCE0, #F8F8F8);',
            images:"../../../static/images/order/Deal_cancelled.png"
        },
        {
            name:"交易失败",
            desc:"您的商品已丢失",
            background_image: 'linear-gradient(to bottom, #FFDCE0, #F8F8F8);',
            images:"../../../static/images/order/Deal_cancelled.png"
        },
        {
            name:"交易失败",
            desc:"您的商品已退回",
            background_image: 'linear-gradient(to bottom, #FFDCE0, #F8F8F8);',
            images:"../../../static/images/order/Deal_cancelled.png"
        },
        {
            name:"",
            desc:"",
            background_image: "",
            images:""
        },
    ]
    //根据订单状态显示不同的按钮
    const Card_static_list=[
        {
            value: "",
            operation_left: "",
            operation_right: "",
        },
        {
            value: "待付款",
            operation_left: "取消订单",
            operation_right: "付款",
        },
        {
            value:"待发货",
            operation_left:"",
            operation_right:""
        },
        {
            value:"待收货",
            operation_left:"查看物流",
            operation_right:"确认收货"
        },
        {
            value:"已完成",
            operation_left:"",
            operation_right:""
        },{
            value:"交易取消",
            operation_left:"删除订单",
            operation_right:""
        }
    ]
    //根据订单状态给予不同的提示内容
    const Desc_list=[
        '请确认是否删除该订单',
        '请确认是否收到该货物',
        '请确认是否取消该交易',
        '支付前，请你先确认订单中的商品是否是你所要购买的产品。如果是处方药，还请你一并确认用药人已在线下就诊过，使用过所购买的药品且无过敏及不良反应。'
    ]
    const setRelation = computed(() => {
        let relation = ''
        return(val:number)=>{
            if(val == 1){
                relation = '本人'
            }else if(val == 2){
                relation = '子女'
            }else if(val == 3){
                relation = '父母'
            }else if(val == 4){
                relation = '配偶'
            }else{
                relation = '其他'
            }
            return relation;
        }

    })
//病史
    const setMedicalHi = computed(() => {
        return(val:number)=>{
            return val == 0 ?'':'有过往病史';
        }

    })
//是否过敏史
    const setAllergyHi = computed(() => {
        return(val:number)=>{
            return val == 0 ?'':'有过敏史';
        }
    })
    const setHomeMedicalHi = computed(() => {
        return(val:number)=>{
            return val == 0 ?'':',有家族病史';
        }
    })
//肝功能
    const setIsLiver = computed(() => {
        return(val:number)=>{
            return val == 0 ?'':',肝功能';
        }
    })
//肾功能
    const setIsKidney = computed(() => {
        return(val:number)=>{
            return val == 0 ?'':',肾功能';
        }
    })
    // 商品名称拼接
    const productStr = (item) => {
        if( !item.productFrontName){
            return  item.productName
        }else{
            if(item.type == 1 ){
                return `[${item.productFrontName}]${item.productName}${item.specName}`
            }else{
                return item.productFrontName
            }
        }
    }
    const splitFun = computed(() => {
        return(val:string)=>{
            return val.replace(/^,+/, '');
        }

    })
    //当前阶段
    const setCurrent = computed(() => {
        let current = ''
        return(val)=>{
            if(val == 2){
                current = '备孕'
            }else if(val == 3){
                current = '妊娠'
            }else if(val == 4){
                current = '哺乳'
            }else{
                current = '无特殊情况'
            }
            return current;
        }


    })
    //支付方式
    const Order_payType = [
        '未支付',
        '在线支付',
        '物流代收',
        '支付定金',
        '纯积分支付',
        '积分+现金',
        '', // 6 号位占位（后端无该支付方式，枚举从 5 跳到 7）
        '0元购'
    ]
    //支付状态
    const Order_payStatus = [
        "未支付",
        "已支付定金",
        "已支付全款",
        "待物流收款"
    ]
    // 获取倒计时
    function Order_Time(val,cancelTime?){
        val = val.replaceAll('-', '/')
        let date = new Date(val).getTime();
        let now = new Date().getTime();
        let cancel = null
        if (cancelTime){
            cancelTime = cancelTime.replaceAll('-', '/')
            cancel = new Date(cancelTime).getTime();
            return (cancel-now)>0?cancel-now:0;
        }
        return (date-now)>0?date-now:0;
    }

    function ComparisonTime(time) {
        if (!time){
            return true
        }
        let now = new Date().getTime();
        time = time.replaceAll('-', '/')
        let date = new Date(time).getTime();
        return date>now;
    }

    // 跳转去操作的详情页面
    function jumpClick(name,data){
        let json = {}
        switch (name) {
            case 'RefundDetails':
                json = {
                    code:data.code,
                    attribute:data.attribute,
                    status:data.status,
                    allocationState:data.allocationState,
                    payType:data.payType,
                    money:data.money,
                    payedMoney:data.payedMoney,
                    cashOnDelivery:data.cashOnDelivery,
                    onlinePayment:data.onlinePayment,
                    mobile:data.customerAddressDTO?.mobile || ''
                }
                jumpToUrl('RefundDetails',{data:encodeURIComponent(JSON.stringify(json))})
                break
            case 'CancelDetail':
                json={
                    code:data.code,
                }
                jumpToUrl('CancelDetail',{data:encodeURIComponent(JSON.stringify(json))})
                break
            case 'LogisticsDetail':
                json={
                    recordNo:data.recordNo,
                }
                jumpToUrl('LogisticsDetail',{data:encodeURIComponent(JSON.stringify(json))})
                break
        }
    }
    return {
        customBtn_right,
        customBtn_left,
        order_List,
        order_static,
        order_completeType,
        setMedicalHi,
        setAllergyHi,
        setHomeMedicalHi,
        setIsLiver,
        setIsKidney,
        splitFun,
        setCurrent,
        setRelation,
        Order_Data,
        Order_Data_orderItemDTOList,
        Order_payType,
        Order_payStatus,
        Card_static_list,
        Desc_list,
        productStr,
        Order_Time,
        jumpClick,
        ComparisonTime
    }
}
