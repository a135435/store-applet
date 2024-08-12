import { defineConfig } from "vite";
import uni from "@dcloudio/vite-plugin-uni";
import { transformImageImports } from "./scripts/plugins/transformImage";
import { largeImageSrcList } from "./scripts/preBuild/largeImageSrcList";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    transformImageImports(largeImageSrcList, 'https://img.aminer.cn'),
    uni(),
    //
    
  ],
});
