const fs = require("fs");
const path = require("path");

exports.cleanupByDirectory = (directory) => {
  return new Promise((resolve, reject) => {
    if (fs.existsSync(directory)) {
      try {
        fs.rmdirSync(directory, { recursive: true });
        resolve(true);
      } catch (err) {
        reject(`read directory error: ${err}`);
      }
    } else {
      resolve(true);
    }
  });
};
exports.coverFileContentByPath = (filePath, content) => {
  return new Promise((resolve, reject) => {
    try {
      const folderPath = path.dirname(filePath);
      // 确保目录存在
      if (!fs.existsSync(folderPath)) {
        fs.mkdirSync(folderPath, { recursive: true });
      }
      fs.writeFileSync(filePath, content, "utf8");
      resolve(true);
    } catch (e) {
      reject(`coverFileContentByPathError: ${e}`);
    }
  });
};

/**
 * @description 筛选文件工具函数
 * @param {string} sourceDir - 源文件夹路径
 * @param {string} targetDir - 目标文件夹路径
 * @param {string} outputFilePath - 输出文件路径
 * @param {number} sizeLimitKB - 文件大小限制（以KB为单位）
 * @returns {Promise<void>}
 */
exports.filterLargeImages = (
  sourceDir,
  targetDir,
  outputFilePath,
  sizeLimitKB
) => {
  return new Promise((resolve, reject) => {
    try {
      let largeImageSrcList = [];

      // 创建目标文件夹
      if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
      }

      // 创建输出文件夹
      const outputFolderPath = path.dirname(outputFilePath);
      if (!fs.existsSync(outputFolderPath)) {
        fs.mkdirSync(outputFolderPath, { recursive: true });
      }

      // 获取目录下所有文件并筛选大图
      const processFiles = (dir) => {
        fs.readdir(dir, (err, files) => {
          if (err) {
            reject(`无法读取目录: ${err}`);
            return;
          }

          files.forEach((file) => {
            const filePath = path.join(dir, file);

            fs.stat(filePath, (err, stats) => {
              if (err) {
                console.error(`无法获取文件信息: ${err}`);
                return;
              }

              if (stats.isDirectory()) {
                processFiles(filePath);
              } else {
                const imageExtensions = [".png", ".jpg", ".jpeg"];
                const fileExt = path.extname(file).toLowerCase();

                if (
                  imageExtensions.includes(fileExt) &&
                  stats.size > sizeLimitKB * 1024
                ) {
                  const relativePath = path.relative(sourceDir, filePath);
                  const targetPath = path.join(targetDir, relativePath);

                  // 创建目标文件夹路径
                  const targetDirPath = path.dirname(targetPath);
                  if (!fs.existsSync(targetDirPath)) {
                    fs.mkdirSync(targetDirPath, { recursive: true });
                  }

                  // 复制文件到目标文件夹
                  fs.copyFile(filePath, targetPath, (err) => {
                    if (err) {
                      console.error(`无法复制文件: ${err}`);
                    } else {
                      // 规范化路径，存储相对于 sourceDir 的路径
                      const normalizedPath = `/${relativePath.replace(/\\/g, "/")}`;

                      console.log(`文件 ${normalizedPath} 已复制到 ${targetPath.replace(/\\/g, "/")}`);

                      // 保存相对路径到数组
                      largeImageSrcList.push(normalizedPath);
                    }
                  });
                }
              }
            });
          });
        });
      };

      processFiles(sourceDir);

      // 完成操作后，写入输出文件
      process.on('exit', () => {
        fs.writeFileSync(outputFilePath, `exports.largeImageSrcList = ${JSON.stringify(largeImageSrcList, null, 2)};\n`, "utf8");
        resolve(true);
      });

    } catch (err) {
      reject(`操作失败: ${err}`);
    }
  });
};



