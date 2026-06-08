# CODEBUDDY.md This file provides guidance to CodeBuddy when working with code in this repository.

## 常用命令

- **安装依赖**: `pnpm install`  
  安装项目依赖。要求 Node `>=20`、pnpm `>=9`（见 `package.json` 的 `engines`）。

- **微信小程序开发（主入口）**: `pnpm dev:mp-weixin`  
  走自定义构建链路（`scripts/dev.wx.js` -> `scripts/build.js`），先预构建再启动 `uni -p mp-weixin`。

- **微信小程序 UAT 开发模式**: `pnpm dev:mp:uat`  
  直接 `uni -p mp-weixin --mode uat`，用于按 `env/.env.uat` 启动。

- **微信小程序生产构建（主入口）**: `pnpm build:mp-weixin`  
  走 `scripts/build.wx.js` -> `scripts/build.js`，会预构建并生成 `src/pages.json` 后执行 `uni build`。

- **微信小程序 UAT 构建**: `pnpm build:mp-weixin:uat`  
  生产模式运行自定义构建脚本并带 `--mode uat`。

- **类型检查**: `pnpm type-check`  
  执行 `vue-tsc --noEmit`。当前仓库未配置独立测试框架命令（无统一 `test` 脚本）。

- **一次性同步历史图片到外部静态目录**: `pnpm sync:cdn-images`  
  将受管理路径图片复制到 `static-server/web/static`，并生成清单文件。

- **压缩外部静态图片**: `pnpm compress:static-images`  
  压缩 `static-server/web/static` 中图片并输出到 `static-server/web/static-compressed`。

- **压缩预检查（不写文件）**: `pnpm compress:static-images:dry-run`  
  仅统计可压缩图片，适合批量压缩前评估。

- **本地静态资源服务（可选）**: `cd static-server && npm start`  
  启动本地静态服务（默认 `http://127.0.0.1:9520`），用于本地图片/CDN联调。

- **“单测”说明**: 当前仓库无单测运行器与单测脚本，因此也没有“运行单个测试”的命令。

## 高层架构（Big Picture）

### 1) 项目定位与技术栈

`jw-store-mp` 是以 **UniApp + Vue 3 + TypeScript + Pinia + Vite** 为核心的小程序项目，主目标平台是 `mp-weixin`。虽然 `package.json` 同时提供 H5、App 和其他小程序平台脚本，但当前业务主链路与自定义构建都围绕微信小程序。

### 2) 自定义构建链路（最关键）

`dev:mp-weixin` / `build:mp-weixin` 不直接调用 `uni`，而是先走 `scripts/build.js`：

1. 清理 `scripts/preBuild`。
2. 用 `pre_build_tsconfig.json` 编译预构建配置代码。
3. 从 `scripts/preBuild/src/config/pagesConfig.js` 读取 `prodConfig`。
4. 覆盖写入 `src/pages.json`。
5. 最后执行 `uni` 或 `uni build`。

这意味着：**`src/pages.json` 是构建产物，不是手工维护源文件**。页面与分包应维护在 `src/config/pagesConfig.ts` 与 `src/routes/maps/*.map.ts`，否则手改 `pages.json` 会被下次构建覆盖。

### 3) 路由组织：RouteName + 路由映射 + 导航工具

路由不是散落字符串，而是“枚举名 -> 配置对象”的映射模式：

- `src/routes/enums/routeNameEnum.ts`：路由名枚举。
- `src/routes/maps/*.map.ts`：各业务域路由配置。
- `src/routes/maps/index.ts`：聚合为 `routesMap`。
- `src/routes/utils/navigateUtils.ts`：统一导航封装，按 `RouteName` 生成页面 URL，并拼接 `props` 查询参数。

`src/config/pagesConfig.ts` 从 `routesMap` 组合主包与分包页面，决定最终编译进包的页面范围。

### 4) 运行时入口与状态管理

应用入口在 `src/main.ts`，通过 `createSSRApp(App)` 启动并调用 `setupStores` 注入 Pinia。Pinia 实例在 `src/stores/index.ts` 创建。项目里存在普通业务 store 与 `S` 体系 store（社群业务）并行。

### 5) HTTP 与双后端体系（普通平台 + S 社群平台）

核心请求单例在 `src/services/index.ts`：`JRequest = new Request(...)`，底层实现是 `src/utils/http/request/index.ts` 的 `Request` 类。

关键机制：

- 通过 `uni.addInterceptor("request")` 统一拦截请求。
- 根据 URL 前缀判断请求属于普通平台、`S` 平台或 DP 相关域名。
- 按平台注入不同 token（普通用户 token / S 用户 token）。
- 支持请求配置开关：如 `skipInterceptors`、`skipCrypto`、`isSgToken`、扩展请求头等。
- 对特定响应码处理 token 失效，包含刷新 token 与请求重放队列。

`S` 平台有并行目录体系（`src/utils/S/`、`src/services/api/S/`、`src/stores/S/` 等），是独立的业务栈，不应与普通栈混用。

### 6) 环境变量与 Vite 插件链

`vite.config.ts` 使用 `envDir: "./env"`，所有环境变量在 `env/` 目录。构建时：

- 读取 `VITE_DELETE_CONSOLE` 控制 `esbuild.drop`。
- 读取 `VITE_SHOW_SOURCEMAP` 控制 sourcemap。
- 读取 `VITE_CDN_URL` 注入样式变量并驱动图片 URL 转换。
- 通过 `replaceManifestAppid` 动态替换小程序 `appid`。
- 通过 `transformImageUrl` 执行编译期图片路径替换。

注意：修改 `env/*` 后必须重启 dev/build 进程，Vite 不会热更新环境变量。

### 7) 图片/CDN 架构：源码保留路径，构建期统一替换

项目当前策略不是在 `src` 下管理运行期图片文件，而是将图片统一维护在外部静态目录（README 指向 `static-server/web/static`）。源码中保留逻辑路径（如 `/static/**`、`/assets/**`、`/subPackages/*/assets/**`），由 Vite 插件编译时替换成 `VITE_CDN_URL + 原路径`。

这让业务代码路径表达稳定，同时将资源部署与代码发布解耦。`/static/images/tabbar/**` 是特例排除项，不参与 CDN 替换。

### 8) 分包与业务模块分层

代码按主包 `src/pages` 与多个 `src/subPackages/*` 分包组织。`pagesConfig.ts` 明确声明哪些路由进主包/分包；很多路由条目通过注释方式控制开关，体现“配置驱动打包范围”。例如 `JTLive`、`S`、`Order`、`User` 等分包模块有相对独立的页面与业务逻辑。

### 9) 需要优先遵守的仓库规则来源

- `CLAUDE.md`：记录了本仓库最关键的操作约束（尤其是 `pages.json` 生成机制、路由组织、HTTP 双栈与环境配置）。
- `README.md`：补充了图片/CDN 迁移和静态资源维护流程（包括 `sync:cdn-images` 与压缩脚本使用边界）。

后续在此仓库改动时，优先按这两份文档判断“该改源码配置还是改生成产物/脚本输出”。
