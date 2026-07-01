/**
 * 多源代理IP采集器 入口
 *
 * 用法:
 *   node src/index.js --all                      采集所有源
 *   node src/index.js --source 89ip.cn            只采集指定源
 *   node src/index.js --all --no-verify           跳过验证（仅采集）
 *   node src/index.js --all --concurrency 100 --timeout 1000
 */
const sourceConfigs = require("./config");
const { scrapeRawSource } = require("./scrapers/rawTxt");
const {
  scrape89ip,
  scrape66daili,
  scrapeProxyRoller,
  scrapeGeoNode,
  scrapeKuaidaili,
} = require("./scrapers/htmlTable");
const { scrapeMonosans, scrapeDatabay, scrapeProxyScrapeJSON, scrapeProxiflyJSON, scrapeSCDN } = require("./scrapers/jsonSource");
const { saveJSON } = require("./utils/save");
const { verifyAll } = require("./utils/verify");

/** HTML源映射 */
const htmlScrapers = {
  "89ip": scrape89ip,
  "66daili": scrape66daili,
  proxyroller: scrapeProxyRoller,
  geonode: scrapeGeoNode,
  kuaidaili: scrapeKuaidaili,
};

/** JSON源映射 */
const jsonScrapers = {
  "monosans/proxy-list": scrapeMonosans,
  Databay: scrapeDatabay,
  ProxyScrape: scrapeProxyScrapeJSON,
  proxifly: scrapeProxiflyJSON,
  "proxy.scdn.io": scrapeSCDN,
};

/**
 * 去重: 同 protocol+ip+port 保留最先出现的
 */
function deduplicate(proxies) {
  const seen = new Set();
  return proxies.filter((p) => {
    const key = `${p.protocol}://${p.ip}:${p.port}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * 解析命令行参数
 */
function parseArgs() {
  const args = process.argv.slice(2);
  const options = { all: false, source: null, verify: null, concurrency: 100, timeout: 1000 };

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--all") options.all = true;
    else if (args[i] === "--verify") options.verify = true;
    else if (args[i] === "--no-verify") options.verify = false;
    else if (args[i] === "--source" && args[i + 1]) options.source = args[++i];
    else if (args[i] === "--concurrency" && args[i + 1]) options.concurrency = parseInt(args[++i]) || 100;
    else if (args[i] === "--timeout" && args[i + 1]) options.timeout = parseInt(args[++i]) || 1000;
  }

  return options;
}

/**
 * 采集单个源
 */
async function scrapeOne(config) {
  try {
    if (config.type === "raw") {
      return await scrapeRawSource(config);
    } else if (config.type === "html") {
      const scraper = htmlScrapers[config.parser];
      if (!scraper) return [];
      return await scraper();
    } else if (config.type === "json") {
      const scraper = jsonScrapers[config.name];
      if (!scraper) return [];
      return await scraper();
    }
  } catch (err) {
    console.warn(`  ⚠ ${config.name} 失败: ${err.message}`);
    return [];
  }
  return [];
}

async function main() {
  const options = parseArgs();

  // 确定要采集的源
  let targets = sourceConfigs;
  if (options.source && !options.all) {
    targets = sourceConfigs.filter(
      (s) => s.name === options.source || s.parser === options.source
    );
    if (targets.length === 0) {
      console.error(`未找到源: ${options.source}`);
      console.error(`可用源: ${sourceConfigs.map((s) => s.name).join(", ")}`);
      process.exit(1);
    }
  }

  if (!options.all && !options.source) {
    console.log("用法:");
    console.log("  node src/index.js --all                       采集全部源");
    console.log("  node src/index.js --all --no-verify            跳过验证（仅采集）");
    console.log("  node src/index.js --all --concurrency 100 --timeout 1000");
    console.log(`  node src/index.js --source 89ip.cn             只采集指定源`);
    console.log("");
    console.log(`可用源: ${sourceConfigs.map((s) => s.name).join(", ")}`);
    return;
  }

  console.log("=".repeat(60));
  console.log("  多源代理IP采集器");
  console.log(`  验证: ${options.verify === false ? "跳过" : "启用 (仅保存可用且隐藏原IP的代理)"}`);
  console.log("=".repeat(60));

  // 并发采集
  const allProxies = [];
  let successCount = 0;
  let failCount = 0;

  for (const config of targets) {
    const result = await scrapeOne(config);
    if (result.length > 0) {
      successCount++;
      allProxies.push(...result);
    } else {
      failCount++;
    }
  }

  console.log(`\n${"─".repeat(40)}`);
  console.log(
    `采集完成: 成功 ${successCount}/${targets.length}, 失败 ${failCount}`
  );
  console.log(`原始总计: ${allProxies.length} 条`);

  // 去重
  const deduped = deduplicate(allProxies);
  console.log(`去重后:   ${deduped.length} 条`);

  // 验证可用性 + 原IP隐藏检测
  let finalProxies = deduped;
  if (options.verify !== false) {
    console.log(`\n${"─".repeat(40)}`);
    finalProxies = await verifyAll(deduped, options.concurrency, options.timeout);
  }

  // 按源统计
  const sourceCountMap = {};
  for (const p of finalProxies) {
    sourceCountMap[p.source] = (sourceCountMap[p.source] || 0) + 1;
  }
  const sourceStats = Object.entries(sourceCountMap).map(([name, count]) => ({
    name,
    count,
  }));

  // 保存文件
  console.log(`\n${"─".repeat(40)}`);
  console.log("保存结果:");

  saveJSON("all_proxies.json", finalProxies);

  const summary = {
    generated_at: new Date().toISOString(),
    total_proxies: finalProxies.length,
    by_source: sourceStats,
  };
  saveJSON("summary.json", summary);

  // 打印摘要
  console.log(`\n${"=".repeat(60)}`);
  console.log("  采集摘要");
  console.log(`${"=".repeat(60)}`);
  console.log(`  总计: ${finalProxies.length} 条`);
  if (options.verify !== false) {
    console.log(`  ※ 已验证可用且隐藏原IP`);
  }
  console.log(`\n  来源分布:`);
  for (const s of sourceStats) {
    console.log(`    ${s.name}: ${s.count}`);
  }
  console.log(`${"=".repeat(60)}`);
}

main().catch((err) => {
  console.error("执行失败:", err.message);
  process.exit(1);
});
