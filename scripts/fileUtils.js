const fs = require("fs");
const path = require("path");

exports.cleanupByDirectory = (directory) => {
  return new Promise((resolve, reject) => {
    if (!fs.existsSync(directory)) {
      resolve(true);
      return;
    }

    try {
      fs.rmSync(directory, { recursive: true, force: true });
      resolve(true);
    } catch (err) {
      reject(`read directory error: ${err}`);
    }
  });
};

exports.coverFileContentByPath = (filePath, content) => {
  return new Promise((resolve, reject) => {
    try {
      const folderPath = path.dirname(filePath);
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
