// Harness browser entry: modules are supplied by the host, never a second React copy.
window.__ModuleLoader__.load({
  id: 'dsh-clipforge-commerce',
  factory: require => {
    const React = require('react');
    const h = React.createElement;
    const languages = [{"locale": "zh-CN", "label": "简体中文（普通话）", "target": "zh"}, {"locale": "zh-TW", "label": "繁体中文（普通话）", "target": "zh-tw"}, {"locale": "en-US", "label": "英语", "target": "en"}, {"locale": "ja-JP", "label": "日语", "target": "ja"}, {"locale": "ko-KR", "label": "韩语", "target": "ko"}, {"locale": "th-TH", "label": "泰语", "target": "th"}, {"locale": "vi-VN", "label": "越南语", "target": "vi"}, {"locale": "id-ID", "label": "印度尼西亚语", "target": "id"}, {"locale": "ms-MY", "label": "马来语", "target": "ms"}, {"locale": "fr-FR", "label": "法语", "target": "fr"}, {"locale": "de-DE", "label": "德语", "target": "de"}, {"locale": "es-ES", "label": "西班牙语", "target": "es"}, {"locale": "pt-BR", "label": "葡萄牙语（巴西）", "target": "pt"}, {"locale": "pt-PT", "label": "葡萄牙语（葡萄牙）", "target": "pt"}, {"locale": "it-IT", "label": "意大利语", "target": "it"}, {"locale": "ru-RU", "label": "俄语", "target": "ru"}, {"locale": "ar-SA", "label": "阿拉伯语", "target": "ar"}, {"locale": "hi-IN", "label": "印地语", "target": "hi"}, {"locale": "tr-TR", "label": "土耳其语", "target": "tr"}, {"locale": "nl-NL", "label": "荷兰语", "target": "nl"}, {"locale": "pl-PL", "label": "波兰语", "target": "pl"}, {"locale": "uk-UA", "label": "乌克兰语", "target": "uk"}, {"locale": "el-GR", "label": "希腊语", "target": "el"}, {"locale": "hu-HU", "label": "匈牙利语", "target": "hu"}, {"locale": "ro-RO", "label": "罗马尼亚语", "target": "ro"}, {"locale": "cs-CZ", "label": "捷克语", "target": "cs"}, {"locale": "sv-SE", "label": "瑞典语", "target": "sv"}, {"locale": "da-DK", "label": "丹麦语", "target": "da"}, {"locale": "fi-FI", "label": "芬兰语", "target": "fi"}, {"locale": "nb-NO", "label": "挪威语", "target": "no"}, {"locale": "ta-IN", "label": "泰米尔语", "target": "ta"}, {"locale": "te-IN", "label": "泰卢固语", "target": "te"}, {"locale": "ne-NP", "label": "尼泊尔语", "target": "ne"}, {"locale": "fa-IR", "label": "波斯语", "target": "fa"}, {"locale": "az-AZ", "label": "阿塞拜疆语", "target": "az"}, {"locale": "kk-KZ", "label": "哈萨克语", "target": "kk"}, {"locale": "uz-UZ", "label": "乌兹别克语", "target": "uz"}, {"locale": "mn-MN", "label": "蒙古语", "target": "mn"}, {"locale": "ug-CN", "label": "维吾尔语", "target": "ug"}, {"locale": "be-BY", "label": "白俄罗斯语", "target": "be"}, {"locale": "bg-BG", "label": "保加利亚语", "target": "bg"}, {"locale": "sr-RS", "label": "塞尔维亚语", "target": "sr"}, {"locale": "hr-HR", "label": "克罗地亚语", "target": "hr"}, {"locale": "bs-BA", "label": "波斯尼亚语", "target": "bs"}, {"locale": "sl-SI", "label": "斯洛文尼亚语", "target": "sl"}, {"locale": "sk-SK", "label": "斯洛伐克语", "target": "sk"}, {"locale": "mk-MK", "label": "马其顿语", "target": "mk"}, {"locale": "lv-LV", "label": "拉脱维亚语", "target": "lv"}, {"locale": "lt-LT", "label": "立陶宛语", "target": "lt"}, {"locale": "ga-IE", "label": "爱尔兰语", "target": "ga"}, {"locale": "lb-LU", "label": "卢森堡语", "target": "lb"}, {"locale": "af-ZA", "label": "南非荷兰语", "target": "af"}, {"locale": "la", "label": "拉丁语", "target": "la"}, {"locale": "ce-RU", "label": "车臣语", "target": "ce"}, {"locale": "inh-RU", "label": "印古什语", "target": "inh"}, {"locale": "chm-RU", "label": "马里语", "target": "chm"}];
    const modes = [
      ['commerce', '电商口播', '自然讲解卖点，原生口型与商品展示'],
      ['fashion', '时尚广告', '以造型、材质与节奏驱动视觉表达'],
      ['replicate', '复刻爆款', '沿用爆款场景与镜头语言，按目标商品重新设计演示'],
    ];
    const choices = {
      presenterGender: [['female', '女性'], ['male', '男性'], ['auto', '根据商品自动选择']],
      presenterSheet: [['single', '单张白底高清图（默认）'], ['turnaround', '脸部特写 + 正侧背三视图']],
      generationMode: [['prepare', '准备参考图与分镜（图像模型计费）'], ['generate', '直接生成广告片']],
      imageTranslationMode: [['auto', '自动翻译'], ['required', '必须翻译（失败则停止）'], ['off', '关闭']],
      imageTranslationRegion: [['intl', '新加坡（国际）'], ['cn', '北京（中国内地）']],
      replicateMode: [['motion', '参考图 + 文字'], ['reference_video', 'Wan 3.0 全参考']],
      videoResolution: [['720P', '720P'], ['1080P', '1080P'], ['480P', '480P']],
    };
    const icons = {
      mode: '<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>',
      language: '<path d="M3 5h12M9 3v2M5 8c1 4 4 7 8 9M13 5c-1 6-4 10-10 13M14 21l4-10 4 10M16 17h4"/>',
      user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
      clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
      captions: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M6 12h3m3 0h6M6 15h7m3 0h2"/>',
      flow: '<rect x="3" y="3" width="6" height="6" rx="1.6"/><rect x="15" y="15" width="6" height="6" rx="1.6"/><path d="M9 6h6a3 3 0 0 1 3 3v6M6 9v9h5m-3-3 3 3-3 3"/>',
      film: '<rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M7 3v18M17 3v18M3 8h4m-4 8h4M17 8h4m-4 8h4m-11-6 5 3-5 3z"/>',
      link: '<path d="m10 8 3-3a5 5 0 0 1 7 7l-3 3M14 16l-3 3a5 5 0 0 1-7-7l3-3M8 16l8-8"/>',
      audio: '<path d="M4 10v4M8 6v12M12 3v18M16 6v12M20 10v4"/>',
      scene: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8" cy="9" r="1.6"/><path d="m4 18 5-5 3 3 4-6 5 8"/>',
      wand: '<path d="m4 20 12-12 4 4L8 24M14 10l4 4M5 3v5M2.5 5.5h5M18 2v4m-2-2h4M22 17v4m-2-2h4"/>',
      layers: '<path d="m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5"/>',
      video: '<rect x="3" y="5" width="13" height="14" rx="3"/><path d="m16 9 5-3v12l-5-3"/>',
      resolution: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M7 10V8h3m7 6v2h-3M7 8l4 4m6 4-4-4"/>',
      retry: '<path d="M3 10a9 9 0 1 1 2 8M3 4v6h6"/>',
      spark: '<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5zM20 2v4m-2-2h4"/>',
      globe: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
      shield: '<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6zM8 12l3 3 5-6"/>',
      inbox: '<path d="M3 13h5l2 3h4l2-3h5M5 5h14l2 8v6H3v-6z"/>',
      chevron: '<path d="m6 9 6 6 6-6"/>',
      edit: '<path d="m15 5 4 4M4 20l5-1L20 8a2.8 2.8 0 0 0-4-4L5 15z"/>',
    };
    const styles = `
.cf{--bg:#f5f6fa;--card:#fff;--ink:#1d2433;--muted:#7b8497;--faint:#a0a8b8;--line:#eceef3;--accent:#356cf4;--accent-soft:#eef3ff;--tile:#eef2fc;--tile-ink:#5f7fc4;--foot:#fafbfe}
.cf, .cf *{box-sizing:border-box}
.cf{min-height:100%;padding:28px 30px 24px;background:var(--bg);color:var(--ink);font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",sans-serif;-webkit-font-smoothing:antialiased}
.cf header,.cf-layout{max-width:1800px;margin:0 auto}
.cf header{display:flex;align-items:center;gap:12px;margin-bottom:18px}
.cf-eyebrow{font-size:10px;letter-spacing:.16em;font-weight:600;color:var(--faint);margin-bottom:4px}
.cf h2{margin:0;font-size:28px;line-height:1.2;letter-spacing:-.02em;font-weight:650}
.cf header p{margin:4px 0 0;font-size:13px;color:var(--muted)}
.cf-layout{display:grid;gap:22px}
.cf-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:22px}
.cf-stat{padding:22px 26px;min-height:168px;display:flex;flex-direction:column;align-items:flex-start}
.cf-stat .cf-stat-note{margin-top:auto;padding-top:12px}
.cf-stat-label{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--muted)}
.cf-stat-value{font-size:40px;line-height:1.15;letter-spacing:-.03em;font-variant-numeric:tabular-nums;margin-top:8px}
.cf-stat-note{font-size:11px;color:var(--muted);margin-top:4px}
.cf-body{display:grid;grid-template-columns:minmax(374px,29fr) minmax(0,71fr);gap:22px;align-items:stretch}
.cf-card{background:var(--card);border-radius:24px;box-shadow:0 4px 24px #1d294d04;min-width:0}
.cf fieldset{border:0;margin:0;padding:0;min-width:0}
.cf-config{--control-width:136px;display:flex;flex-direction:column;height:clamp(610px,calc(100vh - 340px),850px);overflow:hidden}
.cf-config-head{display:flex;align-items:center;gap:10px;padding:24px 24px 16px;flex:none}
.cf-config-head .cf-reset{width:30px;padding:0;color:var(--muted);box-shadow:none;display:grid;place-items:center}
.cf .cf-config-head .cf-primary{background:var(--accent-soft);color:var(--accent);box-shadow:none}
.cf .cf-config-head .cf-primary:hover:not(:disabled){background:var(--accent);color:#fff}
.cf-config-head h3{margin:0;font-size:20px;line-height:1.2;font-weight:600;letter-spacing:-.01em}
.cf-state{display:flex;align-items:center;gap:6px;margin-left:auto;font-size:11px;color:var(--muted);white-space:nowrap}
.cf-state:before{content:'';width:6px;height:6px;border-radius:50%;background:#3fb27f}
.cf-state[data-dirty=true]:before{background:#e8a354}
.cf button{font-family:inherit;font-size:12px;font-weight:550;border:0;border-radius:8px;background:var(--card);color:var(--ink);height:30px;padding:0 12px;cursor:pointer;box-shadow:inset 0 0 0 1px var(--line);transition:background .15s,box-shadow .15s,transform .12s;white-space:nowrap}
.cf button:hover:not(:disabled){background:var(--bg)}
.cf button:active:not(:disabled){transform:translateY(1px)}
.cf button:disabled{opacity:.45;cursor:default}
.cf button.cf-primary{background:var(--accent);color:#fff;box-shadow:0 4px 12px #356cf433}
.cf button.cf-primary:hover:not(:disabled){background:#2b5fe0}
.cf button:focus-visible,.cf-switch:focus-visible,.cf-text:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.cf-msg{flex:none;margin:0;padding:10px 20px 0;font-size:12px;color:var(--muted)}
.cf-msg:empty{display:none}
.cf-msg.cf-error{color:#c2410c}
.cf-config-list{overflow-y:auto;min-height:0;flex:1;padding:0 24px 8px;scrollbar-width:thin;scrollbar-color:#cfd6e4 transparent;overscroll-behavior:contain;scroll-padding:12px}
.cf-group-title{display:flex;align-items:center;gap:12px;margin:14px 0 8px;font-size:10px;font-weight:500;letter-spacing:.08em;color:var(--faint)}
.cf-group-title:after{content:'';flex:1;height:1px;background:var(--line)}
.cf-row{display:grid;grid-template-columns:36px minmax(0,1fr) var(--control-width);align-items:center;gap:12px;min-height:60px;padding:10px 0;border-radius:10px;transition:background .16s}
.cf-row:focus-within{background:var(--foot)}
.cf-tile{width:36px;height:38px;border-radius:10px;display:grid;place-items:center;background:var(--tile);color:var(--tile-ink);flex:none}
.cf-tile[data-icon=language],.cf-tile[data-icon=captions],.cf-tile[data-icon=link],.cf-tile[data-icon=spark]{background:color-mix(in srgb,#8a6ad6 12%,var(--card));color:color-mix(in srgb,#8a6ad6 85%,var(--ink))}
.cf-tile[data-icon=user],.cf-tile[data-icon=flow],.cf-tile[data-icon=audio],.cf-tile[data-icon=globe]{background:color-mix(in srgb,#2caa93 10%,var(--card));color:color-mix(in srgb,#2caa93 85%,var(--ink))}
.cf-row-copy{min-width:0}
.cf-row-copy b,.cf-row-copy label{display:block;font-size:13px;font-weight:550;line-height:1.4;color:var(--ink)}
.cf-row-copy label{cursor:pointer}
.cf-row-copy small{display:block;margin-top:4px;font-size:10px;line-height:1.4;color:var(--faint);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cf-pick{position:relative;display:inline-flex;align-items:center;width:var(--control-width);min-width:0;justify-self:end}
.cf-pick select{appearance:none;-webkit-appearance:none;width:100%;min-width:0;height:32px;margin:0;padding:0 30px 0 12px;border:1px solid var(--line);border-radius:9px;background-color:var(--bg);color:var(--ink);font-family:inherit;font-size:12px;font-weight:400;line-height:30px;white-space:nowrap;text-overflow:ellipsis;cursor:pointer;transition:background .16s,border-color .16s,box-shadow .16s}
.cf-pick select:hover:not(:disabled){background-color:var(--accent-soft);border-color:color-mix(in srgb,var(--accent) 28%,var(--line))}
.cf-pick select:focus-visible{outline:0;border-color:var(--accent);box-shadow:0 0 0 3px #356cf429}
.cf-pick-caret{position:absolute;right:11px;color:var(--muted);pointer-events:none;transition:color .16s}
.cf-pick:focus-within .cf-pick-caret{color:var(--accent)}
.cf .cf-switch{position:relative;flex:none;justify-self:end;width:38px;height:22px;min-height:22px;padding:0;border:0;border-radius:999px;background:color-mix(in srgb,var(--muted) 30%,var(--card));box-shadow:none;transition:background .18s,box-shadow .18s}
.cf .cf-switch:after{content:'';position:absolute;top:3px;left:3px;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 3px #00000026;transition:transform .18s}
.cf .cf-switch[aria-checked=true]{background:var(--accent)}
.cf .cf-switch[aria-checked=true]:after{transform:translateX(16px)}
.cf .cf-switch:hover:not(:disabled){background:color-mix(in srgb,var(--muted) 45%,var(--card));box-shadow:0 0 0 4px var(--accent-soft)}
.cf .cf-switch[aria-checked=true]:hover:not(:disabled){background:var(--accent)}
.cf .cf-switch:active:not(:disabled){transform:none}
.cf .cf-switch:focus-visible{outline-offset:4px}
.cf-text-wrap{position:relative;width:var(--control-width);min-width:0;justify-self:end}
.cf-text-wrap>svg{position:absolute;right:4px;top:9px;color:var(--muted);pointer-events:none}
.cf-text{display:block;width:100%;min-width:0;height:32px;margin:0;padding:0 24px 0 8px;border:1px solid transparent;border-radius:9px;background:transparent;color:var(--ink);font-family:inherit;font-size:12px;text-align:right;text-overflow:ellipsis;transition:background .16s,border-color .16s,box-shadow .16s}
.cf-text::placeholder{color:var(--faint)}
.cf-text:hover:not(:disabled){background:var(--bg)}
.cf-text:focus{text-align:left;background:var(--card);border-color:var(--accent)}
.cf-text:focus-visible{outline:0;box-shadow:0 0 0 3px #356cf429}
.cf-editor summary{list-style:none;cursor:pointer}
.cf-editor summary::-webkit-details-marker{display:none}
.cf-editor summary:hover{background:var(--foot)}
.cf-editor summary:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.cf-editor-preview{display:flex;align-items:center;justify-content:flex-end;gap:8px;min-width:0;color:var(--muted);font-size:12px}
.cf-editor-preview span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cf-editor-preview svg{flex:none}
.cf-editor[open] .cf-editor-preview{color:var(--accent)}
.cf-editor .cf-text{height:100px;min-height:80px;padding:10px 12px;margin:0 0 12px;text-align:left;line-height:1.6;resize:vertical;background:var(--bg);border-color:var(--line)}
.cf-row .cf-template{grid-column:3;width:var(--control-width);height:32px;display:flex;align-items:center;justify-content:space-between;padding:0 12px;font-weight:400;background:var(--bg);border-radius:9px}
.cf-row .cf-template:hover:not(:disabled){background:var(--accent-soft);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--accent) 28%,var(--line))}
.cf :is(select,input,textarea):disabled{opacity:.5;cursor:not-allowed}
@media(prefers-reduced-motion:reduce){.cf *,.cf *:after{transition:none!important;scroll-behavior:auto!important}}
.cf-note{margin:10px 0 0;padding:10px 12px;border-radius:10px;background:var(--bg);color:var(--muted);font-size:12px;line-height:1.65}
.cf-note strong{display:block;font-size:12px;color:var(--ink);font-weight:600}
.cf-warning{background:#fff5e6;color:#9a6619}
.cf-config-foot{flex:none;margin:8px 14px 14px;padding:12px 14px;border-radius:13px;background:var(--foot);font-size:10px;line-height:1.65;color:var(--muted)}
.cf-config-foot b{display:block;font-size:12px;font-weight:600;color:var(--ink);margin-bottom:2px}
.cf-tags{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}
.cf-tag{padding:2px 8px;border-radius:6px;background:var(--card);box-shadow:inset 0 0 0 1px var(--line);font-size:10px;font-weight:500;color:var(--muted)}
.cf-tag-accent{background:var(--accent-soft);color:var(--accent)}
.cf-monitor{display:grid;grid-template-rows:minmax(260px,1fr) auto;gap:22px;min-height:100%}
.cf-trend{padding:20px 24px;display:flex;flex-direction:column}
.cf-trend h3,.cf-recent h3{margin:0;font-size:16px;font-weight:600;letter-spacing:-.01em}
.cf-empty{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:36px 20px;text-align:center}
.cf-empty-icon{width:52px;height:52px;border-radius:15px;display:grid;place-items:center;background:var(--bg);color:#a9b6d6;margin-bottom:8px}
.cf-empty strong{font-size:14px;font-weight:600;color:var(--ink)}
.cf-empty p{margin:0;max-width:360px;font-size:12px;line-height:1.7;color:var(--muted)}
.cf-monitor-bottom{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:16px}
.cf-recent{padding:18px 20px 20px}
.cf-recent .cf-empty{padding:18px 8px 4px}
.cf-card-head{display:flex;align-items:center;flex-wrap:wrap;gap:8px 12px;margin-bottom:10px}
.cf-legend{display:flex;flex-wrap:wrap;gap:6px 14px;margin-left:auto;font-size:11px;color:var(--muted)}
.cf-legend span{display:flex;align-items:center;gap:6px}
.cf-legend i{width:8px;height:8px;border-radius:3px;background:var(--c)}
.cf-chart{flex:1;display:grid;grid-template-columns:repeat(14,minmax(0,1fr));gap:8px;align-items:stretch;min-height:190px;padding-top:6px}
.cf-col{display:flex;flex-direction:column;align-items:center;gap:8px;min-width:0}
.cf-bars{flex:1;width:100%;max-width:34px;display:flex;flex-direction:column;justify-content:flex-end;gap:2px}
.cf-bar{display:block;width:100%;border-radius:5px;background:var(--c);min-height:3px}
.cf-col-label{font-size:10px;color:var(--muted);font-variant-numeric:tabular-nums;white-space:nowrap}
.cf-feed-state{margin-left:auto;font-size:11px;color:var(--muted);font-variant-numeric:tabular-nums}
.cf-refresh{display:inline-grid;place-items:center;width:30px;height:30px;padding:0!important;color:var(--muted)}
.cf-jobs{list-style:none;margin:0;padding:0;display:flex;flex-direction:column}
.cf-job{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:12px;align-items:center;padding:10px 0;border-top:1px solid var(--line)}
.cf-job:first-child{border-top:0;padding-top:4px}
.cf-dot{width:8px;height:8px;border-radius:50%;background:#3fb27f}
.cf-dot[data-state=active]{background:#e8a354}
.cf-dot[data-state=broken]{background:#d95c5c}
.cf-dot[data-state=idle]{background:#a9b6d6}
.cf-job-main{min-width:0}
.cf-job-title{font-size:13px;font-weight:600;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cf-job-meta{font-size:11px;color:var(--muted);margin-top:2px}
.cf-job-error{font-size:11px;color:#c2410c;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px}
.cf-job-status{font-size:11px;color:var(--muted);white-space:nowrap}
.cf-job-status[data-state=done]{color:#2f9e74}
.cf-preset{display:flex;flex-direction:column;padding:18px 20px 20px;background:linear-gradient(125deg,#f8d8bb,#e6dfe4 58%,#b5c9ef);color:#3f4560}
.cf-preset-label{font-size:10px;letter-spacing:.14em;font-weight:600;color:#6b6a80}
.cf-preset-title{margin-top:6px;font-size:26px;line-height:1.2;letter-spacing:-.02em;font-weight:500}
.cf-preset-meta{margin-top:4px;font-size:12px;color:#5f6278}
.cf-preset-rows{display:grid;grid-template-columns:1fr 1fr;gap:8px 10px;margin-top:auto;padding-top:14px}
.cf-preset-row{display:flex;justify-content:space-between;gap:8px;padding:7px 10px;border-radius:9px;background:#ffffff59;font-size:12px}
.cf-preset-row span{color:#5f6278}
.cf-preset-row strong{font-weight:600}
.cf-banner{max-width:1240px;margin:0 auto 16px;padding:12px 16px;border-radius:12px;background:var(--accent-soft);color:var(--accent);font-size:13px}
.cf-modal-root{position:fixed;inset:0;z-index:50;display:grid;place-items:center;background:#0b102080;padding:24px}
.cf-modal{width:min(760px,100%);max-height:min(82vh,860px);display:flex;flex-direction:column;background:var(--card);border-radius:16px;box-shadow:0 18px 50px #0b102040;overflow:hidden;color:var(--ink)}
.cf-modal-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 18px;border-bottom:1px solid var(--line)}
.cf-modal-head h3{margin:0;font-size:15px;font-weight:650}
.cf-modal-head p{margin:3px 0 0;font-size:11px;color:var(--muted)}
.cf-modal-x{border:0;background:transparent;color:var(--muted);font-size:20px;line-height:1;cursor:pointer;padding:4px 8px;border-radius:8px}
.cf-modal-x:hover{background:var(--bg)}
.cf-modal-filter{padding:12px 18px 0}
.cf-modal-filter .cf-control{width:100%;min-height:36px}
.cf-control{border:1px solid var(--line);border-radius:9px;background:var(--card);color:var(--ink);font-family:inherit;font-size:13px;padding:8px 12px}
.cf-modal-grid{overflow:auto;padding:14px 18px 18px;display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px;align-content:start}
.cf .cf-tpl{display:block;width:100%;border:1px solid var(--line);border-radius:12px;overflow:hidden;cursor:pointer;background:var(--card);text-align:left;padding:0;font-family:inherit;color:inherit;height:auto;white-space:normal;box-shadow:none;transition:border-color .15s,box-shadow .15s}
.cf .cf-tpl:hover:not(:disabled){border-color:var(--accent);background:var(--card);box-shadow:0 0 0 3px #356cf426}
.cf-tpl-img{display:block;width:100%;aspect-ratio:9/16;object-fit:cover;background:#0b102066}
.cf-tpl-name{display:block;padding:8px 10px 2px;font-size:12px;font-weight:550;line-height:1.4}
.cf-tpl-meta{display:block;padding:0 10px 10px;font-size:10px;color:var(--muted)}
.cf-modal-empty{grid-column:1/-1;padding:30px 10px;text-align:center;color:var(--muted);font-size:12px}
.cf-modal-foot{padding:12px 18px;border-top:1px solid var(--line);font-size:11px;color:var(--muted)}
@media(max-width:1050px){.cf{padding:22px 20px}.cf-body{grid-template-columns:1fr}.cf-config{height:auto;max-height:780px}.cf-monitor{min-height:480px}}
@media(max-width:560px){.cf{padding:18px 12px}.cf h2{font-size:24px}.cf-stats{gap:10px}.cf-stat{padding:14px 12px;min-height:126px}.cf-stat-label{font-size:10px;gap:4px}.cf-stat-value{font-size:30px}.cf-stat-note{font-size:10px}.cf-monitor-bottom{grid-template-columns:1fr}.cf-config{--control-width:120px}.cf-config-head{padding:20px 16px 12px;gap:8px}.cf-config-list{padding:0 16px 8px}.cf-row{gap:10px;grid-template-columns:32px minmax(0,1fr) var(--control-width)}.cf-tile{width:32px;height:34px}.cf-card{border-radius:20px}.cf-config-foot{margin:8px 10px 10px}.cf-preset-title{font-size:24px}}
@media(prefers-color-scheme:dark){.cf{--bg:#171a22;--card:#202530;--ink:#e7eaf3;--muted:#9da7bb;--faint:#6f7a90;--line:#323949;--accent:#7582f4;--accent-soft:#2d3552;--tile:#2d3552;--tile-ink:#b7c1ff;--foot:#1c212b;background:var(--bg)}.cf-switch{background:#454d5e}.cf button.cf-primary{color:#fff}.cf-preset{background:linear-gradient(125deg,#5a3b28,#3d3550 58%,#26385f);color:#f1e9e2}.cf-preset-label{color:#c9bfd1}.cf-preset-meta,.cf-preset-row span{color:#c3c8da}.cf-preset-row{background:#ffffff14}}
:where(.dark,[data-theme="dark"]) .cf{--bg:#171a22;--card:#202530;--ink:#e7eaf3;--muted:#9da7bb;--faint:#6f7a90;--line:#323949;--accent:#7582f4;--accent-soft:#2d3552;--tile:#2d3552;--tile-ink:#b7c1ff;--foot:#1c212b;background:var(--bg)}
:where(.dark,[data-theme="dark"]) .cf-switch{background:#454d5e}
:where(.dark,[data-theme="dark"]) .cf-preset{background:linear-gradient(125deg,#5a3b28,#3d3550 58%,#26385f);color:#f1e9e2}
:where(.dark,[data-theme="dark"]) .cf-preset-label{color:#c9bfd1}
:where(.dark,[data-theme="dark"]) .cf-preset-meta,:where(.dark,[data-theme="dark"]) .cf-preset-row span{color:#c3c8da}
:where(.dark,[data-theme="dark"]) .cf-preset-row{background:#ffffff14}
`;
    function Icon({ name, size = 16, className }) {
      return h('svg', { className, width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }, h('use', { href: '#cf-icon-' + name }));
    }
    const JOB_STATUS = { running: '进行中', awaiting_approval: '待确认', prepared: '待继续', awaiting_video_config: '待配置', done: '已完成', failed: '失败', cancelled: '已取消', interrupted: '已中断', needs_review: '待查看', blocked: '受阻', finished: '已完成', finished_with_issues: '已完成' };
    const ACTIVE_JOBS = new Set(['running', 'awaiting_approval', 'prepared', 'awaiting_video_config', 'needs_review']);
    const BROKEN_JOBS = new Set(['failed', 'cancelled', 'interrupted', 'blocked']);
    const jobTone = job => job.delivered ? 'done' : ACTIVE_JOBS.has(job.status) ? 'active' : BROKEN_JOBS.has(job.status) ? 'broken' : 'idle';
    const pad = n => String(n).padStart(2, '0');
    const clock = ts => { const d = new Date(ts); return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
    const TREND_DAYS = 14;
    function jobStats(jobs, now) {
      const out = { total: jobs.length, delivered: 0, clean: 0, issues: 0, active: 0, modelCalls: 0, imageSubmissions: 0, videoSubmissions: 0 };
      const first = new Date(now); first.setHours(0, 0, 0, 0); first.setDate(first.getDate() - (TREND_DAYS - 1));
      out.days = Array.from({ length: TREND_DAYS }, (_, i) => { const day = new Date(first); day.setDate(day.getDate() + i); return { key: day.getTime(), done: 0, active: 0, broken: 0, idle: 0 }; });
      for (const job of jobs) {
        if (job.delivered) { out.delivered++; if (job.qualityStage === 'finished_with_issues') out.issues++; else out.clean++; }
        else if (ACTIVE_JOBS.has(job.status)) out.active++;
        out.modelCalls += job.usage?.modelCalls || 0; out.imageSubmissions += job.usage?.imageSubmissions || 0; out.videoSubmissions += job.usage?.videoSubmissions || 0;
        if (!job.createdAt) continue;
        const index = Math.round((new Date(job.createdAt).setHours(0, 0, 0, 0) - first.getTime()) / 86400000);
        if (index >= 0 && index < TREND_DAYS) out.days[index][jobTone(job)]++;
      }
      out.recent = out.days.reduce((sum, day) => sum + day.done + day.active + day.broken + day.idle, 0);
      return out;
    }
    function Sprite() {
      return h('svg', { 'aria-hidden': true, style: { position: 'absolute', width: 0, height: 0, overflow: 'hidden' } },
        Object.entries(icons).map(([name, shapes]) => h('symbol', { key: name, id: 'cf-icon-' + name, viewBox: '0 0 24 24', dangerouslySetInnerHTML: { __html: shapes } })));
    }
    function TemplateModal({ openmotionUrl, onClose, onSelect }) {
      const [templates, setTemplates] = React.useState(null);
      const [error, setError] = React.useState('');
      const [query, setQuery] = React.useState('');
      const dialogRef = React.useRef(null);
      React.useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;
        const trigger = dialog.ownerDocument.activeElement;
        dialog.focus();
        return () => { if (trigger?.isConnected) trigger.focus(); };
      }, []);
      React.useEffect(() => {
        let cancelled = false;
        fetch(openmotionUrl + '/api/templates')
          .then(r => (r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status))))
          .then(data => { if (!cancelled) setTemplates(data.templates || []); })
          .catch(() => { if (!cancelled) setError('暂时无法读取模板库，请确认 OpenMotion 服务已启动。服务地址由环境变量 CLIPFORGE_OPENMOTION_URL 注入。'); });
        return () => { cancelled = true; };
      }, [openmotionUrl]);
      const shown = (templates || []).filter(t => !query || ((t.title || '') + (t.subtitle || '')).toLowerCase().includes(query.toLowerCase()));
      function modalKeyDown(event) {
        if (event.key === 'Escape') { event.stopPropagation(); onClose(); }
        if (event.key !== 'Tab') return;
        const dialog = event.currentTarget;
        const controls = [...dialog.querySelectorAll('button:not(:disabled),input:not(:disabled)')];
        const first = controls[0], last = controls[controls.length - 1];
        const active = dialog.ownerDocument.activeElement;
        if (event.shiftKey && (active === first || active === dialog)) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && active === last) { event.preventDefault(); first.focus(); }
      }
      return h('div', { className: 'cf-modal-root', role: 'dialog', 'aria-label': '选择爆款模板', 'aria-modal': 'true', ref: dialogRef, tabIndex: -1, onKeyDown: modalKeyDown, onClick: event => { if (event.target === event.currentTarget) onClose(); } },
        h('div', { className: 'cf-modal' },
          h('div', { className: 'cf-modal-head' }, h('div', null, h('h3', null, '选择爆款模板'), h('p', null, '从 OpenMotion 模板库选择爆款效果；保存后在对话中提供商品图即可开始复刻。')),
            h('button', { type: 'button', className: 'cf-modal-x', 'aria-label': '关闭', onClick: onClose }, '×')),
          templates ? h('label', { className: 'cf-modal-filter' }, '搜索', h('input', { className: 'cf-control', type: 'search', value: query, placeholder: '搜索模板名称或描述', onChange: event => setQuery(event.target.value) })) : null,
          h('div', { className: 'cf-modal-grid' },
            error ? h('div', { className: 'cf-modal-empty' }, error)
            : templates === null ? h('div', { className: 'cf-modal-empty' }, '正在加载模板库…')
            : shown.length === 0 ? h('div', { className: 'cf-modal-empty' }, '没有匹配的模板。')
            : shown.map(t => h('button', { key: t.id, type: 'button', className: 'cf-tpl', onClick: () => onSelect(t) },
              t.posterUrl ? h('img', { className: 'cf-tpl-img', src: openmotionUrl + t.posterUrl, alt: t.title, loading: 'lazy' }) : h('div', { className: 'cf-tpl-img' }),
              h('span', { className: 'cf-tpl-name' }, t.title),
              h('span', { className: 'cf-tpl-meta' }, Math.round(t.duration || 0) + ' 秒 · ' + (t.category || '爆款效果'))))),
          h('div', { className: 'cf-modal-foot' }, templates ? '共 ' + templates.length + ' 个爆款模板（来自 OpenMotion 模板库）' : '')));
    }
    function Panel({ scope, listJobs }) {
      const state = React.useSyncExternalStore(callback => scope.subscribe(callback), () => scope.getSnapshot());
      const [draft, setDraft] = React.useState({});
      const [revision, setRevision] = React.useState();
      const [saving, setSaving] = React.useState(false);
      const [message, setMessage] = React.useState('');
      const [failed, setFailed] = React.useState(false);
      const [templateModal, setTemplateModal] = React.useState(false);
      const [feed, setFeed] = React.useState({ status: 'loading', jobs: [], total: 0, updatedAt: 0 });
      const [reloadTick, setReloadTick] = React.useState(0);
      React.useEffect(() => {
        let alive = true, timer;
        const controller = typeof AbortController === 'function' ? new AbortController() : undefined;
        const load = async () => {
          try {
            const value = await listJobs(controller?.signal);
            if (!alive) return;
            setFeed({ status: 'ready', jobs: value?.jobs || [], total: value?.total || 0, truncated: !!value?.truncated, updatedAt: Date.now() });
            if (typeof setTimeout === 'function' && (value?.jobs || []).some(job => ACTIVE_JOBS.has(job.status))) timer = setTimeout(load, 8000);
          } catch (error) {
            if (alive) setFeed(previous => ({ ...previous, status: 'error', message: String(error?.message || error) }));
          }
        };
        load();
        return () => { alive = false; if (timer !== undefined) clearTimeout(timer); controller?.abort(); };
      }, [listJobs, reloadTick]);
      const ready = state.status === 'ready';
      const value = { ...state.value, ...draft };
      if(value.referenceSetMode==='auto')value.referenceSetMode='on';
      const dirty = Object.keys(draft).length > 0;
      function change(key, next) {
        if (key === 'subtitles' && value.adMode === 'replicate') return;
        if (!dirty) setRevision(state.revision);
        setDraft(previous => ({ ...previous, [key]: next, ...(key === 'adMode' ? { subtitles: next === 'commerce', durationSec: next === 'commerce' ? Math.max(15, value.durationSec || 30) : next === 'fashion' ? 15 : (value.durationSec || 30) } : {}) }));
        setMessage(''); setFailed(false);
      }
      async function save(event) {
        event.preventDefault(); setSaving(true); setMessage(''); setFailed(false);
        try {
          const ops = Object.entries(draft).map(([key, next]) => ({ op: 'set', path: [key], value: next }));
          // 参考图精修只由面板开关决定：每次保存都显式写入当前开关状态，避免 profile 缺省/旧值绕过面板。
          const refine = value.referenceSetMode === 'auto' ? 'on' : (value.referenceSetMode ?? 'off');
          if (!ops.some(op => op.path[0] === 'referenceSetMode')) ops.push({ op: 'set', path: ['referenceSetMode'], value: refine });
          const expected = Object.fromEntries(ops.map(op => [op.path[0], op.value]));
          const accepted = await scope.mutate(ops, revision);
          const current = scope.getSnapshot();
          if (accepted === false || !Object.entries(expected).every(([key, next]) => current.value?.[key] === next)) {
            setMessage('保存未成功或设置已在其他窗口更新。请重新载入设置后再保存。'); setFailed(true);
          } else {
            setDraft({}); setRevision(undefined); setMessage('已保存。接下来在对话中发送商品链接或上传商品图，即可按这些设置生成。');
          }
        } catch { setMessage('保存失败，请检查 Harness 连接后重试。'); setFailed(true); }
        finally { setSaving(false); }
      }
      const picker = (icon, key, name, description, options, current, disabled = false) => h('div', { className: 'cf-row', key },
        h('span', { className: 'cf-tile', 'data-icon': icon, 'aria-hidden': true }, h(Icon, { name: icon })),
        h('div', { className: 'cf-row-copy' }, h('label', { htmlFor: 'cf-' + key }, name), description && h('small', { id: 'cf-help-' + key, title: description }, description)),
        h('span', { className: 'cf-pick' },
          h('select', { id: 'cf-' + key, disabled, 'aria-disabled': disabled || undefined, 'aria-label': name, 'aria-describedby': description ? 'cf-help-' + key : undefined, title: options.find(([v]) => String(v) === String(current))?.[1], value: String(current ?? ''), onChange: event => change(key, options.find(([v]) => String(v) === event.target.value)[0]) },
            options.map(([v, text]) => h('option', { key: String(v), value: String(v) }, text))),
          h(Icon, { name: 'chevron', size: 12, className: 'cf-pick-caret' })));
      const toggle = (icon, key, name, description, on, disabled = false) => h('div', { className: 'cf-row', key },
        h('span', { className: 'cf-tile', 'data-icon': icon, 'aria-hidden': true }, h(Icon, { name: icon })),
        h('div', { className: 'cf-row-copy' }, h('label', { htmlFor: 'cf-' + key }, name), description && h('small', { id: 'cf-help-' + key, title: description }, description)),
        h('button', { id: 'cf-' + key, type: 'button', role: 'switch', disabled, 'aria-disabled': disabled || undefined, 'aria-label': name, 'aria-describedby': description ? 'cf-help-' + key : undefined, 'aria-checked': on, className: 'cf-switch', onClick: () => change(key, key === 'referenceSetMode' ? (on ? 'off' : 'on') : !on) }));
      const text = (icon, key, name, description, placeholder, maxLength, multiline, disabled = false) => {
        const tile = h('span', { className: 'cf-tile', 'data-icon': icon, 'aria-hidden': true }, h(Icon, { name: icon }));
        const copy = h('div', { className: 'cf-row-copy' }, h(multiline ? 'b' : 'label', multiline ? null : { htmlFor: 'cf-' + key }, name), h('small', { id: 'cf-help-' + key, title: description }, description));
        const field = h(multiline ? 'textarea' : 'input', { id: 'cf-' + key, disabled, 'aria-disabled': disabled || undefined, 'aria-label': name, 'aria-describedby': 'cf-help-' + key, className: 'cf-text', ...(multiline ? { rows: 3 } : { type: 'text', title: value[key] || placeholder }), placeholder, maxLength, value: value[key] ?? '', onChange: event => change(key, event.target.value) });
        return multiline
          ? h('details', { className: 'cf-editor', key },
              h('summary', { className: 'cf-row', 'aria-label': '编辑' + name }, tile, copy,
                h('span', { className: 'cf-editor-preview', title: value[key] || '点击展开编辑' }, h('span', null, value[key] || '默认'), h(Icon, { name: 'edit', size: 14 }))), field)
          : h('div', { className: 'cf-row', key }, tile, copy, h('span', { className: 'cf-text-wrap' }, field, h(Icon, { name: 'edit', size: 14 })));
      };
      const group = (title, rows) => h('div', { key: title }, h('div', { className: 'cf-group-title' }, title), ...rows);
      const language = languages.find(item => item.locale === value.language)?.label || '—';
      const gender = { female: '女性主播', male: '男性主播', auto: '自动选择' }[value.presenterGender] || '—';
      const replicate = value.adMode === 'replicate';
      const mode = modes.find(([id]) => id === value.adMode);
      const durationOptions = Array.from({ length: 115 }, (_, i) => [i + 6, `${i + 6} 秒`]).filter(([v]) => v >= (value.adMode === 'commerce' ? 15 : 6) && v <= (replicate ? 120 : 30));
      const retries = [...new Set([0, 1, 2, 3, 4, 5, value.referenceReviewRetries ?? 2])].map(n => [n, `${n} 次`]);
      const imageText = value.imageTranslationMode === 'off' ? '保留原图' : '按配置翻译';
      const stats = feed.status === 'ready' || feed.jobs.length ? jobStats(feed.jobs, feed.updatedAt || Date.now()) : null;
      const hasJobs = !!stats?.total;
      const pendingNote = feed.status === 'error' ? '无法读取任务记录' : feed.status === 'loading' ? '正在读取任务记录…' : '暂无任务数据';
      const pendingValue = feed.status === 'loading' ? '…' : '—';
      const statCards = [
        ['film', '成片产出', hasJobs ? String(stats.delivered) : pendingValue, hasJobs ? `${stats.total} 个任务 · 成片率 ${Math.round(stats.delivered / stats.total * 100)}%` : pendingNote],
        ['clock', '生成用量', hasJobs ? String(stats.modelCalls + stats.imageSubmissions + stats.videoSubmissions) : pendingValue, hasJobs ? `视频 ${stats.videoSubmissions} · 图片 ${stats.imageSubmissions} · 脚本审核 ${stats.modelCalls} 次` : pendingNote],
        ['shield', '质检表现', stats?.delivered ? `${stats.clean}/${stats.delivered}` : pendingValue, stats?.delivered ? (stats.issues ? `${stats.issues} 个成片带有质检问题` : '已完成成片质检全部通过') : hasJobs ? '尚无已完成成片' : pendingNote],
      ];
      const feedEmpty = (content, emptyNode) => feed.status === 'loading' && !feed.jobs.length
        ? h('div', { className: 'cf-empty' }, h('strong', null, '正在读取任务记录…'))
        : feed.status === 'error' && !feed.jobs.length
          ? h('div', { className: 'cf-empty', role: 'status' }, h('span', { className: 'cf-empty-icon' }, h(Icon, { name: 'inbox', size: 24 })), h('strong', null, '无法读取任务记录'), h('p', null, '面板通过 Harness 连接读取本机任务目录。', feed.message ? ` ${feed.message}` : '', ' 在对话中发送商品链接或上传商品图创建任务，再在对话中查询进度与成片。'))
          : content || emptyNode;
      const feedState = feed.status === 'error' ? '读取失败' : feed.status === 'loading' && !feed.jobs.length ? '读取中…' : `${feed.total} 个任务${feed.truncated ? `（显示最近 ${feed.jobs.length} 个）` : ''} · 更新于 ${pad(new Date(feed.updatedAt).getHours())}:${pad(new Date(feed.updatedAt).getMinutes())}:${pad(new Date(feed.updatedAt).getSeconds())}`;
      const trendMax = stats ? Math.max(1, ...stats.days.map(day => day.done + day.active + day.broken + day.idle)) : 1;
      return h('form', { onSubmit: save, className: 'cf' },
        h('style', null, styles), h(Sprite, null),
        templateModal && h(TemplateModal, { openmotionUrl: value.openmotionUrl || 'http://localhost:4173', onClose: () => setTemplateModal(false), onSelect: t => { change('replicateTemplateId', t.id); setTemplateModal(false); } }),
        h('header', null, h('div', null, h('div', { className: 'cf-eyebrow' }, 'CLIPFORGE WORKSPACE'),
          h('h2', null, '创作概览'), h('p', null, '选择创作模式与成片偏好，模型连接统一由运行环境管理。'))),
        !ready && h('p', { role: 'status', className: 'cf-banner' }, state.status === 'loading' ? '正在加载设置…' : '暂时无法加载插件设置，请检查 Harness 连接。'),
        ready && !state.writable && h('p', { role: 'status', className: 'cf-banner' }, '当前连接仅可查看设置，请在本机 Harness 中修改。'),
        h('fieldset', { disabled: !ready || !state.writable || saving },
          h('div', { className: 'cf-layout' },
            h('div', { className: 'cf-stats' }, statCards.map(([icon, label, number, note]) =>
              h('section', { key: label, className: 'cf-card cf-stat', 'aria-label': label },
                h('div', { className: 'cf-stat-label' }, h(Icon, { name: icon }), label),
                h('div', { className: 'cf-stat-value' }, number), h('div', { className: 'cf-stat-note' }, note)))),
            h('div', { className: 'cf-body' },
              h('section', { className: 'cf-card cf-config', 'aria-label': 'Config' },
                h('div', { className: 'cf-config-head' },
                  h('h3', null, 'Config'),
                  h('span', { className: 'cf-state', 'data-dirty': String(dirty) }, dirty ? '未保存' : '已同步'),
                  h('button', { type: 'button', className: 'cf-reset', 'aria-label': '重新载入设置', title: '撤销未保存的修改', disabled: !dirty, onClick: () => { setDraft({}); setRevision(undefined); setMessage(''); setFailed(false); } }, h(Icon, { name: 'retry', size: 15 })),
                  h('button', { type: 'submit', 'aria-label': '保存设置', disabled: !dirty, className: 'cf-primary' }, saving ? '保存中…' : '保存')),
                h('p', { role: 'status', 'aria-live': 'polite', className: 'cf-msg' + (failed ? ' cf-error' : '') }, message),
                h('div', { className: 'cf-config-list' },
                  group('创作方向', [
                    picker('mode', 'adMode', '广告模式', mode?.[2], modes, value.adMode),
                    picker('language', 'language', '广告语言', '成片口播使用的语言', languages.map(item => [item.locale, item.label]), value.language),
                    picker('user', 'presenterGender', '主播性别', replicate ? '复刻模式由人物参考图决定' : '指定人物参考图时以参考图为准', choices.presenterGender, value.presenterGender, replicate),
                    picker('user', 'presenterSheet', '主播参考图', replicate ? '复刻模式使用用户原图' : '默认单张白底高清图；创作要求里明确写三视图/多视角时自动出三视图', choices.presenterSheet, value.presenterSheet === 'turnaround' ? 'turnaround' : 'single', replicate),
                    picker('clock', 'durationSec', '广告时长', replicate ? '复刻时长跟随参考片' : value.adMode === 'fashion' ? '6 – 30 秒' : '15 – 30 秒', durationOptions, value.durationSec, replicate),
                    toggle('captions', 'subtitles', '成片字幕', replicate ? '复刻模式固定关闭' : value.adMode === 'fashion' ? '时尚模式默认无对白；有口播时自动烧录' : '开启后生成完成自动烧录口播字幕', replicate ? false : value.subtitles, replicate),
                  ].concat(replicate ? [
                    picker('flow', 'replicateMode', '复刻工作流', value.replicateMode === 'reference_video' ? '原片直接作为运动参考输入' : '目检参考片后手写演示流程', choices.replicateMode, value.replicateMode),
                    h('div', { key: 'template', className: 'cf-row' },
                      h('span', { className: 'cf-tile', 'aria-hidden': true }, h(Icon, { name: 'film' })),
                      h('div', { className: 'cf-row-copy' }, h('b', null, '爆款模板'), h('small', null, value.replicateTemplateId ? '已选择模板，可随时更换' : '从模板库选择，或在下方粘贴链接')),
                      h('button', { type: 'button', className: 'cf-template', 'aria-label': '选择爆款模板', onClick: () => setTemplateModal(true) }, value.replicateTemplateId ? '更换模板' : '选择模板', h(Icon, { name: 'chevron', size: 12 }))),
                    text('link', 'replicateReferenceVideo', '参考视频链接', '与爆款模板二选一', '粘贴爆款视频链接', 2000, false),
                  ] : [])),
                  replicate && h('p', { className: 'cf-note cf-warning', role: 'status' }, '复刻模式：时长跟随参考片，字幕固定关闭；主播性别、音色、主播与场景、参考图精修、精修返修、图片翻译不参与。'),
                  text('audio', 'voice', '音色与语速', replicate ? '复刻模式由逐镜台词原生驱动' : '自定义声音风格与节奏', '例如：温柔自然、语速适中', 100, false, replicate),
                  text('scene', 'presenter', '主播与场景', replicate ? '复刻模式由人物参考图与手写场景决定' : '人物外观、穿搭与环境', '例如：年轻女性，在明亮的客厅中展示商品', 8000, true, replicate),
                  group('制作偏好', [
                    toggle('wand', 'referenceSetMode', '参考图精修', replicate ? '复刻模式固定使用用户原图' : '控制上传的参考图：开=先评估再精修，关=原图直用。只给商品链接时始终先评估抓到的图：清晰白底商品图直接用，其余精修，并从多个模特中选最合适一位精修成设定图', value.referenceSetMode === 'on', replicate),
                    picker('layers', 'generationMode', '生成模式', value.generationMode === 'generate' ? '确认后直接生成广告片' : '先准备参考图与分镜', choices.generationMode, value.generationMode),
                    toggle('video', 'videoGenerationEnabled', '视频模型调用', '开启后按模型计费', value.videoGenerationEnabled),
                    picker('resolution', 'videoResolution', '视频分辨率', '成片输出清晰度', choices.videoResolution, value.videoResolution),
                    picker('retry', 'referenceReviewRetries', '精修返修次数', replicate ? '复刻模式不执行参考图精修' : '审核不合格时自动返修', retries, value.referenceReviewRetries ?? 2, replicate),
                    toggle('spark', 'wan3PromptEnhance', '提示词优化', '按 wan3-pe 五段式重整提示词', value.wan3PromptEnhance !== false),
                  ]),
                  value.generationMode === 'generate' && !value.videoGenerationEnabled && h('p', { className: 'cf-note cf-warning', role: 'status' }, '开启视频模型调用后，才能直接生成广告片。当前会先准备脚本。'),
                  text('edit', 'requirements', '创意补充', '想强调的卖点、开场方式或需要避免的内容', '想强调的卖点、开场方式，或需要避免的内容…', 20000, true),
                  group('商品图文字', [
                    picker('language', 'imageTranslationMode', '图片文字翻译', replicate ? '复刻模式使用用户原图与文字' : '按目标语言处理包装与图片文字', choices.imageTranslationMode, value.imageTranslationMode, replicate),
                    picker('globe', 'imageTranslationRegion', '翻译服务地域', replicate ? '复刻模式不启用图片翻译' : '图片翻译服务的接入地域', choices.imageTranslationRegion, value.imageTranslationRegion, replicate),
                  ]),
                  h('p', { className: 'cf-note', role: 'status' }, replicate ? '复刻模式不启用图片翻译。' : value.imageTranslationMode === 'off' ? '关闭：保留原图文字。' : value.imageTranslationMode === 'required' ? '必须翻译：翻译服务未配置或失败时任务停止。' : '自动：翻译服务未配置时保留原图；配置后按目标语言处理。')),
                h('div', { className: 'cf-config-foot' },
                  h('b', null, '当前预设 · ', language, ' · ', value.durationSec || '—', ' 秒 · ', value.videoResolution || '720P'),
                  h('div', { title: '模型、接口、密钥与运行参数由 Harness 进程环境变量统一注入，不在创作面板中保存。' }, h('span', null, '目标语言：', language, ' · ', value.imageTranslationMode === 'off' ? '保留原图' : '按配置翻译')), h('div', null, '配置栏可滚动 · 所有选项均保留'))),
              h('div', { className: 'cf-monitor' },
                h('section', { className: 'cf-card cf-trend' }, h('div', { className: 'cf-card-head' }, h('h3', null, '任务趋势'),
                  h('div', { className: 'cf-legend', 'aria-hidden': true }, [['var(--accent)', '已完成'], ['#e8a354', '进行中'], ['#d95c5c', '未成功']].map(([color, label]) =>
                    h('span', { key: label }, h('i', { style: { '--c': color } }), label)))),
                feedEmpty(hasJobs && h('div', { className: 'cf-chart', role: 'img', 'aria-label': `近 ${TREND_DAYS} 天共 ${stats.recent} 个任务` },
                  stats.days.map(day => {
                    const count = day.done + day.active + day.broken + day.idle;
                    const segments = count ? [['done', 'var(--accent)'], ['active', '#e8a354'], ['broken', '#d95c5c'], ['idle', '#a9b6d6']].filter(([kind]) => day[kind])
                      .map(([kind, color]) => h('span', { key: kind, className: 'cf-bar', style: { '--c': color, height: `${Math.max(6, day[kind] / trendMax * 100)}%` } }))
                      : [h('span', { key: 'none', className: 'cf-bar', style: { '--c': 'var(--line)', height: '3px' } })];
                    return h('div', { key: day.key, className: 'cf-col', title: `${clock(day.key)}：${count} 个任务` },
                      h('div', { className: 'cf-bars' }, segments), h('span', { className: 'cf-col-label' }, clock(day.key).slice(0, 5)));
                  })), hasJobs ? null : h('div', { className: 'cf-empty' }, h('span', { className: 'cf-empty-icon' }, h(Icon, { name: 'inbox', size: 24 })), h('strong', null, '暂无任务数据'),
                    h('p', null, '在对话中发送商品链接或上传商品图创建任务，任务进度与用量会显示在这里。')))),
                h('div', { className: 'cf-monitor-bottom' },
                  h('section', { className: 'cf-card cf-recent' }, h('div', { className: 'cf-card-head' }, h('h3', null, '最近任务'),
                    h('span', { className: 'cf-feed-state', role: 'status' }, feedState),
                    h('button', { type: 'button', className: 'cf-refresh', 'aria-label': '刷新任务记录', title: '刷新任务记录', onClick: () => { setFeed(previous => ({ ...previous, status: 'loading' })); setReloadTick(tick => tick + 1); } }, h(Icon, { name: 'retry', size: 14 }))),
                  feedEmpty(feed.jobs.length
                    ? h('ul', { className: 'cf-jobs' }, feed.jobs.slice(0, 8).map(job => h('li', { key: job.jobId, className: 'cf-job' },
                        h('span', { className: 'cf-dot', 'data-state': jobTone(job), 'aria-hidden': true }),
                        h('div', { className: 'cf-job-main' },
                          h('div', { className: 'cf-job-title', title: job.title }, job.title),
                          h('div', { className: 'cf-job-meta' }, [modes.find(([id]) => id === job.adMode)?.[1], job.durationSec ? `${job.durationSec} 秒` : '', clock(job.createdAt)].filter(Boolean).join(' · ')),
                          job.error && h('div', { className: 'cf-job-error', title: job.error }, job.error)),
                        h('span', { className: 'cf-job-status', 'data-state': jobTone(job) }, JOB_STATUS[job.status] || job.status))))
                    : h('div', { className: 'cf-empty' }, h('strong', null, '暂无任务记录'), h('p', null, '创建任务后，进度与成片在对话中查看。')))),
                  h('section', { className: 'cf-card cf-preset', 'aria-label': '当前成片预设' },
                    h('div', { className: 'cf-preset-label' }, '成片预设'),
                    h('div', { className: 'cf-preset-title' }, language, ' · ', value.durationSec || '—', ' 秒'),
                    h('div', { className: 'cf-preset-meta' }, value.adMode === 'fashion' ? '时尚 · 趣味 · 高级视觉广告' : replicate ? (value.replicateMode === 'reference_video' ? 'Wan 3 全参考爆款复刻' : '爆款复刻 · 按目标商品重新设计演示') : '自然口播带货广告'),
                    h('div', { className: 'cf-preset-rows' },
                      [['主播', gender], ['画幅', '9:16 竖屏'], ['字幕', value.subtitles ? '开启' : '关闭'], ['图片文字', imageText]].map(([label, detail]) =>
                        h('div', { className: 'cf-preset-row', key: label }, h('span', null, label), h('strong', null, detail)))))))))));
    }
    // Right-sidebar progress tab: one row per pipeline node, the selected node's facts from the job detail route.
    const PROGRESS_TAB = 'dsh-clipforge-commerce/progress', PROGRESS_KIND = 'clipforge-commerce-progress';
    const PIPELINE = [['product', '商品解析'], ['references', '参考图'], ['script', '脚本台词'], ['gate', '闸门'], ['approval', '审批'], ['video', '视频生成'], ['quality', '质检'], ['delivery', '交付']];
    const STAGE_NODE = [['product', /^ingest$/], ['references', /^(assess_and_prepare_reference_set|translate_image_|refine_reference_)/], ['script', /^(ugc_plan|wan3_pe_optimize)/], ['gate', /^prompt_gate$/], ['video', /^(native_ugc_video_|replicate_video|save_video)/], ['quality', /^(dialogue_gate|content_check|subtitle_gate)/], ['delivery', /^(burn_subtitles|deliver_video)/]];
    const STAGE_TEXT = { ingest: '抓取并解析商品', assess_and_prepare_reference_set: '评估并准备参考集', translate_image_: '图片文字翻译', refine_reference_: '精修参考图', ugc_plan: '撰写分镜与台词', wan3_pe_optimize: 'wan3-pe 五段式优化', prompt_gate: '提示词闸门', native_ugc_video_submit: '提交视频任务', replicate_video: '复刻视频生成', native_ugc_video_poll: '等待视频模型生成', save_video: '下载成片', dialogue_gate: '台词语检', content_check: '内容质检', subtitle_gate: '字幕成片校验', burn_subtitles: '烧录字幕', deliver_video: '交付成片' };
    const ROLE_TEXT = { 'presenter-product': '人物与商品', 'product-views': '商品视角', 'product-detail': '商品细节', 'product-kit': '商品套装', scene: '场景' };
    const QUALITY_TEXT = { passed: '通过', pass: '通过', issues: '有问题', failed: '未通过', clean: '通过' };
    const stageText = stage => Object.entries(STAGE_TEXT).find(([key]) => stage.startsWith(key))?.[1] || stage;
    const stageNode = stage => STAGE_NODE.find(([, pattern]) => pattern.test(stage))?.[0];
    const NODE_STATE = { done: '已完成', active: '进行中', waiting: '未开始', failed: '出错', skipped: '未执行' };
    const stateLabel = node => node.id === 'approval' && node.state === 'skipped' ? '无需确认' : NODE_STATE[node.state];
    function pipelineNodes(job) {
      const ops = Array.isArray(job.operations) ? job.operations : [], broken = BROKEN_JOBS.has(job.status);
      return PIPELINE.map(([id, label]) => {
        const mine = ops.filter(op => stageNode(op.stage) === id), running = mine.find(op => op.status === 'started');
        let state = 'waiting';
        if (running) state = 'active';
        else if (broken && mine.some(op => op.status === 'failed_or_unknown')) state = 'failed';
        else if (mine.length) state = 'done';
        else if (id === 'approval') state = job.pendingApproval ? 'active' : ops.some(op => /^(native_ugc_video_submit|replicate_video)$/.test(op.stage)) || job.status === 'done' ? 'skipped' : 'waiting';
        else if (job.status === 'done') state = 'skipped';
        return { id, label, state, since: running?.startedAt || '', stage: running?.stage || '' };
      });
    }
    const elapsed = (from, now) => { const s = Math.max(0, Math.round((now - Date.parse(from)) / 1000)); return s < 60 ? `${s} 秒` : s < 3600 ? `${Math.floor(s / 60)} 分钟` : `${Math.floor(s / 3600)} 小时 ${Math.floor(s % 3600 / 60)} 分`; };
    const bytes = n => n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
    // Shared job feed: polls fast only while subscribers watch an active job and stops with no subscribers.
    function createFeed(rpc) {
      let snapshot = { jobs: [], total: 0, status: 'idle', message: '', updatedAt: 0 }, listeners = new Set(), timer, inFlight = false;
      const publish = patch => { snapshot = { ...snapshot, ...patch }; listeners.forEach(listener => listener()); };
      const schedule = () => {
        if (typeof setTimeout !== 'function') return;
        if (timer !== undefined) clearTimeout(timer);
        timer = undefined;
        if (!listeners.size) return;
        timer = setTimeout(load, snapshot.jobs.some(job => ACTIVE_JOBS.has(job.status)) ? 1000 : 10000);
      };
      const load = async () => {
        if (inFlight) return;
        inFlight = true;
        try { const value = await rpc('clipforge-commerce/jobs', null); publish({ jobs: value?.jobs || [], total: value?.total || 0, status: 'ready', message: '', updatedAt: Date.now() }); }
        catch (error) { publish({ status: 'error', message: String(error?.message || error) }); }
        finally { inFlight = false; schedule(); }
      };
      return {
        getSnapshot: () => snapshot,
        subscribe(listener) { listeners.add(listener); if (listeners.size === 1) load(); else schedule(); return () => { listeners.delete(listener); if (!listeners.size && timer !== undefined) { clearTimeout(timer); timer = undefined; } }; },
      };
    }
    function useClock(enabled) {
      const [now, setNow] = React.useState(Date.now());
      React.useEffect(() => { if (!enabled || typeof setInterval !== 'function') return; const id = setInterval(() => setNow(Date.now()), 15000); return () => clearInterval(id); }, [enabled]);
      return now;
    }
    function ProgressGlyph({ size = 16, className }) {
      return h('svg', { className, width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true },
        h('rect', { x: 3, y: 4, width: 18, height: 16, rx: 3 }), h('path', { d: 'm7 12 3 3 7-7' }));
    }
    function ProgressTitle() { return h('span', { className: 'cfp-title' }, h(ProgressGlyph, { size: 14 }), '制作进度'); }
    const kv = pairs => h('dl', { className: 'cfp-kv' }, pairs.filter(([, value]) => value !== null && value !== undefined && value !== '').flatMap(([key, value]) => [h('dt', { key: key + ':dt' }, key), h('dd', { key: key + ':dd' }, value)]));
    const list = items => items.length ? h('ul', { className: 'cfp-list' }, items.map((item, index) => h('li', { key: index }, item))) : null;
    function promptBlock(final, native, ui) {
      if (!final) return h('p', { className: 'cfp-empty' }, '提示词尚未生成。');
      const copy = () => {
        const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
        if (!clipboard?.writeText) return;
        clipboard.writeText(final).then(() => { ui.setCopied(true); if (typeof setTimeout === 'function') setTimeout(() => ui.setCopied(false), 2000); }, () => {});
      };
      return h('div', { className: 'cfp-prompt' },
        h('div', { className: 'cfp-prompt-head' }, h('span', null, `${final.length} 字`), h('button', { type: 'button', className: 'cfp-link', onClick: copy }, ui.copied ? '已复制' : '复制')),
        h('pre', { className: 'cfp-pre' }, final),
        native && native !== final ? h('details', { className: 'cfp-editor' }, h('summary', null, '原始编译稿（优化前）'), h('pre', { className: 'cfp-pre' }, native)) : null);
    }
    function nodeDetail(id, d, nodes, now, ui) {
      const state = name => nodes.find(node => node.id === name)?.state;
      switch (id) {
        case 'product': return [h('h4', { key: 't' }, d.product?.title || '商品'), d.product?.description ? h('p', { key: 'd', className: 'cfp-text' }, d.product.description) : h('p', { key: 'e', className: 'cfp-empty' }, '尚未解析商品信息。')];
        case 'references': return [
          d.images.length ? h('ul', { key: 'i', className: 'cfp-thumbs' }, d.images.map(image => h('li', { key: image.id },
            image.url ? h('button', { type: 'button', className: 'cfp-thumb', 'aria-expanded': ui.expanded === image.id, 'aria-label': `参考图 ${image.id}：${image.description || ''}`, onClick: () => ui.setExpanded(ui.expanded === image.id ? 0 : image.id) }, h('img', { src: image.url, alt: `参考图 ${image.id}`, loading: 'lazy' })) : h('div', { key: 'm', className: 'cfp-thumb cfp-thumb-missing' }, `#${image.id}`),
            h('span', { key: 'c', className: 'cfp-thumb-caption' }, `[Image ${image.id}]`, image.referenceRole ? ` · ${ROLE_TEXT[image.referenceRole] || image.referenceRole}` : '', image.qualityVerified === false ? ' · 未审核' : image.qualityVerified ? ' · 已审核' : ''),
            image.description ? h('span', { key: 'd', className: 'cfp-thumb-desc' }, image.description) : null))) : h('p', { key: 'e', className: 'cfp-empty' }, '参考图尚未准备好。'),
          kv([['人物参考', d.bindings.presenterReferenceId ? `[Image ${d.bindings.presenterReferenceId}]` : '未绑定'], ['商品参考', d.bindings.productReferenceId ? `[Image ${d.bindings.productReferenceId}]` : '未绑定']])];
        case 'script': return [
          kv([['主播', d.plan.presenter], ['音色', d.plan.voice], ['场景', d.plan.environment]]),
          d.plan.scenes.length ? h('ol', { key: 's', className: 'cfp-scenes' }, d.plan.scenes.map((scene, index) => h('li', { key: index },
            h('div', { className: 'cfp-scene-head' }, `镜 ${index + 1} · ${scene.start}–${scene.end} 秒`, scene.framing ? ` · ${scene.framing}` : ''),
            scene.action ? h('p', { className: 'cfp-text' }, scene.action) : null,
            scene.dialogue ? h('blockquote', { className: 'cfp-line' }, scene.dialogue) : null,
            scene.referenceIds.length ? h('span', { className: 'cfp-tags' }, scene.referenceIds.map(ref => h('span', { key: ref, className: 'cfp-tag' }, `[Image ${ref}]`))) : null))) : h('p', { key: 'e', className: 'cfp-empty' }, '分镜与台词尚未生成。'),
          d.prompts.final ? h('button', { key: 'p', type: 'button', className: 'cfp-link', onClick: () => ui.select('gate') }, '查看将提交的提示词 →') : null];
        case 'gate': return [
          kv([['闸门', d.promptGate ? `已通过 · ${d.promptGate.source === 'wan3-pe' ? 'wan3-pe 优化稿' : '原始编译稿'} · ${clock(Date.parse(d.promptGate.at))}` : state('gate') === 'active' ? '正在校验' : '尚未校验'], ['版本', d.prompts.final ? (d.prompts.source === 'wan3-pe' ? 'wan3-pe 五段式' : '原始编译稿') : '']]),
          promptBlock(d.prompts.final, d.prompts.native, ui)];
        case 'approval': return d.approval.pending ? [
          h('div', { key: 'c', className: 'cfp-card' }, kv([['模型', d.approval.pending.model], ['用途', d.approval.pending.purpose], ['提交次数', d.approval.pending.requests != null ? `${d.approval.pending.requests} 次` : ''], ['计费秒数', d.approval.pending.billedSeconds != null ? `${d.approval.pending.billedSeconds} 秒` : ''], ['预估费用', d.approval.pending.estimatedCost != null ? String(d.approval.pending.estimatedCost) : '供应商未提供']])),
          h('p', { key: 'n', className: 'cfp-note' }, '在对话中确认这笔费用后，助手才会继续提交；本面板只读，不会发起任何计费请求。', d.approval.remaining > 1 ? ` 本次还有 ${d.approval.remaining} 项待确认。` : '')]
          : h('p', { className: 'cfp-empty' }, state('approval') === 'skipped' ? '本次无需付费确认。' : '尚未到付费确认。');
        case 'video': return [
          kv([['模型', d.video.model], ['分辨率', d.video.resolution], ['原生口型', d.video.audioEnabled == null ? '' : d.video.audioEnabled ? '开启' : '关闭'], ['任务 ID', d.video.taskId]]),
          d.video.submittedAt ? h('p', { key: 'w', className: 'cfp-note' }, `已提交，等待 ${elapsed(d.video.submittedAt, now)}`, d.video.pollingSince && d.video.pollingSince !== d.video.submittedAt ? `（轮询自 ${clock(Date.parse(d.video.pollingSince))}）` : '', '。耗时由视频模型决定，这里不显示估算进度。') : state('video') === 'active' ? h('p', { key: 's', className: 'cfp-note' }, '正在提交视频任务…') : h('p', { key: 'e', className: 'cfp-empty' }, '尚未提交视频任务。'),
          d.video.submissionUncertain ? h('p', { key: 'u', className: 'cfp-warning', role: 'status' }, '上次提交结果未知，可能已计费：请在对话中核对回执，勿直接重试。') : null];
        case 'quality': return [
          kv([['内容质检', QUALITY_TEXT[d.quality.status] || d.quality.status || '未出具'], ['台词语检', d.quality.dialogue.pass == null ? '无对白或未执行' : d.quality.dialogue.pass ? '通过' : '未通过'], ['台词完整率', d.quality.dialogue.recall ?? ''], ['台词纯净率', d.quality.dialogue.precision ?? ''], ['时长', d.quality.technical.duration != null ? `${Number(d.quality.technical.duration).toFixed(1)} 秒` : ''], ['画幅', d.quality.technical.width ? `${d.quality.technical.width}×${d.quality.technical.height}` : ''], ['原生音轨', d.quality.technical.nativeAudio == null ? '' : d.quality.technical.nativeAudio ? '有' : '无'], ['字幕', d.quality.subtitlesBurned ? '已烧录' : '']]),
          d.quality.issues.length ? h('div', { key: 'i', className: 'cfp-issues' }, h('b', null, '问题'), list(d.quality.issues)) : null,
          d.quality.dialogue.errors.length ? h('div', { key: 'd', className: 'cfp-issues' }, h('b', null, '语检明细'), list(d.quality.dialogue.errors)) : null,
          d.quality.warnings.length ? h('div', { key: 'w', className: 'cfp-issues' }, h('b', null, '降级记录'), list(d.quality.warnings.map(w => `${stageText(w.stage)}：${w.reason}`))) : null];
        case 'delivery': return [
          kv([['结果', d.delivery.qualityStage === 'finished_with_issues' ? '已交付（带有质检问题）' : d.delivery.qualityStage === 'finished' ? '已交付' : d.status === 'done' ? '已结束' : '尚未交付'], ['成片', d.delivery.artifact?.name], ['大小', d.delivery.artifact?.bytes != null ? bytes(d.delivery.artifact.bytes) : ''], ['完成时间', d.delivery.finishedAt ? clock(Date.parse(d.delivery.finishedAt)) : '']]),
          h('p', { key: 'n', className: 'cfp-note' }, '成片以对话中的附件交付，可在对话里直接打开。')];
        default: return null;
      }
    }
    function Pipeline({ feed, loadDetail }) {
      const snapshot = React.useSyncExternalStore(feed.subscribe, feed.getSnapshot);
      const [picked, setPicked] = React.useState('');
      const [manual, setManual] = React.useState({ jobId: '', nodeId: '' });
      const [detail, setDetail] = React.useState({ jobId: '', status: 'idle', value: null, message: '' });
      const [expanded, setExpanded] = React.useState(0);
      const [copied, setCopied] = React.useState(false);
      const jobs = snapshot.jobs;
      const job = jobs.find(item => item.jobId === picked) || jobs.find(item => ACTIVE_JOBS.has(item.status)) || jobs[0];
      const nodes = job ? pipelineNodes(job) : PIPELINE.map(([id, label]) => ({ id, label, state: 'waiting', since: '', stage: '' }));
      const nodeId = job && manual.jobId === job.jobId && nodes.some(node => node.id === manual.nodeId) ? manual.nodeId : (nodes.find(node => node.state === 'active') || [...nodes].reverse().find(node => node.state === 'done' || node.state === 'failed') || nodes[0]).id;
      const now = useClock(nodes.some(node => node.state === 'active'));
      const jobStamp = job ? `${job.jobId}:${job.updatedAt}:${job.status}` : '';
      React.useEffect(() => {
        if (!job) return;
        const controller = typeof AbortController === 'function' ? new AbortController() : undefined;
        setDetail(previous => ({ jobId: job.jobId, status: previous.jobId === job.jobId ? previous.status : 'loading', value: previous.jobId === job.jobId ? previous.value : null, message: '' }));
        loadDetail(job.jobId, controller?.signal).then(value => { if (!controller?.signal.aborted) setDetail({ jobId: job.jobId, status: 'ready', value, message: '' }); }, error => { if (!controller?.signal.aborted) setDetail({ jobId: job.jobId, status: 'error', value: null, message: String(error?.message || error) }); });
        return () => controller?.abort();
      }, [jobStamp]);
      const ui = { expanded, setExpanded, copied, setCopied, select: id => setManual({ jobId: job?.jobId || '', nodeId: id }) };
      return h('div', { className: 'cfp' }, h('style', null, pipelineStyles),
        h('div', { className: 'cfp-eyebrow' }, 'CLIPFORGE · 制作进度'),
        jobs.length ? h('label', { className: 'cfp-pick' }, h('span', { className: 'cfp-sr' }, '任务'),
          h('select', { 'aria-label': '任务', value: job.jobId, onChange: event => { setPicked(event.target.value); setManual({ jobId: '', nodeId: '' }); } },
            jobs.slice(0, 30).map(item => h('option', { key: item.jobId, value: item.jobId }, `${item.title} · ${JOB_STATUS[item.status] || item.status}`))))
          : h('p', { className: 'cfp-empty', role: 'status' }, snapshot.status === 'error' ? `无法读取任务记录：${snapshot.message}` : snapshot.status === 'idle' ? '正在读取任务记录…' : '还没有任务。在对话中发送商品链接或上传商品图即可开始。'),
        job && h('p', { className: 'cfp-sub' }, [modes.find(([id]) => id === job.adMode)?.[1], job.durationSec ? `${job.durationSec} 秒` : '', clock(job.createdAt)].filter(Boolean).join(' · ')),
        job?.error && h('p', { className: 'cfp-error', role: 'status' }, job.error),
        job && h('ol', { className: 'cfp-nodes', 'aria-label': '制作流程' }, nodes.map(node => {
          const live = node.state === 'active';
          return h('li', { key: node.id }, h('button', { type: 'button', className: 'cfp-node', 'data-state': node.state, 'aria-current': node.id === nodeId ? 'step' : undefined, 'aria-label': `${node.label}：${stateLabel(node)}`, onClick: () => ui.select(node.id) },
            h('span', { className: 'cfp-dot', 'data-state': node.state, 'aria-hidden': true }),
            h('span', { className: 'cfp-node-main' }, h('span', { className: 'cfp-node-label' }, node.label),
              live && node.id !== 'approval' && node.stage ? h('span', { className: 'cfp-node-stage' }, stageText(node.stage)) : null,
              live && node.id === 'approval' ? h('span', { className: 'cfp-node-stage' }, '等待你确认费用') : null),
            h('span', { className: 'cfp-node-state' }, live && node.since ? elapsed(node.since, now) : stateLabel(node))));
        })),
        job && h('section', { className: 'cfp-detail', 'aria-label': nodes.find(node => node.id === nodeId).label + '详情', 'aria-live': 'polite' },
          detail.value && detail.jobId === job.jobId ? nodeDetail(nodeId, detail.value, nodes, now, ui)
            : h('p', { className: 'cfp-empty', role: 'status' }, detail.status === 'error' ? `无法读取任务详情：${detail.message}` : '正在读取…')));
    }
    function ToolProgress({ feed, reveal, toolName }) {
      const snapshot = React.useSyncExternalStore(feed.subscribe, feed.getSnapshot);
      React.useEffect(() => { if (toolName !== 'clipforge_commerce_status') reveal(); }, [toolName]);
      const job = snapshot.jobs.find(item => ACTIVE_JOBS.has(item.status)) || snapshot.jobs[0];
      const current = job && pipelineNodes(job).find(node => node.state === 'active');
      return h('div', { className: 'cfp-tool' },
        job ? h('span', { className: current ? 'cfp-tool-live' : '', 'aria-hidden': true }) : null,
        h('span', { className: 'cfp-tool-text' }, job ? `${job.title} · ${current ? (current.id === 'approval' ? '等待确认费用' : stageText(current.stage)) : JOB_STATUS[job.status] || job.status}` : '电商广告任务'),
        h('button', { type: 'button', className: 'cfp-tool-link', onClick: reveal }, '查看进度'));
    }
    const pipelineStyles = `
.cfp{--cfp-accent:#356cf4;box-sizing:border-box;display:flex;flex-direction:column;gap:12px;min-height:100%;padding:14px 14px 18px;color:var(--dsw-alias-label-primary,#1d2433);font:12.5px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",sans-serif}
.cfp *,.cfp-tool{box-sizing:border-box}
.cfp-eyebrow{font-size:10px;letter-spacing:.16em;font-weight:600;color:var(--dsw-alias-label-tertiary,#a0a8b8)}
.cfp-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.cfp-pick{position:relative;display:block}
.cfp-pick select{appearance:none;-webkit-appearance:none;width:100%;height:32px;margin:0;padding:0 28px 0 10px;border:1px solid var(--dsw-alias-border-l4,#e0e3ea);border-radius:9px;background:var(--dsw-alias-bg-layer-1,#fff);color:inherit;font:inherit;font-size:13px;text-overflow:ellipsis;cursor:pointer}
.cfp-pick:after{content:'';position:absolute;right:12px;top:13px;width:6px;height:6px;border-right:1.5px solid var(--dsw-alias-label-secondary,#7b8497);border-bottom:1.5px solid var(--dsw-alias-label-secondary,#7b8497);transform:rotate(45deg);pointer-events:none}
.cfp-pick select:focus-visible{outline:2px solid var(--cfp-accent);outline-offset:2px}
.cfp-sub{margin:0;font-size:11.5px;color:var(--dsw-alias-label-secondary,#7b8497)}
.cfp-error{margin:0;padding:8px 10px;border-radius:9px;background:color-mix(in srgb,#d95c5c 10%,transparent);color:#c2410c;font-size:11.5px;word-break:break-word}
.cfp-nodes{list-style:none;margin:0;padding:0;display:flex;flex-direction:column}
.cfp-nodes li{position:relative}
.cfp-nodes li:not(:last-child) .cfp-dot:after{content:'';position:absolute;left:4.5px;top:13px;width:1px;height:30px;background:var(--dsw-alias-border-l4,#e0e3ea)}
.cfp .cfp-node{display:grid;grid-template-columns:22px minmax(0,1fr) auto;align-items:start;gap:10px;width:100%;min-height:40px;margin:0;padding:9px 8px 9px 6px;border:0;border-radius:10px;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer}
.cfp .cfp-node:hover{background:var(--dsw-alias-interactive-bg-hover,#f3f4f8)}
.cfp .cfp-node:focus-visible{outline:2px solid var(--cfp-accent);outline-offset:-2px}
.cfp .cfp-node[aria-current]{background:color-mix(in srgb,var(--cfp-accent) 8%,transparent)}
.cfp-dot{position:relative;width:10px;height:10px;margin-top:5px;border-radius:50%;background:var(--dsw-alias-border-l4,#c8ced9)}
.cfp-dot[data-state=done]{background:#3fb27f}
.cfp-dot[data-state=active]{background:#e8a354;box-shadow:0 0 0 4px color-mix(in srgb,#e8a354 22%,transparent)}
.cfp-dot[data-state=failed]{background:#d95c5c}
.cfp-dot[data-state=skipped]{background:transparent;box-shadow:inset 0 0 0 1.5px var(--dsw-alias-border-l4,#c8ced9)}
.cfp-node-main{min-width:0;display:flex;flex-direction:column;gap:1px}
.cfp-node-label{font-size:13px;font-weight:600}
.cfp-node-stage{font-size:11px;color:var(--dsw-alias-label-secondary,#7b8497);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cfp-node-state{font-size:11px;color:var(--dsw-alias-label-tertiary,#a0a8b8);white-space:nowrap;padding-top:2px;font-variant-numeric:tabular-nums}
.cfp-node[data-state=active] .cfp-node-state{color:#b97a2a}
.cfp-node[data-state=failed] .cfp-node-state{color:#c2410c}
.cfp-node[data-state=done] .cfp-node-state{color:#2f9e74}
.cfp-detail{padding:12px;border-radius:12px;background:var(--dsw-alias-bg-layer-1,#fff);box-shadow:inset 0 0 0 1px var(--dsw-alias-border-l4,#e8eaef);display:flex;flex-direction:column;gap:10px;min-width:0}
.cfp-detail h4{margin:0;font-size:14px;font-weight:650}
.cfp-kv{margin:0;display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 10px;font-size:12px}
.cfp-kv dt{color:var(--dsw-alias-label-secondary,#7b8497);white-space:nowrap}
.cfp-kv dd{margin:0;word-break:break-word}
.cfp-text{margin:0;white-space:pre-wrap;word-break:break-word;font-size:12px;line-height:1.6}
.cfp-empty{margin:0;font-size:12px;color:var(--dsw-alias-label-tertiary,#a0a8b8);line-height:1.6}
.cfp-note{margin:0;padding:8px 10px;border-radius:9px;background:var(--dsw-alias-interactive-bg-hover,#f3f4f8);color:var(--dsw-alias-label-secondary,#7b8497);font-size:11.5px;line-height:1.6}
.cfp-warning{margin:0;padding:8px 10px;border-radius:9px;background:#fff5e6;color:#9a6619;font-size:11.5px;line-height:1.6}
.cfp-card{padding:10px 12px;border-radius:10px;background:color-mix(in srgb,#e8a354 12%,transparent)}
.cfp-thumbs{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.cfp-thumbs li{min-width:0;display:flex;flex-direction:column;gap:4px}
.cfp-thumbs li:has(.cfp-thumb[aria-expanded=true]){grid-column:1/-1}
.cfp .cfp-thumb{display:block;width:100%;aspect-ratio:3/4;margin:0;padding:0;border:1px solid var(--dsw-alias-border-l4,#e8eaef);border-radius:9px;overflow:hidden;background:var(--dsw-alias-interactive-bg-hover,#f3f4f8);cursor:zoom-in;color:var(--dsw-alias-label-tertiary,#a0a8b8);font:inherit}
.cfp .cfp-thumb[aria-expanded=true]{cursor:zoom-out;aspect-ratio:auto}
.cfp-thumb img{display:block;width:100%;height:100%;object-fit:cover;max-height:520px}
.cfp .cfp-thumb-missing{display:grid;place-items:center;aspect-ratio:3/4;cursor:default}
.cfp-thumb-caption{font-size:10.5px;color:var(--dsw-alias-label-secondary,#7b8497);word-break:break-word}
.cfp-thumb-desc{font-size:10.5px;color:var(--dsw-alias-label-tertiary,#a0a8b8);display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.cfp-scenes{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
.cfp-scenes li{padding:8px 10px;border-radius:9px;background:var(--dsw-alias-interactive-bg-hover,#f3f4f8);display:flex;flex-direction:column;gap:4px}
.cfp-scene-head{font-size:11px;font-weight:600;color:var(--dsw-alias-label-secondary,#7b8497)}
.cfp-line{margin:0;padding-left:8px;border-left:2px solid var(--cfp-accent);font-size:12px}
.cfp-tags{display:flex;gap:4px;flex-wrap:wrap}
.cfp-tag{padding:1px 6px;border-radius:5px;background:var(--dsw-alias-bg-layer-1,#fff);box-shadow:inset 0 0 0 1px var(--dsw-alias-border-l4,#e8eaef);font-size:10px;color:var(--dsw-alias-label-secondary,#7b8497)}
.cfp-prompt{display:flex;flex-direction:column;gap:6px;min-width:0}
.cfp-prompt-head{display:flex;justify-content:space-between;align-items:center;font-size:11px;color:var(--dsw-alias-label-tertiary,#a0a8b8)}
.cfp .cfp-link{border:0;background:transparent;margin:0;padding:2px 4px;color:var(--cfp-accent);font:inherit;font-size:11.5px;cursor:pointer;border-radius:6px;align-self:flex-start}
.cfp .cfp-link:hover{background:color-mix(in srgb,var(--cfp-accent) 10%,transparent)}
.cfp-pre{margin:0;padding:10px 12px;max-height:360px;overflow:auto;border-radius:9px;background:var(--dsw-alias-interactive-bg-hover,#f3f4f8);font:11.5px/1.6 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;white-space:pre-wrap;word-break:break-word;user-select:text}
.cfp-editor summary{cursor:pointer;font-size:11.5px;color:var(--dsw-alias-label-secondary,#7b8497)}
.cfp-issues{display:flex;flex-direction:column;gap:4px;font-size:11.5px;color:#c2410c}
.cfp-issues b{font-size:11.5px}
.cfp-list{margin:0;padding-left:16px;display:flex;flex-direction:column;gap:3px;word-break:break-word}
.cfp-title{display:inline-flex;align-items:center;gap:6px}
.cfp-tool{display:flex;align-items:center;gap:8px;min-width:0;height:calc(24px + var(--dsh-content-font-delta,0px));font-size:var(--dsh-content-font-size-secondary,13px);color:var(--dsw-alias-label-secondary,#7b8497);font-family:inherit}
.cfp-tool-text{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.cfp-tool-live{display:inline-flex;flex:none;width:6px;height:6px;border-radius:50%;background:#e8a354;animation:cfp-pulse 1.4s ease-in-out infinite}
@keyframes cfp-pulse{0%,100%{opacity:1}50%{opacity:.3}}
.cfp .cfp-tool-link,.cfp-tool-link{flex:none;border:.5px solid var(--dsw-alias-border-l4,#e0e3ea);border-radius:999px;background:var(--dsw-alias-bg-base,#fff);color:var(--dsw-alias-label-secondary,#7b8497);font:inherit;font-size:11px;line-height:16px;height:auto;padding:2px 8px;cursor:pointer}
.cfp-tool-link:hover{background:var(--dsw-alias-interactive-bg-hover-solid,#eceef3);color:var(--dsw-alias-label-primary,#1d2433)}
body[data-ds-dark-theme] .cfp-error,body[data-ds-dark-theme] .cfp-issues,body[data-ds-dark-theme] .cfp-node[data-state=failed] .cfp-node-state{color:#ff8f6b}
body[data-ds-dark-theme] .cfp-node[data-state=active] .cfp-node-state{color:#e8b56a}
@media(prefers-reduced-motion:reduce){.cfp-tool-live{animation:none}}
`;
    return {
      inject: ['slots', 'configForms'],
      apply(ctx) {
        const scope = ctx.configForms.get('clipforge-commerce');
        // The Host halves of the panel speak over the Harness connection RPC, never a second HTTP server.
        const connection = () => (typeof ctx.get === 'function' ? ctx.get('connection') : undefined) || ctx.connection;
        const rpc = async (endpoint, payload, signal) => {
          const handle = connection();
          if (typeof handle?.rpc?.call !== 'function') throw new Error('当前 Harness 连接不支持读取任务记录');
          const result = await handle.rpc.call('/api', endpoint, payload, signal ?? new AbortController().signal);
          if (!result?.ok) throw new Error(result?.error?.message || '读取任务记录失败');
          return result.value;
        };
        const listJobs = signal => rpc('clipforge-commerce/jobs', null, signal);
        const feed = createFeed(signal => rpc('clipforge-commerce/jobs', null, signal));
        const loadDetail = (jobId, signal) => rpc('clipforge-commerce/job', { jobId }, signal);
        const content = () => h('div', { style: { height: '100%', overflow: 'auto' } }, h(Panel, { scope, listJobs }));
        ctx.inject(['layout'], pageCtx => pageCtx.slots.inject('main', () => {
          const stopPage = pageCtx.slots.register({ name: 'main', key: 'clipforge-commerce' }, content);
          const stopSidebar = pageCtx.slots.inject('sidebar.panellist', () => pageCtx.slots.register({
            name: 'sidebar.panellist', id: 'clipforge-commerce', order: 20, label: '电商广告',
          }, () => h('svg', { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, 'aria-hidden': true },
            h('rect', { x: 3, y: 4, width: 18, height: 16, rx: 3 }), h('path', { d: 'm10 8 6 4-6 4Z' }))));
          return () => { stopSidebar(); stopPage(); };
        }));
        // The progress tab lives in DSH's own right sidebar: a page type opened by kind, with its body and chip in that tab's slots.
        let reveal = () => {};
        ctx.inject(['sidebarRightTabs', 'sidebarRight', 'slots'], tabCtx => {
          reveal = () => { try { tabCtx.sidebarRight.openTab(PROGRESS_KIND, { revealIfOpened: true }); } catch {} };
          tabCtx.effect(() => tabCtx.sidebarRightTabs.register({ id: PROGRESS_TAB, kind: PROGRESS_KIND, title: () => '制作进度', guide: [{ id: 'overview', order: 40, title: () => '电商广告制作进度', description: () => '商品解析到交付的逐节点进度、提示词与质检', icon: ProgressGlyph }] }));
          tabCtx.effect(() => tabCtx.slots.inject('sidebar.right.pane.tab.title', () => tabCtx.slots.register({ name: 'sidebar.right.pane.tab.title', key: PROGRESS_TAB }, ProgressTitle)));
          tabCtx.effect(() => tabCtx.slots.inject('sidebar.right.pane.tab', () => tabCtx.slots.register({ name: 'sidebar.right.pane.tab', key: PROGRESS_TAB }, () => h('div', { style: { height: '100%', overflow: 'auto' } }, h(Pipeline, { feed, loadDetail })))));
          return () => { reveal = () => {}; };
        });
        // The commerce tool calls otherwise show as a generic row for minutes; each becomes a live line into the progress tab.
        ctx.inject(['slots'], toolCtx => {
          for (const toolName of ['clipforge_commerce_create', 'clipforge_commerce_resume', 'clipforge_commerce_status']) {
            toolCtx.slots.inject('tool.call.toolview', () => toolCtx.slots.register({ name: 'tool.call.toolview', key: toolName }, () => h(ToolProgress, { feed, reveal, toolName })));
          }
        });
      },
    };
  },
});
