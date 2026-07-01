const fs = require("fs");
const path = require("path");
const axios = require("axios");

function parseArgs() {
  const args = process.argv.slice(2);
  const options = { concurrency: 100, timeout: 1000 };
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--concurrency" && args[i + 1]) options.concurrency = parseInt(args[++i]) || 100;
    if (args[i] === "--timeout" && args[i + 1]) options.timeout = parseInt(args[++i]) || 1000;
  }
  return options;
}

async function verifyProxy(proxy, timeout) {
  if (proxy.protocol && proxy.protocol.startsWith("socks")) return null;
  try {
    const start = Date.now();
    const resp = await axios.get("http://httpbin.org/ip", {
      proxy: { host: proxy.ip, port: proxy.port, protocol: proxy.protocol || "http" },
      timeout,
    });
    const proxyIP = resp.data?.origin || "";
    const latency = Date.now() - start;
    try {
      const headersResp = await axios.get("http://httpbin.org/headers", {
        proxy: { host: proxy.ip, port: proxy.port, protocol: proxy.protocol || "http" },
        timeout,
      });
      const h = headersResp.data?.headers || {};
      if (h["X-Forwarded-For"] || h["X-Real-Ip"] || h["Via"] || h["Proxy-Connection"]) return null;
    } catch {}
    if (proxyIP && !proxyIP.startsWith("127.") && !proxyIP.startsWith("192.168.") && !proxyIP.startsWith("10.")) {
      return { ...proxy, latency };
    }
    return null;
  } catch {
    return null;
  }
}

async function main() {
  const options = parseArgs();
  const inputPath = path.join(__dirname, "..", "output", "all_proxies.json");
  const outputPath = inputPath;

  if (!fs.existsSync(inputPath)) {
    console.error("未找到 all_proxies.json，请先运行 npm run scrape");
    process.exit(1);
  }

  const proxies = JSON.parse(fs.readFileSync(inputPath, "utf-8"));
  const total = proxies.length;
  console.log(`读取 ${total} 条代理，开始检测可用性 ...`);

  const queue = [...proxies];
  let done = 0;

  fs.writeFileSync(outputPath, "[\n", "utf-8");

  const worker = async () => {
    while (queue.length > 0) {
      const p = queue.shift();
      if (!p) break;
      const r = await verifyProxy(p, options.timeout);
      done++;
      process.stdout.write(`\r  进度: [${done}/${total}]`);
      if (r) {
        fs.appendFileSync(outputPath, `${JSON.stringify(r)},\n`, "utf-8");
      }
    }
  };

  const workers = Array(Math.min(options.concurrency, total)).fill(null).map(() => worker());
  await Promise.all(workers);

  // replace trailing ",\n" with "\n]" to close JSON array
  let content = fs.readFileSync(outputPath, "utf-8");
  content = content.replace(/,\n$/, "\n]");
  fs.writeFileSync(outputPath, content, "utf-8");

  const passed = (content.match(/[{]/g) || []).length;
  console.log(`  验证完成: 通过 ${passed}/${total}`);
  console.log(`结果已覆盖: all_proxies.json (${passed} 条)`);
}

main().catch((err) => {
  console.error("执行失败:", err.message);
  process.exit(1);
});
