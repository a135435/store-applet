import type { Plugin } from 'vite';

/**
 * 用于将图片导入语句转换为动态路径的 Vite 插件
 * @param {string[]} largeImageSrcList - 大图片路径列表
 */
export function transformImageImports(largeImageSrcList: Array<string>): Plugin {
  return {
    name: 'transform-image-imports',
    enforce:'pre',
    transform(code, id) {
      console.log("code, id", code, id);
      
    },
  };
}

