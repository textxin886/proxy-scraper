/**
 * 代理IP采集器 - 一键抓取可用代理（隐藏原IP + 归属地查询）
 * 用法: node app.js [--concurrency 50] [--timeout 8000] [--min-latency 1000]
 */
const fs = require("fs");
const path = require("path");
const sourceConfigs = require("./src/config");
const { scrapeRawSource } = require("./src/scrapers/rawTxt");
const {
  scrape89ip,
  scrape66daili,
  scrapeProxyRoller,
  scrapeGeoNode,
} = require("./src/scrapers/htmlTable");
const { scrapeMonosans } = require("./src/scrapers/jsonSource");
const { verifyProxy } = require("./src/utils/verify");
function ensureOutputDir() {
  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  }
}
const axios = require("axios");

const OUTPUT_DIR = path.resolve(__dirname, "output");
const OUTPUT_FILE = path.join(OUTPUT_DIR, "proxies_available.json");

// ==================== 源→爬虫映射 ====================
const RAW = scrapeRawSource;
const HTML = {
  "89ip": scrape89ip,
  proxyroller: scrapeProxyRoller,
  geonode: scrapeGeoNode,
};
const JSON_S = {
  "monosans/proxy-list": scrapeMonosans,
};

// ==================== 去重 ====================
function dedup(proxies) {
  const seen = new Set();
  return proxies.filter((p) => {
    const k = `${p.protocol}://${p.ip}:${p.port}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

// ==================== 采集全部源 ====================
async function scrapeAll() {
  const all = [];
  let ok = 0, fail = 0;
  for (const cfg of sourceConfigs) {
    try {
      let result;
      if (cfg.type === "raw") result = await RAW(cfg);
      else if (cfg.type === "html") result = await (HTML[cfg.parser] || (() => []))();
      else if (cfg.type === "json") result = await (JSON_S[cfg.name] || (() => []))();
      else result = [];
      if (result.length > 0) ok++;
      else fail++;
      all.push(...result);
    } catch (e) {
      fail++;
    }
  }
  return { proxies: dedup(all), ok, fail };
}

// ==================== 批量查询 IP 归属地（ip-api.com 免费接口） ====================
async function batchLookupCountry(proxies) {
  const ips = proxies.map((p) => ({ query: p.ip }));
  try {
    const resp = await axios.post("http://ip-api.com/batch", ips, {
      timeout: 15000,
      headers: { "Content-Type": "application/json" },
    });
    const results = resp.data || [];
    return proxies.map((p, i) => {
      const geo = results[i];
      let country = "unknown";
      if (geo && geo.status === "success" && geo.countryCode) {
        country = geo.countryCode.toLowerCase();
      }
      return {
        ip: p.ip,
        port: p.port,
        protocol: p.protocol,
        country,
        latency: p.latency,
        source: p.source,
      };
    });
  } catch (e) {
    // ip-api 挂了就降级为 unknown
    return proxies.map((p) => ({
      ip: p.ip,
      port: p.port,
      protocol: p.protocol,
      country: "unknown",
      latency: p.latency,
      source: p.source,
    }));
  }
}

// ==================== 追加写入 JSON（流式） ====================
let fileWriteCount = 0;

function appendToJSON(items) {
  ensureOutputDir();
  for (const item of items) {
    if (fileWriteCount === 0) {
      // 第一条：创建数组
      fs.writeFileSync(OUTPUT_FILE, "[\n  " + JSON.stringify(item));
      fileWriteCount++;
    } else {
      // 后续条：追加逗号+换行
      fs.appendFileSync(OUTPUT_FILE, ",\n  " + JSON.stringify(item));
      fileWriteCount++;
    }
  }
}

function finalizeJSON() {
  if (fileWriteCount > 0) {
    fs.appendFileSync(OUTPUT_FILE, "\n]\n");
  } else {
    // 如果一条都没有，写空数组
    fs.writeFileSync(OUTPUT_FILE, "[]\n");
  }
}

// ==================== 并发验证 + 边验边写 ====================
async function verifyAndSave(proxies, timeout, concurrency, minLatency) {
  const total = proxies.length;
  const queue = [...proxies];
  let done = 0, aliveTotal = 0, writtenTotal = 0;

  // 已验证通过的暂存缓冲区
  const buffer = [];
  const FLUSH_SIZE = 50; // 每攒 50 个就批量查归属地并写入
  let flushing = false;

  console.log(`\n  开始验证 ${total} 个代理 (并发: ${concurrency}, 超时: ${timeout}ms)`);
  console.log(`  边验边写: 每 ${FLUSH_SIZE} 个批量查归属地 → 写入 JSON\n`);

  // 清空旧文件
  fileWriteCount = 0;
  ensureOutputDir();
  fs.writeFileSync(OUTPUT_FILE, "");

  // 刷新缓冲区：批量查归属地 → 写入
  async function flushBuffer() {
    if (flushing || buffer.length === 0) return;
    flushing = true;
    const batch = buffer.splice(0, FLUSH_SIZE);

    process.stdout.write(`\r  查询归属地中... ${batch.length} 个 IP`);
    const enriched = await batchLookupCountry(batch);
    appendToJSON(enriched);

    writtenTotal += enriched.length;
    // 按国家统计当前批次
    const countryCount = {};
    for (const p of enriched) {
      countryCount[p.country] = (countryCount[p.country] || 0) + 1;
    }
    const summary = Object.entries(countryCount)
      .map(([c, n]) => `${c}:${n}`)
      .join(" ");

    process.stdout.write(`\r  [${done}/${total}] 存活: ${aliveTotal} | 已写入: ${writtenTotal} | ${summary}\n`);

    flushing = false;

    // 如果又攒够了，继续刷
    if (buffer.length >= FLUSH_SIZE) {
      await flushBuffer();
    }
  }

  // Worker：从队列取代理 → 验证 → 推入缓冲区
  const worker = async () => {
    while (queue.length > 0) {
      const p = queue.shift();
      if (!p) break;
      const r = await verifyProxy(p, timeout, minLatency);
      done++;
      if (r) {
        aliveTotal++;
        buffer.push(r);
      }
      // 每 20 个或完成时打印进度
      if (done % 20 === 0 || done === total) {
        process.stdout.write(`\r  [${done}/${total}] 存活: ${aliveTotal} | 缓冲: ${buffer.length} | 已写入: ${writtenTotal}`);
      }
      // 缓冲区满了就刷新
      if (buffer.length >= FLUSH_SIZE) {
        await flushBuffer();
      }
    }
  };

  const workers = Array(Math.min(concurrency, total))
    .fill(null)
    .map(() => worker());
  await Promise.all(workers);

  // 处理剩余缓冲区
  while (buffer.length > 0) {
    await flushBuffer();
  }

  // 收尾：闭合 JSON 数组
  finalizeJSON();

  process.stdout.write(`\n\n  全部完成: 存活 ${aliveTotal} | 写入 ${writtenTotal}\n`);
  return { alive: aliveTotal, written: writtenTotal };
}

// ==================== 主流程 ====================
async function main() {
  const args = process.argv.slice(2);
  let concurrency = 50;
  let timeout = 8000;
  let minLatency = 1000;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--concurrency" && args[i + 1]) {
      concurrency = parseInt(args[++i]) || 50;
    } else if (args[i] === "--timeout" && args[i + 1]) {
      timeout = parseInt(args[++i]) || 8000;
    } else if (args[i] === "--min-latency" && args[i + 1]) {
      minLatency = parseInt(args[++i]) || 1000;
    }
  }

  console.log("=".repeat(50));
  console.log("  代理IP采集器 - 可用代理一键抓取");
  console.log("=".repeat(50));

  // 1. 采集
  console.log("\n[1/3] 采集代理源...");
  const { proxies, ok, fail } = await scrapeAll();
  console.log(`  成功 ${ok}/${sourceConfigs.length} 源 | 去重后 ${proxies.length} 条`);

  // 分类统计
  let high = 0, anonymous = 0, transparent = 0, unknown = 0;
  for (const p of proxies) {
    const a = (p.anonymity || "").toLowerCase();
    if (a === "high" || a === "elite" || a === "h") high++;
    else if (a === "anonymous" || a === "a") anonymous++;
    else if (a === "transparent" || a === "n") transparent++;
    else unknown++;
  }
  console.log(`  高匿: ${high} | 匿名: ${anonymous} | 透明: ${transparent} | 未知: ${unknown}`);

  // 2. 排除明确透明的代理，其余全部送检
  const candidates = proxies.filter((p) => {
    const a = (p.anonymity || "").toLowerCase();
    return a !== "transparent" && a !== "n";
  });
  console.log(`\n[2/3] 候选池（排除透明后）: ${candidates.length} 条`);

  // 3. 验证 + 归属地查询 + 边验边写
  console.log(`\n[3/3] 验证可用性 & 原IP隐藏检测 & 归属地查询...`);
  const { alive, written } = await verifyAndSave(candidates, timeout, concurrency, minLatency);

  // 4. 读取最终文件做摘要
  console.log("\n" + "=".repeat(50));
  console.log("  采集完成");
  console.log("=".repeat(50));
  console.log(`  隐藏原IP的可用代理: ${written} 条`);

  if (written > 0) {
    try {
      const raw = fs.readFileSync(OUTPUT_FILE, "utf-8");
      const all = JSON.parse(raw);
      const avgLatency = Math.round(all.reduce((s, p) => s + p.latency, 0) / all.length);
      console.log(`  平均延迟: ${avgLatency}ms`);

      const countryStats = {};
      for (const p of all) {
        countryStats[p.country] = (countryStats[p.country] || 0) + 1;
      }
      const topCountries = Object.entries(countryStats)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10);
      console.log(`\n  归属地分布 (Top 10):`);
      for (const [code, count] of topCountries) {
        console.log(`    ${code}: ${count}`);
      }
    } catch {}
  }

  console.log(`\n  文件: ${OUTPUT_FILE}`);
  console.log("=".repeat(50));
}

main().catch((e) => {
  console.error("出错:", e.message);
  process.exit(1);
});
