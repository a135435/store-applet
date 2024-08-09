import { transformWithEsbuild } from 'vite';
import type { Plugin } from 'vite';

/** 
 * @description 替换导入语句
 * @param code
 * @param regex 替换代码块正则
 * @param largeImageSrcList 大图列表
 * @param prefix 前缀
 */
function replaceImports(code: string, regex: RegExp, largeImageSrcList: Array<string>, prefix: string): string {
  return code.replace(regex, (match, imgName, importPath) => {
    const normalizedPath = importPath.match(/@(.+)/)[1];
    if (largeImageSrcList.includes(normalizedPath)) {
      return `const ${imgName} = \`${prefix}${normalizedPath}\`;`;
    }
    return match;
  });
}

/** 
 * @description 重新组装.vue 文件
 * @param originalCode
 * @param scriptCode 新代码块
 */
function rebuildVueFile(originalCode: string, scriptCode: string): string {
  const scriptTagMatch = originalCode.match(/<script[^>]*>/);
  if (!scriptTagMatch) {
    throw new Error('No <script> tag found in the original code.');
  }
  const beforeScript = originalCode.split(scriptTagMatch[0])[0];
  const afterScript = originalCode.split('</script>')[1];
  return `${beforeScript}${scriptTagMatch[0]}${scriptCode}</script>${afterScript}`;
}

/**
 * 用于将图片导入语句转换为动态路径的 Vite 插件。
 * 
 * @param {string[]} largeImageSrcList - 大图片路径列表，这些图片将被动态导入。
 * @returns {import('vite').Plugin} Vite 插件配置
 */
export function transformImageImports(largeImageSrcList: Array<string>, prefix: string): Plugin {
  return {
    name: 'transform-image-imports',
    enforce: 'pre',
    async transform(code, id) {
      // 只处理 src 文件夹下的文件
      if (!id.includes('/src/')) return;

      // 检查文件是否为 ts、js、tsx、jsx 或 .vue 文件
      if (!/\.(ts|js|tsx|jsx|vue)$/.test(id)) return;

      const isVue = id.endsWith('.vue');
      const isTsFile = /\.(ts|tsx)$/.test(id);
      let scriptContent = code;

      // 如果是 .vue 文件，提取 <script> 部分内容
      if (isVue) {
        const scriptMatch = code.match(/<script[^>]*>([\s\S]*?)<\/script>/);
        if (scriptMatch) {
          scriptContent = scriptMatch[1];
        }
      }

      try {
        // 使用 Esbuild 解析并转换 <script> 中的代码
        const result = await transformWithEsbuild(scriptContent, id, {
          loader: isVue || isTsFile ? 'ts' : 'js',
          sourcemap: true,
        });

        let transformedCode = result.code;

        // 正则表达式，用于查找所有图片导入语句
        const importRegex = /import\s+(\w+)\s+from\s+['"](.+?\.(png|jpe?g|gif|bmp|webp))['"];/g;
        transformedCode = replaceImports(transformedCode, importRegex, largeImageSrcList, prefix);

        // 如果是 .vue 文件, 重新组装 .vue 文件内容
        if (isVue) {
          transformedCode = rebuildVueFile(code, transformedCode);
          console.log("转换文件成功: " , transformedCode);
          
        }

        return {
          code: transformedCode,
          map: result.map,
        };
      } catch (error) {
        console.error(`转换文件失败: ${id}`, error);
        return null;
      }
    },
  };
}