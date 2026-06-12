#!/usr/bin/env node

/**
 * 版本发布脚本
 *
 * 完整流程：
 *   1. 读取 package.json version，自动 patch +1
 *   2. 更新 package.json
 *   3. git add + commit（chore: release v{version}）
 *   4. git tag -a v{version}
 *   5. git push origin {branch} + push tag
 *
 * 用法：
 *   pnpm version:release              # 默认 patch +1，完整流程
 *   pnpm version:release -- 2.0.0     # 指定版本号
 *   pnpm version:release -- --no-push # 不推送（本地 commit + tag）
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

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--version' || args[i] === '-v') {
    manualVersion = args[i + 1];
    i++;
  } else if (args[i] === '--no-push') {
    shouldPush = false;
  } else if (!args[i].startsWith('--')) {
    manualVersion = args[i];
  }
}

// ══════════════════════════════════════════════════════
// 工具函数
// ══════════════════════════════════════════════════════
function run(cmd) {
  console.log(`[exec] ${cmd}`);
  return execSync(cmd, {
    stdio: 'pipe',
    encoding: 'utf-8',
    cwd: PROJECT_ROOT,
  });
}

function log(level, msg) {
  const icon = { INFO: '\u{1F4CC}', SUCCESS: '\u2705', WARN: '\u26A0\uFE0F ', ERROR: '\u274C' }[level] || '  ';
  console.log(`${icon} [${level}] ${msg}`);
}

/**
 * 语义化版本 patch +1
 * "1.4.5.11" → "1.4.5.12"
 */
function bumpPatch(version) {
  const parts = version.split('.');
  parts[parts.length - 1] = String(Number(parts[parts.length - 1]) + 1);
  return parts.join('.');
}

/** 检测 JSON 缩进风格 */
function detectIndent(jsonStr) {
  const m = jsonStr.match(/^\s*(?:"\w+")/m);
  if (m && m.index > 0) {
    const lineStart = jsonStr.lastIndexOf('\n', m.index) + 1;
    return jsonStr.slice(lineStart, m.index) || '  ';
  }
  return '  ';
}

// ══════════════════════════════════════════════════════
// 主逻辑
// ══════════════════════════════════════════════════════
async function main() {
  // ── Step 1: 读取当前版本 ──
  let raw, pkg;
  try {
    raw = fs.readFileSync(PKG_PATH, 'utf-8');
    pkg = JSON.parse(raw);
  } catch (err) {
    log('ERROR', `无法读取 package.json: ${err.message}`);
    process.exit(1);
  }

  const oldVersion = pkg.version;
  const newVersion = manualVersion || bumpPatch(oldVersion);

  if (!/^\d+\.\d+\.\d+(\.\d+)?$/.test(newVersion)) {
    log('ERROR', `版本号格式无效: "${newVersion}"`);
    process.exit(1);
  }

  const tagName = `v${newVersion}`;

  // ── 预览 ──
  console.log('\n' + '='.repeat(55));
  console.log('  \u{1F3AF} 版本发布');
  console.log('='.repeat(55));
  console.log(`  \u{1F4CB} ${oldVersion} \u2192 ${newVersion}`);
  console.log(`  \u{1F3D7}  tag: ${tagName}`);
  console.log(`  \u{1F4E1}  push: ${shouldPush ? '\u2705 是' : '\u23ED\uFE0F 跳过'}`);
  console.log('='.repeat(55) + '\n');

  // ── Step 2: 更新 package.json ──
  pkg.version = newVersion;
  fs.writeFileSync(PKG_PATH, JSON.stringify(pkg, null, detectIndent(raw)) + '\n', 'utf-8');
  log('SUCCESS', `package.json ${oldVersion} \u2192 ${newVersion}`);

  // ── Step 3: Git commit ──
  run(`git add "${PKG_PATH}"`);
  run(`git commit -m "chore: release v${newVersion}"`);
  log('SUCCESS', `已提交 chore: release v${newVersion}`);

  // ── Step 4: 创建 Tag ──
  let currentBranch;
  try {
    currentBranch = run('git branch --show-current').trim();
  } catch (_) {
    currentBranch = 'unknown';
  }

  try {
    run(`git rev-parse "${tagName}"`, { stdio: 'pipe' });
    log('WARN', `标签 ${tagName} 已存在，先删除旧标签...`);
    run(`git tag -d ${tagName}`);
  } catch (_) {
    // 不存在，继续
  }

  run(
    `git tag -a ${tagName} -m "release: version ${newVersion}"`
  );
  log('SUCCESS', `已创建标签 ${tagName}`);

  // ── Step 5: Push ──
  if (shouldPush) {
    run('git push');
    log('SUCCESS', `已推送到 origin/${currentBranch}`);

    run(`git push origin ${tagName}`);
    log('SUCCESS', `已推送标签 ${tagName}`);
  } else {
    log('INFO', `跳过推送。手动执行:`);
    log('INFO', `  git push && git push origin ${tagName}`);
  }

  console.log('\n\u2705 发布完成！');
  console.log(`   ${tagName} on ${currentBranch}`);
}

main().catch((err) => {
  console.error('\u274C 脚本执行出错:', err);
  process.exit(1);
});
