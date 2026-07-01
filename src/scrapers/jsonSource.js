/**
 * JSON 结构化源解析器
 * monosans/proxy-list: proxies.json → [{ip, port, protocol, anonymity, country, city, ...}]
 * Databay: free-proxy-list.json → { data: [{ ip, port, protocol, anonymity, iso, city, ... }] }
 */
const axios = require("axios");

/**
 * 抓取 Databay.com free proxy list
 * JSON结构: { data: [ { ip, port, protocol, anonymity, iso, city, ... } ] }
 * 示例: { ip: "1.2.3.4", port: 8080, protocol: "http", anonymity: "elite", iso: "US", city: "New York" }
 */
async function scrapeDatabay() {
  console.log("\n[json] 抓取 Databay ...");
  try {
    const response = await axios.get("https://databay.com/free-proxy-list.json", {
      timeout: 30000,
      headers: { "User-Agent": "Mozilla/5.0 (compatible; ProxyScraper/1.0)" },
    });

    const data = response.data;
    const list = Array.isArray(data) ? data : Array.isArray(data.data) ? data.data : [];
    const proxies = [];

    for (const item of list) {
      const ip = item.ip || item.host;
      const port = item.port;
      if (!ip || !port) continue;

      let anonymity = "unknown";
      const anonRaw = (item.anonymity || "").toLowerCase();
      if (anonRaw === "elite" || anonRaw === "high") anonymity = "high";
      else if (anonRaw === "anonymous") anonymity = "anonymous";
      else if (anonRaw === "transparent") anonymity = "transparent";

      let protocol = (item.protocol || item.type || "http").toLowerCase();
      if (!["http", "https", "socks4", "socks5"].includes(protocol)) protocol = "http";

      proxies.push({
        ip,
        port: parseInt(port),
        protocol,
        anonymity,
        country: item.iso || item.country || "",
        city: item.city || "",
        source: "Databay",
      });
    }

    console.log(`  ✓ ${proxies.length} 条`);
    return proxies;
  } catch (err) {
    console.warn(`  ⚠ Databay 抓取失败: ${err.message}`);
    return [];
  }
}

async function scrapeMonosans() {
  console.log("\n[json] 抓取 monosans/proxy-list ...");
  const response = await axios.get(
    "https://raw.githubusercontent.com/monosans/proxy-list/main/proxies.json",
    {
      timeout: 30000,
      headers: { "User-Agent": "Mozilla/5.0 (compatible; ProxyScraper/1.0)" },
    }
  );

  const data = response.data;
  const proxies = [];

  for (const item of Array.isArray(data) ? data : []) {
    const ip = item.ip || item.host;
    const port = item.port;
    if (!ip || !port) continue;

    let anonymity = "unknown";
    const anonRaw = (item.anonymity || "").toLowerCase();
    if (anonRaw === "high" || anonRaw === "elite") anonymity = "high";
    else if (anonRaw === "anonymous") anonymity = "anonymous";
    else if (anonRaw === "transparent") anonymity = "transparent";

    let protocol = (item.protocol || item.type || "http").toLowerCase();
    if (!["http", "https", "socks4", "socks5"].includes(protocol)) {
      protocol = "http";
    }

    proxies.push({
      ip,
      port: parseInt(port),
      protocol,
      anonymity,
      country: item.country || item.geo?.country || "",
      city: item.city || item.geo?.city || "",
      isp: item.isp || "",
      source: "monosans",
    });
  }

  console.log(`  ✓ ${proxies.length} 条`);
  return proxies;
}

/**
 * 抓取 ProxyScrape free proxy list (JSON 格式)
 * 源: https://raw.githubusercontent.com/ProxyScrape/free-proxy-list/main/proxies/all/data.json
 * 数据结构: [{ protocol, ip, port, country, country_code, city, anonymity, ssl, uptime_percent, asn, isp, latency_ms, last_checked }]
 */
async function scrapeProxyScrapeJSON() {
  console.log("\n[json] 抓取 ProxyScrape ...");
  try {
    const response = await axios.get(
      "https://raw.githubusercontent.com/ProxyScrape/free-proxy-list/main/proxies/all/data.json",
      { timeout: 30000, headers: { "User-Agent": "Mozilla/5.0 (compatible; ProxyScraper/1.0)" } }
    );
    const data = Array.isArray(response.data) ? response.data : [];
    const proxies = [];
    for (const item of data) {
      const ip = item.ip;
      const port = item.port;
      if (!ip || !port) continue;
      let anonymity = "unknown";
      const anonRaw = (item.anonymity || "").toLowerCase();
      if (anonRaw === "elite") anonymity = "high";
      else if (anonRaw === "anonymous") anonymity = "anonymous";
      else if (anonRaw === "transparent") anonymity = "transparent";
      let protocol = (item.protocol || "http").toLowerCase();
      if (!["http", "https", "socks4", "socks5"].includes(protocol)) protocol = "http";
      proxies.push({
        ip, port: parseInt(port), protocol, anonymity,
        country: (item.country_code || item.country || "").toLowerCase(),
        city: item.city || "",
        isp: item.isp || "",
        latency: item.latency_ms || 0,
        source: "ProxyScrape",
      });
    }
    console.log(`  ✓ ${proxies.length} 条`);
    return proxies;
  } catch (err) {
    console.warn(`  ⚠ ProxyScrape 抓取失败: ${err.message}`);
    return [];
  }
}

/**
 * 抓取 proxifly free proxy list (JSON 格式)
 * 源: https://cdn.jsdelivr.net/gh/proxifly/free-proxy-list@main/proxies/all/data.json
 * 数据结构: [{ proxy: "protocol://ip:port", protocol, ip, port, country, ... }]
 */
async function scrapeProxiflyJSON() {
  console.log("\n[json] 抓取 proxifly ...");
  try {
    const response = await axios.get(
      "https://cdn.jsdelivr.net/gh/proxifly/free-proxy-list@main/proxies/all/data.json",
      { timeout: 30000, headers: { "User-Agent": "Mozilla/5.0 (compatible; ProxyScraper/1.0)" } }
    );
    const data = Array.isArray(response.data) ? response.data : [];
    const proxies = [];
    for (const item of data) {
      const ip = item.ip;
      const port = item.port;
      if (!ip || !port) continue;
      let protocol = (item.protocol || "http").toLowerCase();
      if (!["http", "https", "socks4", "socks5"].includes(protocol)) protocol = "http";
      proxies.push({
        ip, port: parseInt(port), protocol,
        anonymity: "unknown",
        country: (item.countryCode || item.country || "").toLowerCase(),
        source: "proxifly",
      });
    }
    console.log(`  ✓ ${proxies.length} 条`);
    return proxies;
  } catch (err) {
    console.warn(`  ⚠ proxifly 抓取失败: ${err.message}`);
    return [];
  }
}

/**
 * 抓取 proxy.scdn.io 公共代理池
 * 源: https://proxy.scdn.io/api/get_proxy.php?protocol=xxx&count=N
 * 数据结构: { code: 200, message: "success", data: { proxies: ["ip:port", ...], count: N } }
 */
async function scrapeSCDN() {
  console.log("\n[json] 抓取 proxy.scdn.io ...");
  const protocols = ["http", "https", "socks4", "socks5"];
  const proxies = [];
  for (const proto of protocols) {
    try {
      const response = await axios.get(
        `https://proxy.scdn.io/api/get_proxy.php?protocol=${proto}&count=100`,
        { timeout: 15000, headers: { "User-Agent": "Mozilla/5.0 (compatible; ProxyScraper/1.0)" } }
      );
      const list = response.data?.data?.proxies || [];
      for (const entry of list) {
        const [ip, port] = entry.split(":");
        if (!ip || !port) continue;
        proxies.push({
          ip, port: parseInt(port), protocol: proto,
          anonymity: "unknown",
          source: "proxy.scdn.io",
        });
      }
    } catch (err) {
      console.warn(`  ⚠ proxy.scdn.io ${proto} 抓取失败: ${err.message}`);
    }
  }
  console.log(`  ✓ ${proxies.length} 条`);
  return proxies;
}

module.exports = { scrapeMonosans, scrapeDatabay, scrapeProxyScrapeJSON, scrapeProxiflyJSON, scrapeSCDN };
