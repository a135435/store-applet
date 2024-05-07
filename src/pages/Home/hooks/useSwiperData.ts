import { ref } from "vue";
export default function () {
    const swiperData = ref<any[]>([
        {
            id: 1,
            path: "https://img2.baidu.com/it/u=3369130612,2858330241&fm=253&app=138&size=w931&n=0&f=JPEG&fmt=auto?sec=1715101200&t=8d799401c84d36a769f30f7ec7868593ttps://img.yzcdn.cn/vant/apple-1.jpg",
        },
        {
            id: 2,
            path: "https://img2.baidu.com/it/u=3369130612,2858330241&fm=253&app=138&size=w931&n=0&f=JPEG&fmt=auto?sec=1715101200&t=8d799401c84d36a769f30f7ec7868593",
        },
        {
            id: 3,
            path: "https://img2.baidu.com/it/u=3369130612,2858330241&fm=253&app=138&size=w931&n=0&f=JPEG&fmt=auto?sec=1715101200&t=8d799401c84d36a769f30f7ec7868593",
        },
        {
            id: 4,
            path: "https://img2.baidu.com/it/u=3369130612,2858330241&fm=253&app=138&size=w931&n=0&f=JPEG&fmt=auto?sec=1715101200&t=8d799401c84d36a769f30f7ec7868593",
        },
    ])
    const getSwiperData = () => {
        try {
            
        } catch (error) {
            uni.showToast({
                title: `获取失败：${error}`,
                icon: "none",
                mask:true
            })
        }
    }
    return {
        swiperData,
        getSwiperData,
    }
}