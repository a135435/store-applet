/**
 * @module components/store/StorePopup/pages/GoodsList/hooks/useCateData
 * @description useCateData 功能模块
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * useCateData 相关功能
 */

import { ref, reactive, watch } from "vue";
import type { Ref } from "vue";
import { queryCategoryList } from "@/services/api/S/product";
interface CateProps {
  isAll?: boolean;
  spliceNum?: number;
  modal: Ref<any>;
}
export function useCateData(props: CateProps) {
  const { modal, isAll, spliceNum } = props;
  const cateList = ref<any[]>([]);
  const getCateList = async () => {
    try {
      const params: any = {
        data: {
          type: modal.value.type,
        },
      };
      // let res = await queryCategoryList(params);
      let res = [
        {
          id: "1790924085153640450",
          createTime: "2024-05-16 09:55:50",
          updateTime: "2024-06-22 16:48:32",
          name: "养生滋补",
          type: 2,
          iconPath:
            "https://sg-test-oss.jiuwei.cloud/store/image/20240516/305c9170821198c9a66f1ea62b3b6805.png?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=minio%2F20240821%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20240821T011727Z&X-Amz-Expires=604800&X-Amz-SignedHeaders=host&X-Amz-Signature=1b7ade116bbf9f37e0318d4ee14780f372c1c7408c0468928b7bc4d3391e09a1",
          sort: 100,
          isShow: 0,
        },
        {
          id: "1801583123278082050",
          createTime: "2024-06-14 19:51:03",
          updateTime: "2024-06-21 10:06:19",
          name: "数据统计【疗法】",
          type: 2,
          iconPath:
            "https://sg-test-oss.jiuwei.cloud/store/image/20240614/e5565ad714daef8801c29436ec6d2cc2.gif?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=minio%2F20240821%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20240821T011727Z&X-Amz-Expires=604800&X-Amz-SignedHeaders=host&X-Amz-Signature=c93ebaa261a786a67d645e8366beef454fd31ab3b382c729f2d058d5d3496ef0",
          sort: 100,
        },
        {
          id: "1792752703182221313",
          createTime: "2024-05-21 11:02:07",
          updateTime: "2024-05-22 18:37:30",
          name: "体质调理",
          type: 2,
          iconPath:
            "https://sg-test-oss.jiuwei.cloud/store/image/20240521/4db0e2ada6aef73b368667fff7c108f9.jpg?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=minio%2F20240821%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20240821T011727Z&X-Amz-Expires=604800&X-Amz-SignedHeaders=host&X-Amz-Signature=034c4f3ff0b580779542df9ed4f215e362bd2132272ee4de1d0ecde09474b8f2",
          sort: 12,
        },
        {
          id: "1792385935456612354",
          createTime: "2024-05-20 10:44:43",
          updateTime: "2024-05-22 18:38:14",
          name: "优生优育",
          type: 2,
          iconPath:
            "https://sg-test-oss.jiuwei.cloud/store/image/20240520/200d0bf7b911180a3708c2dd9156dd02.jpg?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=minio%2F20240821%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20240821T011727Z&X-Amz-Expires=604800&X-Amz-SignedHeaders=host&X-Amz-Signature=0728be1c166d852d1cfae66aac956c75756b15029aea1d7ca8bf377eeeab0bec",
          sort: 9,
          isShow: 0,
        },
        {
          id: "1791278531072110593",
          createTime: "2024-05-17 09:24:17",
          updateTime: "2024-05-22 18:39:03",
          name: "免疫增强",
          type: 2,
          iconPath:
            "https://sg-test-oss.jiuwei.cloud/store/image/20240517/bcf4ebfa7621f2ea3525e3f91955ff40.jpg?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=minio%2F20240821%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20240821T011727Z&X-Amz-Expires=604800&X-Amz-SignedHeaders=host&X-Amz-Signature=5f73b47e68f7242723841714b88ee30806a82167eb48e04d2f608d5942329339",
          sort: 7,
          isShow: 0,
        },
        {
          id: "1795271751402008578",
          createTime: "2024-05-28 09:51:55",
          updateTime: "2024-06-21 10:05:32",
          name: "测试疗法",
          type: 2,
          iconPath:
            "https://sg-test-oss.jiuwei.cloud/store/image/20240528/dfadcd205b3dfd2d7668cc1e0b3053f0.jpeg?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=minio%2F20240821%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20240821T011727Z&X-Amz-Expires=604800&X-Amz-SignedHeaders=host&X-Amz-Signature=1c0f0c9f91c0c0de5182e013db55336db7b8f9dc767a73ca4fb923893c79b48b",
          sort: 0,
        },
        {
          id: "1820703143307784193",
          createTime: "2024-08-06 14:07:11",
          updateTime: "2024-08-06 14:07:11",
          name: "医药商城疗法分类1",
          type: 2,
          iconPath:
            "https://sg-test-oss.jiuwei.cloud/store/image/20240806/36706ed62f8881ea31ad45ceb244ead5.jpg?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=minio%2F20240821%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20240821T011727Z&X-Amz-Expires=604800&X-Amz-SignedHeaders=host&X-Amz-Signature=2baf63adcfdaaf5290e360419df0f8fdc47bf77a40ad15264f2277ce66d757a8",
          sort: 0,
        },
      ];
      if (spliceNum) {
        cateList.value = res.splice(0, spliceNum);
      } else {
        cateList.value = res;
      }
      if (isAll) {
        cateList.value.unshift({
          id: "",
          name: "全部",
        });
      }
    } catch (e) {
      console.log(e);
    }
  };

  return {
    getCateList,
    cateList,
  };
}
