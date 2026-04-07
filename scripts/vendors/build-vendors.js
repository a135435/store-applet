const { build } = require('vite');
const vendors = require('./vendor.config.js');

async function buildOneVendor(config) {
  console.log(`Building vendor: ${config.name || config.pkgName}...`);
  console.log(`Entry: ${config.entry}`);
  console.log(`Output: ${config.outDir}/${config.fileName}`);

  try {
    await build({
      configFile: false, // 不使用项目的 vite 配置
      build: {
        lib: {
          entry: config.entry,
          name: config.name,
          formats: config.formats || ['cjs'],
          fileName: () => config.fileName
        },
        outDir: config.outDir,
        emptyOutDir: false, // 不要清空输出目录，避免删除目录下的其他文件
        rollupOptions: {
          external: config.external || [],
          output: {
            exports: 'named', // 使用命名导出
          }
        },
        minify: true, // 压缩代码
        target: 'es2015',
        commonjsOptions: {
            include: [/node_modules/]
        }
      },
      resolve: {
        mainFields: ['main', 'module']
      }
    });
    console.log(`[Success] ${config.fileName} built successfully.`);
  } catch (e) {
    console.error(`[Error] Failed to build ${config.name}:`, e);
    throw e;
  }
}

async function buildAllVendors() {
  console.log('Starting vendor builds...');
  const startTime = Date.now();
  
  for (const vendor of vendors) {
    await buildOneVendor(vendor);
  }
  
  const duration = ((Date.now() - startTime) / 1000).toFixed(2);
  console.log(`All vendor builds completed in ${duration}s.`);
}

// 允许直接运行 node scripts/build-vendors.js
if (require.main === module) {
  buildAllVendors().catch(err => {
    console.error('Vendor build failed:', err);
    process.exit(1);
  });
}

module.exports = { buildAllVendors };
