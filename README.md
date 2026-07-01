# Proxy Scraper

多源免费代理 IP 采集器，聚合 14 个国内外代理源，支持可用性验证、原 IP 隐藏检测及归属地查询。

## 功能特性

- **多源采集** — 同时从 14 个免费代理源抓取（国内 & 国外站点）
- **三类解析引擎** — 纯文本 / HTML 表格 / JSON 结构化，适配不同数据源
- **协议全覆盖** — HTTP / HTTPS / SOCKS4 / SOCKS5
- **可用性验证** — 真实请求验证代理连通性
- **原 IP 隐藏检测** — 检查 `X-Forwarded-For` 等头部，丢弃泄露真实 IP 的代理
- **归属地查询** — 通过 ip-api.com 批量查询 IP 国家
- **流式写入** — 边验证边写入，支持大规模代理池

## 环境要求

- [Node.js](https://nodejs.org/) >= 14

## 安装

```bash
npm install
```

## 使用方法

### npm 脚本

| 命令 | 说明 |
|---|---|
| `npm start` | 采集全部源 + 验证可用性 |
| `npm run scrape` | 仅采集，跳过验证 |
| `npm run check` | 对已有结果重新验证可用性 |

```bash
# 采集全部源 + 验证可用性
npm start

# 仅采集，不验证
npm run scrape

# 对已采集数据重新验证可用性
npm run check
```

### 进阶用法

```bash
# 仅采集指定代理源
node src/index.js --source 89ip.cn

# 跳过可用性验证
node src/index.js --all --no-verify

# 自定义并发和超时
node src/index.js --all --concurrency 200 --timeout 500
```

| 参数 | 默认值 | 说明 |
|---|---|---|
| `--all` | — | 采集全部代理源 |
| `--source <name>` | — | 只采集指定源 |
| `--no-verify` | — | 跳过可用性验证 |
| `--verify` | — | 明确启用验证（默认已启用） |
| `--concurrency <n>` | `100` | 验证并发数 |
| `--timeout <ms>` | `1000` | 每个代理验证超时 |

### app.js 一键验证（含归属地查询）

```bash
node app.js
node app.js --concurrency 100
node app.js --timeout 5000
node app.js --min-latency 2000
```

## 输出文件

所有输出保存在 `output/` 目录：

| 文件 | 说明 |
|---|---|
| `all_proxies.json` | 全部去重后的代理（`check` 会直接覆盖此文件） |
| `summary.json` | 采集统计摘要（来源分布） |
| `proxies_available.json` | `app.js` 验证通过的代理（含归属地 & 延迟） |

代理记录格式：

```json
{
  "ip": "1.2.3.4",
  "port": 8080,
  "protocol": "http",
  "anonymity": "high",
  "country": "us",
  "source": "ProxyRoller",
  "latency": 1234
}
```

## 数据源

| 源名称 | 类型 | 协议 |
|---|---|---|
| OpenProxyList (HTTP/HTTPS/SOCKS4/SOCKS5) | raw | 多协议 |
| clarketm/proxy-list | raw | 多协议 |
| proxifly | raw / JSON | 多协议 |
| fate0/proxylist | raw (JSONL) | 多协议 |
| 89ip.cn | HTML | HTTP |
| 66daili.com | raw (JSON API) | 多协议 |
| ProxyRoller | HTML | 多协议 |
| GeoNode | HTML | 多协议 |
| monosans/proxy-list | JSON | 多协议 |
| ProxyScrape | raw / JSON | 多协议 |
| VPSLab | raw | HTTP / SOCKS5 |
| proxy.scdn.io | JSON | 多协议 |
| 快代理海外 | HTML | HTTP / SOCKS5 |

## 项目结构

```
├── app.js                         # 一键验证（采集 + 验证 + 归属地）
├── package.json
├── src/
│   ├── index.js                   # 主入口
│   ├── recheck.js                 # 重新验证
│   ├── config.js                  # 代理源配置
│   ├── scrapers/
│   │   ├── rawTxt.js              # 纯文本解析器
│   │   ├── htmlTable.js           # HTML 表格解析器
│   │   └── jsonSource.js          # JSON 解析器
│   └── utils/
│       ├── save.js                # 保存工具
│       └── verify.js              # 验证模块
└── output/                        # 输出目录
```

## 验证流程

所有脚本共享同一验证模块 `src/utils/verify.js`：

1. **连通性测试** — 通过代理访问 `httpbin.org/ip`
2. **原 IP 隐藏检测** — 检查 `X-Forwarded-For`、`X-Real-Ip`、`Via`、`Proxy-Connection` 头部
3. **内外网过滤** — 排除内网 IP（127.x、192.168.x、10.x）
4. SOCKS 代理因 axios 限制自动跳过

## 许可证

[MIT](LICENSE)
