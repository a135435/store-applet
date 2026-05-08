import type { Plugin } from "vite";
import fs from "node:fs";
import path from "node:path";

/**
 * Vite 插件：根据环境变量替换 manifest.json 中的微信小程序 appid
 * 构建前替换，构建后自动还原
 */
export function replaceManifestAppid(appid?: string): Plugin {
  let originalContent: string | null = null;

  return {
    name: "vite-plugin-manifest-appid",
    enforce: "pre",
    buildStart() {
      if (!appid) return;

      const manifestPath = path.resolve(process.cwd(), "src/manifest.json");
      if (!fs.existsSync(manifestPath)) {
        console.warn("[vite-plugin-manifest-appid] manifest.json 不存在");
        return;
      }

      const content = fs.readFileSync(manifestPath, "utf8");
      const updated = content.replace(
        /("mp-weixin"\s*:\s*\{[\s\S]*?"appid"\s*:\s*")wx[0-9a-f]+(")/,
        `$1${appid}$2`
      );

      if (updated !== content) {
        originalContent = content;
        fs.writeFileSync(manifestPath, updated, "utf8");
        console.log(`[vite-plugin-manifest-appid] appid 已替换为: ${appid}`);
      }
    },
    closeBundle() {
      if (originalContent) {
        const manifestPath = path.resolve(process.cwd(), "src/manifest.json");
        fs.writeFileSync(manifestPath, originalContent, "utf8");
        console.log("[vite-plugin-manifest-appid] manifest.json 已还原");
      }
    },
  };
}
