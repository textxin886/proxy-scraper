/**
 * 代理源配置
 *
 * 字段说明:
 *   name          站点名称
 *   type          "raw" = 纯文本下载 | "html" = HTML解析 | "json" = JSON结构化
 *   url           数据地址
 *   protocol      预设协议 (raw源无协议头时使用)
 *   anonymity     匿名级别来源: "inline"(数据行内标注) / "none"(无标注)
 *   parser        解析器名称
 *   format        raw源的格式描述
 */

module.exports = [
  // ==================== 纯文本 raw 源 ====================
  {
    name: "OpenProxyList-HTTP",
    type: "raw",
    url: "https://openproxylist.xyz/http.txt",
    protocol: "http",
    anonymity: "none",
    format: "IP:PORT",
    category: "国外聚合站",
    notes: "每10分钟更新，大多数为匿名/精英级别但行内无标注"
  },
  {
    name: "OpenProxyList-HTTPS",
    type: "raw",
    url: "https://openproxylist.xyz/https.txt",
    protocol: "https",
    anonymity: "none",
    format: "IP:PORT",
    category: "国外聚合站",
    notes: "每10分钟更新"
  },
  {
    name: "OpenProxyList-SOCKS4",
    type: "raw",
    url: "https://openproxylist.xyz/socks4.txt",
    protocol: "socks4",
    anonymity: "none",
    format: "IP:PORT",
    category: "国外聚合站",
    notes: "每10分钟更新"
  },
  {
    name: "OpenProxyList-SOCKS5",
    type: "raw",
    url: "https://openproxylist.xyz/socks5.txt",
    protocol: "socks5",
    anonymity: "none",
    format: "IP:PORT",
    category: "国外聚合站",
    notes: "每10分钟更新"
  },

  {
    name: "clarketm/proxy-list",
    type: "raw",
    url: "https://raw.githubusercontent.com/clarketm/proxy-list/master/proxy-list.txt",
    protocol: null,        // 行内自行标注协议
    anonymity: "inline",   // COUNTRY-ANON-PROTO 格式: AR-N-S!
    format: "IP:PORT COUNTRY-ANON-PROTO GOOGLE_STATUS",
    category: "GitHub开源",
    notes: "每日更新，明确三级匿名标注(H高匿/A匿名/N透明)"
  },

  {
    name: "proxifly-all",
    type: "raw",
    url: "https://cdn.jsdelivr.net/gh/proxifly/free-proxy-list@main/proxies/all/data.txt",
    protocol: null,        // 行内带 protocol:// 前缀
    anonymity: "none",
    format: "protocol://IP:PORT",
    category: "GitHub开源",
    notes: "每5分钟更新，4002个代理，105国"
  },

  {
    name: "fate0/proxylist",
    type: "raw",
    url: "https://raw.githubusercontent.com/fate0/proxylist/master/proxy.list",
    protocol: null,        // JSON每行
    anonymity: "none",
    format: "JSONL(每行一个JSON对象)",
    category: "GitHub开源",
    notes: "每15分钟更新"
  },

  // ==================== HTML 表格源 ====================
  {
    name: "89ip.cn",
    type: "html",
    url: "https://www.89ip.cn/",
    parser: "89ip",
    protocol: "http",
    anonymity: "none",
    category: "国内代理站",
    notes: "每日更新，4467个IP，页面不标注匿名度"
  },

  {
    name: "66daili.com",
    type: "raw",
    url: "http://api.66daili.com/?format=json&port=1",
    protocol: null,
    anonymity: "inline",
    format: "JSON_API",
    category: "国内代理站",
    notes: "API接口，实时返回JSON数据，含匿名度/协议/地区/响应时间"
  },

  {
    name: "ProxyRoller",
    type: "html",
    url: "https://proxyroller.com/",
    parser: "proxyroller",
    protocol: null,       // 行内标注协议
    anonymity: "inline",  // 第4列: Elite/Anonymous/Transparent
    category: "国外聚合站",
    notes: "详细延迟/速度/在线率信息"
  },

  {
    name: "GeoNode",
    type: "html",
    url: "https://geonode.com/free-proxy-list",
    parser: "geonode",
    protocol: null,       // 行内标注协议
    anonymity: "inline",  // Elite/Anonymous/Transparent
    category: "国外聚合站",
    notes: "1000+ IP在线，大部分Elite"
  },

  // ==================== JSON 结构化源 ====================
  {
    name: "monosans/proxy-list",
    type: "json",
    url: "https://raw.githubusercontent.com/monosans/proxy-list/main/proxies.json",
    protocol: null,
    anonymity: "inline",
    category: "GitHub开源",
    notes: "每小时更新，含地理位置JSON详情"
  },
  {
    name: "Databay",
    type: "json",
    url: "https://databay.com/free-proxy-list.json",
    protocol: null,
    anonymity: "inline",
    category: "国外聚合站",
    notes: "每5分钟更新，含延迟/SSL/匿名度"
  },
  {
    name: "ProxyScrape",
    type: "json",
    url: "https://raw.githubusercontent.com/ProxyScrape/free-proxy-list/main/proxies/all/data.json",
    protocol: null,
    anonymity: "inline",
    category: "GitHub开源",
    notes: "JSON格式，含国家/匿名度/延迟/ISP完整字段，2530条"
  },
  {
    name: "proxifly",
    type: "json",
    url: "https://cdn.jsdelivr.net/gh/proxifly/free-proxy-list@main/proxies/all/data.json",
    protocol: null,
    anonymity: "none",
    category: "GitHub开源",
    notes: "JSON格式，每5分钟更新，3823条代理"
  },
  {
    name: "proxy.scdn.io",
    type: "json",
    url: "https://proxy.scdn.io/api/get_proxy.php",
    protocol: null,
    anonymity: "none",
    category: "国外聚合站",
    notes: "永久免费代理池，含HTTP/HTTPS/SOCKS4/SOCKS5"
  },
  {
    name: "proxy.scdn.io-raw",
    type: "raw",
    url: "https://proxy.scdn.io/text.php",
    protocol: "http",
    anonymity: "none",
    format: "IP:PORT",
    category: "国外聚合站",
    notes: "text.php 文本接口，约2.3万代理（无协议标注，统一按HTTP）"
  },

  // ==================== jsDelivr CDN 源 ====================
  {
    name: "ProxyScrape (All)",
    type: "raw",
    url: "https://cdn.jsdelivr.net/gh/proxyscrape/free-proxy-list@main/proxies/all/data.txt",
    protocol: null,
    anonymity: "none",
    format: "protocol://IP:PORT",
    category: "CDN镜像",
    notes: "每5分钟更新，HTTP/SOCKS4/SOCKS5混合"
  },
  {
    name: "ProxyScrape (HTTP)",
    type: "raw",
    url: "https://cdn.jsdelivr.net/gh/proxyscrape/free-proxy-list@main/proxies/protocols/http/data.txt",
    protocol: "http",
    anonymity: "none",
    format: "IP:PORT",
    category: "CDN镜像",
    notes: "仅HTTP"
  },
  {
    name: "ProxyScrape (SOCKS5)",
    type: "raw",
    url: "https://cdn.jsdelivr.net/gh/proxyscrape/free-proxy-list@main/proxies/protocols/socks5/data.txt",
    protocol: null,
    anonymity: "none",
    format: "protocol://IP:PORT",
    category: "CDN镜像",
    notes: "仅SOCKS5"
  },
  {
    name: "VPSLab (HTTP)",
    type: "raw",
    url: "https://cdn.jsdelivr.net/gh/VPSLabCloud/VPSLab-Free-Proxy-List@main/http_all.txt",
    protocol: "http",
    anonymity: "none",
    format: "IP:PORT",
    category: "CDN镜像",
    notes: "每15分钟更新，HTTP/SOCKS5分文件"
  },
  {
    name: "VPSLab (SOCKS5)",
    type: "raw",
    url: "https://cdn.jsdelivr.net/gh/VPSLabCloud/VPSLab-Free-Proxy-List@main/socks5_all.txt",
    protocol: "socks5",
    anonymity: "none",
    format: "IP:PORT",
    category: "CDN镜像",
    notes: "每15分钟更新"
  },

  // ==================== HTML 表格源 ====================
  {
    name: "快代理海外",
    type: "html",
    parser: "kuaidaili",
    url: "https://www.kuaidaili.com/free/fps/",
    protocol: "http",
    anonymity: "none",
    category: "国内代理站",
    notes: "≈27万条海外代理，1~10分钟时效"
  }
];
