// Public checks are diagnostics. A report does not authorize editing, publishing or changing access.
const reviews = {
  http_status: ['GET document','The public body supports the other checks.','A single response cannot establish indexing.','Verify the intended public URL, response and encoding.','Repeat a signed-out GET and inspect the full document.'],
  title_length: ['head > title','Readers use the title to distinguish tasks.','The length range is a local heuristic.','Describe the specific task once in the title.','Check the source title and compare the same query cohort.'],
  single_h1: ['main h1, body h1','A clear heading identifies the page topic.','One H1 is a local editorial preference.','Give the main task a clear heading in the source.','Compare heading count and hierarchy in source and DOM.'],
  meta_description: ['head meta[name="description"]','The description can summarize the offered answer.','Snippet selection can vary by query.','Summarize the audience, decision and constraint in plain words.','Inspect the raw tag, then check a matching query.'],
  canonical_tag: ['head link[rel~="canonical"]','Conflicting destinations deserve review.','A declared canonical may differ from the selected canonical.','Confirm the preferred page before changing links or metadata.','Compare raw and rendered canonicals with URL inspection.'],
  static_word_count: ['main, article, body','The source may omit the useful answer.','Length cannot establish accuracy or demand.','Make the useful answer available in the initial HTML.','Compare the same text with scripts enabled and disabled.'],
  semantic_table: ['table th, h2, ul, ol','Structure can help readers compare tradeoffs.','Some tasks need no table.','Label real comparisons with headers and units.','Check labels, mobile reading order and source rows.'],
  schema_json_ld: ['script[type="application/ld+json"]','Incorrect markup can misrepresent the offer.','Valid syntax cannot establish visible factual support.','Retain only facts, prices and answers that a visitor can verify.','Validate the markup and compare every claim with visible copy.'],
  citations_links: ['main a[href], article a[href]','Links help readers verify a source or take a next step.','Counts cannot establish authority or editorial approval.','Cite the original evidence beside the claim and link the next useful page.','Inspect the destination, author, date and link attributes.'],
  image_alt_coverage: ['img[alt]','Useful descriptions convey the purpose of meaningful images.','A string cannot confirm what a photo shows.','Describe the relevant detail or leave decorative alt empty.','Compare each description with the image and its surrounding copy.'],
  ai_crawler_robots: ['/robots.txt, X-Robots-Tag, meta[name="robots"]','Access policy affects what a crawler can request.','Different crawlers have different policies.','Confirm intended access first. Preserve private areas and training preferences.','Check response status and test each intended agent against this path.'],
  answer_first_intro: ['main h1 + first substantive paragraph','Readers need an answer before supporting detail.','Length cannot verify an answer or an AI citation.','Answer one question, name a condition, cite evidence, flag unknowns and give a next step.','Ask a reviewer to locate the answer and its limits without scrolling.'],
  mobile_viewport: ['head meta[name="viewport"]','Viewport settings affect mobile layout.','A tag cannot validate touch targets or readability.','Use the device width and keep user zoom available.','Check 320px and 390px layouts and 200% text zoom.'],
};
const guidance = {
  http_status:['页面响应','公开正文是后续检查的依据。','一次访问成功不能证明收录。','核对公开网址、状态码与编码。','退出登录后再读一次，确认正文完整。'],
  title_length:['页面标题','标题帮助读者区分相似页面。','建议长度来自本工具，搜索结果的标题可能变化。','先查保护期和相似页面，只描述当前页的主要任务。','核实源代码标题，用同一查询和对照页复测。'],
  single_h1:['主标题 H1','主标题标明页面主题。','只用一个 H1 是本工具的编辑偏好。','用清楚的主标题描述任务。','对比源代码和渲染后的标题数量与层级。'],
  meta_description:['页面摘要','摘要能说明读者在页面上能解决什么问题。','不同搜索词可能显示不同摘要。','写明对象、决策和关键限制。','查看原始标签，再检查相关查询的摘要。'],
  canonical_tag:['规范网址','多个声明指向不同页面时需核对主版本。','搜索引擎选择的规范网址可能不同。','先核实首选页和多语言版本。','对照源代码、渲染结果和网址检查报告。'],
  static_word_count:['源码正文','脚本执行前，读者或爬虫可能看不到关键答案。','篇幅不能证明准确性和需求。','让初始 HTML 包含核心答案，按需补充依据。','分别启用和禁用脚本，核对同一段正文。'],
  semantic_table:['表格与层级','清楚的层级有助于比较方案。','只有需要对照时才适合用表格。','给真实对比数据标出表头和单位。','核对源码数据行、表头和手机阅读顺序。'],
  schema_json_ld:['结构化数据','错误标记会让读者误解页面信息。','语法正确仍需实证。','只保留用户能在原文核实的事实、价格和回答。','验证 JSON-LD，并逐条比对可见内容。'],
  citations_links:['引用与链接','有效链接方便查证和继续操作。','链接数不能证明权威性和编辑认可。','将原始出处放在相关主张附近，补充下一步链接。','核对目标、作者、日期和链接属性。'],
  image_alt_coverage:['图片替代文本','准确的描述能帮助读者理解关键细节。','自动检查无法判断照片内容。','说明有意义的图片，装饰图可用空 alt。','对照每张图和相邻正文检查描述。'],
  ai_crawler_robots:['访问与索引策略','策略会影响各爬虫能读取的页面。','不同爬虫的用途与权限各异。','与负责人核对预期访问范围，保留隐私和训练限制。','核实响应头和 robots.txt，按路径与爬虫逐组复测。'],
  answer_first_intro:['开篇回答','读者通常需要先看到结论。','篇幅不能证明回答准确或已被 AI 引用。','明确回答一个问题，再补条件、来源、未知项和下一步。','请复核者检查首屏能否找到结论和适用范围。'],
  mobile_viewport:['移动端视口','视口设置会影响小屏排版。','标签存在不能保证可读和可点。','按设备宽度适配，保留用户缩放。','分别检查 320 和 390 像素宽度，文字放大至 200%。'],
};

const jobNames = {
  verify_public_response:'确认公开页面是否返回完整正文',
  http_access:'核对公开页面响应',
  ai_search_bots_blocked:'核对搜索与 AI 检索访问策略',
  csr_rendering_gap:'比较源码和渲染后的关键内容',
  ttfb_ai_cliff:'在相同条件下复测首字节耗时',
  cloudflare_email_obfuscation:'保留邮箱保护并核验公开联系入口',
  snippet_restrictions:'核对搜索摘要限制是否符合预期',
  canonical_hreflang:'检查规范网址与多语言版本',
  schema_entity_consistency:'对照可见内容核验结构化数据',
  mobile_viewport:'在手机上检查可读性与缩放',
  indexing_metadata:'复核页面信息',
  geo_answer_structure:'复核回答和结构',
  links_and_media:'复核引用与图片',
};
export function displayLabel(check,lang='en') {
  return lang === 'zh' ? guidance[check.id]?.[0] || check.label : check.label;
}

export function jobTitle(job,lang='en') {
  if(lang!=='zh') return job.title;
  if(['indexing_metadata','geo_answer_structure','links_and_media'].includes(job.key) && job.checkIds?.length) {
    return '复核'+job.checkIds.map(id=>guidance[id]?.[0]).filter(Boolean).join('、');
  }
  return jobNames[job.key] || job.title;
}

export function displayReason(reason,lang) {
  if(lang!=='zh') return reason;
  return ({
    fetch_failed:'读取失败', timeout:'读取超时',size_limit:'响应超限',partial_response:'正文不完整',
    sensitive_url:'网址可能含敏感信息',session_response:'需要登录或授权',redirect_unverified:'重定向尚未核实',
    not_html:'非 HTML 内容',empty_response:'正文为空',verification_page:'需要网站验证',
    robots_unverified:'爬虫规则待核',index_policy:'索引限制',canonical_conflict:'规范网址冲突',
    faq_copy_unconfirmed:'问答与原文待比对',invalid_structured_data:'结构化数据异常',
    source_dom_gap:'源码与渲染内容有差异',local_snapshot:'本地快照',
    question_unmatched:'问题待核',answer_unmatched:'答案待核',
  })[reason] || reason;
}


export function reviewFor(id,lang='en') {
  if (lang==='zh') {
    const [,impact,limit,change,retest]=guidance[id];
    return {where:reviews[id][0], impact, limit, change, retest,
      rollback:'先保存旧版。若相同条件下对照结果变差，只撤回本次修改。'};
  }
  const [where,impact,limit,change,retest]=reviews[id];
  return {where,impact,limit,change,retest,rollback:'Save a version before editing. Restore only the changed element if the control regresses.'};
}

export function captureProblem({html,status,reachable,contentType,rawFetchFailed,truncated,captureReason}) {
  const known=/^(fetch_failed|timeout|size_limit|partial_response|sensitive_url|session_response|redirect_unverified|http_\d{3})$/;
  if (captureReason && known.test(captureReason)) return captureReason;
  if (truncated) return 'size_limit';
  if (status===206) return 'partial_response';
  if (status && status!==200) return 'http_'+Number(status);
  if (rawFetchFailed || !reachable || !status) return 'fetch_failed';
  if (contentType && !/^(text\/html|application\/xhtml\+xml)(?:\s*;|$)/i.test(contentType.trim())) return 'not_html';
  if (!html.trim()) return 'empty_response';
  const top=html.slice(0,64000).replace(/<!--[\s\S]*?-->/g,' ');
  const title=(top.match(/<title\b[^>]*>([^<]{0,350})<\/title>/i)?.[1]||'').trim();
  if (/^(?:just a moment|attention required|access denied|verify (?:you are|you're) (?:a )?human|checking your browser|security check|人机验证|安全验证)(?:[\s.!…:|_-]|$)/i.test(title) ||
      /(?:id\s*=\s*["'](?:challenge-form|challenge-running|cf-challenge-running)["']|\/cdn-cgi\/challenge-platform\/.+?orchestrate)/i.test(top)) {
    return 'verification_page';
  }
  if (/\b(?:sign[ -]?in|log[ -]?in|password required|authentication required)\b|登录/i.test(title) &&
      /<(?:input|form)\b[^>]*(?:password|login|sign-in)/i.test(html)) return 'sign_in_page';
  if (!/<(?:!doctype\s+html|html|head|body|main|title|h1|article|section|div|p|meta)\b/i.test(html)) return 'not_html';
  return null;
}

export function compareAnswers(faqItems,bodyText,intro,clean) {
  const normal = value=>String(value||'').normalize('NFKC').toLowerCase().replace(/\s+/gu,' ').trim();
  const body=normal(bodyText);
  const mismatched=[];
  let matched=0;
  for (const [i,item] of faqItems.entries()) {
    // Stop comparing a pathological listing after 100 questions. Extra entries remain unverified.
    if (i>=100) break;
    const question=normal(clean(typeof item?.name==='string'?item.name:''));
    const ans=Array.isArray(item?.acceptedAnswer)?item.acceptedAnswer[0]:item?.acceptedAnswer;
    const answer=normal(clean(typeof ans?.text==='string'?ans.text:''));
    const q=question?body.indexOf(question):-1;
    const after=q+question.length;
    const found=q>=0 && answer && body.slice(after,after+answer.length+900).includes(answer);
    if (found) matched++;
    else mismatched.push({item:i+1,reason:q<0?'question_unconfirmed':'answer_unconfirmed'});
  }
  return {
    opening:{foundH1:intro.foundH1,words:intro.words,accuracy:null},
    faq:{total:faqItems.length, matched,review:faqItems.length-matched,mismatched,
      limit:'Approximate text overlap in public HTML. Confirm collapsed, edited and translated answers manually.'},
    checklist:['Question','Direct answer','Conditions','Primary evidence and date','Unknowns','Next step'],
  };
}

export function publicReview(report) {
  if (report.capture?.reason) {
    return [{
      id:'J01',key:'verify_public_response',checkIds:['http_status'],severity:'review',owner:'Site owner',
      priorityScore:10,impact:10,reach:1,effort:1,title:'Verify the intended public response',
      evidence:report.capture.reason,affectedUrls:[report.displayTarget],
      steps:['Confirm the intended access policy.','Obtain a complete public page or use an authorized local copy.'],
      doneWhen:'A complete public response or a clearly labelled local snapshot is available.',
    }];
  }
  return null;
}

export function evidenceNote(report,lang='en') {
  const zh=lang==='zh';
  const holds=report.reviewGate?.holds || [];
  const reason=report.capture?.reason ? displayReason(report.capture.reason,lang) : holds.map(h=>displayReason(h,lang)).join(zh?'、':', ');
  const faq=report.answers?.faq;
  const count=faq?faq.matched+'/'+faq.total:'?';
  if (report.scoreStatus==='unknown') return zh
    ? '公开页面证据不足（'+reason+'）。保留访问限制，取得可公开读取的完整页面后复测。'
    : 'Public evidence unknown ('+reason+'). Preserve access restrictions and retest with a complete public response.';
  return zh
    ? 'FAQ 原文匹配 '+count+'。'+(reason?'待复核 '+reason+'。':'')+'修改前核对事实、品牌、保护期和对照页。收录、引用和转化另验。'
    : 'FAQ source matches '+count+'. '+(reason?'Review '+reason+'. ':'')+'Verify factual support, brand, protection window and control page before editing. Check indexing, citations and conversions separately.';
}
