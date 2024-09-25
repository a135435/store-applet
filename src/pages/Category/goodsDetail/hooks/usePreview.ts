import { ref } from "vue";
interface Preview {
  type: "image" | "video";
  url: string;
}
export default function usePreview() {
  const showPreview = ref<boolean>(false);
  const previewIndex = ref<number>(0);
  const previewList = ref<Preview[]>([]);
  const handlePreViewMedia = (list:Preview[],current: number) => {
    const urls = list.map((item) => {
      return {
        type: item.type,
        url: item.url,
      };
    });
    previewList.value = urls;
    previewIndex.value = current;
    showPreview.value = true;
  };
  return {
    previewList,
    previewIndex,
    showPreview,
    handlePreViewMedia,
  };
}
