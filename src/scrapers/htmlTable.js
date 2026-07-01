/**
 * HTML 表格源解析器
 *
 * 89ip.cn:   table.layui-table > tbody > tr > td[0-4]  → IP|端口|位置|运营商|时间
 * 66daili.com: table > tbody > tr > td[0-7]            → IP|端口|位置|匿名度|协议|响应时间|检测时间|来源
 * ProxyRoller: table > tbody > tr > td[0-6]            → IP|端口|协议|匿名度|国家|ISP|延迟|速度|在线率|检测时间
 * GeoNode:   table > tbody > tr > td[0-6]              → IP|端口|协议|匿名度|国家|ISP|延迟|速度|在线率|城市|检测时间
 */
const axios = require("axios");
const cheerio = require("cheerio");

/**
 * 抓取89ip.cn
 * 表格: IP | 端口号 | 代理位置 | 运营商 | 录取时间
 */
async function scrape89ip() {
  console.log("\n[html] 抓取 89ip.cn ...");
  const response = await axios.get("https://www.89ip.cn/", {
    timeout: 30000,
    headers: { "User-Agent": "Mozilla/5.0 (compatible; ProxyScraper/1.0)" },
  });

  const $ = cheerio.load(response.data);
  const proxies = [];

  $("table.layui-table tbody tr").each((_, tr) => {
    const tds = $(tr).find("td");
    if (tds.length < 5) return;

    const ip = $(tds[0]).text().trim();
    const port = parseInt($(tds[1]).text().trim());
    const location = $(tds[2]).text().trim();
    const isp = $(tds[3]).text().trim();

    if (!ip || !port || ip === "IP") return;

    proxies.push({
      ip,
      port,
      protocol: "http",
      anonymity: "unknown", // 89ip.cn 不标注匿名度
      country: "中国",
      city: location,
      isp,
      source: "89ip.cn",
    });
  });

  console.log(`  ✓ ${proxies.length} 条`);
  return proxies;
}

/**
 * 抓取66daili.com
 * 表格: IP | PORT | 位置 | 匿名度 | 协议 | 响应速度 | 更新时间 | 存活时间 | 来源
 * 匿名度可能值: 高匿/普匿/透明
 * 协议可能值: HTTP/HTTPS/SOCKS4/SOCKS5
 */
async function scrape66daili() {
  console.log("\n[html] 抓取 66daili.com ...");
  const response = await axios.get("https://www.66daili.com/", {
    timeout: 30000,
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; ProxyScraper/1.0)",
    },
  });

  const $ = cheerio.load(response.data);
  const proxies = [];

  $("table tbody tr").each((_, tr) => {
    const tds = $(tr).find("td");
    if (tds.length < 7) return;

    const ip = $(tds[0]).text().trim();
    const port = parseInt($(tds[1]).text().trim());
    const location = $(tds[2]).text().trim();
    const anonymityRaw = $(tds[3]).text().trim();
    const protocolRaw = $(tds[4]).text().trim();

    if (!ip || !port) return;

    // 匿名度标准化
    let anonymity = "unknown";
    if (/高匿|elite/i.test(anonymityRaw)) anonymity = "high";
    else if (/匿名|anonymous/i.test(anonymityRaw)) anonymity = "anonymous";
    else if (/透明|transparent/i.test(anonymityRaw)) anonymity = "transparent";

    // 协议标准化
    let protocol = (protocolRaw || "http").toLowerCase();
    if (!["http", "https", "socks4", "socks5"].includes(protocol)) {
      protocol = "http";
    }

    proxies.push({
      ip,
      port,
      protocol,
      anonymity,
      country: "中国",
      city: location,
      source: "66daili.com",
    });
  });

  console.log(`  ✓ ${proxies.length} 条`);
  return proxies;
}

/**
 * ProxyRoller 解析
 */
async function scrapeProxyRoller() {
  console.log("\n[html] 抓取 ProxyRoller ...");
  const response = await axios.get("https://proxyroller.com/", {
    timeout: 30000,
    headers: { "User-Agent": "Mozilla/5.0 (compatible; ProxyScraper/1.0)" },
  });

  const $ = cheerio.load(response.data);
  const proxies = [];

  $("table tbody tr").each((_, tr) => {
    const tds = $(tr).find("td");
    if (tds.length < 6) return;

    const ip = $(tds[0]).text().trim();
    const port = parseInt($(tds[1]).text().trim());
    const protocolRaw = $(tds[2]).text().trim().toLowerCase();
    const anonymityRaw = $(tds[3]).text().trim();
    const country = $(tds[4]).text().trim();

    if (!ip || !port) return;

    let anonymity = "unknown";
    if (/elite/i.test(anonymityRaw)) anonymity = "high";
    else if (/anonymous/i.test(anonymityRaw)) anonymity = "anonymous";
    else if (/transparent/i.test(anonymityRaw)) anonymity = "transparent";

    let protocol = protocolRaw || "http";
    if (!["http", "https", "socks4", "socks5"].includes(protocol)) {
      protocol = "http";
    }

    proxies.push({
      ip,
      port,
      protocol,
      anonymity,
      country,
      source: "ProxyRoller",
    });
  });

  console.log(`  ✓ ${proxies.length} 条`);
  return proxies;
}

/**
 * GeoNode 解析 (动态加载站点，结构可能变化)
 */
async function scrapeGeoNode() {
  console.log("\n[html] 抓取 GeoNode ...");
  try {
    const response = await axios.get("https://geonode.com/free-proxy-list", {
      timeout: 30000,
      headers: { "User-Agent": "Mozilla/5.0 (compatible; ProxyScraper/1.0)" },
    });

    const $ = cheerio.load(response.data);
    const proxies = [];

    // GeoNode 使用多种表格选择器
    $("table tbody tr, .proxy-table tbody tr").each((_, tr) => {
      const cells = $(tr).find("td");
      if (cells.length < 7) return;

      const ip = $(cells[0]).text().trim();
      const port = parseInt($(cells[1]).text().trim());
      const protocolRaw = $(cells[2]).text().trim().toLowerCase();
      const anonymityRaw = $(cells[3]).text().trim();
      const country = $(cells[4]).text().trim();
      const city = $(cells[5]).text().trim();

      if (!ip || !port) return;

      let anonymity = "unknown";
      if (/elite/i.test(anonymityRaw)) anonymity = "high";
      else if (/anonymous/i.test(anonymityRaw)) anonymity = "anonymous";
      else if (/transparent/i.test(anonymityRaw)) anonymity = "transparent";

      let protocol = (protocolRaw || "http").toLowerCase();
      if (!["http", "https", "socks4", "socks5"].includes(protocol)) {
        protocol = "http";
      }

      proxies.push({
        ip,
        port,
        protocol,
        anonymity,
        country,
        city,
        source: "GeoNode",
      });
    });

    console.log(`  ✓ ${proxies.length} 条`);
    return proxies;
  } catch (err) {
    console.warn(`  ⚠ GeoNode 抓取失败: ${err.message}`);
    return [];
  }
}

/**
 * 抓取 快代理海外 (kuaidaili.com)
 * 表格: IP | PORT | 类型 | 位置 | 时效 | 验证时间
 * 类型: 高匿名/透明/HTTP/HTTPS/SOCKS5 (中文)
 * 页面: https://www.kuaidaili.com/free/fps/ (≈27万条海外代理)
 */
async function scrapeKuaidaili() {
  console.log("\n[html] 抓取 快代理海外 ...");
  const proxies = [];

  try {
    // 快代理海外只有1页(底层请求分页, 但实际单页即可获取大量数据)
    const urls = ["https://www.kuaidaili.com/free/fps/"];
    // 也可以抓取多页: for (let i = 1; i <= 5; i++) urls.push(`https://www.kuaidaili.com/free/fps/${i}/`);

    for (const url of urls) {
      try {
        const response = await axios.get(url, {
          timeout: 30000,
          headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0",
            Referer: "https://www.kuaidaili.com/",
          },
        });

        const $ = cheerio.load(response.data);

        $("table tbody tr").each((_, tr) => {
          const tds = $(tr).find("td");
          if (tds.length < 5) return;

          const ip = $(tds[0]).text().trim();
          const port = parseInt($(tds[1]).text().trim());
          const typeRaw = $(tds[2]).text().trim();
          const location = $(tds[3]).text().trim();

          if (!ip || !port) return;

          // 类型标准化: 高匿名/透明/HTTP/HTTPS/SOCKS5
          let protocol = "http";
          const typeLow = typeRaw.toLowerCase();
          if (typeLow.includes("socks5") || typeLow.includes("socks 5")) protocol = "socks5";
          else if (typeLow.includes("socks4") || typeLow.includes("socks 4")) protocol = "socks4";
          else if (typeLow.includes("https")) protocol = "https";
          else if (typeLow.includes("http")) protocol = "http";

          let anonymity = "unknown";
          if (/高匿|elite/i.test(typeRaw)) anonymity = "high";
          else if (/透明|transparent/i.test(typeRaw)) anonymity = "transparent";
          else if (/普匿|anonymous/i.test(typeRaw)) anonymity = "anonymous";

          proxies.push({
            ip,
            port,
            protocol,
            anonymity,
            country: "中国",
            city: location,
            source: "快代理海外",
          });
        });
      } catch (err) {
        console.warn(`  ⚠ 快代理页面 ${url} 抓取失败: ${err.message}`);
      }
    }

    console.log(`  ✓ ${proxies.length} 条`);
  } catch (err) {
    console.warn(`  ⚠ 快代理海外 抓取失败: ${err.message}`);
  }

  return proxies;
}

module.exports = {
  scrape89ip,
  scrape66daili,
  scrapeProxyRoller,
  scrapeGeoNode,
  scrapeKuaidaili,
};
