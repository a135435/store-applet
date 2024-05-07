import { ref } from "vue";
export default function () {
    const otcData = ref<any>([
        {
            id:1,
            img:"https://img2.baidu.com/it/u=3597756135,179698068&fm=253&app=120&size=w931&n=0&f=JPEG&fmt=auto?sec=1715101200&t=bd5af90967ad93f49b60c3655ad79a2c",
            name:"李红医生藏红花草本沐足包舒肝解气",
            commonName:'前列斯通胶囊',
            sku:"0.34g*180片/盒",
            stock:"2000",
            sale:"1000",
            price:"12.99",
        },
        {
            id:2,
            type:"疗法类型",
            img:"https://img2.baidu.com/it/u=3597756135,179698068&fm=253&app=120&size=w931&n=0&f=JPEG&fmt=auto?sec=1715101200&t=bd5af90967ad93f49b60c3655ad79a2c",
            name:"艾草藏红花益母草老生姜泡脚药包助眠祛寒湿草asd艾草藏红花益母草老生姜泡脚药包助眠祛寒湿草",
            commonName:'前列斯通胶囊',
            sku:"0.34g*180片/盒",
            stock:"2000",
            sale:"1000",
            price:"12.99",
        },
        {
            id:3,
            type:"体质调理",
            img:"https://img2.baidu.com/it/u=3597756135,179698068&fm=253&app=120&size=w931&n=0&f=JPEG&fmt=auto?sec=1715101200&t=bd5af90967ad93f49b60c3655ad79a2c",
            name:"李红医生藏红花草本沐足包舒肝解气",
            commonName:'前列斯通胶囊',
            sku:"0.34g*180片/盒",
            stock:"2000",
            sale:"1000",
            price:"12.99",
        },
        {
            id:4,
            img:"https://img2.baidu.com/it/u=3597756135,179698068&fm=253&app=120&size=w931&n=0&f=JPEG&fmt=auto?sec=1715101200&t=bd5af90967ad93f49b60c3655ad79a2c",
            name:"艾草藏红花益母草老生姜泡脚药包助眠祛寒湿草asd艾草藏红花益母草老生姜泡脚药包助眠祛寒湿草",
            commonName:'前列斯通胶囊',
            sku:"0.34g*180片/盒",
            stock:"2000",
            sale:"1000",
            price:"12.99",
        },
        {
            id:5,
            img:"https://img2.baidu.com/it/u=3597756135,179698068&fm=253&app=120&size=w931&n=0&f=JPEG&fmt=auto?sec=1715101200&t=bd5af90967ad93f49b60c3655ad79a2c",
            name:"李红医生藏红花草本沐足包舒肝解气",
            commonName:'前列斯通胶囊',
            sku:"0.34g*180片/盒",
            stock:"2000",
            sale:"1000",
            price:"12.99",
        },
        {
            id:6,
            img:"https://img2.baidu.com/it/u=3597756135,179698068&fm=253&app=120&size=w931&n=0&f=JPEG&fmt=auto?sec=1715101200&t=bd5af90967ad93f49b60c3655ad79a2c",
            name:"艾草藏红花益母草老生姜泡脚药包助眠祛寒湿草asd艾草藏红花益母草老生姜泡脚药包助眠祛寒湿草",
            commonName:'前列斯通胶囊',
            sku:"0.34g*180片/盒",
            stock:0,
            sale:"1000",
            price:"12.99",
        },
    ])
    const getOtcData = async () => {
        try {
            
        } catch (error) {
            uni.showToast({
                title: `获取失败：${error}`,
                mask: true,
                icon: "none",
            });
        }
    }
    return {
        otcData,
        getOtcData,
    }
}