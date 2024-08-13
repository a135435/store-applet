import type { Plugin } from "vite";
const fs = require("fs");
const path = require("path");

const Dist_Directory = path.resolve(__dirname, "../../dist/build/mp-weixin");

/**
 * @description 根据路径删除文件
 * @param paths 删除文件路径
 */
export function delFileByPath(paths: string[]): Plugin {
  return {
    name: "vite-plugin-delFile",
    closeBundle() {
      try {
        paths.forEach((relativePath) => {
          const filePath = path.join(Dist_Directory, relativePath);
          if (fs.existsSync(filePath)) {
            fs.rmSync(filePath, { force: true });
          }
        });
      } catch (error) {
        console.error("删除文件失败: ", error);
      }
    },
  };
}
