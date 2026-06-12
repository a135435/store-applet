/*
 * @Date: 2026-04-21 12:04:04
 * @Author: yuancheng
 * @LastEditors: yuancheng
 * @LastEditTime: 2026-05-08 16:44:43
 */
import { defineConfig, loadEnv } from "vite";
import uni from "@dcloudio/vite-plugin-uni";
import { transformImageUrl } from "./scripts/plugins/transform";
import { replaceManifestAppid } from "./scripts/plugins/manifestEnv";
import AutoImport from "unplugin-auto-import/vite";
import path from "node:path";
import pkg from "./package.json" assert { type: "json" };

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, path.resolve(process.cwd(), "env"));
  const {
    VITE_DELETE_CONSOLE,
    VITE_SHOW_SOURCEMAP,
    VITE_CDN_URL: imageCdnPrefix,
    VITE_WX_APPID,
  } = env;

  console.log("vite mode ->", mode);
  console.log("vite env ->", env);

  const plugins: Array<any> = [
    transformImageUrl(imageCdnPrefix),
    replaceManifestAppid(VITE_WX_APPID),
    AutoImport({
      imports: ["vue", "uni-app"],
      dts: "src/types/auto-import.d.ts",
      vueTemplate: true,
    }),
    uni(),
  ];

  return {
    define: {
      "import.meta.env.VITE_BUILD_DATE": JSON.stringify(
        new Date().toISOString().slice(0, 10).replace(/-/g, ".")
      ),
      "import.meta.env.VITE_VERSION": JSON.stringify(pkg.version),
    },
    envDir: "./env", // 自定义 env 目录
    plugins,
    css: {
      preprocessorOptions: {
        scss: {
          additionalData: `$cdn-url: '${imageCdnPrefix}';`,
        },
      },
    },
    resolve: {
      alias: {
        "@": path.resolve(process.cwd(), "./src"),
      },
    },
    esbuild: {
      drop: VITE_DELETE_CONSOLE === "true"
        ? ["console", "debugger"]
        : ["debugger"],
    },
    build: {
      sourcemap: VITE_SHOW_SOURCEMAP === "true",
      target: "es6",
      minify: mode === "development" ? false : "esbuild",
      rollupOptions: {
        output: {
          // 手动分割 chunks，避免循环依赖警告
          manualChunks: (id) => {
            // 将循环依赖的模块放入同一个 chunk
            if (
              id.includes("utils/http/request/index") ||
              id.includes("utils/accountUtils") ||
              id.includes("services/api/account")
            ) {
              return "vendor-http-account";
            }
          },
        },
        onwarn(warning, warn) {
          // 忽略循环依赖警告（Request 与登录 API 相互引用，不影响运行）
          if (warning.code === "CIRCULAR_DEPENDENCY") {
            return;
          }
          // 忽略循环 chunk 警告
          if (warning.message && warning.message.includes("Circular chunk")) {
            return;
          }

          warn(warning);
        },
      },
    },
  };
});
