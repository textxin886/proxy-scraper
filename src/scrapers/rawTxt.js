/**
 * raw 文本源解析器
 * 支持格式:
 *   - IP:PORT                     (OpenProxyList)
 *   - IP:PORT COUNTRY ANON PROTO  (clarketm)
 *   - protocol://IP:PORT          (proxifly)
 *   - JSONL 每行一个JSON对象       (fate0)
 */
const axios = require("axios");

/**
 * 解析 clarketm 格式: IP:PORT COUNTRY-ANON-PROTO_OPTIONS GOOGLE_STATUS
 * 例: 170.239.207.241:999 AR-N-S! +
 *     103.253.153.22:32650 HK-A--- +
 *
 * COUNTRY: 2位ISO代码 (AR/HK/US/...)
 * ANON:  H=高匿(Elite), A=匿名(Anonymous), N=透明/无(Transparent)
 * PROTO: - = HTTP, S = HTTP+HTTPS, 5 = SOCKS5, 4 = SOCKS4
 * OPTIONS: ! = IP与出口地址不一致
 *
 * 第二字段拆分:
 *   "AR-N-S!" → country=AR, anon=transparent, proto=https
 *   "HK-A---" → country=HK, anon=anonymous, proto=http
 *   "US-H-S5-" → country=US, anon=high, proto=socks5
 */
function parseClarketm(line) {
  const parts = line.trim().split(/\s+/);
  if (parts.length < 2) return null;

  const ipport = parts[0];
  const codeField = parts[1];

  const [ip, port] = ipport.split(":");
  if (!ip || !port) return null;

  // 拆分 COUNTRY-ANON-PROTO_OPTIONS 字段
  // 例: "AR-N-S!" 或 "HK-A---"
  const codeParts = codeField.split("-");
  if (codeParts.length < 3) return null;

  const country = codeParts[0];
  const anonCode = codeParts[1];
  const protoPart = codeParts[2]; // 可能包含!等标记

  // 解析匿名度
  let anonymity = "unknown";
  if (anonCode === "H") anonymity = "high";
  else if (anonCode === "A") anonymity = "anonymous";
  else if (anonCode === "N") anonymity = "transparent";

  // 解析协议
  let protocol = "http";
  if (protoPart) {
    if (protoPart.includes("5")) protocol = "socks5";
    else if (protoPart.includes("4")) protocol = "socks4";
    else if (protoPart.includes("S")) protocol = "https";
    // "-" 表示默认 HTTP
  }

  return { ip, port: parseInt(port), protocol, anonymity, country, source: "clarketm" };
}

/**
 * 解析 proxifly 格式: protocol://IP:PORT
 */
function parseProxifly(line) {
  const match = line.trim().match(/^(socks5|socks4|https?):\/\/([\d.]+):(\d+)/);
  if (!match) return null;
  return {
    ip: match[2],
    port: parseInt(match[3]),
    protocol: match[1],
    anonymity: "unknown",
    source: "proxifly",
  };
}

/**
 * 解析 IP:PORT 纯文本
 */
function parseIPPort(line, defaultProtocol) {
  const match = line.trim().match(/^(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}):(\d+)/);
  if (!match) return null;
  const ip = match[1];
  const port = parseInt(match[2]);
  // 过滤 0.0.0.0 和无效端口
  if (ip === "0.0.0.0" || port < 1 || port > 65535) return null;
  return {
    ip,
    port,
    protocol: defaultProtocol || "http",
    anonymity: "unknown",
    source: "openproxylist",
  };
}

/**
 * 解析 fate0 JSONL
 * 格式: {"host":"64.40.228.50","port":80,"type":"http","country":"US","anonymity":"high_anonymous",...}
 */
function parseFate0(line) {
  try {
    const obj = JSON.parse(line.trim());
    const ip = obj.host;
    const port = obj.port;
    if (!ip || !port) return null;

    // 匿名度标准化: high_anonymous/transparent/anonymous
    let anonymity = "unknown";
    const anonRaw = (obj.anonymity || "").toLowerCase();
    if (/high|elite/.test(anonRaw)) anonymity = "high";
    else if (/anonymous/.test(anonRaw) && !/high/.test(anonRaw)) anonymity = "anonymous";
    else if (/transparent|transparent/.test(anonRaw)) anonymity = "transparent";

    return {
      ip,
      port: parseInt(port),
      protocol: (obj.type || "http").toLowerCase(),
      anonymity,
      country: obj.country || "",
      source: "fate0",
    };
  } catch {
    return null;
  }
}

/**
 * 解析 66daili JSON API 响应
 */
function parse66dailiJSON(data) {
  const proxies = [];
  const list = Array.isArray(data) ? data : Array.isArray(data.data) ? data.data : [];
  for (const item of list) {
    const ip = item.ip || item.IP;
    const port = item.port || item.PORT;
    if (!ip || !port) continue;
    let anonymity = "unknown";
    const anonRaw = (item.anonymity || item.anon || "").toString();
    if (/高匿|elite|high/i.test(anonRaw)) anonymity = "high";
    else if (/匿名|anonymous/i.test(anonRaw)) anonymity = "anonymous";
    else if (/透明|transparent/i.test(anonRaw)) anonymity = "transparent";
    let protocol = (item.protocol || item.type || "http").toLowerCase();
    if (!["http", "https", "socks4", "socks5"].includes(protocol)) protocol = "http";
    proxies.push({
      ip, port: parseInt(port), protocol, anonymity,
      country: "中国",
      city: item.location || item.city || "",
      isp: item.isp || "",
      source: "66daili.com",
    });
  }
  return proxies;
}

/**
 * 抓取 raw 文本源
 * @param {Object} sourceConfig  配置对象 { name, url, protocol, anonymity, format }
 * @returns {Array} 代理列表
 */
async function scrapeRawSource(sourceConfig) {
  console.log(`\n[raw] 抓取 ${sourceConfig.name} ...`);
  const response = await axios.get(sourceConfig.url, {
    timeout: 30000,
    headers: { "User-Agent": "Mozilla/5.0 (compatible; ProxyScraper/1.0)" },
    responseType: "text",
  });

  // JSON API 格式 (66daili.com)
  if (sourceConfig.format === "JSON_API") {
    let data;
    try {
      data = JSON.parse(response.data);
    } catch {
      console.warn(`  ⚠ JSON解析失败`);
      return [];
    }
    const proxies = parse66dailiJSON(data);
    console.log(`  ✓ ${proxies.length} 条`);
    return proxies;
  }

  const text = response.data;
  const lines = text.split("\n");
  const proxies = [];

  let parser;
  if (sourceConfig.format.includes("protocol://IP:PORT")) {
    parser = parseProxifly;
  } else if (sourceConfig.format.includes("JSONL")) {
    parser = parseFate0;
  } else if (sourceConfig.anonymity === "inline") {
    parser = parseClarketm;
  } else {
    parser = (line) => parseIPPort(line, sourceConfig.protocol);
  }

  for (const line of lines) {
    const proxy = parser(line);
    if (proxy) {
      proxy.source = sourceConfig.name;
      proxies.push(proxy);
    }
  }

  console.log(`  ✓ ${proxies.length} 条`);
  return proxies;
}

module.exports = { scrapeRawSource };
