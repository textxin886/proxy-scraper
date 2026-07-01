/**
 * 工具函数：保存与分类
 */
const fs = require("fs");
const path = require("path");

const OUTPUT_DIR = path.resolve(__dirname, "../../output");

/** 确保输出目录存在 */
function ensureOutputDir() {
  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  }
}

/** 保存 JSON */
function saveJSON(filename, data) {
  ensureOutputDir();
  const filepath = path.join(OUTPUT_DIR, filename);
  fs.writeFileSync(filepath, JSON.stringify(data, null, 2), "utf-8");
  console.log(`  → 已保存: ${filepath} (${data.length} 条)`);
  return filepath;
}

/**
 * 按匿名度分类
 * @param {Array} proxies  [{ip, port, protocol, anonymity, country, source, ...}]
 * @returns {{ high: [], anonymous: [], transparent: [], unknown: [] }}
 */
function classifyByAnonymity(proxies) {
  const result = { high: [], anonymous: [], transparent: [], unknown: [] };
  for (const p of proxies) {
    const a = (p.anonymity || "").toLowerCase();
    if (a === "high" || a === "elite" || a === "h" || a === "高匿") {
      result.high.push(p);
    } else if (a === "anonymous" || a === "a" || a === "匿名" || a === "普匿") {
      result.anonymous.push(p);
    } else if (a === "transparent" || a === "n" || a === "透明" || a === "no") {
      result.transparent.push(p);
    } else {
      result.unknown.push(p);
    }
  }
  return result;
}

/** 生成统计摘要 */
function generateSummary(classifyResult, sources) {
  return {
    generated_at: new Date().toISOString(),
    total_proxies:
      classifyResult.high.length +
      classifyResult.anonymous.length +
      classifyResult.transparent.length +
      classifyResult.unknown.length,
    by_anonymity: {
      high_anonymous: classifyResult.high.length,
      anonymous: classifyResult.anonymous.length,
      transparent: classifyResult.transparent.length,
      unknown: classifyResult.unknown.length,
    },
    by_source: sources.map((s) => ({
      name: s.name,
      count: s.count,
    })),
  };
}

module.exports = { saveJSON, classifyByAnonymity, generateSummary, OUTPUT_DIR };
