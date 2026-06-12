#!/usr/bin/env node

/**
 * 版本标签脚本
 *
 * 功能：
 *   - 从 package.json 读取版本号（唯一版本源）
 *   - 创建 Git 标签（Annotated）并推送到远程
 *   - 支持手动指定版本号：node versionTag.js --version 1.5.0
 *   - 支持仅打标签不推送：    node versionTag.js --no-push
 *   - 支持跳过文件写入：        node versionTag.js --dry-run
 *
 * 用法：
 *   pnpm version:tag              # 使用 package.json 版本打标并推送
 *   pnpm version:tag -- 1.5.0     # 指定版本号，更新 package.json 并打标
 *   pnpm version:tag -- --no-push # 仅本地打标
 *   pnpm version:tag -- --dry-run # 仅预览，不打标
 */

const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

// ══════════════════════════════════════════════════════
// 常量 & 参数解析
// ══════════════════════════════════════════════════════
const PROJECT_ROOT = path.resolve(__dirname, '..');
const PKG_PATH = path.join(PROJECT_ROOT, 'package.json');

const args = process.argv.slice(2);
let manualVersion = null;
let shouldPush = true;
let dryRun = false;

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--version' || args[i] === '-v') {
    manualVersion = args[i + 1];
    i++;
  } else if (args[i] === '--no-push') {
    shouldPush = false;
  } else if (args[i] === '--dry-run' || args[i] === '-n') {
    dryRun = true;
    shouldPush = false;
  } else if (!args[i].startsWith('--')) {
    manualVersion = args[i];
  }
}

// ══════════════════════════════════════════════════════
// 工具函数
// ══════════════════════════════════════════════════════
function run(cmd, options = {}) {
  console.log(`[exec] ${cmd}`);
  return execSync(cmd, {
    stdio: 'pipe',
    encoding: 'utf-8',
    cwd: PROJECT_ROOT,
    ...options,
  });
}

function log(level, msg) {
  const icon = {
    INFO: '📌',
    SUCCESS: '✅',
    WARN: '⚠️ ',
    ERROR: '❌',
  }[level] || '  ';
  console.log(`${icon} [${level}] ${msg}`);
}

/** 简单语义版本校验 */
function isValidSemver(v) {
  return /^\d+\.\d+\.\d+(\.\d+)?(-[\w.]+)?$/.test(v);
}

// ══════════════════════════════════════════════════════
// 文件操作
// ══════════════════════════════════════════════════════

/**
 * 更新 package.json 的 version 字段
 */
function updatePkgVersion(version) {
  if (!fs.existsSync(PKG_PATH)) {
    throw new Error(`package.json 不存在: ${PKG_PATH}`);
  }
  const raw = fs.readFileSync(PKG_PATH, 'utf-8');
  const pkg = JSON.parse(raw);
  const oldVersion = pkg.version;
  pkg.version = version;

  // 保持 JSON 格式化（保留缩进）
  const indent = detectIndent(raw);
  fs.writeFileSync(PKG_PATH, JSON.stringify(pkg, null, indent) + '\n', 'utf-8');
  log('SUCCESS', `package.json: ${oldVersion} → ${version}`);
  return oldVersion !== version;
}

/** 检测 JSON 缩进风格 */
function detectIndent(jsonStr) {
  const m = jsonStr.match(/^\s*(?:"\w+")/m);
  if (m && m.index > 0) {
    // 计算第一个键前面的空格数
    const lineStart = jsonStr.lastIndexOf('\n', m.index) + 1;
    const indent = jsonStr.slice(lineStart, m.index);
    return indent.length > 0 ? indent : 2;
  }
  return 2;
}

// ══════════════════════════════════════════════════════
// 主逻辑
// ══════════════════════════════════════════════════════
async function main() {
  // 1. 读取当前版本
  let pkg;
  try {
    pkg = JSON.parse(fs.readFileSync(PKG_PATH, 'utf-8'));
  } catch (err) {
    log('ERROR', `无法读取 package.json: ${err.message}`);
    process.exit(1);
  }

  // 确定目标版本
  const targetVersion = manualVersion || pkg.version;
  if (!targetVersion) {
    log('ERROR', '未找到有效版本号，请在 package.json 设置或通过 --version 指定');
    process.exit(1);
  }
  if (!isValidSemver(targetVersion)) {
    log('ERROR', `版本号格式无效: "${targetVersion}"，期望语义化格式如 x.y.z`);
    process.exit(1);
  }

  const tagName = `v${targetVersion}`;

  // 检查是否需要更新 package.json
  const needsUpdate = pkg.version !== targetVersion;

  // 2. 打印预览
  console.log('\n' + '='.repeat(55));
  console.log('  版本标签信息');
  console.log('='.repeat(55));
  console.log(`  目标版本 : ${targetVersion}`);
  console.log(`  标签名   : ${tagName}`);
  console.log('');
  console.log(`  ┌────────────────────┬────────────────┬──────────────┐`);
  console.log(`  │ 文件               │ 当前值         │ 目标值       │`);
  console.log(`  ├────────────────────┼────────────────┼──────────────┤`);
  console.log(`  │ package.json       │ ${String(pkg.version).padEnd(14)} │ ${targetVersion.padEnd(12)} │`);
  console.log(`  └────────────────────┴────────────────┴──────────────┘`);

  if (needsUpdate) {
    console.log(`\n  ⚡  将写入变更${dryRun ? '（dry-run，实际不写入）' : ''}`);
  }

  if (dryRun) {
    console.log(`\n  🏷️  dry-run 模式：不会修改任何文件或创建标签\n`);
    console.log('='.repeat(55) + '\n');
    process.exit(0);
  }
  console.log('='.repeat(55) + '\n');

  // 3. 更新 package.json
  if (needsUpdate) {
    updatePkgVersion(targetVersion);
  } else {
    log('INFO', 'package.json 已是目标版本，跳过');
  }

  // 4. 检查工作区状态
  try {
    const status = run('git status --porcelain').trim();
    if (status) {
      log('WARN', '工作区存在未提交的变更（含刚更新的版本文件），将直接打标签到当前 HEAD');
      console.log(status.split('\n').map(line => `   ${line}`).join('\n'));
      console.log('');
    }
  } catch (err) {
    log('ERROR', `无法获取 git 状态: ${err.message}`);
    process.exit(1);
  }

  // 5. 检查标签是否已存在
  try {
    run(`git rev-parse "${tagName}"`, { stdio: 'pipe' });
    log('ERROR', `标签 ${tagName} 已存在`);
    console.log('如需重新打标签，请先删除旧标签:');
    console.log(`  git tag -d ${tagName} && git push origin :refs/tags/${tagName}`);
    process.exit(1);
  } catch (_) {
    // 标签不存在，正常继续
  }

  // 6. 获取分支和提交信息
  let currentBranch;
  try {
    currentBranch = run('git branch --show-current').trim();
  } catch (err) {
    log('ERROR', `无法获取当前分支: ${err.message}`);
    process.exit(1);
  }

  let lastCommit;
  try {
    lastCommit = run('git log -1 --pretty=format:"%h %s (%an)"').trim();
  } catch (_) {
    lastCommit = 'unknown';
  }

  // 7. 创建 Annotated Tag
  try {
    run(
      `git tag -a ${tagName} -m "release: version ${targetVersion}\n\nBranch: ${currentBranch}\nCommit: ${lastCommit}"`
    );
    log('SUCCESS', `已创建标签 ${tagName}`);
  } catch (err) {
    log('ERROR', `创建标签失败: ${err.message}`);
    process.exit(1);
  }

  // 8. 推送到远程
  if (shouldPush) {
    try {
      run(`git push origin ${tagName}`);
      log('SUCCESS', `已推送标签 ${tagName} 到 origin/${currentBranch}`);
    } catch (err) {
      log('ERROR', `推送标签失败: ${err.message}`);
      console.log('\n提示：标签已在本地创建，可稍后手动推送:');
      console.log(`  git push origin ${tagName}`);
      process.exit(1);
    }
  } else {
    log('INFO', `标签 ${tagName} 仅在本地创建，未推送到远程`);
    console.log(`  如需推送: git push origin ${tagName}`);
  }

  // 完成
  console.log('\n✅ 版本标签操作完成！');
  console.log(`   ${tagName} on ${currentBranch}`);
}

main().catch((err) => {
  console.error('❌ 脚本执行出错:', err);
  process.exit(1);
});
