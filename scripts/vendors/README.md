# 第三方依赖独立构建系统 (Vendor Build System)

本目录包含用于将第三方 npm 包独立打包为小程序分包静态资源的脚本和配置。

## 目录结构

```
scripts/vendors/
├── build-vendors.js    # 构建脚本入口
├── vendor.config.js    # 依赖配置列表
└── README.md           # 说明文档
```

## 背景

在微信小程序开发中，主包体积受到严格限制（2MB）。某些大型第三方库（如 IM SDK、图表库等）如果直接打包进主包，会迅速耗尽体积配额。

本系统通过 Vite 的 Library 模式，将这些第三方库打包成独立的 CommonJS 文件，放置在分包的 `static` 目录下，并通过异步方式加载，从而实现：
1. **减小主包体积**：依赖文件存在于分包中，不占用主包空间。
2. **按需加载**：仅在进入相关分包页面时才加载对应资源。

## 使用方法

### 1. 添加新依赖

在 `vendor.config.js` 中添加新的配置对象：

```javascript
module.exports = [
  // ... 现有配置
  {
    // 模块名称（日志显示用）
    name: 'Moment',
    // npm 包名
    pkgName: 'moment',
    // 入口文件 (通常在 node_modules 下)
    entry: path.resolve(rootDir, 'node_modules/moment/moment.js'),
    // 输出目录 (建议放在对应的分包 static 目录下)
    outDir: path.resolve(rootDir, 'src/subPackages/S/static'),
    // 输出文件名
    fileName: 'moment.js',
    // 打包格式 (小程序必须使用 cjs)
    formats: ['cjs'],
    // 排除的外部依赖 (可选)
    external: []
  }
];
```

### 2. 执行构建

在项目根目录下运行：

```bash
node scripts/vendors/build-vendors.js
```

构建成功后，会在指定的输出目录生成 `.js` 文件。

### 3. 项目中使用

配合 `src/utils/vendors` 下的通用加载器使用。

1. 在 `src/utils/vendors/` 下创建对应的加载器文件（如 `momentLoader.ts`）。
2. 使用 `createVendorLoader` 工厂函数创建加载器：

```typescript
import { createVendorLoader } from "./index";
import type Moment from "moment";

export const loadMoment = createVendorLoader<typeof Moment>({
  name: 'Moment',
  // 必须与 vendor.config.js 中的输出位置对应
  mpPath: '/subPackages/S/static/moment.js', 
  fallback: () => import("moment")
});
```

3. 在业务代码中异步调用：

```typescript
import { loadMoment } from "@/utils/vendors/momentLoader";

async function init() {
  const moment = await loadMoment();
  console.log(moment().format());
}
```

## 注意事项

- **路径一致性**：`vendor.config.js` 中的 `outDir` + `fileName` 必须与加载器中的 `mpPath` 对应。
- **CommonJS 格式**：微信小程序 `require` 仅支持 CommonJS 格式，因此 `formats` 必须包含 `'cjs'`。
- **依赖更新**：升级 npm 包版本后，必须重新运行构建脚本以更新分包资源。
