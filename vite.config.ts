import { defineConfig } from "vite";
import uni from "@dcloudio/vite-plugin-uni";
import { transformImageUrl } from "./scripts/plugins/transform";
import { delFileByPath } from "./scripts/plugins/delFileByPath";
import { largeImageSrcList } from "./scripts/preBuild/largeImageSrcList";

const HTTPURLPREFIX = "https://store-uat.jiuwei.cloud";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    transformImageUrl(largeImageSrcList, HTTPURLPREFIX),
    uni(),
    // 根据路径删除文件
    delFileByPath(largeImageSrcList),
  ],
});
