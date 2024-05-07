import { ref } from "vue";
import cureIcon from "@/static/images/home/cure.png";
import storeIcon from "@/static/images/home/store.png";
import Group_cure from "@/static/images/home/Group_cure.png";
import Group_store from "@/static/images/home/Group_store.png";
export type PannelKeys = "cure" | "store";
export interface Pannel {
  key:PannelKeys;
  name: string;
  subName: string;
  icon: string;
  bgUrl:string;
  color:'rgba(52, 202, 143, 0.7)'|'rgba(252, 154, 59, 0.7)';
}
export default function () {
  const categoryData = ref<any[]>([
    {
        id:1,
        name:"心理健康心理健康心理健康心理健康心理健康",
        img:Group_store,
    },
    {
        id:2,
        name:"心理健康",
        img:Group_store,
    },
    {
        id:3,
        name:"心理健康",
        img:Group_store,
    },
    {
        id:4,
        name:"心理健康",
        img:Group_store,
    },
    {
        id:5,
        name:"心理健康",
        img:Group_store,
    },
    {
        id:6,
        name:"心理健康",
        img:Group_store,
    },
    {
        id:7,
        name:"心理健康",
        img:Group_store,
    },
    {
        id:8,
        name:"心理健康",
        img:Group_store,
    },
  ]);
  const catePannelData = ref<Pannel[]>([
    {
      key:'cure',
      name: "健康疗法",
      subName: "养生抗衰",
      icon: cureIcon,
      bgUrl:Group_cure,
      color:'rgba(52, 202, 143, 0.7)'
    },
    {
      key:'store',
      name: "健康商城",
      subName: "好物不贵",
      icon: storeIcon,
      bgUrl:Group_store,
      color:'rgba(252, 154, 59, 0.7)'
    },
  ]);
  const getCategoryData = async () => {
    try {
    } catch (error) {
      uni.showToast({
        title: `获取失败：${error}`,
        mask: true,
        icon: "none",
      });
    }
  };
  return {
    categoryData,
    catePannelData,
    getCategoryData,
  };
}
