const fs = require("node:fs");
const path = require("node:path");

const ROOT_DIR = path.resolve(__dirname, "..");
const SRC_DIR = path.join(ROOT_DIR, "src");
const DEFAULT_OUTPUT_DIR = path.join(ROOT_DIR, "static-server", "web", "static");
const DEFAULT_MANIFEST_PATH = path.join(ROOT_DIR, "static-server", "cdn-images.manifest.json");
const DEFAULT_UPLOAD_PATHS_PATH = path.join(ROOT_DIR, "static-server", "cdn-upload-paths.txt");
const DEFAULT_CDN_PREFIX = "https://zkkomgt.w3ixwf.cn";
const SUPPORTED_IMAGE_EXTENSIONS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".bmp",
]);
const MANAGED_IMAGE_PATH_PATTERNS = [
  /^\/static\//,
  /^\/assets\//,
  /^\/subPackages\/[^/]+\/assets\//,
];
const EXCLUDED_IMAGE_PATH_PATTERNS = [
  /^\/static\/images\/tabbar\//,
];
const EXCLUDED_DIRS = new Set(["node_modules", ".git", "dist"]);

function toPosixPath(filePath) {
  return filePath.replace(/\\/g, "/");
}

function ensureLeadingSlash(filePath) {
  return filePath.startsWith("/") ? filePath : `/${filePath}`;
}

function isManagedImagePath(imagePath) {
  const normalizedPath = ensureLeadingSlash(toPosixPath(imagePath));

  if (EXCLUDED_IMAGE_PATH_PATTERNS.some((pattern) => pattern.test(normalizedPath))) {
    return false;
  }

  return MANAGED_IMAGE_PATH_PATTERNS.some((pattern) => pattern.test(normalizedPath));
}

function getManagedImagePathFromAbsolutePath(absolutePath) {
  const relativePath = path.relative(SRC_DIR, absolutePath);

  if (!relativePath || relativePath.startsWith("..") || path.isAbsolute(relativePath)) {
    return null;
  }

  const normalizedPath = ensureLeadingSlash(toPosixPath(relativePath));
  return isManagedImagePath(normalizedPath) ? normalizedPath : null;
}

function collectManagedImages(dir = SRC_DIR) {
  const images = [];

  if (!fs.existsSync(dir)) {
    return images;
  }

  const items = fs.readdirSync(dir, { withFileTypes: true });

  for (const item of items) {
    const fullPath = path.join(dir, item.name);

    if (item.isDirectory()) {
      if (EXCLUDED_DIRS.has(item.name)) {
        continue;
      }

      images.push(...collectManagedImages(fullPath));
      continue;
    }

    if (!item.isFile()) {
      continue;
    }

    const ext = path.extname(item.name).toLowerCase();
    if (!SUPPORTED_IMAGE_EXTENSIONS.has(ext)) {
      continue;
    }

    const managedImagePath = getManagedImagePathFromAbsolutePath(fullPath);
    if (managedImagePath) {
      images.push(managedImagePath);
    }
  }

  return images.sort((left, right) => left.localeCompare(right));
}

function ensureDirectory(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function buildCdnUrl(prefix, imagePath) {
  const normalizedPrefix = (prefix || DEFAULT_CDN_PREFIX).replace(/\/+$/, "");
  return `${normalizedPrefix}${imagePath}`;
}

async function loadCdnPrefix(mode) {
  const { loadEnv } = await import("vite");
  const env = loadEnv(mode, path.join(ROOT_DIR, "env"), "");
  return env.VITE_CDN_URL || DEFAULT_CDN_PREFIX;
}

async function syncCdnImages(options = {}) {
  const mode = options.mode || process.env.NODE_ENV || "production";
  const outputDir = path.resolve(ROOT_DIR, options.outputDir || DEFAULT_OUTPUT_DIR);
  const manifestPath = path.resolve(ROOT_DIR, options.manifestPath || DEFAULT_MANIFEST_PATH);
  const uploadPathsPath = path.resolve(ROOT_DIR, options.uploadPathsPath || DEFAULT_UPLOAD_PATHS_PATH);
  const cdnPrefix = options.cdnPrefix || await loadCdnPrefix(mode);
  const imagePaths = collectManagedImages();
  const manifest = [];

  ensureDirectory(outputDir);
  ensureDirectory(path.dirname(manifestPath));
  ensureDirectory(path.dirname(uploadPathsPath));

  for (const imagePath of imagePaths) {
    const relativeTargetPath = imagePath.slice(1);
    const sourcePath = path.join(SRC_DIR, relativeTargetPath);
    const targetPath = path.join(outputDir, relativeTargetPath);
    const stat = fs.statSync(sourcePath);

    ensureDirectory(path.dirname(targetPath));
    fs.copyFileSync(sourcePath, targetPath);

    manifest.push({
      imagePath,
      cdnUrl: buildCdnUrl(cdnPrefix, imagePath),
      sourcePath: toPosixPath(sourcePath),
      targetPath: toPosixPath(targetPath),
      size: stat.size,
      mtimeMs: stat.mtimeMs,
    });
  }

  fs.writeFileSync(
    manifestPath,
    JSON.stringify(
      {
        mode,
        cdnPrefix,
        outputDir: toPosixPath(outputDir),
        total: manifest.length,
        generatedAt: new Date().toISOString(),
        images: manifest,
      },
      null,
      2
    ),
    "utf8"
  );

  fs.writeFileSync(
    uploadPathsPath,
    manifest.map((item) => `${item.imagePath} -> ${item.cdnUrl}`).join("\n"),
    "utf8"
  );

  console.log(`[syncCdnImages] mode: ${mode}`);
  console.log(`[syncCdnImages] outputDir: ${toPosixPath(outputDir)}`);
  console.log(`[syncCdnImages] total: ${manifest.length}`);
  console.log(`[syncCdnImages] manifest: ${toPosixPath(manifestPath)}`);
  console.log(`[syncCdnImages] uploadPaths: ${toPosixPath(uploadPathsPath)}`);

  return {
    mode,
    cdnPrefix,
    outputDir,
    manifestPath,
    uploadPathsPath,
    total: manifest.length,
  };
}

if (require.main === module) {
  const mode = process.argv[2] || process.env.NODE_ENV || "production";
  const outputDir = process.argv[3];

  syncCdnImages({
    mode,
    outputDir,
  }).catch((error) => {
    console.error("[syncCdnImages] failed:", error);
    process.exitCode = 1;
  });
}

module.exports = {
  collectManagedImages,
  syncCdnImages,
};
