import {computed, ref} from 'vue'

export default function () {
    //订单列表 待付款0;待发货1;已发货2;交易成功3;交易取消4
    const order_List = ref([
        {
            id:"C20220526459759",
            static:"1",
            data:[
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
                },
                {
                    images:"../../../static/images/success.png",
                    name:"商品名称",
                    unit:50,
                    quantity:2,
                    desc:"两盒一疗程"
                }
            ],
            total_prices:300
        },
        {
            id:"C20220526459760",
            static:"2",
            data:[
                {
                    images:"../../../static/images/success.png",
                    name:"商品名称",
                    unit:50,
                    quantity:4,
                    desc:"两盒一疗程"
                },
                {
                    images:"../../../static/images/success.png",
                    name:"商品名称",
                    unit:50,
                    quantity:4,
                    desc:"两盒一疗程"
                },
                {
                    images:"../../../static/images/success.png",
                    name:"商品名称",
                    unit:50,
                    quantity:4,
                    desc:"两盒一疗程"
                },
                {
                    images:"../../../static/images/success.png",
                    name:"商品名称",
                    unit:50,
                    quantity:4,
                    desc:"两盒一疗程"
                },
                {
                    images:"../../../static/images/success.png",
                    name:"商品名称",
                    unit:50,
                    quantity:4,
                    desc:"两盒一疗程"
                }
            ],
            total_prices:1000
        },{
            id:"C20220526459761",
            static:"0",
            data:[
                {
                    images:"../../../static/images/success.png",
                    name:"商品名称",
                    unit:50,
                    quantity:6,
                    desc:"两盒一疗程"
                }
            ],
            total_prices:300
        },{
            id:"C20220526459762",
            static:"2",
            data:[
                {
                    images:"../../../static/images/success.png",
                    name:"商品名称",
                    unit:50,
                    quantity:8,
                    desc:"两盒一疗程"
                }
            ],
            total_prices:400
        },{
            id:"C20220526459763",
            static:"1",
            data:[
                {
                    images:"../../../static/images/success.png",
                    name:"商品名称",
                    unit:50,
                    quantity:10,
                    desc:"两盒一疗程"
                }
            ],
            total_prices:500
        }
    ])
    //订单商品列表
    const details = ref([
        {

        }
    ])
    // 订单详情
    const order_particulars= ref(
        {
            // 订单状态
            static:'4',
            site:'地址信息',
            id:'C20220526459795',
            // 商品信息
            data:[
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
                },
                {
                    images:"../../../static/images/success.png",
                    name:"商品名称",
                    unit:50,
                    quantity:2,
                    desc:"两盒一疗程"
                }
            ],
            // 手机号
            phone_number:'123****4123',
            // 收货信息
            goods_receiving_information:'',
            // 创建时间
            creation_time:'',
            // 下单时间
            order_time:'',
            // 发货时间
            delivery_time:'',
            // 签收时间
            Signing_time:'',
        }
    )
    // 订单状态数据列表
    const order_static = [
        {},
        {
            name:"待付款",
            desc:"你的订单未付款，请及时付款",
            background_image: 'linear-gradient(to bottom, #FFE0BC, #ffffff);',
            images:"../../../static/images/待付款.png"
        },
        {
            name:"待发货",
            desc:"你的订单正在安排发货",
            background_image: 'linear-gradient(to bottom, #D3E6FF, #ffffff);',
            images:"../../../static/images/发货.png"
        },
        {
            name:"已发货",
            desc:"你的商品正在快马加鞭",
            background_image: 'linear-gradient(to bottom, #D3E6FF, #ffffff);',
            images:"../../../static/images/发货.png"
        },
        {
            name:"交易成功",
            desc:"你的交易已完成",
            background_image: 'linear-gradient(to bottom, #D3E6FF, #ffffff);',
            images:"../../../static/images/交易成功.png"
        },
        {
            name:"交易取消",
            desc:"您的订单已取消交易",
            background_image: 'linear-gradient(to bottom, #FFDCE0, #ffffff);',
            images:"../../../static/images/交易取消.png"
        }
    ]
    // 物流状态数据列表
    const order_completeType = [
        {},
        {},
        {
            name:"交易失败",
            desc:"您的商品已拒收",
            background_image: 'linear-gradient(to bottom, #FFDCE0, #ffffff);',
            images:"../../../static/images/交易取消.png"
        },
        {
            name:"交易失败",
            desc:"您的商品已丢失",
            background_image: 'linear-gradient(to bottom, #FFDCE0, #ffffff);',
            images:"../../../static/images/交易取消.png"
        },
        {
            name:"交易失败",
            desc:"您的商品已退回",
            background_image: 'linear-gradient(to bottom, #FFDCE0, #ffffff);',
            images:"../../../static/images/交易取消.png"
        },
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
    return {
        order_List,
        details,
        order_static,
        order_completeType,
        order_particulars,
        setMedicalHi,
        setAllergyHi,
        setHomeMedicalHi,
        setIsLiver,
        setIsKidney,
        splitFun,
        setCurrent,
        setRelation
    }
}