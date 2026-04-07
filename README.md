# 九天商店小程序

基于 UniApp + Vue 3 的微信小程序项目。

当前图片方案已经调整为“源码保留路径引用，图片文件统一维护在外部静态目录，开发和生产都走 CDN 地址”。构建阶段不再扫描 `src` 图片、不再自动同步图片、不再删除 `dist` 图片，也不再执行历史的大图筛选压缩流程。

## 环境要求

- Node.js `>= 20`
- pnpm `>= 9`

## 目录说明

- `src/`: 业务源码目录，页面、组件、服务、状态管理等都在这里维护。
- `static-server/web/static/`: 当前正式静态图片目录。开发环境本地静态服务、后续上传 CDN 的图片源目录都以这里为准。
- `static-server/web/static-compressed/`: 图片压缩脚本的默认输出目录，仅用于压缩产物比对、回写前检查或临时备份，不是运行期静态目录。
- `static-server/cdn-images.manifest.json`: 一次性同步脚本生成的图片清单。
- `static-server/cdn-upload-paths.txt`: 一次性同步脚本生成的 CDN 上传路径对照表。

## 常用命令

- `pnpm dev:mp-weixin`: 启动微信小程序开发模式。
- `pnpm build:mp-weixin`: 构建微信小程序生产包。
- `pnpm type-check`: 执行 TypeScript 类型检查。
- `pnpm sync:cdn-images`: 将 `src` 中受管理图片一次性同步到 `static-server/web/static`，按 `production` 模式生成图片清单和上传路径。
- `pnpm compress:static-images`: 压缩 `static-server/web/static` 下的图片，输出到 `static-server/web/static-compressed`。
- `pnpm compress:static-images:dry-run`: 仅统计可压缩图片，不写文件。
- `cd static-server && npm start`: 启动本地静态资源服务守护进程。
- `cd static-server && npm run server`: 直接启动本地静态资源服务。

## 当前图片/CDN 方案

### 1. 受管理图片路径

以下路径会被视为“受 CDN 规则管理的图片引用”：

- `/static/**`
- `/assets/**`
- `/subPackages/*/assets/**`

以下路径明确排除，不会被改写为 CDN 地址：

- `/static/images/tabbar/**`

上面的规则定义在 `scripts/plugins/imagePath.ts`。

### 2. 运行时如何替换图片地址

- `scripts/plugins/transform.ts` 负责在 Vite 编译阶段，将源码里的受管理图片路径直接替换为 CDN 地址。
- 当前实现只按“路径规则”判断是否替换，不再扫描 `src` 下是否真的存在图片文件。
- 支持处理 `import`、模板 `src`、样式 `url(...)` 和普通字符串中的图片路径。

### 3. CDN 前缀来源

- `vite.config.ts` 当前只读取 `VITE_CDN_URL` 作为图片 CDN 前缀。
- 如果当前模式下 `VITE_CDN_URL` 为空，会回退到默认值 `https://paint.olynez.cn`。
- `env/.env.development` 当前已配置：

```env
VITE_CDN_URL = 'http://127.0.0.1:9520'
```

这意味着本地开发时，图片默认走本地 `static-server`。

### 4. 构建链路现状

- `scripts/build.js` 现在只负责预构建和调用 `uni` 编译。
- 构建前不再执行图片扫描。
- 构建前不再删除编译产物中的图片文件。
- 构建前不再执行历史的 `filterLargeImages` 或类似大图压缩流程。

## 新增图片的维护方式

后续使用的图片，统一维护根目录是：

`static-server/web/static`

这表示后续图片都放在这个根目录下面维护，不再以 `src` 作为正式图片维护目录。

具体存放时，仍需要保持“URL 路径”和“磁盘目录结构”一致。例如：

- 代码里引用 `/static/images/banner.png`，对应文件应放在 `static-server/web/static/static/images/banner.png`
- 代码里引用 `/assets/icons/close.png`，对应文件应放在 `static-server/web/static/assets/icons/close.png`
- 代码里引用 `/subPackages/Live/assets/card.png`，对应文件应放在 `static-server/web/static/subPackages/Live/assets/card.png`

其中 `static-server/web/static` 是统一图片根目录，也是静态站点根目录；它不是 URL 中 `/static` 这一段本身，因此 URL 以 `/static/...` 开头时，磁盘上会表现为 `web/static/static/...`。

说明：

- 源码里仍然可以继续写 `/static/...`、`/assets/...`、`/subPackages/.../assets/...` 这种路径。
- 编译时会被统一替换成 `VITE_CDN_URL + 原路径`。
- `src` 下历史图片可以保留用于迁移参考，但不再是后续正式维护目录。
- 后续新增图片，统一放到 `static-server/web/static` 这个根目录下面管理。
- `tabbar` 图片因为被排除在 CDN 规则之外，仍按本地资源处理。

### 5. 新代码推荐使用方式

后续新增业务图片，建议优先统一放在 `/static/images/**` 下，并通过 `src/utils/imageUtils.ts` 提供的方法取图，而不是继续新增零散的静态图片 `import`。

推荐：

```ts
import { getStaticImageUrl, smartGetImageUrl } from '@/utils/imageUtils'

const bannerUrl = getStaticImageUrl('home/banner.png')
const finalUrl = smartGetImageUrl(imagePath)
```

不建议继续新增：

```ts
import BannerImg from '@/static/images/home/banner.png'
```

原因：

- `imageUtils.ts` 会统一按 `VITE_CDN_URL + /static/images/...` 生成地址。
- 业务代码只关心相对路径，例如 `home/banner.png`，不需要在组件里重复拼接 CDN 前缀。
- 后续如果静态图路径规则调整，只需要收口改工具层。

适用边界：

- `getStaticImageUrl('home/banner.png')` 最终映射到 `/static/images/home/banner.png`
- 对应磁盘文件应放在 `static-server/web/static/static/images/home/banner.png`
- `tabbar` 图片仍然属于排除项，继续按本地资源路径使用，不走这个工具
- `/assets/**`、`/subPackages/**/assets/**` 当前仍受编译期 CDN 替换支持，但更适合作为历史兼容路径，后续新增通用业务图片优先放到 `/static/images/**`

## 一次性迁移脚本

如果需要把 `src` 里的历史图片再补齐到外部静态目录，可以使用：

- `pnpm sync:cdn-images`

脚本位置：

- `scripts/exportCdnImages.js`

执行结果：

- 按受管理路径规则，将图片复制到 `static-server/web/static`
- 生成 `static-server/cdn-images.manifest.json`
- 生成 `static-server/cdn-upload-paths.txt`
- 以上清单统一按生产环境 CDN 地址生成

注意：

- 这个脚本是“一次性迁移/补齐工具”，不是日常开发和打包流程的一部分。
- `pnpm dev:mp-weixin` 和 `pnpm build:mp-weixin` 现在都不会自动调用这个同步脚本。

## 图片压缩脚本

批量压缩外部静态图片可以使用：

- 根目录命令：`pnpm compress:static-images`
- 根目录预检查：`pnpm compress:static-images:dry-run`
- `static-server` 目录命令：`npm run compress`
- `static-server` 目录预检查：`npm run compress:dry-run`

脚本位置：

- `scripts/compressStaticServerImages.js`

当前规则：

- 默认输入目录：`static-server/web/static`
- 默认输出目录：`static-server/web/static-compressed`
- 支持压缩：`.png`、`.jpg`、`.jpeg`、`.webp`
- 小于 `10KB` 的图片默认跳过
- 若压缩后体积更大，则保留原文件内容

建议流程：

1. 先执行 `pnpm compress:static-images:dry-run`
2. 再执行 `pnpm compress:static-images`
3. 检查 `static-server/web/static-compressed` 的效果
4. 确认无误后，再人工回写覆盖 `static-server/web/static`

运行期始终以 `static-server/web/static` 为准，`static-compressed` 只是脚本输出目录。

## 本地开发启动方式

本地图片联调建议按下面顺序启动：

1. 进入 `static-server` 目录并执行 `npm start`
2. 确认本地静态服务监听 `http://127.0.0.1:9520`
3. 回到项目根目录执行 `pnpm dev:mp-weixin`

静态服务配置位于 `static-server/config.js`，当前默认值为：

- `host: 0.0.0.0`
- `port: 9520`
- `staticDir: ./web/static`

## 排查说明

如果开发日志中出现：

```text
[vite-plugin-transform] CDN 前缀: https://paint.olynez.cn
```

通常表示以下两种情况之一：

- 当前模式下 `VITE_CDN_URL` 为空
- 修改了 `env/.env.development` 之后，没有重启 `pnpm dev:mp-weixin`

`.env` 相关配置变更后，必须重启开发进程，Vite 才会重新加载环境变量。

## 注意事项

- 不要直接修改 `dist/` 下的编译产物，除非是在排查构建问题。
- 当前图片策略的核心是“源码保留路径，图片文件外置维护，编译时统一替换为 CDN 地址”。
- 若生产环境也要走指定 CDN，请在对应环境文件中正确设置 `VITE_CDN_URL`；如果不设置，会回退到 `https://paint.olynez.cn`。
