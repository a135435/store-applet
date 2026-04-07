import path from "node:path";

const SRC_ROOT = path.resolve(process.cwd(), "src");
const MANAGED_IMAGE_PATH_PATTERNS = [
  /^\/static\//,
  /^\/assets\//,
  /^\/subPackages\/[^/]+\/assets\//,
];
const EXCLUDED_IMAGE_PATH_PATTERNS = [
  /^\/static\/images\/tabbar\//,
];

export const SUPPORTED_IMAGE_EXTENSIONS = [
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".bmp",
];

/**
 * @description 统一将路径转换为 posix 风格，便于跨平台处理
 */
export function toPosixPath(filePath: string): string {
  return filePath.replace(/\\/g, "/");
}

/**
 * @description 判断是否为受当前 CDN 规则管理的图片路径
 */
export function isManagedImagePath(imagePath: string): boolean {
  const normalizedPath = ensureLeadingSlash(toPosixPath(imagePath));

  if (EXCLUDED_IMAGE_PATH_PATTERNS.some((pattern) => pattern.test(normalizedPath))) {
    return false;
  }

  return MANAGED_IMAGE_PATH_PATTERNS.some((pattern) => pattern.test(normalizedPath));
}

/**
 * @description 根据绝对路径获取 src 根目录下的图片相对路径
 */
export function getManagedImagePathFromAbsolutePath(absolutePath: string): string | null {
  const relativePath = path.relative(SRC_ROOT, absolutePath);

  if (!relativePath || relativePath.startsWith("..") || path.isAbsolute(relativePath)) {
    return null;
  }

  const normalizedPath = ensureLeadingSlash(toPosixPath(relativePath));
  return isManagedImagePath(normalizedPath) ? normalizedPath : null;
}

/**
 * @description 将源码中的图片引用归一化为 src 根目录下的路径
 */
export function normalizeImageReference(rawPath: string, importerId?: string): string | null {
  const { pathname } = splitPathSuffix(rawPath);

  if (!pathname || isExternalPath(pathname)) {
    return null;
  }

  if (pathname.startsWith("~@/")) {
    return normalizeImageReference(pathname.slice(1), importerId);
  }

  if (pathname.startsWith("@/")) {
    const normalizedPath = ensureLeadingSlash(pathname.slice(2));
    return isManagedImagePath(normalizedPath) ? normalizedPath : null;
  }

  if (pathname.startsWith("/")) {
    return isManagedImagePath(pathname) ? pathname : null;
  }

  if (/^\.\.?\//.test(pathname)) {
    if (!importerId) {
      return null;
    }

    const importerFilePath = stripQueryAndHash(importerId);
    const absoluteTargetPath = path.resolve(path.dirname(importerFilePath), pathname);
    return getManagedImagePathFromAbsolutePath(absoluteTargetPath);
  }

  return null;
}

/**
 * @description 分离路径中的 query/hash 后缀
 */
export function splitPathSuffix(rawPath: string): { pathname: string; suffix: string } {
  const match = rawPath.match(/^([^?#]+)(.*)$/);

  if (!match) {
    return {
      pathname: rawPath,
      suffix: "",
    };
  }

  return {
    pathname: match[1],
    suffix: match[2] || "",
  };
}

/**
 * @description 统一拼接 CDN 前缀和图片路径
 */
export function buildCdnImageUrl(prefix: string, imagePath: string): string {
  const normalizedPrefix = prefix.replace(/\/+$/, "");
  return `${normalizedPrefix}${imagePath}`;
}

function ensureLeadingSlash(imagePath: string): string {
  return imagePath.startsWith("/") ? imagePath : `/${imagePath}`;
}

function stripQueryAndHash(filePath: string): string {
  return filePath.split("?")[0].split("#")[0];
}

function isExternalPath(filePath: string): boolean {
  return /^(?:https?:)?\/\//.test(filePath) || filePath.startsWith("data:");
}
