/**
 * Official Google Search Essentials & Microsoft Bing/Copilot Standards Registry (v2.4.0)
 * Distilled from official Google Search Central, Microsoft Bing Webmaster Guidelines,
 * RFC 9309 (Robots Exclusion), and W3C WAI documentation.
 * Zero dependencies; runs identically in Chrome Extension MV3 and Node.js.
 */

export const OFFICIAL_STANDARDS_VERSION = '2026-12';
export const OFFICIAL_STANDARDS_VERIFIED_DATE = '2026-12-09';

export const OFFICIAL_FEED_SOURCES = [
  {
    id: 'google_search_status',
    vendor: 'Google',
    name: 'Google Search Status Dashboard (Core & Ranking Updates)',
    url: 'https://status.search.google.com/en/feed.atom',
  },
  {
    id: 'google_search_blog',
    vendor: 'Google',
    name: 'Google Search Central Official Blog',
    url: 'https://feeds.feedburner.com/blogspot/amDG',
  },
  {
    id: 'bing_webmaster_blog',
    vendor: 'Microsoft Bing',
    name: 'Microsoft Bing Webmaster Official Blog',
    url: 'https://blogs.bing.com/webmaster/feed',
  },
];

export const CHECK_STANDARDS = {
  http_status: {
    tier: 'blocker',
    authority: 'Google Search Essentials & Bing Webmaster Guidelines',
    url: 'https://developers.google.com/search/docs/essentials/technical',
    summaryEn: 'Search engines only index pages returning HTTP 200 with readable HTML payload (prefer HTTPS on live sites).',
    summaryZh: 'Google 与 Bing 仅收录返回 HTTP 200 且输出有效 HTML 的页面（线上站点应使用 HTTPS）。',
  },
  ai_crawler_robots: {
    tier: 'blocker',
    authority: 'RFC 9309 & Google/Bing Crawling Guidelines',
    url: 'https://developers.google.com/search/docs/crawling-indexing/robots/intro',
    summaryEn: 'Unverified 5xx robots.txt or accidental noindex/Disallow rules block Googlebot, Bingbot, and AI search crawlers.',
    summaryZh: 'robots.txt 5xx 异常或误配 noindex/Disallow 会直接阻断搜索引擎与 AI 爬虫抓取。',
  },
  static_word_count: {
    tier: 'blocker',
    authority: 'Google JS SEO & Bing/Copilot Grounding',
    url: 'https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics',
    summaryEn: 'Server-side or pre-rendered static HTML ensures primary content is immediately readable without fragile client JS hydration.',
    summaryZh: '服务端直出或预渲染静态 HTML 可确保核心正文无需等待 JS 即可被搜索引擎与 AI 抓取。',
  },
  canonical_tag: {
    tier: 'blocker',
    authority: 'Google Canonicalization & Bing Webmaster Guidelines',
    url: 'https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls',
    summaryEn: 'A single absolute rel="canonical" in <head> consolidates ranking and citation signals onto one preferred URL.',
    summaryZh: '<head> 内唯一且绝对路径的 rel="canonical" 可将重复 URL 权重集中到首选页面。',
  },
  mobile_viewport: {
    tier: 'blocker',
    authority: 'Google Mobile-First Indexing',
    url: 'https://developers.google.com/search/docs/crawling-indexing/mobile/mobile-sites-mobile-first-indexing',
    summaryEn: 'Google uses Mobile-First Indexing for all websites; missing <meta name="viewport"> harms mobile rendering and indexing.',
    summaryZh: 'Google 全面实行移动优先索引，缺失 <meta name="viewport"> 会直接损害移动端渲染与收录。',
  },
  schema_json_ld: {
    tier: 'blocker',
    authority: 'Google Structured Data & Bing Markup Guidelines',
    url: 'https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data',
    summaryEn: 'Valid Schema.org JSON-LD helps Google and Bing disambiguate entities, products, FAQs, and authorship.',
    summaryZh: '规范无语法错误的 Schema.org JSON-LD 帮助 Google 与 Bing 准确识别实体、产品与问答。',
  },
  title_length: {
    tier: 'geo',
    authority: 'Google Title Links & Bing SEO Guidelines',
    url: 'https://developers.google.com/search/docs/appearance/title-link',
    summaryEn: 'Concise, descriptive <title> tags (30-60 weighted chars) reduce SERP truncation and clarify search intent.',
    summaryZh: '简洁准确的 <title>（30-60 加权字符）可避免搜索结果截断并明确核心主题。',
  },
  single_h1: {
    tier: 'geo',
    authority: 'Google SEO Starter Guide & W3C Semantics',
    url: 'https://developers.google.com/search/docs/fundamentals/seo-starter-guide',
    summaryEn: 'A single clear <h1> anchors topical hierarchy for both human readers and AI passage extractors.',
    summaryZh: '唯一且清晰的 <h1> 明确页面主标题层级，便于读者与 AI 摘要抽取。',
  },
  meta_description: {
    tier: 'geo',
    authority: 'Google Snippets & Bing Webmaster Guidelines',
    url: 'https://developers.google.com/search/docs/appearance/snippet',
    summaryEn: 'A focused 70-160 char meta description improves click-through rate when search engines display it as the snippet.',
    summaryZh: '70-160 字符的精准 Meta 描述有助于提升搜索结果摘要点击率。',
  },
  semantic_table: {
    tier: 'geo',
    authority: 'Microsoft Bing/Copilot Grounding & Google Snippets',
    url: 'https://www.bing.com/webmasters/help/webmasters-guidelines-30fba23a',
    summaryEn: 'Clean semantic HTML (<table> with <th> for comparisons/specs, or structured <h2> + lists) boosts Bing/Copilot passage grounding.',
    summaryZh: '洁净的语义 HTML（对比/规格页用带 <th> 的 <table>，或清晰 <h2>+列表结构）显著提升 Bing/Copilot 段落抽取率。',
  },
  citations_links: {
    tier: 'geo',
    authority: 'Google Crawlable Links & E-E-A-T Helpful Content',
    url: 'https://developers.google.com/search/docs/fundamentals/creating-helpful-content',
    summaryEn: 'Contextual internal links prevent orphan pages while external primary-source citations strengthen E-E-A-T trust.',
    summaryZh: '站内上下文链接消除孤岛页，权威一手外链引用强化 E-E-A-T 可信度。',
  },
  image_alt_coverage: {
    tier: 'geo',
    authority: 'Google Images Best Practices & W3C WAI',
    url: 'https://developers.google.com/search/docs/appearance/google-images',
    summaryEn: 'Descriptive alt text (or explicit alt="" for decorative icons) supports accessibility and multimodal image search.',
    summaryZh: '准确的图片 alt 描述（纯装饰图用 alt=""）同时服务无障碍访问与多模态图像搜索。',
  },
  answer_first_intro: {
    tier: 'geo',
    authority: 'Google AI Features & Bing/Copilot Passage Extraction',
    url: 'https://developers.google.com/search/docs/appearance/ai-features',
    summaryEn: 'A self-contained 25-120 word direct answer right below <h1> makes your core conclusion easy for AI Overviews and LLMs to quote.',
    summaryZh: '<h1> 正下方 25-120 词的直答首段便于 Google AI Overviews 与 Copilot 原文引用。',
  },
};

export const OFFICIAL_CORE_PRINCIPLES = {
  en: [
    'Google Search Essentials: Focus on People-First, experience-backed content; avoid Scaled Content Abuse, doorway pages, and Link Spam.',
    'Google AI Overviews & AI Mode: Rely on standard Google indexing and RAG grounding; fix technical/mobile indexing blockers before chasing AI citations.',
    'Microsoft Bing & Copilot: Share one crawling/grounding stack; use clean server-rendered HTML tables/headings, Schema.org, and IndexNow for instant URL discovery.',
  ],
  zh: [
    'Google Search Essentials：坚持以人为本的一手经验内容，严禁规模化低质铺页（Scaled Content Abuse）、门页与垃圾外链（Link Spam）。',
    'Google AI Overviews / AI Mode：底层严格依赖标准索引与 RAG Grounding，必须先清零收录与移动优先技术阻塞，再优化 AI 引用。',
    'Microsoft Bing 与 Copilot：共用抓取与 Grounding 底座；服务端直出语义表格/标题层级、Schema.org 并接入 IndexNow 实时推送最有效。',
  ],
};
