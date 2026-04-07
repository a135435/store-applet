import fs from "node:fs";
import path from "node:path";
import {
  getManagedImagePathFromAbsolutePath,
  SUPPORTED_IMAGE_EXTENSIONS,
} from "./imagePath";

/**
 * @description 图片扫描配置
 */
interface ScanOptions {
  /** 扫描的根目录 */
  basePath: string;
  /** 支持的图片格式 */
  extensions: string[];
  /** 排除的目录（相对于 basePath） */
  excludeDirs: string[];
}

/**
 * @description 默认配置
 */
const DEFAULT_OPTIONS: ScanOptions = {
  basePath: "./src",
  extensions: [...SUPPORTED_IMAGE_EXTENSIONS],
  excludeDirs: ["node_modules", ".git", "dist"],
};

/**
 * @description 图片扫描缓存
 * - Key: 图片相对路径
 * - Value: 文件修改时间
 */
const imageCache = new Map<string, number>();

/**
 * @description 递归扫描目录中的图片文件
 * @param dir 当前扫描目录
 * @param options 扫描配置
 * @returns 图片相对路径数组
 */
function scanDirectory(dir: string, options: ScanOptions): string[] {
  const images: string[] = [];

  if (!fs.existsSync(dir)) {
    console.warn(`[scanImages] 目录不存在: ${dir}`);
    return images;
  }

  const items = fs.readdirSync(dir, { withFileTypes: true });

  for (const item of items) {
    const fullPath = path.join(dir, item.name);

    if (item.isDirectory()) {
      if (options.excludeDirs.includes(item.name)) {
        continue;
      }

      images.push(...scanDirectory(fullPath, options));
      continue;
    }

    if (!item.isFile()) {
      continue;
    }

    const ext = path.extname(item.name).toLowerCase();
    if (!options.extensions.includes(ext)) {
      continue;
    }

    const managedImagePath = getManagedImagePathFromAbsolutePath(fullPath);
    if (managedImagePath) {
      images.push(managedImagePath);
    }
  }

  return images;
}

/**
 * @description 扫描图片并生成路径列表
 * @param customOptions 自定义配置（可选）
 * @returns 图片路径数组
 */
export function scanImages(customOptions?: Partial<ScanOptions>): string[] {
  const options = { ...DEFAULT_OPTIONS, ...customOptions };
  const absoluteBasePath = path.resolve(options.basePath);

  console.log(`[scanImages] 开始扫描图片目录: ${absoluteBasePath}`);

  const startTime = Date.now();
  const images = scanDirectory(absoluteBasePath, options);
  const duration = Date.now() - startTime;

  console.log(`[scanImages] 扫描完成，共找到 ${images.length} 张图片，耗时 ${duration}ms`);

  return images;
}

/**
 * @description 增量扫描图片（仅扫描变化的文件）
 * @param customOptions 自定义配置（可选）
 * @returns 图片路径数组
 */
export function scanImagesIncremental(customOptions?: Partial<ScanOptions>): string[] {
  const options = { ...DEFAULT_OPTIONS, ...customOptions };
  const absoluteBasePath = path.resolve(options.basePath);

  console.log(`[scanImages] 增量扫描图片目录: ${absoluteBasePath}`);

  const startTime = Date.now();
  const allImages = scanDirectory(absoluteBasePath, options);

  const changedImages: string[] = [];
  const newCache = new Map<string, number>();

  for (const imagePath of allImages) {
    const fullPath = path.resolve("./src", imagePath.slice(1));
    const stat = fs.statSync(fullPath);
    const mtime = stat.mtimeMs;

    newCache.set(imagePath, mtime);

    if (!imageCache.has(imagePath) || imageCache.get(imagePath) !== mtime) {
      changedImages.push(imagePath);
    }
  }

  imageCache.clear();
  newCache.forEach((mtime, imagePath) => imageCache.set(imagePath, mtime));

  const duration = Date.now() - startTime;
  console.log(
    `[scanImages] 增量扫描完成，共 ${allImages.length} 张图片，${changedImages.length} 张有变化，耗时 ${duration}ms`
  );

  return allImages;
}

/**
 * @description 清空缓存
 */
export function clearImageCache(): void {
  imageCache.clear();
  console.log("[scanImages] 缓存已清空");
}

/**
 * @description 获取缓存统计信息
 */
export function getCacheStats(): { size: number; keys: string[] } {
  return {
    size: imageCache.size,
    keys: Array.from(imageCache.keys()),
  };
}
