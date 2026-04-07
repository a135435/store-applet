const fs = require("node:fs");
const path = require("node:path");
const sharp = require("sharp");

const REPO_ROOT = path.resolve(__dirname, "..");
const DEFAULT_INPUT_DIR = path.join(REPO_ROOT, "static-server", "web", "static");
const DEFAULT_OUTPUT_DIR = path.join(REPO_ROOT, "static-server", "web", "static-compressed");
const SUPPORTED_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp"]);

function parseArgs(argv) {
  const args = {
    input: DEFAULT_INPUT_DIR,
    output: DEFAULT_OUTPUT_DIR,
    dryRun: false,
    inPlace: false,
    minSizeKB: 10,
    jpegQuality: 78,
    pngQuality: 78,
    webpQuality: 78,
  };

  argv.forEach((arg) => {
    if (arg === "--dry-run") {
      args.dryRun = true;
      return;
    }

    if (arg === "--in-place") {
      args.inPlace = true;
      return;
    }

    const [key, rawValue] = arg.split("=");
    if (!rawValue) {
      return;
    }

    if (key === "--input") {
      args.input = path.resolve(process.cwd(), rawValue);
    }
    if (key === "--output") {
      args.output = path.resolve(process.cwd(), rawValue);
    }
    if (key === "--min-size-kb") {
      args.minSizeKB = Number(rawValue) || args.minSizeKB;
    }
    if (key === "--jpeg-quality") {
      args.jpegQuality = Number(rawValue) || args.jpegQuality;
    }
    if (key === "--png-quality") {
      args.pngQuality = Number(rawValue) || args.pngQuality;
    }
    if (key === "--webp-quality") {
      args.webpQuality = Number(rawValue) || args.webpQuality;
    }
  });

  if (args.inPlace) {
    args.output = args.input;
  }

  return args;
}

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function walkFiles(dirPath) {
  const result = [];
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      result.push(...walkFiles(fullPath));
      continue;
    }
    if (entry.isFile()) {
      result.push(fullPath);
    }
  }

  return result;
}

function buildTransformPipeline(filePath, options) {
  const ext = path.extname(filePath).toLowerCase();
  const instance = sharp(filePath, { animated: true });

  if (ext === ".jpg" || ext === ".jpeg") {
    return instance.jpeg({
      quality: options.jpegQuality,
      progressive: true,
      mozjpeg: true,
    });
  }

  if (ext === ".png") {
    return instance.png({
      quality: options.pngQuality,
      compressionLevel: 9,
      progressive: true,
      palette: true,
    });
  }

  if (ext === ".webp") {
    return instance.webp({
      quality: options.webpQuality,
      effort: 6,
    });
  }

  return null;
}

async function writeCompressedFile(sourcePath, targetPath, options) {
  const pipeline = buildTransformPipeline(sourcePath, options);
  if (!pipeline) {
    return { mode: "copy" };
  }

  const compressedBuffer = await pipeline.toBuffer();
  const originalBuffer = fs.readFileSync(sourcePath);

  ensureDir(path.dirname(targetPath));

  if (compressedBuffer.length >= originalBuffer.length) {
    fs.writeFileSync(targetPath, originalBuffer);
    return {
      mode: "copy",
      beforeSize: originalBuffer.length,
      afterSize: originalBuffer.length,
    };
  }

  fs.writeFileSync(targetPath, compressedBuffer);
  return {
    mode: "compress",
    beforeSize: originalBuffer.length,
    afterSize: compressedBuffer.length,
  };
}

async function compressStaticServerImages(customArgs = {}) {
  const options = { ...parseArgs(process.argv.slice(2)), ...customArgs };
  const inputDir = options.input;
  const outputDir = options.output;

  if (!fs.existsSync(inputDir)) {
    throw new Error(`input directory not found: ${inputDir}`);
  }

  const allFiles = walkFiles(inputDir);
  const summary = {
    totalFiles: allFiles.length,
    candidateFiles: 0,
    compressedFiles: 0,
    copiedFiles: 0,
    skippedSmallFiles: 0,
    skippedUnsupportedFiles: 0,
    savedBytes: 0,
  };

  for (const filePath of allFiles) {
    const relativePath = path.relative(inputDir, filePath);
    const targetPath = path.join(outputDir, relativePath);
    const ext = path.extname(filePath).toLowerCase();
    const stat = fs.statSync(filePath);
    const isSupported = SUPPORTED_EXTENSIONS.has(ext);
    const isSmall = stat.size < options.minSizeKB * 1024;

    if (!isSupported) {
      summary.skippedUnsupportedFiles += 1;
      if (!options.dryRun && !options.inPlace) {
        ensureDir(path.dirname(targetPath));
        fs.copyFileSync(filePath, targetPath);
        summary.copiedFiles += 1;
      }
      continue;
    }

    summary.candidateFiles += 1;

    if (isSmall) {
      summary.skippedSmallFiles += 1;
      if (!options.dryRun && !options.inPlace) {
        ensureDir(path.dirname(targetPath));
        fs.copyFileSync(filePath, targetPath);
        summary.copiedFiles += 1;
      }
      continue;
    }

    if (options.dryRun) {
      continue;
    }

    if (options.inPlace) {
      const tempTargetPath = `${filePath}.codex-tmp`;
      const result = await writeCompressedFile(filePath, tempTargetPath, options);
      if (result.mode === "compress") {
        summary.compressedFiles += 1;
        summary.savedBytes += result.beforeSize - result.afterSize;
      } else {
        summary.copiedFiles += 1;
      }
      fs.renameSync(tempTargetPath, filePath);
      continue;
    }

    const result = await writeCompressedFile(filePath, targetPath, options);
    if (result.mode === "compress") {
      summary.compressedFiles += 1;
      summary.savedBytes += result.beforeSize - result.afterSize;
    } else {
      summary.copiedFiles += 1;
    }
  }

  console.log("[compressStaticServerImages] input:", inputDir);
  console.log("[compressStaticServerImages] output:", outputDir);
  console.log("[compressStaticServerImages] dryRun:", options.dryRun);
  console.log("[compressStaticServerImages] inPlace:", options.inPlace);
  console.log("[compressStaticServerImages] totalFiles:", summary.totalFiles);
  console.log("[compressStaticServerImages] candidateFiles:", summary.candidateFiles);
  console.log("[compressStaticServerImages] compressedFiles:", summary.compressedFiles);
  console.log("[compressStaticServerImages] copiedFiles:", summary.copiedFiles);
  console.log("[compressStaticServerImages] skippedSmallFiles:", summary.skippedSmallFiles);
  console.log("[compressStaticServerImages] skippedUnsupportedFiles:", summary.skippedUnsupportedFiles);
  console.log("[compressStaticServerImages] savedBytes:", summary.savedBytes);

  return summary;
}

if (require.main === module) {
  compressStaticServerImages().catch((error) => {
    console.error("[compressStaticServerImages] failed:", error);
    process.exitCode = 1;
  });
}

module.exports = {
  compressStaticServerImages,
};
