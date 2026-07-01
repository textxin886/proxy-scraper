const axios = require("axios");

async function verifyProxy(proxy, timeout = 8000, minLatency = 0) {
  if (proxy.protocol && proxy.protocol.startsWith("socks")) {
    return null;
  }
  try {
    const start = Date.now();
    const resp = await axios.get("http://httpbin.org/ip", {
      proxy: { host: proxy.ip, port: proxy.port, protocol: proxy.protocol || "http" },
      timeout,
    });
    const proxyIP = resp.data?.origin || "";
    const latency = Date.now() - start;
    if (latency < minLatency) return null;
    try {
      const headersResp = await axios.get("http://httpbin.org/headers", {
        proxy: { host: proxy.ip, port: proxy.port, protocol: proxy.protocol || "http" },
        timeout,
      });
      const h = headersResp.data?.headers || {};
      if (h["X-Forwarded-For"] || h["X-Real-Ip"] || h["Via"] || h["Proxy-Connection"]) {
        return null;
      }
    } catch {}
    if (proxyIP && !proxyIP.startsWith("127.") && !proxyIP.startsWith("192.168.") && !proxyIP.startsWith("10.")) {
      return { ...proxy, latency };
    }
    return null;
  } catch {
    return null;
  }
}

async function verifyAll(proxies, concurrency = 30, timeout = 8000, minLatency = 0) {
  const queue = [...proxies];
  const verified = [];
  const total = queue.length;
  let done = 0;
  if (total === 0) return [];
  const worker = async () => {
    while (queue.length > 0) {
      const p = queue.shift();
      if (!p) break;
      const r = await verifyProxy(p, timeout, minLatency);
      done++;
      process.stdout.write(`\r  进度: [${done}/${total}] 通过: ${verified.length}`);
      if (r) verified.push(r);
    }
  };
  const workers = Array(Math.min(concurrency, total)).fill(null).map(() => worker());
  await Promise.all(workers);
  console.log(`\n  验证完成: 通过 ${verified.length}/${total}`);
  return verified;
}

module.exports = { verifyProxy, verifyAll };
