import type { Plugin } from "vite";
import {
  buildCdnImageUrl,
  normalizeImageReference,
  splitPathSuffix,
  toPosixPath,
} from "./imagePath";

/**
 * @description 统一将受管理图片路径替换为 CDN 地址
 * - 不再扫描 src 下图片文件
 * - 只按路径规则判断是否需要替换
 */
export function transformImageUrl(prefix?: string): Plugin {
  const cdnPrefix = prefix || "https://zkkomgt.w3ixwf.cn";

  return {
    name: "vite-plugin-transform",
    enforce: "pre",
    buildStart() {
      console.log(`[vite-plugin-transform] CDN 前缀: ${cdnPrefix}`);
    },
    transform(code, id) {
      const normalizedId = toPosixPath(id);
      if (!normalizedId.includes("/src/")) {
        return null;
      }

      const transformedCode = replaceImageReferences(code, cdnPrefix, normalizedId);
      return transformedCode === code ? null : transformedCode;
    },
  };
}

/**
 * @description 统一替换 import、模板、样式和对象字符串中的图片路径
 */
function replaceImageReferences(
  code: string,
  prefix: string,
  importerId: string
): string {
  let transformedCode = code;

  const importRegex =
    /import\s+([\w$]+)\s+from\s+['"]([^'"]+?\.(png|jpe?g|gif|bmp|webp)(?:[?#][^'"]*)?)['"];?/g;
  transformedCode = transformedCode.replace(importRegex, (match, imageName, importPath) => {
    const cdnImageUrl = resolveCdnImageUrl(importPath, importerId, prefix);
    if (!cdnImageUrl) {
      return match;
    }

    return `const ${imageName} = \`${cdnImageUrl}\`;`;
  });

  const imageTagRegex =
    /<(?:image|img)\b[^>]*\s+src=(['"])([^'"]+?\.(png|jpe?g|gif|bmp|webp)(?:[?#][^'"]*)?)\1/g;
  transformedCode = transformedCode.replace(imageTagRegex, (match, quote, imagePath) => {
    const cdnImageUrl = resolveCdnImageUrl(imagePath, importerId, prefix);
    if (!cdnImageUrl) {
      return match;
    }

    return match.replace(imagePath, cdnImageUrl);
  });

  const cssUrlRegex =
    /url\(\s*(['"]?)([^'")]+?\.(png|jpe?g|gif|bmp|webp)(?:[?#][^'")]+)?)\1\s*\)/g;
  transformedCode = transformedCode.replace(cssUrlRegex, (match, quote, imagePath) => {
    const cdnImageUrl = resolveCdnImageUrl(imagePath, importerId, prefix);
    if (!cdnImageUrl) {
      return match;
    }

    return `url(${quote}${cdnImageUrl}${quote})`;
  });

  const quotedImageRegex =
    /['"]((?:@\/|\/|\.\.?\/)[^'"]+?\.(png|jpe?g|gif|bmp|webp)(?:[?#][^'"]*)?)['"]/g;
  transformedCode = transformedCode.replace(
    quotedImageRegex,
    (match, imagePath, _extension, offset, sourceCode) => {
      if (isImportSpecifier(sourceCode, offset)) {
        return match;
      }

      const cdnImageUrl = resolveCdnImageUrl(imagePath, importerId, prefix);
      if (!cdnImageUrl) {
        return match;
      }

      return match.replace(imagePath, cdnImageUrl);
    }
  );

  return transformedCode;
}

function resolveCdnImageUrl(
  rawPath: string,
  importerId: string,
  prefix: string
): string | null {
  const { pathname, suffix } = splitPathSuffix(rawPath);
  const normalizedPath = normalizeImageReference(pathname, importerId);

  if (!normalizedPath) {
    return null;
  }

  return `${buildCdnImageUrl(prefix, normalizedPath)}${suffix}`;
}

function isImportSpecifier(sourceCode: string, offset: number): boolean {
  const lineStart = sourceCode.lastIndexOf("\n", offset) + 1;
  const linePrefix = sourceCode.slice(lineStart, offset);
  return /^\s*import\s+/.test(linePrefix);
}
