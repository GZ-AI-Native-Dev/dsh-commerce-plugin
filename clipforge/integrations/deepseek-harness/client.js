// Harness browser entry: modules are supplied by the host, never a second React copy.
window.__ModuleLoader__.load({
  id: 'dsh-clipforge-commerce',
  factory: require => {
    const React = require('react');
    const h = React.createElement;
    // The plugin manager prints a bundle row's technical id and module name under its title. For this plugin those
    // two lines read as noise, so they are hidden whenever the row renders. Guarded: with no DOM nothing runs.
    const hideRowTechnicalIds = () => {
      const page = typeof document === 'undefined' ? undefined : document;
      const codes = () => page?.querySelectorAll?.('[data-plugin-row] code') ?? [];
      const sweep = () => { for (const code of codes()) if (/^(dsh-clipforge-commerce|clipforge-commerce|local\.clipforge\.commerce)$/.test(String(code.textContent ?? '').trim())) code.style.display = 'none'; };
      try {
        sweep();
        const Observer = typeof MutationObserver === 'undefined' ? undefined : MutationObserver;
        if (Observer && page?.body) new Observer(sweep).observe(page.body, { childList: true, subtree: true });
      } catch {}
    };
    hideRowTechnicalIds();
    const languages = [{"locale":"zh-CN","label":"简体中文（普通话）","target":"zh","labelEn":"Simplified Chinese"},{"locale":"zh-TW","label":"繁体中文（普通话）","target":"zh-tw","labelEn":"Traditional Chinese"},{"locale":"en-US","label":"英语","target":"en","labelEn":"English (US)"},{"locale":"ja-JP","label":"日语","target":"ja","labelEn":"Japanese"},{"locale":"ko-KR","label":"韩语","target":"ko","labelEn":"Korean"},{"locale":"th-TH","label":"泰语","target":"th","labelEn":"Thai"},{"locale":"vi-VN","label":"越南语","target":"vi","labelEn":"Vietnamese"},{"locale":"id-ID","label":"印度尼西亚语","target":"id","labelEn":"Indonesian"},{"locale":"ms-MY","label":"马来语","target":"ms","labelEn":"Malay"},{"locale":"fr-FR","label":"法语","target":"fr","labelEn":"French"},{"locale":"de-DE","label":"德语","target":"de","labelEn":"German"},{"locale":"es-ES","label":"西班牙语","target":"es","labelEn":"Spanish (Spain)"},{"locale":"pt-BR","label":"葡萄牙语（巴西）","target":"pt","labelEn":"Portuguese (Brazil)"},{"locale":"pt-PT","label":"葡萄牙语（葡萄牙）","target":"pt","labelEn":"Portuguese (Portugal)"},{"locale":"it-IT","label":"意大利语","target":"it","labelEn":"Italian"},{"locale":"ru-RU","label":"俄语","target":"ru","labelEn":"Russian"},{"locale":"ar-SA","label":"阿拉伯语","target":"ar","labelEn":"Arabic"},{"locale":"hi-IN","label":"印地语","target":"hi","labelEn":"Hindi"},{"locale":"tr-TR","label":"土耳其语","target":"tr","labelEn":"Turkish"},{"locale":"nl-NL","label":"荷兰语","target":"nl","labelEn":"Dutch"},{"locale":"pl-PL","label":"波兰语","target":"pl","labelEn":"Polish"},{"locale":"uk-UA","label":"乌克兰语","target":"uk","labelEn":"Ukrainian"},{"locale":"el-GR","label":"希腊语","target":"el","labelEn":"Greek"},{"locale":"hu-HU","label":"匈牙利语","target":"hu","labelEn":"Hungarian"},{"locale":"ro-RO","label":"罗马尼亚语","target":"ro","labelEn":"Romanian"},{"locale":"cs-CZ","label":"捷克语","target":"cs","labelEn":"Czech"},{"locale":"sv-SE","label":"瑞典语","target":"sv","labelEn":"Swedish"},{"locale":"da-DK","label":"丹麦语","target":"da","labelEn":"Danish"},{"locale":"fi-FI","label":"芬兰语","target":"fi","labelEn":"Finnish"},{"locale":"nb-NO","label":"挪威语","target":"no","labelEn":"Norwegian"},{"locale":"ta-IN","label":"泰米尔语","target":"ta","labelEn":"Tamil"},{"locale":"te-IN","label":"泰卢固语","target":"te","labelEn":"Telugu"},{"locale":"ne-NP","label":"尼泊尔语","target":"ne","labelEn":"Nepali"},{"locale":"fa-IR","label":"波斯语","target":"fa","labelEn":"Persian"},{"locale":"az-AZ","label":"阿塞拜疆语","target":"az","labelEn":"Azerbaijani"},{"locale":"kk-KZ","label":"哈萨克语","target":"kk","labelEn":"Kazakh"},{"locale":"uz-UZ","label":"乌兹别克语","target":"uz","labelEn":"Uzbek"},{"locale":"mn-MN","label":"蒙古语","target":"mn","labelEn":"Mongolian"},{"locale":"ug-CN","label":"维吾尔语","target":"ug","labelEn":"Uyghur"},{"locale":"be-BY","label":"白俄罗斯语","target":"be","labelEn":"Belarusian"},{"locale":"bg-BG","label":"保加利亚语","target":"bg","labelEn":"Bulgarian"},{"locale":"sr-RS","label":"塞尔维亚语","target":"sr","labelEn":"Serbian"},{"locale":"hr-HR","label":"克罗地亚语","target":"hr","labelEn":"Croatian"},{"locale":"bs-BA","label":"波斯尼亚语","target":"bs","labelEn":"Bosnian"},{"locale":"sl-SI","label":"斯洛文尼亚语","target":"sl","labelEn":"Slovenian"},{"locale":"sk-SK","label":"斯洛伐克语","target":"sk","labelEn":"Slovak"},{"locale":"mk-MK","label":"马其顿语","target":"mk","labelEn":"Macedonian"},{"locale":"lv-LV","label":"拉脱维亚语","target":"lv","labelEn":"Latvian"},{"locale":"lt-LT","label":"立陶宛语","target":"lt","labelEn":"Lithuanian"},{"locale":"ga-IE","label":"爱尔兰语","target":"ga","labelEn":"Irish"},{"locale":"lb-LU","label":"卢森堡语","target":"lb","labelEn":"Luxembourgish"},{"locale":"af-ZA","label":"南非荷兰语","target":"af","labelEn":"Afrikaans"},{"locale":"la","label":"拉丁语","target":"la","labelEn":"Latin"},{"locale":"ce-RU","label":"车臣语","target":"ce","labelEn":"Chechen"},{"locale":"inh-RU","label":"印古什语","target":"inh","labelEn":"Ingush"},{"locale":"chm-RU","label":"马里语","target":"chm","labelEn":"Mari"}];
    let currentLanguage = 'zh';
    const uiText = (zh, en) => currentLanguage === 'en' ? en : zh;
    const localText = value => currentLanguage === 'en' ? value[1] : value[0];
    const languageLabel = item => currentLanguage === 'en' ? (item.labelEn || item.label) : item.label;
    const uiLanguageOptions = () => [['auto', uiText('跟随 Harness', 'Follow Harness')], ['zh', uiText('中文', 'Chinese')], ['en', uiText('English', 'English')]];
    const modeOptions = () => modes.map(([id, name]) => [id, localText(name)]);
    const modeEntry = id => modes.find(([value]) => value === id);
    const modeName = id => { const entry = modeEntry(id); return entry ? localText(entry[1]) : id; };
    const modeDescription = id => { const entry = modeEntry(id); return entry ? localText(entry[2]) : undefined; };
    const choiceOptions = list => list.map(([value, text]) => [value, localText(text)]);
    const modes = [
      ['commerce', ['电商口播', 'E-commerce talking'], ['自然讲解卖点，原生口型与商品展示', 'Natural selling points, native lip sync and product shots']],
      ['fashion', ['时尚广告', 'Fashion ad'], ['以造型、材质与节奏驱动视觉表达', 'Visual storytelling driven by styling, materials and rhythm']],
      ['replicate', ['复刻爆款', 'Viral remake'], ['沿用爆款场景与镜头语言，按目标商品重新设计演示', 'Keep the viral scene and camera language, then redesign the demo for this product']],
      ['show', ['转场show · Coming soon', 'Transition show · Coming soon'], ['Coming soon：多条短视频自动加转场与贴纸动效，不调用视频模型', 'Coming soon: automatically add transitions and sticker effects to multiple clips, with no video model calls']],
    ];
    const choices = {
      presenterGender: [['female', ['女性', 'Female']], ['male', ['男性', 'Male']], ['auto', ['根据商品自动选择', 'Choose automatically for the product']]],
      presenterSheet: [['single', ['单张白底高清图（默认）', 'Single high-res image on white (default)']], ['turnaround', ['脸部特写 + 正侧背三视图', 'Face close-up + front/side/back turnaround']]],
      generationMode: [['prepare', ['准备参考图与分镜（图像模型计费）', 'Prepare reference images and storyboard (image model billed)']], ['generate', ['直接生成广告片', 'Generate the ad directly']]],
      imageTranslationMode: [['auto', ['自动翻译', 'Auto translate']], ['required', ['必须翻译（失败则停止）', 'Require translation (stop on failure)']], ['off', ['关闭', 'Off']]],
      imageTranslationRegion: [['intl', ['新加坡（国际）', 'Singapore (International)']], ['cn', ['北京（中国内地）', 'Beijing (Mainland China)']]],
      replicateMode: [['motion', ['参考图 + 文字', 'Reference image + text']], ['reference_video', ['Wan 3.0 全参考', 'Wan 3.0 full reference']]],
      videoResolution: [['720P', ['720P', '720P']], ['1080P', ['1080P', '1080P']], ['480P', ['480P', '480P']]],
      showAudio: [['keep', ['保留原声', 'Keep original audio']], ['mute', ['静音', 'Mute']]],
      showStyle: [['transitions', ['逐条转场', 'Clip transitions']], ['pip', ['画中画', 'Picture in picture']]],
    };
    const resolveUiLanguage = (preference, hostActive) => {
      if (preference === 'zh' || preference === 'en') return preference;
      const active = String(hostActive || '').toLowerCase();
      if (!active) return 'zh';
      return active === 'zh' || active.startsWith('zh-') ? 'zh' : 'en';
    };
    function createUiStore(scope, getLocale) {
      let hostUnsub = () => {};
      const localeService = () => typeof getLocale === 'function' ? getLocale() : getLocale;
      const activeLocale = () => {
        const service = localeService();
        const snap = typeof service?.getSnapshot === 'function' ? service.getSnapshot() : service?.getLocale?.();
        return snap?.active;
      };
      let snapshot = { language: resolveUiLanguage(scope?.getSnapshot?.()?.value?.uiLanguage, activeLocale()) };
      currentLanguage = snapshot.language;
      const listeners = new Set();
      const refresh = () => {
        const next = resolveUiLanguage(scope?.getSnapshot?.()?.value?.uiLanguage, activeLocale());
        if (next === snapshot.language) return;
        snapshot = { language: next };
        currentLanguage = next;
        for (const listener of [...listeners]) listener();
      };
      scope?.subscribe?.(refresh);
      return {
        getSnapshot: () => {
          const next = resolveUiLanguage(scope?.getSnapshot?.()?.value?.uiLanguage, activeLocale());
          if (next !== snapshot.language) { snapshot = { language: next }; currentLanguage = next; }
          return snapshot;
        },
        subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
        refresh,
        language: () => resolveUiLanguage(scope?.getSnapshot?.()?.value?.uiLanguage, activeLocale()),
        attachLocale: service => {
          hostUnsub();
          hostUnsub = typeof service?.subscribe === 'function' ? service.subscribe(refresh) : () => {};
          refresh();
          return () => { hostUnsub(); hostUnsub = () => {}; };
        },
      };
    }
    function useUi(ui) {
      const snapshot = React.useSyncExternalStore(ui.subscribe, ui.getSnapshot);
      currentLanguage = snapshot.language;
      return snapshot.language;
    }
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
      image: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="m4 18 5-5 4 4 3-2.5 4 3.5"/>',
      wallet: '<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10h18M16 14.5h2.5"/>',
    };
    const styles = `
.cf{--bg:#f5f5f6;--card:#fff;--ink:#1f2025;--muted:#6f727b;--faint:#a3a6ae;--line:#ececef;--accent:#3a64e4;--accent-soft:#e9effc;--tile:#f3f4f6;--tile-ink:#5b6270;--foot:#f7f7f9;--strong:#1b1c21}
.cf [data-kind=done],.cf [data-kind=video]{--c1:#3b82f6}
.cf [data-kind=active]{--c1:#e39a3b}
.cf [data-kind=broken]{--c1:#e2558a}
.cf [data-kind=idle]{--c1:#aeb6c5}
.cf [data-kind=clean],.cf [data-kind=image]{--c1:#1aa574}
.cf [data-kind=spend]{--c1:#14a3a3}
.cf [data-kind=calls],.cf [data-kind=usage]{--c1:#8b5cf6}
.cf, .cf *{box-sizing:border-box}
.cf{min-height:100%;padding:28px 30px 24px;background:var(--bg);color:var(--ink);font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",sans-serif;-webkit-font-smoothing:antialiased}
.cf header,.cf-layout{max-width:1800px;margin:0 auto}
.cf header{display:flex;align-items:center;gap:12px;margin-bottom:18px}
.cf-eyebrow{font-size:10px;letter-spacing:.16em;font-weight:600;color:var(--faint);margin-bottom:4px}
.cf h2{margin:0;font-size:34px;line-height:1.15;letter-spacing:-.03em;font-weight:600;color:var(--strong)}
.cf header p{margin:4px 0 0;font-size:13px;color:var(--muted)}
.cf header>div:first-child{min-width:0}
.cf-layout{display:grid;gap:22px}
.cf-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:22px}
.cf-stat{padding:22px 26px;min-height:168px;display:flex;flex-direction:column;align-items:flex-start}
.cf-stat .cf-stat-note{margin-top:auto;padding-top:12px}
.cf-stat-label{display:flex;align-items:center;gap:10px;font-size:13px;color:var(--muted)}
.cf-stat-icon{display:grid;place-items:center;flex:none;width:28px;height:28px;border-radius:9px;background:color-mix(in srgb,var(--c1) var(--stat-tint,13%),transparent);color:var(--c1)}
:where(.dark,[data-theme="dark"]) .cf-stat-icon{--stat-tint:24%}
.cf-stat-value{font-size:38px;line-height:1.15;letter-spacing:-.03em;font-weight:600;color:var(--strong);font-variant-numeric:tabular-nums;margin-top:10px}
.cf-meter{display:flex;gap:3px;width:100%;height:6px;margin-top:16px}
.cf-meter-seg{display:block;height:100%;border-radius:3px;flex-basis:0;min-width:6px;background:var(--c1)}
.cf-meter-seg[data-kind=track]{min-width:0;background:var(--line)}
.cf-stat-note{font-size:11px;color:var(--muted);margin-top:4px}
.cf-body{--panel-height:clamp(610px,calc(100vh - 340px),850px);display:grid;grid-template-columns:minmax(374px,29fr) minmax(0,71fr);gap:22px;align-items:stretch}
.cf-card{background:var(--card);border-radius:24px;box-shadow:0 1px 2px #141e3c0a,0 12px 34px #141e3c0d;min-width:0}
.cf fieldset{border:0;margin:0;padding:0;min-width:0}
.cf-config{--control-width:136px;display:flex;flex-direction:column;height:var(--panel-height);overflow:hidden}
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
.cf-tile{width:36px;height:38px;border-radius:10px;display:grid;place-items:center;background:var(--tile);color:var(--tile-ink);flex:none;box-shadow:inset 0 0 0 1px #141e3c0a}
.cf-row-copy{min-width:0}
.cf-row-copy b,.cf-row-copy label{display:block;font-size:13px;font-weight:550;line-height:1.4;color:var(--ink)}
.cf-row-copy label{cursor:pointer}
.cf-row-copy small{display:block;margin-top:4px;font-size:10px;line-height:1.4;color:var(--faint);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cf-pick{position:relative;display:inline-flex;align-items:center;width:var(--control-width);min-width:0;justify-self:end}
.cf-pick select{appearance:none;-webkit-appearance:none;width:100%;min-width:0;height:32px;margin:0;padding:0 30px 0 12px;border:1px solid var(--line);border-radius:9px;background-color:var(--card);box-shadow:0 1px 2px #141e3c14;color:var(--ink);font-family:inherit;font-size:12px;font-weight:400;line-height:30px;white-space:nowrap;text-overflow:ellipsis;cursor:pointer;transition:background .16s,border-color .16s,box-shadow .16s}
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
.cf-row .cf-template{grid-column:3;width:var(--control-width);height:32px;display:flex;align-items:center;justify-content:space-between;padding:0 12px;font-weight:400;background:var(--card);box-shadow:inset 0 0 0 1px var(--line),0 1px 2px #141e3c14;border-radius:9px}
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
.cf-monitor{display:grid;grid-template-rows:minmax(0,.9fr) minmax(0,1fr);gap:22px;height:var(--panel-height)}
.cf-trend{padding:22px 24px;display:flex;flex-direction:column}
.cf-trend h3,.cf-recent h3{margin:0;font-size:18px;font-weight:600;letter-spacing:-.01em}
.cf-empty{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:36px 20px;text-align:center}
.cf-empty-icon{width:52px;height:52px;border-radius:15px;display:grid;place-items:center;background:var(--bg);color:#a9b6d6;margin-bottom:8px}
.cf-empty strong{font-size:14px;font-weight:600;color:var(--ink)}
.cf-empty p{margin:0;max-width:360px;font-size:12px;line-height:1.7;color:var(--muted)}
.cf-monitor-bottom{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:16px;min-height:0}
.cf-recent{padding:18px 20px 20px;display:flex;flex-direction:column;min-height:0;overflow:hidden}
.cf-recent .cf-card-head{flex:none}
.cf-recent .cf-empty{padding:18px 8px 4px}
.cf-card-head{display:flex;align-items:center;flex-wrap:wrap;gap:8px 12px;margin-bottom:10px}
.cf-duration-note{margin-left:auto;font-size:11px;color:var(--muted);white-space:nowrap}
.cf-duration{display:flex;flex-direction:column;flex:1;min-height:0}
.cf-duration-chart{position:relative;flex:1;min-height:150px;margin:6px -2px -4px}
.cf-duration-svg{display:block;width:100%;height:100%;min-height:150px;overflow:visible}
.cf-duration-hit{position:absolute;top:0;bottom:0;z-index:2;margin:0;padding:0;border:0;border-radius:0;background:transparent;outline:none;cursor:crosshair;-webkit-tap-highlight-color:transparent}
.cf button.cf-duration-hit{height:auto;background:transparent;box-shadow:none;transition:none;white-space:normal}
.cf button.cf-duration-hit:hover:not(:disabled){background:transparent}
.cf button.cf-duration-hit:active:not(:disabled){transform:none}
.cf-duration-dot{position:absolute;z-index:1;display:block;width:10px;height:10px;border-radius:50%;background:#3b82f6;border:2px solid #fff;box-shadow:0 0 0 1px #3b82f640;transform:translate(-50%,-50%);pointer-events:none;transition:left .15s,top .15s}
.cf-duration-tip{position:absolute;z-index:3;display:block;left:clamp(141px,var(--tip-left),calc(100% - 141px));top:var(--tip-top);max-width:280px;overflow:hidden;text-overflow:ellipsis;padding:5px 11px;border-radius:999px;background:#fffffff2;box-shadow:0 6px 20px #274b8a26,0 1px 3px #274b8a14;color:#1f3b66;font-size:12px;font-weight:600;line-height:1;white-space:nowrap;pointer-events:none;opacity:0;transform:translate(-50%,calc(-100% - 14px));transition:opacity .15s,transform .15s}
.cf-duration-hit[data-peak=true]+.cf-duration-tip{opacity:1}
.cf-duration-chart:hover .cf-duration-hit[data-peak=true]:not(:hover)+.cf-duration-tip,.cf-duration-chart:focus-within .cf-duration-hit[data-peak=true]:not(:focus-visible)+.cf-duration-tip{opacity:0}
.cf-duration-hit:hover+.cf-duration-tip,.cf-duration-hit:focus-visible+.cf-duration-tip{opacity:1;transform:translate(-50%,calc(-100% - 18px))}
.cf-duration-hit:focus-visible{box-shadow:inset 0 0 0 1px #527ceb40}
.dark .cf-duration-tip{border-color:#ffffff24;background:#f3f6ffff;color:#29466e;box-shadow:0 6px 22px #0005}
.cf-feed-state{margin-left:auto;font-size:11px;color:var(--muted);font-variant-numeric:tabular-nums}
.cf-refresh{display:inline-grid;place-items:center;width:30px;height:30px;padding:0!important;color:var(--muted)}
.cf-jobs{list-style:none;margin:0;padding:0 2px 2px 0;display:flex;flex-direction:column;flex:1 1 auto;min-height:0;overflow-y:auto;scrollbar-width:thin;scrollbar-color:#cfd6e4 transparent;overscroll-behavior:contain}
.cf-job{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:12px;align-items:center;padding:10px 0;border-top:1px solid var(--line)}
.cf-job:first-child{border-top:0;padding-top:4px}
.cf-dot{width:8px;height:8px;border-radius:50%;background:#2f9e5b}
.cf-dot[data-state=active]{background:#e0912e}
.cf-dot[data-state=broken]{background:#e0505f}
.cf-dot[data-state=idle]{background:#b3b8c6}
.cf-job-main{min-width:0}
.cf-job-title{font-size:13px;font-weight:600;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cf-job-meta{font-size:11px;color:var(--muted);margin-top:2px}
.cf-job-error{font-size:11px;color:#c2410c;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px}
.cf-job-status{font-size:11px;color:var(--muted);white-space:nowrap}
.cf-job-status[data-state=done]{color:#2f8f57}
.cf-preset{--grain:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .6 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");position:relative;isolation:isolate;display:flex;flex-direction:column;min-height:0;overflow:hidden;padding:18px 20px 20px;background:linear-gradient(196deg,#d9966b 0%,#e6c3ad 15%,#cfd6dd 38%,#93b0d8 62%,#4a79b9 100%);color:#fff}
.cf-preset:before{content:'';position:absolute;inset:0;z-index:0;background:var(--grain);mix-blend-mode:soft-light;opacity:.9;pointer-events:none}
.cf-preset>*{position:relative;z-index:1}
.cf-preset-label{align-self:flex-start;padding:6px 12px;border-radius:999px;font-size:11px;letter-spacing:.06em;font-weight:600;color:#454b5c;background:#ffffff6b;box-shadow:inset 0 0 0 1px #ffffffa8;backdrop-filter:blur(8px)}
.cf-preset-title{margin-top:auto;padding-top:18px;font-size:30px;line-height:1.12;letter-spacing:-.025em;font-weight:500;text-shadow:0 1px 3px #1e326059}
.cf-preset-meta{margin-top:6px;font-size:12px;color:#ffffffe6;text-shadow:0 1px 2px #1e32604d}
.cf-preset-rows{display:grid;grid-template-columns:1fr 1fr;gap:8px 10px;margin-top:0;padding-top:16px}
.cf-preset-row{display:flex;justify-content:space-between;gap:8px;padding:7px 10px;border-radius:9px;background:#ffffff59;box-shadow:inset 0 0 0 1px #ffffff8c;backdrop-filter:blur(10px);font-size:12px}
.cf-preset-row span{color:#3f4759c4}
.cf-preset-row strong{font-weight:600;color:#2b3140}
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
.cf .cf-model-open{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--line);border-radius:9px;background:var(--card);color:var(--ink);font:inherit;font-size:12px;padding:6px 12px;cursor:pointer;white-space:nowrap}
.cf .cf-model-open:hover{background:var(--bg);border-color:var(--line)}
.cf-model-modal{width:min(560px,100%)}
.cf-model-body{padding:16px 18px;display:flex;flex-direction:column;gap:12px;overflow:auto}
.cf-model-section{display:flex;flex-direction:column;gap:12px;padding:14px 16px;border:1px solid var(--line);border-radius:12px;background:var(--card)}
.cf-model-section + .cf-model-section{margin-top:2px}
.cf-model-section h4{margin:0;font-size:12.5px;font-weight:650}
.cf-model-note{margin:-6px 0 0;font-size:10.5px;color:var(--muted);line-height:1.5}
.cf-field{display:flex;flex-direction:column;gap:5px}
.cf-field label{font-size:12px;font-weight:600}
.cf-field small{font-size:10.5px;color:var(--muted);line-height:1.5}
.cf-model-advanced{display:flex;flex-direction:column;gap:12px}
.cf-model-advanced summary{cursor:pointer;font-size:12px;font-weight:600;color:var(--muted)}
.cf-model-advanced[open] summary{margin-bottom:10px}
.cf-model-foot{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
.cf-model-hint{font-size:10.5px;color:var(--muted)}
.cf-model-actions{display:flex;gap:8px;flex:none}
.cf .cf-secondary{border:1px solid var(--line);background:transparent;color:var(--ink);border-radius:9px;padding:7px 14px;font:inherit;font-size:12.5px;cursor:pointer}
.cf .cf-secondary:hover{background:var(--bg)}
.cf-job{cursor:pointer}
.cf-job:hover{background:#356cf40a;border-radius:10px}
.cf-job:focus-visible{outline:2px solid var(--accent);outline-offset:2px;border-radius:10px}
.cf-job-modal{width:min(720px,100%)}
.cf-job-modal-body{padding:14px 18px 18px;overflow:auto;display:flex;flex-direction:column;gap:16px}
.cf-job-modal-body h4{margin:0 0 8px;font-size:12.5px;font-weight:650}
.cf-asset-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:10px}
.cf-asset{border:1px solid var(--line);border-radius:10px;overflow:hidden;background:var(--card)}
.cf-asset img{display:block;width:100%;aspect-ratio:1;object-fit:cover;background:#0b102066}
.cf-asset span{display:block;padding:6px 8px;font-size:10.5px;color:var(--muted);line-height:1.5}
.cf-asset-missing{display:grid;place-items:center;min-height:64px;font-size:11px;color:var(--muted)}
.cf-kv{display:grid;grid-template-columns:auto 1fr;gap:3px 14px;margin:0;font-size:12px}
.cf-kv dt{color:var(--muted)}
.cf-kv dd{margin:0}
.cf-kv-note{margin:6px 0 0;font-size:11px;color:var(--muted)}
.cf-issues{margin:6px 0 0;padding-left:18px;font-size:11.5px;color:#b97a2a}
.cf-empty-inline{margin:0;font-size:11.5px;color:var(--muted)}
.cf-job-modal-body h4.cf-subhead{margin:14px 0 8px}
.cf-prompt{border:1px solid var(--line);border-radius:10px;background:var(--card);overflow:hidden}
.cf-prompt-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px 10px;border-bottom:1px solid var(--line);font-size:11px;color:var(--muted)}
.cf-prompt-head b{font-size:11.5px;color:var(--ink);font-weight:650}
.cf-prompt-text{margin:0;padding:10px;height:132px;overflow:auto;white-space:pre-wrap;word-break:break-word;font:11.5px/1.6 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:var(--ink);overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#cfd6e4 transparent}
.cf-prompt-text:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
.cf-output{display:flex;align-items:center;gap:12px;padding:10px;border:1px solid var(--line);border-radius:10px;background:var(--card)}
.cf-output-icon{display:grid;place-items:center;width:40px;height:40px;flex:none;border-radius:10px;background:var(--accent-soft);color:var(--accent)}
.cf-output-copy{min-width:0;display:flex;flex-direction:column;gap:2px}
.cf-output-copy b{font-size:12.5px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cf-output-copy small{font-size:10.5px;color:var(--muted)}
.cf-output-poster{width:46px;height:82px;flex:none;object-fit:cover;border-radius:8px;background:#0b102066;border:1px solid var(--line)}
@media(max-width:1050px){.cf{padding:22px 20px}.cf-body{grid-template-columns:1fr}.cf-config{height:auto;max-height:780px}.cf-monitor{height:720px}}
@media(max-width:560px){.cf{padding:18px 12px}.cf h2{font-size:24px}.cf-stats{gap:10px}.cf-stat{padding:14px 12px;min-height:126px}.cf-stat-label{font-size:10px;gap:6px}.cf-stat-icon{width:24px;height:24px;border-radius:8px}.cf-stat-value{font-size:30px}.cf-stat-note{font-size:10px}.cf-monitor-bottom{grid-template-columns:1fr;gap:12px}.cf-monitor{grid-template-rows:minmax(0,.7fr) minmax(0,1.3fr);height:820px}.cf-config{--control-width:120px}.cf-config-head{padding:20px 16px 12px;gap:8px}.cf-config-list{padding:0 16px 8px}.cf-row{gap:10px;grid-template-columns:32px minmax(0,1fr) var(--control-width)}.cf-tile{width:32px;height:34px}.cf-card{border-radius:20px}.cf-config-foot{margin:8px 10px 10px}.cf-preset-title{font-size:24px}}
@media(prefers-color-scheme:dark){.cf{--bg:#171a22;--card:#202530;--ink:#e7eaf3;--muted:#9da7bb;--faint:#6f7a90;--line:#323949;--accent:#7582f4;--accent-soft:#2a3252;--tile:#2a2f3a;--tile-ink:#a9b1c2;--foot:#1b1f28;--strong:#f2f3f7;background:var(--bg)}.cf-switch{background:#454d5e}.cf button.cf-primary{color:#fff}.cf-preset{background:linear-gradient(196deg,#8a5535 0%,#6d5a55 15%,#3c434f 40%,#27406a 68%,#16305a 100%);color:#f1e9e2}.cf-preset-label{color:#c9bfd1}.cf-preset-meta,.cf-preset-row span{color:#c3c8da}.cf-preset-row strong{color:#f2f3f7}.cf-preset-row{background:#ffffff14}}
:where(.dark,[data-theme="dark"]) .cf{--bg:#171a22;--card:#202530;--ink:#e7eaf3;--muted:#9da7bb;--faint:#6f7a90;--line:#323949;--accent:#7582f4;--accent-soft:#2a3252;--tile:#2a2f3a;--tile-ink:#a9b1c2;--foot:#1b1f28;--strong:#f2f3f7;background:var(--bg)}
:where(.dark,[data-theme="dark"]) .cf-switch{background:#454d5e}
:where(.dark,[data-theme="dark"]) .cf-preset{background:linear-gradient(196deg,#8a5535 0%,#6d5a55 15%,#3c434f 40%,#27406a 68%,#16305a 100%);color:#f1e9e2}
:where(.dark,[data-theme="dark"]) .cf-preset-label{color:#c9bfd1}
:where(.dark,[data-theme="dark"]) .cf-preset-meta,:where(.dark,[data-theme="dark"]) .cf-preset-row span{color:#c3c8da}
:where(.dark,[data-theme="dark"]) .cf-preset-row strong{color:#f2f3f7}
:where(.dark,[data-theme="dark"]) .cf-preset-row{background:#ffffff14}
`;
    function Icon({ name, size = 16, className }) {
      return h('svg', { className, width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }, h('use', { href: '#cf-icon-' + name }));
    }
    const JOB_STATUS = { running: ['进行中', 'Running'], awaiting_approval: ['待确认', 'Awaiting approval'], prepared: ['待继续', 'Ready to resume'], awaiting_video_config: ['待配置', 'Needs video config'], done: ['已完成', 'Done'], failed: ['失败', 'Failed'], cancelled: ['已取消', 'Cancelled'], interrupted: ['已中断', 'Interrupted'], needs_review: ['待查看', 'Needs review'], blocked: ['受阻', 'Blocked'], finished: ['已完成', 'Done'], finished_with_issues: ['已完成', 'Done'] };
    const jobStatusText = status => { const entry = JOB_STATUS[status]; return entry ? uiText(entry[0], entry[1]) : status; };
    const ACTIVE_JOBS = new Set(['running', 'awaiting_approval', 'prepared', 'awaiting_video_config', 'needs_review']);
    const BROKEN_JOBS = new Set(['failed', 'cancelled', 'interrupted', 'blocked']);
    const jobTone = job => job.delivered ? 'done' : ACTIVE_JOBS.has(job.status) ? 'active' : BROKEN_JOBS.has(job.status) ? 'broken' : 'idle';
    const pad = n => String(n).padStart(2, '0');
    const clock = ts => { const d = new Date(ts); return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
    const durationText = seconds => seconds < 60 ? uiText(`${seconds} 秒`, `${seconds}s`) : seconds < 3600 ? uiText(`${Math.floor(seconds / 60)} 分 ${pad(seconds % 60)} 秒`, `${Math.floor(seconds / 60)}m ${pad(seconds % 60)}s`) : uiText(`${Math.floor(seconds / 3600)} 时 ${pad(Math.floor(seconds % 3600 / 60))} 分`, `${Math.floor(seconds / 3600)}h ${pad(Math.floor(seconds % 3600 / 60))}m`);
    const TREND_DAYS = 14;
    const DURATION_JOBS = 12;
    function jobStats(jobs, now) {
      const out = { total: jobs.length, delivered: 0, clean: 0, issues: 0, active: 0, modelCalls: 0, imageSubmissions: 0, videoSubmissions: 0 };
      const first = new Date(now); first.setHours(0, 0, 0, 0); first.setDate(first.getDate() - (TREND_DAYS - 1));
      out.days = Array.from({ length: TREND_DAYS }, (_, i) => { const day = new Date(first); day.setDate(day.getDate() + i); return { key: day.getTime(), done: 0, active: 0, broken: 0, idle: 0, issues: 0 }; });
      for (const job of jobs) {
        if (job.delivered) { out.delivered++; if (job.qualityStage === 'finished_with_issues') out.issues++; else out.clean++; }
        else if (ACTIVE_JOBS.has(job.status)) out.active++;
        out.modelCalls += job.usage?.modelCalls || 0; out.imageSubmissions += job.usage?.imageSubmissions || 0; out.videoSubmissions += job.usage?.videoSubmissions || 0;
        if (!job.createdAt) continue;
        const index = Math.round((new Date(job.createdAt).setHours(0, 0, 0, 0) - first.getTime()) / 86400000);
        if (index >= 0 && index < TREND_DAYS) {
          out.days[index][jobTone(job)]++;
          if (job.delivered && job.qualityStage === 'finished_with_issues') out.days[index].issues++;
        }
      }
      out.recent = out.days.reduce((sum, day) => sum + day.done + day.active + day.broken + day.idle, 0);
      return out;
    }
    function DurationChart({ jobs }) {
      const shown = jobs.filter(job => Number.isFinite(job.elapsedSec) && job.elapsedSec >= 0).slice(0, DURATION_JOBS).reverse();
      const [hovered, setHovered] = React.useState(null);
      if (!shown.length) return h('div', { className: 'cf-empty' }, h('strong', null, uiText('暂无耗时数据', 'No duration data yet')), h('p', null, uiText('任务产生时间记录后，会在这里显示每个任务从创建到最近更新的耗时。', 'Once jobs record timings, each job’s duration from creation to latest update will appear here.')));
      const width = 720, baseline = 136, range = 88, step = width / shown.length;
      const max = Math.max(1, ...shown.map(job => job.elapsedSec));
      const points = shown.map((job, index) => ({
        job, index, x: step * (index + .5), y: baseline - Math.max(4, job.elapsedSec / max * range),
      }));
      const line = points.map((point, index) => `${index ? `V${point.y}` : `M0 ${point.y}`}H${index === points.length - 1 ? width : point.x + step / 2}`).join('');
      const peak = shown.reduce((best, job, index) => job.elapsedSec > shown[best].elapsedSec ? index : best, 0);
      const emphasized = Number.isInteger(hovered) && hovered >= 0 && hovered < points.length ? hovered : peak;
      const active = points[emphasized];
      const tipText = point => hovered == null && point.index === peak
        ? durationText(point.job.elapsedSec)
        : `${point.job.title} · ${durationText(point.job.elapsedSec)}`;
      return h('div', { className: 'cf-duration' },
        h('div', { className: 'cf-chart cf-duration-chart', role: 'group', 'aria-label': uiText('最近任务耗时，悬停或聚焦查看具体时间', 'Recent job durations; hover or focus to see exact times') },
          h('svg', { className: 'cf-duration-svg', viewBox: `0 0 ${width} 150`, preserveAspectRatio: 'none', 'aria-hidden': true },
            h('defs', null,
              h('pattern', { id: 'cf-duration-stripes', width: '7', height: '7', patternUnits: 'userSpaceOnUse' }, h('path', { d: 'M1 0V7', stroke: '#5b8cf0', strokeOpacity: '.26', strokeWidth: '2.4' }))),
            h('path', { className: 'cf-duration-area', d: `${line}V${baseline}H0Z`, fill: 'url(#cf-duration-stripes)' }),
            h('path', { className: 'cf-duration-line', d: line, fill: 'none', stroke: '#3b82f6', strokeWidth: '3', strokeLinejoin: 'miter', vectorEffect: 'non-scaling-stroke' }),
            h('path', { d: `M0 ${baseline}H${width}`, fill: 'none', stroke: 'var(--line)', strokeWidth: '1', vectorEffect: 'non-scaling-stroke' })),
          h('span', { className: 'cf-duration-dot', 'data-index': emphasized, style: { left: `${(emphasized + .5) * 100 / shown.length}%`, top: `${active.y / 150 * 100}%` }, 'aria-hidden': true }),
          points.flatMap(point => [
            h('button', {
              key: `hit-${point.job.jobId}`, type: 'button', className: 'cf-duration-hit', 'data-peak': point.index === peak, title: `${point.job.title} · ${jobStatusText(point.job.status)}`,
              style: { left: `${point.index * 100 / shown.length}%`, width: `${100 / shown.length}%` },
              tabIndex: 0, 'aria-label': uiText(`${point.job.title}，耗时 ${durationText(point.job.elapsedSec)}`, `${point.job.title}, duration ${durationText(point.job.elapsedSec)}`),
              onMouseEnter: () => setHovered(point.index), onMouseLeave: () => setHovered(null),
              onFocus: () => setHovered(point.index), onBlur: () => setHovered(null),
            }),
            h('span', {
              key: `tip-${point.job.jobId}`, className: 'cf-duration-tip', 'aria-hidden': true,
              style: { '--tip-left': `${(point.index + .5) * 100 / shown.length}%`, '--tip-top': `${point.y / 150 * 100}%` },
            }, tipText(point)),
          ])));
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
          .catch(() => { if (!cancelled) setError(uiText('暂时无法读取模板库，请确认模板服务已启动，或检查插件里的模板服务地址配置。', 'Could not load the template library. Check that the template service is running and that the plugin’s template service URL is configured.')); });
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
      return h('div', { className: 'cf-modal-root', role: 'dialog', 'aria-label': uiText('选择爆款模板', 'Choose viral template'), 'aria-modal': 'true', ref: dialogRef, tabIndex: -1, onKeyDown: modalKeyDown, onClick: event => { if (event.target === event.currentTarget) onClose(); } },
        h('div', { className: 'cf-modal' },
          h('div', { className: 'cf-modal-head' }, h('div', null, h('h3', null, uiText('选择爆款模板', 'Choose viral template')), h('p', null, uiText('从模板库选择爆款效果；保存后在对话中提供商品图即可开始复刻。', 'Pick a viral effect from the library; save, then provide product images in chat to start the remake.'))),
            h('button', { type: 'button', className: 'cf-modal-x', 'aria-label': uiText('关闭', 'Close'), onClick: onClose }, '×')),
          templates ? h('label', { className: 'cf-modal-filter' }, uiText('搜索', 'Search'), h('input', { className: 'cf-control', type: 'search', value: query, placeholder: uiText('搜索模板名称或描述', 'Search template names or descriptions'), onChange: event => setQuery(event.target.value) })) : null,
          h('div', { className: 'cf-modal-grid' },
            error ? h('div', { className: 'cf-modal-empty' }, error)
            : templates === null ? h('div', { className: 'cf-modal-empty' }, uiText('正在加载模板库…', 'Loading template library…'))
            : shown.length === 0 ? h('div', { className: 'cf-modal-empty' }, uiText('没有匹配的模板。', 'No matching templates.'))
            : shown.map(t => h('button', { key: t.id, type: 'button', className: 'cf-tpl', onClick: () => onSelect(t) },
              t.posterUrl ? h('img', { className: 'cf-tpl-img', src: openmotionUrl + t.posterUrl, alt: t.title, loading: 'lazy' }) : h('div', { className: 'cf-tpl-img' }),
              h('span', { className: 'cf-tpl-name' }, t.title),
              h('span', { className: 'cf-tpl-meta' }, Math.round(t.duration || 0) + uiText(' 秒 · ', 's · ') + (t.category || uiText('爆款效果', 'Viral effect')))))),
          h('div', { className: 'cf-modal-foot' }, templates ? uiText(`共 ${templates.length} 个爆款模板（来自模板库）`, `${templates.length} viral templates (from template library)`) : '')));
    }
    // 模型配置（图片精修 + 生成视频）：连接字段写入插件设置（scope），密钥仍只从密钥文件/环境变量读取。
    function ModelModal({ value, change, onClose, saving }) {
      const dialogRef = React.useRef(null);
      React.useEffect(() => { const dialog = dialogRef.current; if (!dialog) return; const trigger = dialog.ownerDocument.activeElement; dialog.focus(); return () => { if (trigger?.isConnected) trigger.focus(); }; }, []);
      function modalKeyDown(event) {
        if (event.key === 'Escape') { event.stopPropagation(); onClose(); }
        if (event.key !== 'Tab') return;
        const dialog = event.currentTarget;
        const controls = [...dialog.querySelectorAll('button:not(:disabled),input:not(:disabled),textarea:not(:disabled)')];
        const first = controls[0], last = controls[controls.length - 1];
        const active = dialog.ownerDocument.activeElement;
        if (event.shiftKey && (active === first || active === dialog)) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && active === last) { event.preventDefault(); first.focus(); }
      }
      const urlOk = text => { const base = String(text || '').trim(); return !base || /^https:\/\/[^\s]+$/i.test(base) || /^http:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:\/|$)/i.test(base); };
      const imageUrlOk = urlOk(value.imageBaseUrl), videoUrlOk = urlOk(value.videoBaseUrl);
      const field = (key, label, help, placeholder, multiline) => h('div', { className: 'cf-field', key },
        h('label', { htmlFor: 'cf-model-' + key }, label),
        h(multiline ? 'textarea' : 'input', { id: 'cf-model-' + key, className: 'cf-control', ...(multiline ? { rows: 3 } : { type: 'text' }), value: value[key] ?? '', placeholder, onChange: event => change(key, event.target.value) }),
        help ? h('small', null, help) : null);
      // 计价字段写进设置时保持数字类型，便于面板与运行环境按同一份数据统计。
      const priceField = (key, label, placeholder, help) => h('div', { className: 'cf-field', key },
        h('label', { htmlFor: 'cf-model-' + key }, label),
        h('input', { id: 'cf-model-' + key, className: 'cf-control', type: 'number', min: 0, step: '0.001', inputMode: 'decimal', value: value[key] ?? 0, placeholder, onChange: event => { const next = Number(event.target.value); change(key, Number.isFinite(next) && next > 0 ? next : 0); } }),
        help ? h('small', null, help) : null);
      const currencyField = h('div', { className: 'cf-field', key: 'priceCurrency' },
        h('label', { htmlFor: 'cf-model-priceCurrency' }, uiText('货币单位', 'Currency')),
        h('select', { id: 'cf-model-priceCurrency', className: 'cf-control', value: value.priceCurrency || 'USD', onChange: event => change('priceCurrency', event.target.value) },
          h('option', { value: 'USD' }, uiText('美元 USD（$）', 'US dollar USD ($)')), h('option', { value: 'CNY' }, uiText('人民币 CNY（¥）', 'Chinese yuan CNY (¥)'))),
        h('small', null, uiText('只影响「本月消费」的显示单位', 'Only changes the display currency of “This month’s spend”')));
      const section = (id, title, note, rows) => h('section', { className: 'cf-model-section', key: id, 'aria-label': title },
        h('h4', null, title), note ? h('p', { className: 'cf-model-note' }, note) : null, ...rows);
      return h('div', { className: 'cf-modal-root', role: 'dialog', 'aria-label': uiText('模型配置', 'Model configuration'), 'aria-modal': 'true', ref: dialogRef, tabIndex: -1, onKeyDown: modalKeyDown, onClick: event => { if (event.target === event.currentTarget) onClose(); } },
        h('div', { className: 'cf-modal cf-model-modal' },
          h('div', { className: 'cf-modal-head' }, h('div', null, h('h3', null, uiText('模型', 'Models')), h('p', null, uiText('图片精修与生成视频各自使用的模型与接口，保存后立即生效。密钥不写入插件设置，仍从密钥文件或环境变量读取。', 'Models and endpoints used for image refinement and video generation; changes take effect after saving. API keys are not stored in plugin settings and still come from the key file or environment variables.'))),
            h('button', { type: 'button', className: 'cf-modal-x', 'aria-label': uiText('关闭', 'Close'), onClick: onClose }, '×')),
          h('div', { className: 'cf-model-body' },
            section('image', uiText('图片精修', 'Image refinement'), uiText('参考图/商品图的生成、精修与审核（不含生视频）。', 'Generation, refinement and review of reference/product images (no video generation).'), [
              field('imageModel', uiText('模型名称', 'Model name'), uiText('留空时回退到环境变量 CLIPFORGE_IMAGE_MODEL', 'Leave blank to fall back to CLIPFORGE_IMAGE_MODEL'), uiText('例如 qwen-image-edit', 'e.g. qwen-image-edit')),
              field('imageProvider', uiText('服务商', 'Provider'), uiText('生图、精修与参考图审核走同一家服务商', 'Image generation, refinement and reference review use the same provider'), uiText('例如 alibaba', 'e.g. alibaba')),
              field('imageBaseUrl', uiText('接口地址', 'Base URL'), uiText('HTTPS；本机调试可用 http://localhost', 'HTTPS; http://localhost is allowed for local debugging'), uiText('例如 https://dashscope.aliyuncs.com/api/v1', 'e.g. https://dashscope.aliyuncs.com/api/v1')),
              !imageUrlOk && h('p', { className: 'cf-note cf-warning', role: 'status' }, uiText('图片精修的接口地址必须使用 HTTPS（本机调试可用 localhost）。', 'The image refinement base URL must use HTTPS (localhost is allowed for local debugging).')),
              field('imageApiKeyEnv', uiText('密钥环境变量名', 'API key env variable'), uiText('密钥放在密钥文件里；这里填写读取它的环境变量名', 'Store the key in the key file; enter the environment variable that reads it here'), uiText('默认 CLIPFORGE_IMAGE_API_KEY', 'Default CLIPFORGE_IMAGE_API_KEY')),
              h('details', { className: 'cf-model-advanced' }, h('summary', null, uiText('高级选项', 'Advanced options')),
                field('imageEndpoint', uiText('接口路径', 'Endpoint path'), uiText('默认 /services/aigc/multimodal-generation/generation', 'Default /services/aigc/multimodal-generation/generation'), '/services/aigc/multimodal-generation/generation'),
                field('imageOptionsJson', uiText('提交参数 JSON', 'Request options JSON'), uiText('例如 {"watermark": false}；尺寸由精修流程决定', 'e.g. {"watermark": false}; size is decided by the refinement flow'), '{}', true),
                field('imageEnvFile', uiText('密钥文件路径', 'Key file path'), uiText('留空使用默认密钥文件（.env 或 ~/.dsh/.env）', 'Leave blank to use the default key file (.env or ~/.dsh/.env)'), uiText('例如 /path/to/.env', 'e.g. /path/to/.env')),
            )]),
            section('video', uiText('生成视频', 'Video generation'), uiText('提交视频任务使用的模型与接口。', 'Model and endpoint used to submit video jobs.'), [
              field('videoModel', uiText('模型名称', 'Model name'), uiText('留空时回退到环境变量 CLIPFORGE_VIDEO_MODEL', 'Leave blank to fall back to CLIPFORGE_VIDEO_MODEL'), uiText('例如 wan3.0-video-prime', 'e.g. wan3.0-video-prime')),
              field('videoProvider', uiText('服务商', 'Provider'), uiText('提交与轮询走同一家服务商', 'Submission and polling use the same provider'), uiText('例如 alibaba', 'e.g. alibaba')),
              field('videoBaseUrl', uiText('接口地址', 'Base URL'), uiText('HTTPS；本机调试可用 http://localhost', 'HTTPS; http://localhost is allowed for local debugging'), uiText('例如 https://dashscope.aliyuncs.com/api/v1', 'e.g. https://dashscope.aliyuncs.com/api/v1')),
              !videoUrlOk && h('p', { className: 'cf-note cf-warning', role: 'status' }, uiText('生成视频的接口地址必须使用 HTTPS（本机调试可用 localhost）。', 'The video generation base URL must use HTTPS (localhost is allowed for local debugging).')),
              field('videoApiKeyEnv', uiText('密钥环境变量名', 'API key env variable'), uiText('密钥放在密钥文件里；这里填写读取它的环境变量名', 'Store the key in the key file; enter the environment variable that reads it here'), uiText('默认 CLIPFORGE_VIDEO_API_KEY', 'Default CLIPFORGE_VIDEO_API_KEY')),
              h('details', { className: 'cf-model-advanced' }, h('summary', null, uiText('高级选项', 'Advanced options')),
                field('videoPollEndpoint', uiText('轮询端点', 'Polling endpoint'), uiText('默认 /tasks/{id}；{id} 为任务号占位符', 'Default /tasks/{id}; {id} is the job id placeholder'), '/tasks/{id}'),
                field('videoOptionsJson', uiText('提交参数 JSON', 'Request options JSON'), uiText('例如 {"audio": true}；分辨率在创作面板选择', 'e.g. {"audio": true}; choose resolution in the creation panel'), '{"audio": true}', true),
                field('videoEnvFile', uiText('密钥文件路径', 'Key file path'), uiText('留空使用默认密钥文件（.env 或 ~/.dsh/.env）', 'Leave blank to use the default key file (.env or ~/.dsh/.env)'), uiText('例如 /path/to/.env', 'e.g. /path/to/.env')),
            )]),
            section('pricing', uiText('计价', 'Pricing'), uiText('「本月消费」按这里的单价 × 本月用量估算；留 0 表示未配置，卡片会提示填写。', '“This month’s spend” is estimated from these unit prices × this month’s usage; 0 means not configured and the card will prompt you to fill it in.'), [
              currencyField,
              priceField('priceVideoPerSecond', uiText('视频单价（每秒）', 'Video price (per second)'), uiText('例如 0.28', 'e.g. 0.28'), uiText('生成视频按成片秒数计费', 'Video generation is billed per second of finished video')),
              priceField('priceImage', uiText('图片单价（每张）', 'Image price (each)'), uiText('例如 0.05', 'e.g. 0.05'), uiText('参考图生成、精修与商品图评估按张数计费', 'Reference generation, refinement and product image review are billed per image')),
              priceField('priceScript', uiText('脚本/审核单价（每次）', 'Script/review price (each)'), uiText('例如 0.002', 'e.g. 0.002'), uiText('脚本、规划与审核模型的调用按次数计费', 'Script, planning and review model calls are billed per call')),
            ])),
          h('div', { className: 'cf-modal-foot cf-model-foot' },
            h('span', { className: 'cf-model-hint' }, uiText('图片精修需开启面板里的「参考图精修」，「视频模型调用」需开启才会提交视频。', 'Image refinement requires “Reference image refinement” to be on in the panel; video submission requires “Video model calls” to be on.')),
            h('div', { className: 'cf-model-actions' },
              h('button', { type: 'button', className: 'cf-secondary', onClick: onClose }, uiText('取消', 'Cancel')),
              h('button', { id: 'cf-model-save', type: 'submit', className: 'cf-primary', disabled: !imageUrlOk || !videoUrlOk || saving, onClick: onClose }, saving ? uiText('保存中…', 'Saving…') : uiText('保存', 'Save'))))));
    }
    // 最近任务的输入/输出素材：只读，走与进度面板相同的详情路由（不含本地路径）。
    function JobMaterialsModal({ job, rpc, onClose }) {
      const [state, setState] = React.useState({ status: 'loading', value: null, message: '' });
      const dialogRef = React.useRef(null);
      React.useEffect(() => { const dialog = dialogRef.current; if (!dialog) return; const trigger = dialog.ownerDocument.activeElement; dialog.focus(); return () => { if (trigger?.isConnected) trigger.focus(); }; }, []);
      React.useEffect(() => {
        let cancelled = false;
        const controller = typeof AbortController === 'function' ? new AbortController() : undefined;
        rpc('clipforge-commerce/job', { jobId: job.jobId }, controller?.signal).then(value => { if (!cancelled) setState({ status: 'ready', value, message: '' }); }, error => { if (!cancelled) setState({ status: 'error', value: null, message: String(error?.message || error) }); });
        return () => { cancelled = true; controller?.abort(); };
      }, [job.jobId]);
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
      const d = state.value;
      const assets = (items) => h('div', { className: 'cf-asset-grid' }, items.map(item => h('div', { className: 'cf-asset', key: item.key },
        item.url ? h('img', { src: item.url, alt: item.alt || '', loading: 'lazy' }) : h('div', { className: 'cf-asset-missing' }, item.missing || uiText('无预览', 'No preview')),
        h('span', null, item.caption))));
      const imageAssets = d ? d.images.map(image => ({ key: image.id, url: image.url, alt: image.description || uiText(`参考图 ${image.id}`, `Reference image ${image.id}`),
        caption: `[Image ${image.id}]${image.referenceRole ? ' · ' + roleText(image.referenceRole) : ''}${image.qualityVerified === true ? uiText(' · 已审核', ' · Reviewed') : image.qualityVerified === false ? uiText(' · 未审核', ' · Not reviewed') : ''}` })) : [];
      const frameAssets = d?.replicate?.frames?.length ? d.replicate.frames.map((frame, index) => ({ key: 'f' + index, url: frame.url, alt: uiText(`参考帧 ${index + 1}`, `Reference frame ${index + 1}`), caption: frame.seconds != null ? uiText(`参考帧 · ${frame.seconds} 秒`, `Reference frame · ${frame.seconds}s`) : uiText(`参考帧 ${index + 1}`, `Reference frame ${index + 1}`) })) : [];
      const result = d ? (d.delivery.deliveredAt ? uiText('已交付', 'Delivered') : d.delivery.published ? uiText('已生成 · 等待发送到对话', 'Generated · Waiting to send to chat') : d.status === 'done' ? uiText('已生成 · 附件未发布', 'Generated · Attachment not published') : uiText('尚未交付', 'Not delivered')) : '';
      const prompt = d?.prompts?.final ? String(d.prompts.final) : d?.prompts?.native ? String(d.prompts.native) : '';
      const promptLabel = d?.prompts?.source === 'wan3-pe' ? uiText('wan3-pe 五段式', 'wan3-pe five-part') : uiText('原生提示词', 'Native prompt');
      return h('div', { className: 'cf-modal-root', role: 'dialog', 'aria-label': uiText('任务素材', 'Job materials'), 'aria-modal': 'true', ref: dialogRef, tabIndex: -1, onKeyDown: modalKeyDown, onClick: event => { if (event.target === event.currentTarget) onClose(); } },
        h('div', { className: 'cf-modal cf-job-modal' },
          h('div', { className: 'cf-modal-head' }, h('div', null, h('h3', null, job.title), h('p', null, [modeName(job.adMode), job.durationSec ? uiText(`${job.durationSec} 秒`, `${job.durationSec}s`) : '', clock(job.createdAt), jobStatusText(job.status)].filter(Boolean).join(' · '))),
            h('button', { type: 'button', className: 'cf-modal-x', 'aria-label': uiText('关闭', 'Close'), onClick: onClose }, '×')),
          state.status === 'loading' ? h('div', { className: 'cf-modal-empty' }, uiText('正在读取任务素材…', 'Loading job materials…'))
          : state.status === 'error' ? h('div', { className: 'cf-modal-empty', role: 'status' }, uiText(`无法读取任务素材：${state.message}`, `Could not load job materials: ${state.message}`))
          : h('div', { className: 'cf-job-modal-body' },
              h('section', { 'aria-label': uiText('输入', 'Input') }, h('h4', null, uiText('输入', 'Input')),
                d.product?.title ? h('dl', { className: 'cf-kv' }, h('dt', null, uiText('商品', 'Product')), h('dd', null, d.product.title), d.product.description ? [h('dt', { key: 'd' }, uiText('说明', 'Description')), h('dd', { key: 'v' }, d.product.description)] : null) : null,
                imageAssets.length ? assets(imageAssets) : null,
                frameAssets.length ? h('div', { key: 'frames' }, h('h4', { className: 'cf-subhead' }, uiText('参考片目检帧', 'Reference video inspection frames')), assets(frameAssets)) : null,
                !imageAssets.length && !frameAssets.length ? h('p', { className: 'cf-empty-inline' }, uiText('该任务没有参考图或参考视频。', 'This job has no reference images or reference video.')) : null,
                prompt ? h('div', { className: 'cf-prompt', key: 'prompt' },
                  h('div', { className: 'cf-prompt-head' }, h('b', null, uiText('提示词', 'Prompt')), h('span', null, uiText(`${promptLabel} · ${prompt.length} 字`, `${promptLabel} · ${prompt.length} chars`))),
                  h('pre', { className: 'cf-prompt-text', tabIndex: 0, 'aria-label': uiText('提示词全文，可在框内滚动', 'Full prompt; scroll inside the box') }, prompt))
                : h('p', { className: 'cf-empty-inline' }, uiText('该任务还没有提示词。', 'This job has no prompt yet.'))),
              h('section', { 'aria-label': uiText('输出', 'Output') }, h('h4', null, uiText('输出', 'Output')),
                d.delivery.artifact?.name ? h('div', { className: 'cf-output' },
                  d.delivery.poster ? h('img', { className: 'cf-output-poster', src: d.delivery.poster, alt: uiText('成片首帧', 'First frame of finished video'), loading: 'lazy' })
                    : h('span', { className: 'cf-output-icon', 'aria-hidden': true }, h(Icon, { name: 'film', size: 22 })),
                  h('div', { className: 'cf-output-copy' }, h('b', null, d.delivery.artifact.name),
                    h('small', null, [d.delivery.artifact.bytes != null ? bytes(d.delivery.artifact.bytes) : '', result, d.delivery.deliveredAt ? uiText('附件送达 ' + clock(when(d.delivery.deliveredAt)), 'Attachment delivered ' + clock(when(d.delivery.deliveredAt))) : ''].filter(Boolean).join(' · '))))
                : h('p', { className: 'cf-empty-inline' }, result || uiText('该任务还没有成片。', 'This job has no finished video yet.')),
                d.error ? h('p', { className: 'cf-note cf-warning', role: 'status' }, d.error) : null,
                h('p', { className: 'cf-kv-note' }, uiText('成片以对话附件交付：在对话里打开对应附件即可播放。本面板只读，不会改动任何文件。', 'The finished video is delivered as a chat attachment: open it in the conversation to play. This panel is read-only and does not modify any files.')))),
          h('div', { className: 'cf-modal-foot' }, uiText('素材与回执来自本机任务记录', 'Materials and receipts come from local job records'))));
    }
    function Panel({ scope, jobFeed, rpc, ui }) {
      useUi(ui);
      const state = React.useSyncExternalStore(callback => scope.subscribe(callback), () => scope.getSnapshot());
      const [draft, setDraft] = React.useState({});
      const [revision, setRevision] = React.useState();
      const [saving, setSaving] = React.useState(false);
      const [message, setMessage] = React.useState('');
      const [failed, setFailed] = React.useState(false);
      const [templateModal, setTemplateModal] = React.useState(false);
      const [modelModal, setModelModal] = React.useState(false);
      const [materialJob, setMaterialJob] = React.useState(null);
      // Same feed as the progress tab: one poll loop and one request lane for the whole plugin.
      const shared = React.useSyncExternalStore(jobFeed.subscribe, jobFeed.getSnapshot);
      const feed = { status: shared.status === 'idle' ? 'loading' : shared.status, jobs: shared.jobs, total: shared.total, truncated: shared.truncated, updatedAt: shared.updatedAt };
      const ready = state.status === 'ready';
      const value = { ...state.value, ...draft };
      if(value.referenceSetMode==='auto')value.referenceSetMode='on';
      const dirty = Object.keys(draft).length > 0;
      function change(key, next) {
        if (key === 'subtitles' && ['replicate', 'show'].includes(value.adMode)) return;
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
            setMessage(uiText('保存未成功或设置已在其他窗口更新。请重新载入设置后再保存。', 'Save did not succeed, or the settings changed in another window. Reload the settings and save again.')); setFailed(true);
          } else {
            setDraft({}); setRevision(undefined); setMessage(uiText('已保存。接下来在对话中发送商品链接或上传商品图，即可按这些设置生成。', 'Saved. Next, send a product link or upload product images in chat to generate with these settings.'));
          }
        } catch { setMessage(uiText('保存失败，请检查 Harness 连接后重试。', 'Save failed. Check the Harness connection and try again.')); setFailed(true); }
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
              h('summary', { className: 'cf-row', 'aria-label': uiText('编辑' + name, 'Edit ' + name) }, tile, copy,
                h('span', { className: 'cf-editor-preview', title: value[key] || uiText('点击展开编辑', 'Click to expand and edit') }, h('span', null, value[key] || uiText('默认', 'Default')), h(Icon, { name: 'edit', size: 14 }))), field)
          : h('div', { className: 'cf-row', key }, tile, copy, h('span', { className: 'cf-text-wrap' }, field, h(Icon, { name: 'edit', size: 14 })));
      };
      const group = (title, rows) => h('div', { key: title }, h('div', { className: 'cf-group-title' }, title), ...rows);
      const language = languageLabel(languages.find(item => item.locale === value.language) || { label: '—', labelEn: '—' });
      const gender = { female: uiText('女性主播', 'Female presenter'), male: uiText('男性主播', 'Male presenter'), auto: uiText('自动选择', 'Auto') }[value.presenterGender] || '—';
      const replicate = value.adMode === 'replicate';
      const show = value.adMode === 'show';
      const locked = replicate || show;
      const mode = modeEntry(value.adMode);
      const durationOptions = Array.from({ length: 115 }, (_, i) => [i + 6, uiText(`${i + 6} 秒`, `${i + 6}s`)]).filter(([v]) => v >= (value.adMode === 'commerce' ? 15 : 6) && v <= (replicate ? 120 : 30));
      const retries = [...new Set([0, 1, 2, 3, 4, 5, value.referenceReviewRetries ?? 2])].map(n => [n, uiText(`${n} 次`, n === 1 ? '1 time' : `${n} times`)]);
      const imageText = value.imageTranslationMode === 'off' ? uiText('保留原图', 'Keep original') : uiText('按配置翻译', 'Translate as configured');
      const stats = feed.status === 'ready' || feed.jobs.length ? jobStats(feed.jobs, feed.updatedAt || Date.now()) : null;
      const hasJobs = !!stats?.total;
      const pendingNote = feed.status === 'error' ? uiText('无法读取任务记录', 'Could not load job records') : feed.status === 'loading' ? uiText('正在读取任务记录…', 'Loading job records…') : uiText('暂无任务数据', 'No job data yet');
      const pendingValue = feed.status === 'loading' ? '…' : '—';
      const share = (part, whole) => whole ? part / whole : 0;
      const calls = stats ? stats.modelCalls + stats.imageSubmissions + stats.videoSubmissions : 0;
      // 本月消费：单价来自面板「模型 · 计价」，按本月任务的视频秒数、图片张数、脚本审核次数估算。
      const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
      const month = feed.jobs.filter(job => job.createdAt >= monthStart.getTime()).reduce((sum, job) => {
        sum.videoSeconds += job.usage?.videoSubmissions ? (job.durationSec || 0) : 0;
        sum.images += job.usage?.imageSubmissions || 0;
        sum.calls += job.usage?.modelCalls || 0;
        return sum;
      }, { videoSeconds: 0, images: 0, calls: 0 });
      const price = key => { const n = Number(value[key]); return Number.isFinite(n) && n > 0 ? n : 0; };
      const prices = { video: price('priceVideoPerSecond'), image: price('priceImage'), script: price('priceScript') };
      const priced = prices.video > 0 || prices.image > 0 || prices.script > 0;
      const spend = month.videoSeconds * prices.video + month.images * prices.image + month.calls * prices.script;
      const money = amount => (value.priceCurrency === 'CNY' ? '¥' : '$') + ' ' + amount.toFixed(2);
      const statCards = [
        ['film', 'done', uiText('成片产出', 'Videos delivered'), hasJobs ? String(stats.delivered) : pendingValue, hasJobs ? uiText(`${stats.total} 个任务 · 成片率 ${Math.round(stats.delivered / stats.total * 100)}%`, `${stats.total} jobs · ${Math.round(stats.delivered / stats.total * 100)}% delivery rate`) : pendingNote, hasJobs ? [['done', share(stats.delivered, stats.total)]] : null],
        ['spark', 'usage', uiText('生成用量', 'Generation usage'), hasJobs ? String(calls) : pendingValue, hasJobs ? uiText(`视频 ${stats.videoSubmissions} · 图片 ${stats.imageSubmissions} · 脚本审核 ${stats.modelCalls} 次`, `Video ${stats.videoSubmissions} · Images ${stats.imageSubmissions} · Script/review ${stats.modelCalls}`) : pendingNote, hasJobs && calls ? [['video', share(stats.videoSubmissions, calls)], ['image', share(stats.imageSubmissions, calls)], ['calls', share(stats.modelCalls, calls)]] : null],
        ['wallet', 'spend', uiText('本月消费', 'Monthly spend'), priced ? money(spend) : hasJobs ? uiText('未配置', 'Not configured') : pendingValue, !priced ? uiText('在「模型 · 计价」填写单价后统计', 'Fill in unit prices under “Models · Pricing” to calculate') : hasJobs ? uiText(`视频 ${month.videoSeconds} 秒 · 图片 ${month.images} 张 · 脚本审核 ${month.calls} 次`, `Video ${month.videoSeconds}s · ${month.images} images · ${month.calls} script/review calls`) : pendingNote, null],
      ];
      const meter = bar => bar && h('div', { className: 'cf-meter', 'aria-hidden': true },
        bar.filter(([, part]) => part > 0).map(([kind, part]) => h('span', { key: kind, className: 'cf-meter-seg', 'data-kind': kind, style: { flexGrow: Math.max(part, 0.06) } })),
        bar.length === 1 ? h('span', { className: 'cf-meter-seg', 'data-kind': 'track', style: { flexGrow: Math.max(1 - bar[0][1], 0.02) } }) : null);
      const feedEmpty = (content, emptyNode) => feed.status === 'loading' && !feed.jobs.length
        ? h('div', { className: 'cf-empty' }, h('strong', null, uiText('正在读取任务记录…', 'Loading job records…')))
        : feed.status === 'error' && !feed.jobs.length
          ? h('div', { className: 'cf-empty', role: 'status' }, h('span', { className: 'cf-empty-icon' }, h(Icon, { name: 'inbox', size: 24 })), h('strong', null, uiText('无法读取任务记录', 'Could not load job records')), h('p', null, uiText('面板通过 Harness 连接读取本机任务目录。', 'The panel reads the local job directory through the Harness connection.'), feed.message ? ` ${feed.message}` : '', uiText(' 在对话中发送商品链接或上传商品图创建任务，再在对话中查询进度与成片。', ' Send a product link or upload product images in chat to create a job, then check progress and videos in chat.')))
          : content || emptyNode;
      const feedState = feed.status === 'error' ? uiText('读取失败', 'Load failed') : feed.status === 'loading' && !feed.jobs.length ? uiText('读取中…', 'Loading…') : uiText(`${feed.total} 个任务${feed.truncated ? `（显示最近 ${feed.jobs.length} 个）` : ''} · 更新于 ${pad(new Date(feed.updatedAt).getHours())}:${pad(new Date(feed.updatedAt).getMinutes())}:${pad(new Date(feed.updatedAt).getSeconds())}`, `${feed.total} jobs${feed.truncated ? ` (showing latest ${feed.jobs.length})` : ''} · updated ${pad(new Date(feed.updatedAt).getHours())}:${pad(new Date(feed.updatedAt).getMinutes())}:${pad(new Date(feed.updatedAt).getSeconds())}`);
      return h('form', { onSubmit: save, className: 'cf' },
        h('style', null, styles), h(Sprite, null),
        templateModal && h(TemplateModal, { openmotionUrl: value.openmotionUrl || 'http://localhost:4173', onClose: () => setTemplateModal(false), onSelect: t => { change('replicateTemplateId', t.id); setTemplateModal(false); } }),
        modelModal && h(ModelModal, { value, change, onClose: () => setModelModal(false), saving }),
        materialJob && h(JobMaterialsModal, { job: materialJob, rpc, onClose: () => setMaterialJob(null) }),
        h('header', null, h('div', null, h('div', { className: 'cf-eyebrow' }, 'CLIPFORGE WORKSPACE'),
          h('h2', null, uiText('创作概览', 'Creation overview')), h('p', null, uiText('选择创作模式与成片偏好；图片精修与生成视频的模型都在「模型」里配置，密钥仍由运行环境管理。', 'Choose a creation mode and video preferences; image refinement and video models are configured in Models, while keys are still managed by the runtime environment.')))),
        !ready && h('p', { role: 'status', className: 'cf-banner' }, state.status === 'loading' ? uiText('正在加载设置…', 'Loading settings…') : uiText('暂时无法加载插件设置，请检查 Harness 连接。', 'Could not load plugin settings. Check the Harness connection.')),
        ready && !state.writable && h('p', { role: 'status', className: 'cf-banner' }, uiText('当前连接仅可查看设置，请在本机 Harness 中修改。', 'This connection is read-only. Change settings in the local Harness.')),
        h('fieldset', { disabled: !ready || !state.writable || saving },
          h('div', { className: 'cf-layout' },
            h('div', { className: 'cf-stats' }, statCards.map(([icon, tone, label, number, note, bar]) =>
              h('section', { key: label, className: 'cf-card cf-stat', 'aria-label': label },
                h('div', { className: 'cf-stat-label', title: label === uiText('本月消费', 'Monthly spend') ? uiText('按「模型 · 计价」里的单价 × 本月用量估算，最终以供应商账单为准', 'Estimated from the unit prices in Models · Pricing times this month’s usage; final billing follows the provider.') : undefined }, h('span', { className: 'cf-stat-icon', 'data-kind': tone }, h(Icon, { name: icon })), label),
                h('div', { className: 'cf-stat-value' }, number), meter(bar), h('div', { className: 'cf-stat-note' }, note)))),
            h('div', { className: 'cf-body' },
              h('section', { className: 'cf-card cf-config', 'aria-label': 'Config' },
                h('div', { className: 'cf-config-head' },
                  h('h3', null, 'Config'),
                  h('span', { className: 'cf-state', 'data-dirty': String(dirty) }, dirty ? uiText('未保存', 'Unsaved') : uiText('已同步', 'Synced')),
                  h('button', { type: 'button', className: 'cf-model-open', 'aria-label': uiText('模型', 'Models'), title: uiText('配置图片精修与生成视频模型', 'Configure image refinement and video generation models'), onClick: () => setModelModal(true) }, h(Icon, { name: 'image', size: 14 }), uiText('模型', 'Models')),
                  h('button', { type: 'button', className: 'cf-reset', 'aria-label': uiText('重新载入设置', 'Reload settings'), title: uiText('撤销未保存的修改', 'Discard unsaved changes'), disabled: !dirty, onClick: () => { setDraft({}); setRevision(undefined); setMessage(''); setFailed(false); } }, h(Icon, { name: 'retry', size: 15 })),
                  h('button', { type: 'submit', 'aria-label': uiText('保存设置', 'Save settings'), disabled: !dirty, className: 'cf-primary' }, saving ? uiText('保存中…', 'Saving…') : uiText('保存', 'Save'))),
                h('p', { role: 'status', 'aria-live': 'polite', className: 'cf-msg' + (failed ? ' cf-error' : '') }, message),
                h('div', { className: 'cf-config-list' },
                  group(uiText('界面', 'Interface'), [
                    picker('globe', 'uiLanguage', uiText('界面语言', 'Interface language'), uiText('插件面板、侧边栏、进度页与插件详情的显示语言；自动跟随 Harness', 'Language for this plugin’s panel, sidebar, progress tab and plugin page; Auto follows Harness'), uiLanguageOptions(), value.uiLanguage || 'auto'),
                  ]),
                  group(uiText('创作方向', 'Creative direction'), [
                    picker('mode', 'adMode', uiText('广告模式', 'Ad mode'), modeDescription(value.adMode), modeOptions(), value.adMode),
                    picker('language', 'language', uiText('广告语言', 'Ad language'), uiText('成片口播使用的语言', 'Language used for spoken dialogue in the video'), languages.map(item => [item.locale, languageLabel(item)]), value.language),
                    picker('user', 'presenterGender', uiText('主播性别', 'Presenter gender'), replicate ? uiText('复刻模式由人物参考图决定', 'Replicate mode follows the person reference image') : uiText('指定人物参考图时以参考图为准', 'A supplied person reference image takes precedence'), choiceOptions(choices.presenterGender), value.presenterGender, locked),
                    picker('user', 'presenterSheet', uiText('主播参考图', 'Presenter reference sheet'), replicate ? uiText('复刻模式使用用户原图', 'Replicate mode uses the user’s original image') : uiText('默认单张白底高清图；创作要求里明确写三视图/多视角时自动出三视图', 'Defaults to one high-resolution image on white; a turnaround is generated when the request explicitly asks for multiple views'), choiceOptions(choices.presenterSheet), value.presenterSheet === 'turnaround' ? 'turnaround' : 'single', locked),
                    picker('clock', 'durationSec', uiText('广告时长', 'Ad duration'), replicate ? uiText('复刻时长跟随参考片', 'Replicate duration follows the reference video') : value.adMode === 'fashion' ? uiText('6 – 30 秒', '6–30 seconds') : uiText('15 – 30 秒', '15–30 seconds'), durationOptions, value.durationSec, locked),
                    toggle('captions', 'subtitles', uiText('成片字幕', 'Video subtitles'), replicate ? uiText('复刻模式固定关闭', 'Always off in replicate mode') : value.adMode === 'fashion' ? uiText('时尚模式默认无对白；有口播时自动烧录', 'Fashion mode has no dialogue by default; dialogue is burned in when present') : uiText('开启后生成完成自动烧录口播字幕', 'Automatically burns in dialogue subtitles after generation'), locked ? false : value.subtitles, locked),
                  ].concat(replicate ? [
                    picker('flow', 'replicateMode', uiText('复刻工作流', 'Replicate workflow'), value.replicateMode === 'reference_video' ? uiText('原片直接作为运动参考输入', 'Use the original video as motion reference input') : uiText('目检参考片后手写演示流程', 'Inspect the reference video, then write the demo flow'), choiceOptions(choices.replicateMode), value.replicateMode),
                    h('div', { key: 'template', className: 'cf-row' },
                      h('span', { className: 'cf-tile', 'aria-hidden': true }, h(Icon, { name: 'film' })),
                      h('div', { className: 'cf-row-copy' }, h('b', null, uiText('爆款模板', 'Viral template')), h('small', null, value.replicateTemplateId ? uiText('已选择模板，可随时更换', 'Template selected; you can change it anytime') : uiText('从模板库选择，或在下方粘贴链接', 'Choose from the template library or paste a link below'))),
                      h('button', { type: 'button', className: 'cf-template', 'aria-label': uiText('选择爆款模板', 'Choose viral template'), onClick: () => setTemplateModal(true) }, value.replicateTemplateId ? uiText('更换模板', 'Change template') : uiText('选择模板', 'Choose template'), h(Icon, { name: 'chevron', size: 12 }))),
                    text('link', 'replicateReferenceVideo', uiText('参考视频链接', 'Reference video link'), uiText('与爆款模板二选一', 'Use either this or a viral template'), uiText('粘贴爆款视频链接', 'Paste a viral video link'), 2000, false),
                  ] : []).concat(show ? [
                    picker('clock', 'showClipSeconds', uiText('每条时长', 'Clip duration'), uiText('每条短视频进入成片的时长', 'Duration of each clip in the final video'), [[2, uiText('2 秒', '2s')], [3, uiText('3 秒', '3s')], [4, uiText('4 秒', '4s')], [5, uiText('5 秒', '5s')], [6, uiText('6 秒', '6s')], [8, uiText('8 秒', '8s')], [10, uiText('10 秒', '10s')]], value.showClipSeconds ?? 4),
                    picker('audio', 'showAudio', uiText('原声', 'Original audio'), uiText('保留每条短视频各自的原声', 'Keep each clip’s original audio'), choiceOptions(choices.showAudio), value.showAudio ?? 'keep'),
                    toggle('film', 'showIntro', uiText('页叠式片头', 'Page-stack intro'), uiText('用各条视频的画面叠成片头', 'Stack frames from each clip into an intro'), value.showIntro !== false),
                    picker('film', 'showStyle', uiText('编排风格', 'Arrangement style'), uiText('逐条转场，或画面缩成卡片的画中画', 'Transitions between clips, or picture-in-picture cards'), choiceOptions(choices.showStyle), value.showStyle ?? 'transitions'),
                    text('edit', 'showMattePython', uiText('抠图环境', 'Matting environment'), uiText('装有 rembg 的 Python 解释器路径；留空自动查找，找不到时不加贴纸动效', 'Path to a Python interpreter with rembg; leave blank to auto-detect. No sticker animation is added when unavailable'), uiText('例如 /path/to/venv/bin/python', 'e.g. /path/to/venv/bin/python'), 4096, false),
                  ] : [])),
                  replicate && h('p', { className: 'cf-note cf-warning', role: 'status' }, uiText('复刻模式：时长跟随参考片，字幕固定关闭；主播性别、音色、主播与场景、参考图精修、精修返修、图片翻译不参与。', 'Replicate mode: duration follows the reference video and subtitles are always off; presenter gender, voice, presenter and scene, reference refinement, refinement retries, and image translation are not used.')),
                  show && h('p', { className: 'cf-note cf-warning', role: 'status' }, uiText('Coming soon · 转场show：在对话中发送 2–9 条短视频（本机 .mp4/.mov 或公开链接）即可，自动加转场与贴纸动效并保留各自原声；不使用商品链接、主播、字幕、参考图精修与图片翻译，也不调用视频模型。', 'Coming soon · Transition show: send 2–9 short videos in chat (local .mp4/.mov or public links). Transitions and sticker animations are added automatically while keeping each clip’s audio; product links, presenters, subtitles, reference refinement, and image translation are not used, and no video model is called.')),
                  text('audio', 'voice', uiText('音色与语速', 'Voice and pace'), replicate ? uiText('复刻模式由逐镜台词原生驱动', 'Replicate mode is driven natively by per-shot dialogue') : uiText('自定义声音风格与节奏', 'Custom voice style and pacing'), uiText('例如：温柔自然、语速适中', 'e.g. warm and natural, moderate pace'), 100, false, locked),
                  text('scene', 'presenter', uiText('主播与场景', 'Presenter and scene'), replicate ? uiText('复刻模式由人物参考图与手写场景决定', 'Replicate mode follows the person reference image and authored scene') : uiText('人物外观、穿搭与环境', 'Person appearance, outfit, and environment'), uiText('例如：年轻女性，在明亮的客厅中展示商品', 'e.g. a young woman showing the product in a bright living room'), 8000, true, locked),
                  group(uiText('制作偏好', 'Production preferences'), [
                    toggle('wand', 'referenceSetMode', uiText('参考图精修', 'Reference image refinement'), replicate ? uiText('复刻模式固定使用用户原图', 'Replicate mode always uses the user’s original image') : uiText('控制上传的参考图：开=先评估再精修，关=原图直用。只给商品链接时始终先评估抓到的图：清晰白底商品图直接用，其余精修，并从多个模特中选最合适一位精修成设定图', 'Controls uploaded reference images: on = assess then refine; off = use originals. With only a product link, fetched images are always assessed first: clear white-background product images are used directly, others are refined, and the best-fit model is refined into the presenter sheet'), value.referenceSetMode === 'on', locked),
                    picker('layers', 'generationMode', uiText('生成模式', 'Generation mode'), value.generationMode === 'generate' ? uiText('确认后直接生成广告片', 'Generate the ad directly after confirmation') : uiText('先准备参考图与分镜', 'Prepare reference images and storyboard first'), choiceOptions(choices.generationMode), value.generationMode),
                    toggle('video', 'videoGenerationEnabled', uiText('视频模型调用', 'Video model calls'), uiText('开启后按模型计费', 'Billed by model usage when enabled'), value.videoGenerationEnabled),
                    picker('resolution', 'videoResolution', uiText('视频分辨率', 'Video resolution'), uiText('成片输出清晰度', 'Final video output quality'), choiceOptions(choices.videoResolution), value.videoResolution),
                    picker('retry', 'referenceReviewRetries', uiText('精修返修次数', 'Refinement retries'), replicate ? uiText('复刻模式不执行参考图精修', 'Replicate mode does not refine reference images') : uiText('审核不合格时自动返修', 'Automatically rework when review fails'), retries, value.referenceReviewRetries ?? 2, locked),
                    toggle('spark', 'wan3PromptEnhance', uiText('提示词优化', 'Prompt enhancement'), uiText('按 wan3-pe 五段式重整提示词', 'Restructure prompts into the wan3-pe five-section format'), value.wan3PromptEnhance !== false),
                  ]),
                  group(uiText('模型', 'Models'), [
                    h('div', { key: 'image-model', className: 'cf-row' },
                      h('span', { className: 'cf-tile', 'data-icon': 'image', 'aria-hidden': true }, h(Icon, { name: 'image' })),
                      h('div', { className: 'cf-row-copy' }, h('b', null, uiText('图片精修模型', 'Image refinement model')),
                        h('small', { title: value.imageModel || '' }, [value.imageModel, value.imageProvider].filter(Boolean).join(' · ') || uiText('未配置时回退到运行环境变量', 'Falls back to runtime environment variables when unset'))),
                      h('button', { type: 'button', className: 'cf-template', 'aria-label': uiText('配置图片精修模型', 'Configure image refinement model'), onClick: () => setModelModal(true) }, value.imageModel ? uiText('修改', 'Edit') : uiText('配置', 'Configure'), h(Icon, { name: 'chevron', size: 12 }))),
                    h('div', { key: 'video-model', className: 'cf-row' },
                      h('span', { className: 'cf-tile', 'data-icon': 'video', 'aria-hidden': true }, h(Icon, { name: 'video' })),
                      h('div', { className: 'cf-row-copy' }, h('b', null, uiText('生成视频模型', 'Video generation model')),
                        h('small', { title: value.videoModel || '' }, value.videoModel ? [value.videoModel, value.videoProvider].filter(Boolean).join(' · ') : uiText('未配置时回退到运行环境变量', 'Falls back to runtime environment variables when unset'))),
                      h('button', { type: 'button', className: 'cf-template', 'aria-label': uiText('配置生成视频模型', 'Configure video generation model'), onClick: () => setModelModal(true) }, value.videoModel ? uiText('修改', 'Edit') : uiText('配置', 'Configure'), h(Icon, { name: 'chevron', size: 12 }))),
                  ]),
                  value.generationMode === 'generate' && !value.videoGenerationEnabled && h('p', { className: 'cf-note cf-warning', role: 'status' }, uiText('开启视频模型调用后，才能直接生成广告片。当前会先准备脚本。', 'Enable video model calls to generate the ad directly. For now, the script will be prepared first.')),
                  text('edit', 'requirements', uiText('创意补充', 'Creative notes'), uiText('想强调的卖点、开场方式或需要避免的内容', 'Selling points, opening style, or content to avoid'), uiText('想强调的卖点、开场方式，或需要避免的内容…', 'Selling points, opening style, or content to avoid…'), 20000, true),
                  group(uiText('商品图文字', 'Product image text'), [
                    picker('language', 'imageTranslationMode', uiText('图片文字翻译', 'Image text translation'), replicate ? uiText('复刻模式使用用户原图与文字', 'Replicate mode uses the user’s original images and text') : uiText('按目标语言处理包装与图片文字', 'Process packaging and image text for the target language'), choiceOptions(choices.imageTranslationMode), value.imageTranslationMode, locked),
                    picker('globe', 'imageTranslationRegion', uiText('翻译服务地域', 'Translation service region'), replicate ? uiText('复刻模式不启用图片翻译', 'Replicate mode does not use image translation') : uiText('图片翻译服务的接入地域', 'Access region for the image translation service'), choiceOptions(choices.imageTranslationRegion), value.imageTranslationRegion, locked),
                  ]),
                  h('p', { className: 'cf-note', role: 'status' }, replicate ? uiText('复刻模式不启用图片翻译。', 'Replicate mode does not use image translation.') : value.imageTranslationMode === 'off' ? uiText('关闭：保留原图文字。', 'Off: keep original image text.') : value.imageTranslationMode === 'required' ? uiText('必须翻译：翻译服务未配置或失败时任务停止。', 'Required: the job stops if the translation service is unconfigured or fails.') : uiText('自动：翻译服务未配置时保留原图；配置后按目标语言处理。', 'Auto: keep original images when translation is unconfigured; otherwise process for the target language.'))),
                h('div', { className: 'cf-config-foot' },
                  h('b', null, uiText('当前预设 · ', 'Current preset · '), language, ' · ', value.durationSec || '—', uiText(' 秒 · ', 's · '), value.videoResolution || '720P'),
                  h('div', { title: uiText('模型、接口、密钥与运行参数由 Harness 进程环境变量统一注入，不在创作面板中保存。', 'Models, endpoints, keys, and runtime parameters are injected by Harness process environment variables and are not stored in the creation panel.') }, h('span', null, uiText('目标语言：', 'Target language: '), language, ' · ', value.imageTranslationMode === 'off' ? uiText('保留原图', 'Keep original images') : uiText('按配置翻译', 'Translate as configured'))), h('div', null, uiText('配置栏可滚动 · 所有选项均保留', 'Settings list scrolls · all options are kept')))),
              h('div', { className: 'cf-monitor' },
                h('section', { className: 'cf-card cf-trend' }, h('div', { className: 'cf-card-head' }, h('h3', null, uiText('任务耗时', 'Job duration')),
                  h('span', { className: 'cf-duration-note' }, uiText(`最近 ${Math.min(feed.jobs.length, DURATION_JOBS)} 个任务`, `Latest ${Math.min(feed.jobs.length, DURATION_JOBS)} jobs`))),
                feedEmpty(hasJobs && h(DurationChart, { jobs: feed.jobs }), hasJobs ? null : h('div', { className: 'cf-empty' }, h('span', { className: 'cf-empty-icon' }, h(Icon, { name: 'inbox', size: 24 })), h('strong', null, uiText('暂无任务数据', 'No job data yet')),
                    h('p', null, uiText('在对话中发送商品链接或上传商品图创建任务，任务进度与用量会显示在这里。', 'Send a product link or upload product images in chat to create a job; progress and usage will appear here.'))))),
                h('div', { className: 'cf-monitor-bottom' },
                  h('section', { className: 'cf-card cf-recent' }, h('div', { className: 'cf-card-head' }, h('h3', null, uiText('最近任务', 'Recent jobs')),
                    h('span', { className: 'cf-feed-state', role: 'status' }, feedState),
                    h('button', { type: 'button', className: 'cf-refresh', 'aria-label': uiText('刷新任务记录', 'Refresh job records'), title: uiText('刷新任务记录', 'Refresh job records'), onClick: () => jobFeed.refresh() }, h(Icon, { name: 'retry', size: 14 }))),
                  feedEmpty(feed.jobs.length
                    ? h('ul', { className: 'cf-jobs' }, feed.jobs.map(job => h('li', { key: job.jobId, className: 'cf-job', role: 'button', tabIndex: 0, 'aria-label': uiText(`查看任务素材：${job.title}`, `View job materials: ${job.title}`), onClick: () => setMaterialJob(job), onKeyDown: event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setMaterialJob(job); } } },
                        h('span', { className: 'cf-dot', 'data-state': jobTone(job), 'aria-hidden': true }),
                        h('div', { className: 'cf-job-main' },
                          h('div', { className: 'cf-job-title', title: job.title }, job.title),
                          h('div', { className: 'cf-job-meta' }, [modeName(job.adMode), job.durationSec ? uiText(`${job.durationSec} 秒`, `${job.durationSec}s`) : '', clock(job.createdAt)].filter(Boolean).join(' · ')),
                          job.error && h('div', { className: 'cf-job-error', title: job.error }, job.error)),
                        h('span', { className: 'cf-job-status', 'data-state': jobTone(job) }, jobStatusText(job.status)))))
                    : h('div', { className: 'cf-empty' }, h('strong', null, uiText('暂无任务记录', 'No job records yet')), h('p', null, uiText('创建任务后，进度与成片在对话中查看。', 'After creating a job, check progress and videos in chat.'))))),
                  h('section', { className: 'cf-card cf-preset', 'aria-label': uiText('当前成片预设', 'Current video preset') },
                    h('div', { className: 'cf-preset-label' }, uiText('成片预设', 'Video preset')),
                    h('div', { className: 'cf-preset-title' }, language, ' · ', value.durationSec || '—', uiText(' 秒', 's')),
                    h('div', { className: 'cf-preset-meta' }, value.adMode === 'fashion' ? uiText('时尚 · 趣味 · 高级视觉广告', 'Fashion · playful · premium visual ad') : replicate ? (value.replicateMode === 'reference_video' ? uiText('Wan 3 全参考爆款复刻', 'Wan 3 full-reference viral replication') : uiText('爆款复刻 · 按目标商品重新设计演示', 'Viral replication · demo redesigned for the target product')) : uiText('自然口播带货广告', 'Natural talking commerce ad')),
                    h('div', { className: 'cf-preset-rows' },
                      [[uiText('主播', 'Presenter'), gender], [uiText('画幅', 'Aspect'), uiText('9:16 竖屏', '9:16 portrait')], [uiText('字幕', 'Subtitles'), value.subtitles ? uiText('开启', 'On') : uiText('关闭', 'Off')], [uiText('图片文字', 'Image text'), imageText]].map(([label, detail]) =>
                        h('div', { className: 'cf-preset-row', key: label }, h('span', null, label), h('strong', null, detail)))))))))));
    }
    // Right-sidebar progress tab: one row per pipeline node, the selected node's facts from the job detail route.
    const PROGRESS_TAB = 'dsh-clipforge-commerce/progress', PROGRESS_KIND = 'clipforge-commerce-progress';
    const PIPELINE = [['product', ['商品解析', 'Product']], ['references', ['参考图', 'References']], ['script', ['脚本台词', 'Script']], ['gate', ['闸门', 'Gate']], ['approval', ['审批', 'Approval']], ['video', ['视频生成', 'Video']], ['quality', ['质检', 'QA']], ['delivery', ['交付', 'Delivery']]];
    const STAGE_NODE = [['product', /^ingest$/], ['references', /^(assess_and_prepare_reference_set|translate_image_|refine_reference_)/], ['script', /^(ugc_plan|wan3_compile|wan3_pe_optimize)/], ['gate', /^prompt_gate$/], ['video', /^(native_ugc_video_|replicate_video|save_video)/], ['quality', /^(dialogue_gate|content_check|subtitle_gate)/], ['delivery', /^(burn_subtitles|deliver_video)/]];
    const STAGE_TEXT = { ingest: ['抓取并解析商品', 'Fetch and parse product'], assess_and_prepare_reference_set: ['评估并准备参考集', 'Assess and prepare reference set'], translate_image_: ['图片文字翻译', 'Translate image text'], refine_reference_: ['精修参考图', 'Refine reference images'], ugc_plan: ['撰写分镜与台词', 'Write storyboard and dialogue'], wan3_compile: ['编译 wan3 五段式提示词', 'Compile wan3 five-section prompt'], wan3_pe_optimize: ['wan3-pe 五段式优化', 'wan3-pe five-section optimization'], prompt_gate: ['提示词闸门', 'Prompt gate'], native_ugc_video_submit: ['提交视频任务', 'Submit video job'], replicate_video: ['复刻视频生成', 'Replicate video generation'], native_ugc_video_poll: ['等待视频模型生成', 'Wait for video model'], save_video: ['下载成片', 'Download video'], dialogue_gate: ['台词语检', 'Dialogue check'], content_check: ['内容质检', 'Content QA'], subtitle_gate: ['字幕成片校验', 'Subtitle video check'], burn_subtitles: ['烧录字幕', 'Burn subtitles'], deliver_video: ['交付成片', 'Deliver video'], deliver_pending: ['成片已生成 · 等待发送到对话', 'Video ready · waiting to be sent to chat'], deliver_unpublished: ['成片已生成 · 附件通道不可用', 'Video ready · attachment channel unavailable'] };
    const ROLE_TEXT = { 'presenter-product': ['人物与商品', 'Presenter and product'], 'product-views': ['商品视角', 'Product views'], 'product-detail': ['商品细节', 'Product detail'], 'product-kit': ['商品套装', 'Product kit'], scene: ['场景', 'Scene'] };
    const roleText = role => { const value = ROLE_TEXT[role]; return value ? localText(value) : role; };
    const QUALITY_TEXT = { passed: ['通过', 'Passed'], pass: ['通过', 'Passed'], issues: ['有问题', 'Issues'], failed: ['未通过', 'Failed'], clean: ['通过', 'Clean'] };
    const qualityText = value => { const hit = QUALITY_TEXT[value]; return hit ? localText(hit) : value; };
    const stageText = stage => { const hit = Object.entries(STAGE_TEXT).find(([key]) => stage.startsWith(key)); return hit ? localText(hit[1]) : stage; };
    const stageNode = stage => STAGE_NODE.find(([, pattern]) => pattern.test(stage))?.[0];
    const NODE_STATE = { done: ['已完成', 'Done'], active: ['进行中', 'In progress'], waiting: ['未开始', 'Not started'], held: ['待确认后执行', 'Waiting for approval'], failed: ['出错', 'Failed'], skipped: ['未执行', 'Skipped'] };
    const stateLabel = node => node.id === 'approval' && node.state === 'skipped' ? uiText('无需确认', 'No confirmation needed') : localText(NODE_STATE[node.state]);
    // A node's state comes from its latest operation. While a job waits for a paid approval, the step that
    // asked is recorded as awaiting_approval: it has not run, so the node is held rather than done.
    function pipelineNodes(job) {
      const ops = Array.isArray(job.operations) ? job.operations : [], broken = BROKEN_JOBS.has(job.status), awaiting = job.status === 'awaiting_approval';
      return PIPELINE.map(([id, label]) => {
        const mine = ops.filter(op => stageNode(op.stage) === id), last = mine.at(-1), running = last?.status === 'started' ? last : undefined;
        let state = 'waiting';
        if (running) state = 'active';
        else if (broken && last?.status === 'failed_or_unknown') state = 'failed';
        // Replicate step one only extracts reference frames for review; no video exists while the job is prepared.
        else if (mine.length) state = job.status === 'prepared' && id === 'video' ? 'waiting' : last.status === 'awaiting_approval' && job.status !== 'done' ? 'held' : 'done';
        // Past the ask in a running job, or in a job that stopped for good, there is nothing left to confirm; a prepared job has not asked yet.
        else if (id === 'approval') state = awaiting || job.pendingApproval ? 'active' : (ACTIVE_JOBS.has(job.status) ? ops.some(op => /^(native_ugc_video_submit|replicate_video)$/.test(op.stage)) && job.status !== 'prepared' : true) ? 'skipped' : 'waiting';
        // Nothing will start a node the job never reached once the job has stopped for good.
        else if (job.status === 'done' || (!ACTIVE_JOBS.has(job.status) && job.status !== 'prepared')) state = 'skipped';
        // 交付节点只有对应到「附件真正回到对话」（artifactDeliveredAt，第一次带回成片的
        // status/postprocess 调用打上）才算已完成：只存好了文件、助手还没在对话里带回时，
        // 亮成进行中的等待态，别让用户看到「已交付」却拿不到片。旧数据没有这两个字段的按旧语义。
        let waitingDelivery = '';
        if (id === 'delivery' && job.status === 'done' && (job.artifactDeliveredAt !== undefined || job.artifactPublished !== undefined)) {
          if (when(job.artifactDeliveredAt) > 0) state = 'done';
          else { state = 'active'; waitingDelivery = job.artifactPublished === false ? 'deliver_unpublished' : 'deliver_pending'; }
        }
        const since = running?.startedAt || (state === 'held' ? last.startedAt : '') || (state === 'active' && id === 'approval' ? ops.find(op => op.status === 'awaiting_approval')?.startedAt || job.updatedAt || '' : '') || (waitingDelivery ? job.updatedAt : '');
        return { id, label: localText(label), state, since, stage: waitingDelivery || running?.stage || '' };
      });
    }
    const elapsed = (from, now) => { const start = typeof from === 'number' ? from : Date.parse(from); if (!Number.isFinite(start)) return ''; const s = Math.max(0, Math.round((now - start) / 1000)); return s < 60 ? uiText(`${s} 秒`, `${s}s`) : s < 3600 ? uiText(`${Math.floor(s / 60)} 分钟`, `${Math.floor(s / 60)} min`) : uiText(`${Math.floor(s / 3600)} 小时 ${Math.floor(s % 3600 / 60)} 分`, `${Math.floor(s / 3600)} h ${Math.floor(s % 3600 / 60)} min`); };
    // 运行中的计时走秒表（M:SS / H:MM:SS）：视频生成一等等数分钟，分钟粒度的文字看起来像卡住。
    const runningClock = (from, now) => { const start = typeof from === 'number' ? from : Date.parse(from); if (!Number.isFinite(start)) return ''; const s = Math.max(0, Math.round((now - start) / 1000)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), ss = s % 60; const two = n => String(n).padStart(2, '0'); return h ? `${h}:${two(m)}:${two(ss)}` : `${m}:${two(ss)}`; };
    const when = value => typeof value === 'number' ? value : Date.parse(value || '') || 0;
    const bytes = n => n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
    // Shared job feed for the settings page, the progress tab and the tool cards: one poll loop, polling
    // every second while a job is active and every ten seconds otherwise for as long as something watches it.
    // A failed or stalled poll never stops the loop, and the window coming back to the foreground reloads at
    // once: browsers slow down or freeze timers in hidden windows, which left the sidebar on an old stage.
    function createFeed(rpc) {
      let snapshot = { jobs: [], total: 0, truncated: false, status: 'idle', message: '', updatedAt: 0 }, listeners = new Set(), timer, inFlight = false, again = false;
      const publish = patch => { snapshot = { ...snapshot, ...patch }; listeners.forEach(listener => listener()); };
      const schedule = () => {
        if (timer !== undefined) clearTimeout(timer);
        timer = undefined;
        if (!listeners.size || typeof setTimeout !== 'function') return;
        timer = setTimeout(load, snapshot.jobs.some(job => ACTIVE_JOBS.has(job.status)) ? 1000 : 10000);
      };
      const load = async () => {
        if (inFlight) { again = true; return; }
        inFlight = true;
        try { const value = await rpc('clipforge-commerce/jobs', null); publish({ jobs: value?.jobs || [], total: value?.total || 0, truncated: !!value?.truncated, status: 'ready', message: '', updatedAt: Date.now() }); }
        catch (error) { publish({ status: 'error', message: String(error?.message || error) }); }
        finally { inFlight = false; if (again) { again = false; load(); } else schedule(); }
      };
      const wake = () => { if (!listeners.size || typeof setTimeout !== 'function') return; if (timer !== undefined) { clearTimeout(timer); timer = undefined; } load(); };
      const hasWindow = typeof window !== 'undefined' && typeof window.addEventListener === 'function';
      const hasDocument = typeof document !== 'undefined' && typeof document.addEventListener === 'function';
      return {
        getSnapshot: () => snapshot,
        refresh: () => { if (listeners.size) { publish({ status: snapshot.jobs.length ? snapshot.status : 'loading' }); wake(); } else load(); },
        subscribe(listener) {
          listeners.add(listener);
          if (listeners.size === 1) {
            if (hasWindow) for (const event of ['focus', 'pageshow', 'online']) window.addEventListener(event, wake);
            if (hasDocument) document.addEventListener('visibilitychange', wake);
            load();
          } else schedule();
          return () => {
            listeners.delete(listener);
            if (listeners.size) return;
            if (timer !== undefined) { clearTimeout(timer); timer = undefined; }
            if (hasWindow) for (const event of ['focus', 'pageshow', 'online']) window.removeEventListener(event, wake);
            if (hasDocument) document.removeEventListener('visibilitychange', wake);
          };
        },
      };
    }
    // One request lane for the whole plugin: reads go out one at a time, so the plugin never holds more than
    // one browser connection, and each is cut off after RPC_TIMEOUT_MS whether or not the transport honours
    // the abort, so a stalled read can neither queue behind others nor stop the poll loop for good.
    const RPC_TIMEOUT_MS = 20000;
    function createRpc(connection) {
      let tail = Promise.resolve();
      return (endpoint, payload, callerSignal) => {
        const run = tail.then(async () => {
          if (callerSignal?.aborted) throw new Error(uiText('已取消的读取', 'Request cancelled'));
          const handle = connection();
          if (typeof handle?.rpc?.call !== 'function') throw new Error(uiText('当前 Harness 连接不支持读取任务记录', 'This Harness connection does not support reading job records'));
          const controller = typeof AbortController === 'function' ? new AbortController() : undefined;
          const onStop = () => controller?.abort();
          callerSignal?.addEventListener('abort', onStop, { once: true });
          let timer;
          const deadline = typeof setTimeout === 'function' ? new Promise((_, reject) => { timer = setTimeout(() => { onStop(); reject(new Error(uiText(`读取任务记录超时（${Math.round(RPC_TIMEOUT_MS / 1000)} 秒），稍后自动重试`, `Loading job records timed out (${Math.round(RPC_TIMEOUT_MS / 1000)}s); will retry automatically`))); }, RPC_TIMEOUT_MS); }) : new Promise(() => {});
          try {
            const result = await Promise.race([handle.rpc.call('/api', endpoint, payload, controller?.signal), deadline]);
            if (!result?.ok) throw new Error(result?.error?.message || uiText('读取任务记录失败', 'Failed to load job records'));
            return result.value;
          } finally { clearTimeout(timer); callerSignal?.removeEventListener('abort', onStop); }
        });
        tail = run.catch(() => {});
        return run;
      };
    }
    // Version and update: one look at the plugin registry when the page opens, the install itself run by the Host.
    const UPDATE_ENDPOINT = 'clipforge-commerce/update';
    const UPDATE_STEPS = { checking: ['检查版本', 'Check version'], downloading: ['下载新版本', 'Download new version'], installing: ['安装新版本', 'Install new version'], removing: ['停止并移除旧版本', 'Stop and remove old version'], restoring: ['恢复旧版本', 'Restore old version'] };
    const UPDATE_DIALOG_STYLES = `
.cf-upd{position:fixed;inset:0;z-index:60;display:grid;place-items:center;padding:24px;background:#0b102080;color:var(--ink,#1a1d26)}
.cf-upd-box{width:min(460px,100%);background:var(--card,#fff);border-radius:14px;box-shadow:0 18px 50px #0b102040;overflow:hidden;font:13px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif}
.cf-upd-body{padding:22px 22px 8px}
.cf-upd-body h3{margin:0;font-size:17px;font-weight:650}
.cf-upd-ver{margin:4px 0 0;font-size:12.5px;color:var(--muted,#6b7280)}
.cf-upd-row{display:flex;gap:12px;margin:14px 0 0;padding:10px 12px;border-radius:10px;background:var(--tile,#f4f5f8);font-size:12.5px}
.cf-upd-row span:first-child{flex:none;color:var(--muted,#6b7280)}
.cf-upd-row span:last-child{overflow-wrap:anywhere;user-select:text}
.cf-upd-text{margin:14px 0 0;font-size:12.5px;color:var(--muted,#6b7280)}
.cf-upd-steps{margin:16px 0 0;padding:0;list-style:none;display:grid;gap:10px}
.cf-upd-step{display:flex;align-items:center;gap:10px;font-size:12.5px}
.cf-upd-step[data-state=pending]{color:var(--muted,#6b7280)}
.cf-upd-step[data-state=failed]{color:#c2410c}
.cf-upd-mark{flex:none;width:18px;height:18px;display:grid;place-items:center;border-radius:50%;font-size:11px}
.cf-upd-mark svg{width:18px;height:18px}
.cf-upd-step[data-state=running] .cf-upd-mark{border:2px solid var(--accent,#2563eb);border-right-color:transparent;border-radius:50%;animation:cf-upd-spin .8s linear infinite}
@keyframes cf-upd-spin{to{transform:rotate(360deg)}}
.cf-upd-icon{width:30px;height:30px;margin-bottom:10px}
.cf-upd-foot{display:flex;justify-content:flex-end;gap:10px;padding:16px 22px 20px}
.cf-upd-foot button{font:inherit;font-size:13px;height:34px;padding:0 18px;border-radius:9px;cursor:pointer;border:1px solid var(--line,#e3e5ea);background:var(--card,#fff);color:var(--ink,#1a1d26)}
.cf-upd-foot button:hover{background:var(--tile,#f4f5f8)}
.cf-upd-foot button[data-kind=primary]{background:var(--accent,#2563eb);border-color:transparent;color:#fff}
.cf-upd-foot button[data-kind=primary]:hover{filter:brightness(1.08);background:var(--accent,#2563eb)}
`;
    // The update as every place that shows it sees it together: one look when the first of them opens, one poll
    // while it installs, and one dialog. The dialog reports an outcome until it is dismissed, and not again after.
    function createUpdate(rpc) {
      let state = { snap: null, phase: 'loading', error: '', open: false };
      let target = '', chosen = '', timer = null, looked = false;
      const listeners = new Set();
      const notify = () => { for (const listener of [...listeners]) listener(); };
      // Under HMR the Host replaces the plugin while the page polls, and the new copy answers `idle` with no operation:
      // that is the update having landed without a restart.
      function accept(next) {
        if (next.target) target = next.target;
        const snap = state.phase === 'installing' && next.state === 'idle' && target && next.current === target ? { ...next, state: 'succeeded', target } : next;
        // The Host keeps reporting a finished update until the next one. Once it has been dismissed it is history:
        // the page stands as idle, so that a later check can be answered with what it found.
        const { phase, error } = snap.state === 'installing' ? { phase: 'installing', error: '' }
          : snap.state === 'succeeded' && snap.acknowledged !== true ? { phase: 'done', error: '' }
          : snap.state === 'failed' ? { phase: 'failed', error: snap.message }
          : { phase: 'idle', error: '' };
        state = { snap, phase, error, open: state.open || (snap.state === 'succeeded' && snap.acknowledged !== true) };
        if (phase === 'installing' && timer === null && typeof setInterval === 'function') timer = setInterval(() => { rpc(UPDATE_ENDPOINT, { action: 'status' }).then(accept, () => {}); }, 2000);
        if (phase !== 'installing' && timer !== null) { clearInterval(timer); timer = null; }
        notify();
      }
      function check({ fresh = false } = {}) {
        state = { ...state, phase: 'loading', error: '' };
        notify();
        return rpc(UPDATE_ENDPOINT, fresh ? { action: 'check', fresh: true } : { action: 'check' }).then(accept, failure => {
          state = { ...state, phase: 'error', error: failure?.message || uiText('暂时无法检查更新', 'Could not check for updates right now') };
          notify();
        });
      }
      const start = version => {
        state = { ...state, phase: 'installing', error: '' };
        notify();
        return rpc(UPDATE_ENDPOINT, { action: 'install', version }).then(accept, failure => {
          state = { ...state, phase: 'error', error: failure?.message || uiText('无法开始更新', 'Could not start the update') };
          notify();
        });
      };
      const ack = () => rpc(UPDATE_ENDPOINT, { action: 'ack' }).then(accept, () => {});
      return Object.freeze({
        get: () => state,
        subscribe(listener) {
          listeners.add(listener);
          if (!looked) { looked = true; check(); }
          return () => { listeners.delete(listener); };
        },
        check, start, ack,
        open: () => { chosen = ''; state = { ...state, open: true }; notify(); },
        // A version chosen from the list is the one the dialog's update installs.
        choose: version => { chosen = version; state = { ...state, open: true }; notify(); },
        close: () => { chosen = ''; state = { ...state, open: false }; notify(); },
        chosen: () => chosen,
      });
    }
    const useUpdate = update => React.useSyncExternalStore(update.subscribe, update.get);
    // The same three moments as the update dialog of Harness's own Plugins page: what will change, what is being
    // done, and how it ended.
    function UpdateDialog({ snap, phase, error, pick, onClose, onStart, onAck }) {
      const kind = phase === 'installing' ? 'running' : phase === 'done' ? 'done' : phase === 'failed' ? 'failed' : 'confirm';
      // Before an install names them, the versions are what is installed now and what was found.
      const from = kind === 'confirm' ? snap?.current || snap?.from || '' : snap?.from || snap?.current || '';
      const to = kind === 'confirm' ? pick || snap?.latest || snap?.target || '' : snap?.target || snap?.latest || '';
      const steps = (snap?.steps || []).map((name, index, all) => {
        const label = { checking: uiText(`检查 ${to}`, `Check ${to}`), downloading: uiText(`下载 ${to}`, `Download ${to}`), installing: uiText(`安装 ${to}`, `Install ${to}`), removing: uiText(`停止并移除 ${from}`, `Stop and remove ${from}`), restoring: uiText(`重新安装 ${from}`, `Reinstall ${from}`) }[name] || (UPDATE_STEPS[name] ? localText(UPDATE_STEPS[name]) : name);
        const percent = name === 'downloading' && snap.total > 0 && snap.received > 0 ? uiText(`（${Math.min(100, Math.floor(snap.received / snap.total * 100))}%）`, ` (${Math.min(100, Math.floor(snap.received / snap.total * 100))}%)`) : '';
        const state = kind === 'failed' && index === all.length - 1 ? 'failed' : index < all.length - 1 || kind !== 'running' ? 'done' : 'running';
        return { label: label + percent, state };
      });
      const title = { confirm: uiText('更新电商广告插件', 'Update Commerce Ads plugin'), running: uiText(`正在更新到 ${to}`, `Updating to ${to}`), done: uiText(`已更新到 ${to}`, `Updated to ${to}`), failed: uiText(`未能更新到 ${to}`, `Could not update to ${to}`) }[kind];
      const icon = state => h('span', { className: 'cf-upd-mark', 'aria-hidden': 'true' },
        state === 'done' ? h('svg', { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round' }, h('path', { d: 'M4 12.5l5 5L20 6.5' }))
          : state === 'failed' ? h('svg', { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round' }, h('path', { d: 'M7 7l10 10M17 7L7 17' })) : null);
      const outcome = kind === 'done' ? { color: '#16a34a', path: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12.5l2.8 2.8L16.5 9' }
        : { color: '#c2410c', path: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8.5 8.5l7 7M15.5 8.5l-7 7' };
      return h('div', { className: 'cf-upd', role: 'dialog', 'aria-modal': 'true', 'aria-label': title, // Leaving a finished update by its backdrop dismisses it, as its only button does: it is not reported again.
        onClick: event => { if (event.target === event.currentTarget && kind === 'done') onAck(); else if (event.target === event.currentTarget && kind !== 'confirm') onClose(); } },
        h('style', null, UPDATE_DIALOG_STYLES),
        h('div', { className: 'cf-upd-box' },
          h('div', { className: 'cf-upd-body' },
            (kind === 'done' || kind === 'failed') && h('svg', { className: 'cf-upd-icon', viewBox: '0 0 24 24', fill: 'none', stroke: outcome.color, strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }, h('path', { d: outcome.path })),
            h('h3', null, title),
            kind === 'confirm' ? h('p', { className: 'cf-upd-ver' }, `${from} → ${to}`) : null,
            kind === 'confirm' && snap?.registry ? h('div', { className: 'cf-upd-row' }, h('span', null, uiText('安装来源', 'Install source')), h('span', null, snap.registry)) : null,
            kind === 'confirm' ? h('p', { className: 'cf-upd-text' }, uiText(`新版本（约 480 MB）会先完整下载并校验，期间可以照常使用；随后插件会短暂停止并切换到新版本。安装失败时会保留或重新安装 ${from}。`, `The new version (about 480 MB) downloads and verifies first while you keep working; the plugin then briefly stops and switches to it. If installation fails, ${from} is kept or reinstalled.`)) : null,
            steps.length ? h('ol', { className: 'cf-upd-steps' }, steps.map(step => h('li', { key: step.label, className: 'cf-upd-step', 'data-state': step.state }, icon(step.state), h('span', null, step.label)))) : null,
            kind === 'done' ? h('p', { className: 'cf-upd-text' }, snap?.restart ? uiText(`已安装 ${to}，重启 Harness 后生效。`, `${to} is installed; restart Harness to apply it.`) : uiText('新版本已经开始运行。', 'The new version is now running.')) : null,
            kind === 'failed' ? h('p', { className: 'cf-upd-text', role: 'alert' }, error || uiText('更新没有完成。', 'The update did not complete.')) : null),
          h('div', { className: 'cf-upd-foot' },
            kind === 'confirm' ? [h('button', { key: 'cancel', type: 'button', onClick: onClose }, uiText('取消', 'Cancel')), h('button', { key: 'go', type: 'button', 'data-kind': 'primary', onClick: onStart }, uiText('更新', 'Update'))] : null,
            kind === 'running' ? h('button', { type: 'button', onClick: onClose }, uiText('后台运行', 'Run in background')) : null,
            kind === 'done' ? h('button', { type: 'button', 'data-kind': 'primary', onClick: onAck }, uiText('完成', 'Done')) : null,
            kind === 'failed' ? [h('button', { key: 'close', type: 'button', onClick: onClose }, uiText('关闭', 'Close')), h('button', { key: 'retry', type: 'button', 'data-kind': 'primary', onClick: onStart }, uiText('重试', 'Retry'))] : null)));
    }
    const pad2 = value => String(value).padStart(2, '0');
    // A release's publication day in the viewer's own calendar, and the time of day a check arrived.
    const publishedDay = value => {
      const day = value ? new Date(value) : null;
      return day && !Number.isNaN(day.getTime()) ? `${day.getFullYear()}-${pad2(day.getMonth() + 1)}-${pad2(day.getDate())}` : null;
    };
    const checkedClock = value => {
      const time = value ? new Date(value) : null;
      return time && !Number.isNaN(time.getTime()) ? `${pad2(time.getHours())}:${pad2(time.getMinutes())}` : null;
    };
    const icon = (path, size = 14) => h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }, h('path', { d: path }));
    const GLYPHS = {
      download: icon('M12 4v11m-5-5 5 5 5-5M5 20h14'),
      check: icon('M4 12.5l5 5L20 6.5'),
      cross: icon('M7 7l10 10M17 7L7 17'),
      refresh: icon('M20 12a8 8 0 1 1-2.5-5.8M20 4v5h-5', 13),
      chevron: icon('m6 9 6 6 6-6', 14),
    };
    const versionSectionStyles = `
.cf-ver{--cfv-line:#e4e5ea;--cfv-tile:#f4f5f8;--cfv-ink:#1f2025;--cfv-muted:#7a7d87;--cfv-accent:#3a64e4;--cfv-ok:#16a34a;--cfv-bad:#dc2626;--cfv-tint:#eef1fd;box-sizing:border-box;display:flex;flex-direction:column;gap:12px;margin:16px 0 0;color:var(--dsw-alias-label-primary,var(--cfv-ink));font:13px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif}
.cf-ver *{box-sizing:border-box}
.cf-ver-head{display:flex;align-items:baseline;gap:10px}
.cf-ver-head h4{margin:0;font-size:14px;line-height:20px;font-weight:500}
.cf-ver-space{flex:1}
.cf-ver-btn{display:inline-flex;align-items:center;justify-content:center;gap:5px;height:28px;padding:0 10px;border:1px solid var(--dsw-alias-border-l1,var(--cfv-line));border-radius:8px;background:var(--dsw-alias-settings-card-fill,#fff);color:inherit;font:inherit;font-size:12px;cursor:pointer}
.cf-ver-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,var(--cfv-tile))}
.cf-ver-btn:disabled{opacity:.5;cursor:default}
.cf-ver-btn[data-kind=ghost]{border-color:transparent;background:transparent;color:var(--dsw-alias-label-secondary,var(--cfv-muted))}
.cf-ver-btn[data-kind=ghost]:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,var(--cfv-tile))}
.cf-ver-btn:focus-visible,.cf-ver-summary:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary,var(--cfv-accent));outline-offset:2px}
.cf-ver-panel{overflow:hidden;border:.5px solid var(--dsw-alias-settings-card-stroke,var(--cfv-line));border-radius:var(--dsw-radius-xl,12px);background:var(--dsw-alias-settings-card-fill,#fff)}
.cf-ver-summary{display:flex;align-items:center;gap:12px;width:100%;min-height:64px;padding:12px 16px;border:0;background:transparent;color:inherit;font:inherit;text-align:left}
button.cf-ver-summary{cursor:pointer}
button.cf-ver-summary:hover{background:var(--dsw-alias-interactive-bg-hover,var(--cfv-tile))}
.cf-ver-glyph{display:inline-flex;flex:none;align-items:center;justify-content:center;width:32px;height:32px;border-radius:50%;background:var(--dsw-alias-bg-module-platform,var(--cfv-tile));color:var(--dsw-alias-label-secondary,var(--cfv-muted))}
.cf-ver-glyph[data-tone=info]{background:var(--dsw-alias-state-business-primary-soft,var(--cfv-tint));color:var(--dsw-alias-state-business-primary,var(--cfv-accent))}
.cf-ver-glyph[data-tone=success]{background:color-mix(in srgb,var(--dsw-alias-state-success-primary,#16a34a) 10%,transparent);color:var(--dsw-alias-state-success-primary,var(--cfv-ok))}
.cf-ver-glyph[data-tone=error]{background:color-mix(in srgb,var(--dsw-alias-state-error-primary,#dc2626) 10%,transparent);color:var(--dsw-alias-state-error-primary,var(--cfv-bad))}
.cf-ver-spin{width:16px;height:16px;border:2px solid var(--dsw-alias-state-business-primary,var(--cfv-accent));border-right-color:transparent;border-radius:50%;animation:cf-ver-rotate .8s linear infinite}
@keyframes cf-ver-rotate{to{transform:rotate(360deg)}}
.cf-ver-text{display:flex;flex:1;flex-direction:column;gap:2px;min-width:0}
.cf-ver-title{font-size:14px;line-height:20px;font-weight:500}
.cf-ver-sub{font-size:12.5px;line-height:18px;color:var(--dsw-alias-label-tertiary,var(--cfv-muted));overflow-wrap:anywhere}
.cf-ver-end{display:inline-flex;flex:none;align-items:center;gap:8px;font-size:12.5px;color:var(--dsw-alias-label-secondary,var(--cfv-muted))}
.cf-ver-more{display:inline-flex;align-items:center;gap:4px;padding:4px 6px;border:0;border-radius:6px;background:transparent;color:inherit;font:inherit;cursor:pointer}
.cf-ver-more svg{transition:transform 160ms ease}
.cf-ver-more[aria-expanded=true] svg{transform:rotate(180deg)}
.cf-ver-body{padding:0 16px;border-top:.5px solid var(--dsw-alias-border-l2,var(--cfv-line))}
.cf-ver-rows{display:flex;flex-direction:column;margin:0;padding:0;list-style:none}
.cf-ver-row{display:grid;grid-template-columns:minmax(0,1fr) max-content 56px;align-items:center;gap:16px;min-height:28px;padding:12px 0;border-bottom:.5px solid var(--dsw-alias-border-l2,var(--cfv-line))}
.cf-ver-row:last-child{border-bottom:0}
.cf-ver-name{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.cf-ver-number{font-family:var(--ds-font-family-code,ui-monospace,SFMono-Regular,Menlo,Consolas,monospace);font-size:13px;line-height:20px;font-weight:500;font-variant-numeric:tabular-nums}
.cf-ver-tag{display:inline-flex;align-items:center;height:18px;padding:0 7px;border:1px solid var(--dsw-alias-border-l1,var(--cfv-line));border-radius:999px;font-size:10px;line-height:1;color:var(--dsw-alias-label-secondary,var(--cfv-muted))}
.cf-ver-date{font-size:12.5px;line-height:18px;color:var(--dsw-alias-label-tertiary,var(--cfv-muted));font-variant-numeric:tabular-nums}
.cf-ver-act{display:flex;justify-content:flex-end;min-width:56px}
.cf-ver-meta{display:flex;flex-wrap:wrap;align-items:center;gap:8px 24px;padding:12px 0;border-top:.5px solid var(--dsw-alias-border-l2,var(--cfv-line));font-size:12px;line-height:18px}
.cf-ver-meta dl{display:inline-flex;align-items:center;gap:8px;margin:0}
.cf-ver-meta dt{color:var(--dsw-alias-label-tertiary,var(--cfv-muted))}
.cf-ver-meta dd{margin:0;color:var(--dsw-alias-label-secondary,var(--cfv-muted));font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
body[data-ds-dark-theme] .cf-ver{--cfv-line:#3a3b42;--cfv-tile:#30313a;--cfv-ink:#e6e7ea;--cfv-muted:#a3a6ae;--cfv-accent:#7d9bff;--cfv-ok:#4ade80;--cfv-bad:#ff8f6b;--cfv-tint:#24335f}
@media(prefers-reduced-motion:reduce){.cf-ver *{animation:none!important;transition:none!important}}
`;
    // The Versions section of the plugin's own page, laid out like the ones DSH draws for plugins it updates itself:
    // what the last check found, the newer versions, and where and when it looked. DSH's own section asks the
    // registry the profile is configured for and does not know this plugin's source.
    function DetailVersions({ subject, update, ui }) {
      if (ui) useUi(ui);
      const mine = (subject?.kind === 'bundle' || subject?.kind === 'row') && subject.pkg?.name === 'dsh-clipforge-commerce';
      return mine ? h(VersionSection, { update, ui }) : null;
    }
    function VersionSection({ update, ui }) {
      if (ui) useUi(ui);
      const { snap, phase, error, open } = useUpdate(update);
      const [expanded, setExpanded] = React.useState(false);
      const current = snap?.current || '';
      const busy = phase === 'installing';
      const latest = phase === 'idle' && snap?.hasUpdate ? snap?.latest : null;
      const releases = latest ? (snap.newer || []).filter(release => release.version !== current) : [];
      const rows = latest ? (releases.length ? releases : [{ version: latest, publishedAt: snap.publishedAt }]) : [];
      const summary = busy ? { tone: 'info', glyph: h('i', { className: 'cf-ver-spin', 'aria-hidden': 'true' }), title: uiText(`正在更新到 ${snap?.target || ''}…`, `Updating to ${snap?.target || ''}…`), end: [h('button', { key: 'progress', type: 'button', className: 'cf-ver-btn', onClick: update.open }, uiText('查看进度', 'View progress'))] }
        : phase === 'failed' ? { tone: 'error', glyph: GLYPHS.cross, title: uiText(`未能更新到 ${snap?.target || ''}`, `Could not update to ${snap?.target || ''}`), sub: error, end: [h('button', { key: 'retry', type: 'button', className: 'cf-ver-btn', onClick: () => update.open() }, uiText('重试', 'Retry'))] }
        : phase === 'error' ? { tone: 'error', glyph: GLYPHS.cross, title: uiText('无法检查更新', 'Could not check for updates'), sub: error, end: [h('button', { key: 'retry', type: 'button', className: 'cf-ver-btn', onClick: () => update.check({ fresh: true }) }, uiText('重试', 'Retry'))] }
        : latest ? { tone: 'info', glyph: GLYPHS.download, title: uiText(`可更新到 ${latest}`, `Update available: ${latest}`),
          sub: publishedDay(snap.publishedAt) ? uiText(`发布于 ${publishedDay(snap.publishedAt)}`, `Published ${publishedDay(snap.publishedAt)}`) : null,
          end: [h('button', { key: 'update', type: 'button', className: 'cf-ver-btn', onClick: () => update.choose(latest) }, uiText('更新', 'Update')), ...rows.length > 1
            ? [h('button', { key: 'more', type: 'button', className: 'cf-ver-more', 'aria-expanded': expanded, onClick: event => { event.stopPropagation(); setExpanded(!expanded); } }, rows.length, uiText(' 个版本', ' versions'), GLYPHS.chevron)]
            : []] }
        : phase === 'loading' ? { tone: 'neutral', glyph: h('i', { className: 'cf-ver-spin', 'aria-hidden': 'true' }), title: uiText('正在检查版本…', 'Checking version…') }
        : { tone: 'success', glyph: GLYPHS.check, title: uiText('已是最新版本', 'Up to date'), sub: checkedClock(snap?.checkedAt) ? uiText(`上次检查于 ${checkedClock(snap.checkedAt)}`, `Last checked at ${checkedClock(snap.checkedAt)}`) : null };
      const text = h('div', { className: 'cf-ver-text' }, h('span', { className: 'cf-ver-title' }, summary.title), summary.sub ? h('span', { className: 'cf-ver-sub' }, summary.sub) : null);
      const checked = checkedClock(snap?.checkedAt);
      let source = snap?.registry || '';
      try { source = source ? new URL(source).host : ''; } catch { /* the address is shown as it is */ }
      return h('section', { className: 'cf-ver', 'data-plugin-versions': '' }, h('style', null, versionSectionStyles),
        h('div', { className: 'cf-ver-head' }, h('h4', null, uiText('版本', 'Versions')), h('span', { className: 'cf-ver-space' }),
          h('button', { type: 'button', className: 'cf-ver-btn', disabled: phase === 'loading' || busy, onClick: () => update.check({ fresh: true }) }, GLYPHS.refresh, uiText('重新检查', 'Check again'))),
        h('div', { className: 'cf-ver-panel' },
          rows.length > 1
            ? h('button', { type: 'button', className: 'cf-ver-summary', 'aria-expanded': expanded, onClick: () => setExpanded(!expanded) },
              h('span', { className: 'cf-ver-glyph', 'data-tone': summary.tone, 'aria-hidden': 'true' }, summary.glyph), text, h('span', { className: 'cf-ver-end' }, summary.end))
            : h('div', { className: 'cf-ver-summary', role: 'status' },
              h('span', { className: 'cf-ver-glyph', 'data-tone': summary.tone, 'aria-hidden': 'true' }, summary.glyph), text,
              summary.end && summary.end.length ? h('span', { className: 'cf-ver-end' }, summary.end) : null),
          expanded && rows.length ? h('div', { className: 'cf-ver-body' },
            h('ul', { className: 'cf-ver-rows' },
              rows.map(release => h('li', { key: release.version, className: 'cf-ver-row' },
                h('div', { className: 'cf-ver-name' }, h('span', { className: 'cf-ver-number' }, release.version),
                  release.version === latest ? h('span', { className: 'cf-ver-tag' }, uiText('最新', 'Latest')) : null),
                publishedDay(release.publishedAt) ? h('span', { className: 'cf-ver-date' }, publishedDay(release.publishedAt)) : null,
                h('span', { className: 'cf-ver-act' }, h('button', { type: 'button', className: 'cf-ver-btn', disabled: busy, onClick: () => update.choose(release.version) }, uiText('更新', 'Update'))))),
              h('li', { className: 'cf-ver-row' }, h('div', { className: 'cf-ver-name' }, h('span', { className: 'cf-ver-number' }, current || '—'), h('span', { className: 'cf-ver-tag' }, uiText('已安装', 'Installed'))))),
            h('div', { className: 'cf-ver-meta' },
              h('dl', null, h('dt', null, uiText('安装源', 'Install source')), h('dd', null, source)),
              checked ? h('dl', null, h('dt', null, uiText('检查于', 'Checked at')), h('dd', null, checked)) : null)) : null),
        open ? h(UpdateDialog, { snap, phase, error, pick: update.chosen(), onClose: update.close, onStart: () => update.start(update.chosen() || snap?.latest), onAck: () => { update.close(); update.ack().then(() => update.check({ fresh: true })); } }) : null);
    }
    function useClock(enabled) {
      const [now, setNow] = React.useState(Date.now());
      // 秒级走动：面板本身很小，活跃期间每秒一次重渲染换实时计时；隐藏窗口被浏览器节流时，
      // feed 的 focus/visibilitychange 唤醒会立即补一次读取，画面不会停在旧时刻。
      React.useEffect(() => { if (!enabled || typeof setInterval !== 'function') return; const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, [enabled]);
      return now;
    }
    function ProgressGlyph({ size = 16, className }) {
      return h('svg', { className, width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true },
        h('rect', { x: 3, y: 4, width: 18, height: 16, rx: 3 }), h('path', { d: 'm7 12 3 3 7-7' }));
    }
    // The tab title carries a breathing dot while any job runs, so the sidebar shows that work is moving.
    function ProgressTitle({ feed, ui }) {
      if (ui) useUi(ui);
      const snapshot = React.useSyncExternalStore(feed.subscribe, feed.getSnapshot);
      const live = snapshot.jobs.some(job => ACTIVE_JOBS.has(job.status));
      return h('span', { className: live ? 'cfp-title cfp-title-live' : 'cfp-title', title: live ? uiText('有任务正在进行', 'A job is running') : undefined }, h(ProgressGlyph, { size: 14 }), uiText('制作进度', 'Production progress'), live ? h('i', { className: 'cfp-breathe', 'aria-hidden': true }) : null);
    }
    const kv = pairs => h('dl', { className: 'cfp-kv' }, pairs.filter(([, value]) => value !== null && value !== undefined && value !== '').flatMap(([key, value]) => [h('dt', { key: key + ':dt' }, key), h('dd', { key: key + ':dd' }, value)]));
    const list = items => items.length ? h('ul', { className: 'cfp-list' }, items.map((item, index) => h('li', { key: index }, item))) : null;
    function promptBlock(final, native, ui) {
      if (!final) return h('p', { className: 'cfp-empty' }, uiText('提示词尚未生成。', 'Prompt has not been generated yet.'));
      const copy = () => {
        const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
        if (!clipboard?.writeText) return;
        clipboard.writeText(final).then(() => { ui.setCopied(true); if (typeof setTimeout === 'function') setTimeout(() => ui.setCopied(false), 2000); }, () => {});
      };
      return h('div', { className: 'cfp-prompt' },
        h('div', { className: 'cfp-prompt-head' }, h('span', null, uiText(`${final.length} 字`, `${final.length} chars`)), h('button', { type: 'button', className: 'cfp-link', onClick: copy }, ui.copied ? uiText('已复制', 'Copied') : uiText('复制', 'Copy'))),
        h('pre', { className: 'cfp-pre' }, final),
        native && native !== final ? h('details', { className: 'cfp-editor' }, h('summary', null, uiText('原始编译稿（优化前）', 'Original compiled prompt (before optimization)')), h('pre', { className: 'cfp-pre' }, native)) : null);
    }
    function nodeDetail(id, d, nodes, now, ui) {
      const state = name => nodes.find(node => node.id === name)?.state;
      switch (id) {
        case 'product': return [h('h4', { key: 't' }, d.product?.title || uiText('商品', 'Product')), d.product?.description ? h('p', { key: 'd', className: 'cfp-text' }, d.product.description) : h('p', { key: 'e', className: 'cfp-empty' }, uiText('尚未解析商品信息。', 'Product information has not been parsed yet.'))];
        case 'references': return [
          d.images.length ? h('ul', { key: 'i', className: 'cfp-thumbs' }, d.images.map(image => h('li', { key: image.id },
            image.url ? h('button', { type: 'button', className: 'cfp-thumb', 'aria-expanded': ui.expanded === image.id, 'aria-label': uiText(`参考图 ${image.id}：${image.description || ''}`, `Reference image ${image.id}: ${image.description || ''}`), onClick: () => ui.setExpanded(ui.expanded === image.id ? 0 : image.id) }, h('img', { src: image.url, alt: uiText(`参考图 ${image.id}`, `Reference image ${image.id}`), loading: 'lazy' })) : h('div', { key: 'm', className: 'cfp-thumb cfp-thumb-missing' }, `#${image.id}`),
            h('span', { key: 'c', className: 'cfp-thumb-caption' }, `[Image ${image.id}]`, image.referenceRole ? ` · ${roleText(image.referenceRole)}` : '', image.qualityVerified === false ? uiText(' · 未审核', ' · Unreviewed') : image.qualityVerified ? uiText(' · 已审核', ' · Reviewed') : ''),
            image.description ? h('span', { key: 'd', className: 'cfp-thumb-desc' }, image.description) : null))) : h('p', { key: 'e', className: 'cfp-empty' }, uiText('参考图尚未准备好。', 'Reference images are not ready yet.')),
          kv([[uiText('人物参考', 'Person reference'), d.bindings.presenterReferenceId ? `[Image ${d.bindings.presenterReferenceId}]` : uiText('未绑定', 'Not bound')], [uiText('商品参考', 'Product reference'), d.bindings.productReferenceId ? `[Image ${d.bindings.productReferenceId}]` : uiText('未绑定', 'Not bound')]])];
        case 'script': return [
          kv([[uiText('主播', 'Presenter'), d.plan.presenter], [uiText('音色', 'Voice'), d.plan.voice], [uiText('场景', 'Scene'), d.plan.environment]]),
          d.plan.scenes.length ? h('ol', { key: 's', className: 'cfp-scenes' }, d.plan.scenes.map((scene, index) => h('li', { key: index },
            h('div', { className: 'cfp-scene-head' }, uiText(`镜 ${index + 1} · ${scene.start}–${scene.end} 秒`, `Shot ${index + 1} · ${scene.start}–${scene.end}s`), scene.framing ? ` · ${scene.framing}` : ''),
            scene.action ? h('p', { className: 'cfp-text' }, scene.action) : null,
            scene.dialogue ? h('blockquote', { className: 'cfp-line' }, scene.dialogue) : null,
            scene.referenceIds.length ? h('span', { className: 'cfp-tags' }, scene.referenceIds.map(ref => h('span', { key: ref, className: 'cfp-tag' }, `[Image ${ref}]`))) : null))) : h('p', { key: 'e', className: 'cfp-empty' }, uiText('分镜与台词尚未生成。', 'Storyboard and dialogue have not been generated yet.')),
          d.prompts.final ? h('button', { key: 'p', type: 'button', className: 'cfp-link', onClick: () => ui.select('gate') }, uiText('查看将提交的提示词 →', 'View prompt to submit →')) : null];
        case 'gate': return [
          kv([[uiText('闸门', 'Gate'), d.promptGate ? uiText(`已通过 · ${d.promptGate.source === 'wan3-pe' ? 'wan3-pe 优化稿' : '原始编译稿'} · ${clock(Date.parse(d.promptGate.at))}`, `Passed · ${d.promptGate.source === 'wan3-pe' ? 'wan3-pe optimized' : 'original compiled'} · ${clock(Date.parse(d.promptGate.at))}`) : state('gate') === 'active' ? uiText('正在校验', 'Validating') : uiText('尚未校验', 'Not validated yet')], [uiText('版本', 'Version'), d.prompts.final ? (d.prompts.source === 'wan3-pe' ? uiText('wan3-pe 五段式', 'wan3-pe five-section') : uiText('原始编译稿', 'Original compiled')) : '']]),
          promptBlock(d.prompts.final, d.prompts.native, ui)];
        case 'approval': return d.approval.pending ? [
          h('div', { key: 'c', className: 'cfp-card' }, kv([[uiText('模型', 'Model'), d.approval.pending.model], [uiText('用途', 'Purpose'), d.approval.pending.purpose], [uiText('提交次数', 'Submissions'), d.approval.pending.requests != null ? uiText(`${d.approval.pending.requests} 次`, `${d.approval.pending.requests} times`) : ''], [uiText('计费秒数', 'Billed seconds'), d.approval.pending.billedSeconds != null ? uiText(`${d.approval.pending.billedSeconds} 秒`, `${d.approval.pending.billedSeconds}s`) : ''], [uiText('预估费用', 'Estimated cost'), d.approval.pending.estimatedCost != null ? String(d.approval.pending.estimatedCost) : uiText('供应商未提供', 'Not provided by provider')]])),
          h('p', { key: 'n', className: 'cfp-note' }, uiText('在对话中确认这笔费用后，助手才会继续提交；本面板只读，不会发起任何计费请求。', 'The assistant submits only after you confirm this cost in chat; this panel is read-only and never triggers a paid request.'), d.approval.remaining > 1 ? uiText(` 本次还有 ${d.approval.remaining} 项待确认。`, ` ${d.approval.remaining} more items await confirmation.`) : '')]
          : h('p', { className: 'cfp-empty' }, state('approval') === 'skipped' ? uiText('本次无需付费确认。', 'No paid confirmation is needed for this job.') : uiText('尚未到付费确认。', 'Paid confirmation has not been reached yet.'));
        case 'video': return [
          kv([[uiText('模型', 'Model'), d.video.model], [uiText('分辨率', 'Resolution'), d.video.resolution], [uiText('原生口型', 'Native lip sync'), d.video.audioEnabled == null ? '' : d.video.audioEnabled ? uiText('开启', 'On') : uiText('关闭', 'Off')], [uiText('任务 ID', 'Job ID'), d.video.taskId]]),
          d.video.submittedAt ? h('p', { key: 'w', className: 'cfp-note' }, uiText(`已提交，等待 ${runningClock(d.video.submittedAt, now)}`, `Submitted, waiting ${runningClock(d.video.submittedAt, now)}`), d.video.pollingSince && d.video.pollingSince !== d.video.submittedAt ? uiText(`（轮询自 ${clock(Date.parse(d.video.pollingSince))}）`, ` (polling since ${clock(Date.parse(d.video.pollingSince))})`) : '', uiText('。计时每秒走动；耗时由视频模型决定，这里不显示估算进度。', '. The timer ticks every second; duration depends on the video model, so no estimated progress is shown here.')) : state('video') === 'active' ? h('p', { key: 's', className: 'cfp-note' }, uiText('正在提交视频任务…', 'Submitting video job…')) : h('p', { key: 'e', className: 'cfp-empty' }, uiText('尚未提交视频任务。', 'No video job has been submitted yet.')),
          d.video.submissionUncertain ? h('p', { key: 'u', className: 'cfp-warning', role: 'status' }, uiText('上次提交结果未知，可能已计费：请在对话中核对回执，勿直接重试。', 'The last submission outcome is unknown and may have been billed: verify the receipt in chat before retrying.')) : null];
        case 'quality': return [
          kv([[uiText('内容质检', 'Content QA'), qualityText(d.quality.status) || d.quality.status || uiText('未出具', 'Not available')], [uiText('台词语检', 'Dialogue check'), d.quality.dialogue.pass == null ? uiText('无对白或未执行', 'No dialogue or not run') : d.quality.dialogue.pass ? uiText('通过', 'Passed') : uiText('未通过', 'Failed')], [uiText('台词完整率', 'Dialogue recall'), d.quality.dialogue.recall ?? ''], [uiText('台词纯净率', 'Dialogue precision'), d.quality.dialogue.precision ?? ''], [uiText('时长', 'Duration'), d.quality.technical.duration != null ? uiText(`${Number(d.quality.technical.duration).toFixed(1)} 秒`, `${Number(d.quality.technical.duration).toFixed(1)}s`) : ''], [uiText('画幅', 'Dimensions'), d.quality.technical.width ? `${d.quality.technical.width}×${d.quality.technical.height}` : ''], [uiText('原生音轨', 'Native audio'), d.quality.technical.nativeAudio == null ? '' : d.quality.technical.nativeAudio ? uiText('有', 'Yes') : uiText('无', 'No')], [uiText('字幕', 'Subtitles'), d.quality.subtitlesBurned ? uiText('已烧录', 'Burned in') : '']]),
          d.quality.issues.length ? h('div', { key: 'i', className: 'cfp-issues' }, h('b', null, uiText('问题', 'Issues')), list(d.quality.issues)) : null,
          d.quality.dialogue.errors.length ? h('div', { key: 'd', className: 'cfp-issues' }, h('b', null, uiText('语检明细', 'Dialogue check details')), list(d.quality.dialogue.errors)) : null,
          d.quality.warnings.length ? h('div', { key: 'w', className: 'cfp-issues' }, h('b', null, uiText('降级记录', 'Fallback log')), list(d.quality.warnings.map(w => uiText(`${stageText(w.stage)}：${w.reason}`, `${stageText(w.stage)}: ${w.reason}`)))) : null];
        case 'delivery': return [
          kv([[uiText('结果', 'Result'), d.delivery.deliveredAt ? d.delivery.qualityStage === 'finished_with_issues' ? uiText('已交付（带有质检问题）', 'Delivered (with QA issues)') : uiText('已交付', 'Delivered') : d.delivery.published ? uiText('已生成 · 等待发送到对话', 'Generated · waiting to be sent to chat') : d.status === 'done' ? uiText('已生成 · 附件未发布', 'Generated · attachment not published') : uiText('尚未交付', 'Not delivered yet')], [uiText('成片', 'Video'), d.delivery.artifact?.name], [uiText('大小', 'Size'), d.delivery.artifact?.bytes != null ? bytes(d.delivery.artifact.bytes) : ''], [uiText('完成时间', 'Finished at'), d.delivery.finishedAt ? clock(Date.parse(d.delivery.finishedAt)) : ''], [uiText('附件送达', 'Attachment delivered'), d.delivery.deliveredAt ? clock(when(d.delivery.deliveredAt)) : '']]),
          h('p', { key: 'n', className: 'cfp-note' }, uiText('成片通过对话附件交付：显示「等待发送到对话」时，在对话里让助手查询一次任务进度，成片就会以附件出现在对话中；「附件送达」有时刻才算真正交到你手上。', 'Videos are delivered as chat attachments: when it says “waiting to be sent to chat”, ask the assistant to check job progress once and the video will appear as an attachment; it is truly delivered only when “attachment delivered” shows a time.'))];
        default: return null;
      }
    }
    const stamp = ts => { const d = new Date(ts); return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };
    const NODE_TONE = { done: 'done', active: 'active', held: 'held', failed: 'broken', skipped: 'idle', waiting: 'idle' };
    // The mark at the left of a pipeline row stands for the state of that node alone.
    function NodeMark({ state }) {
      const svg = { className: 'cfp-mark', width: 16, height: 16, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
      if (state === 'done') return h('svg', svg, h('circle', { cx: 8, cy: 8, r: 7, fill: 'currentColor', stroke: 'none' }), h('path', { d: 'm5.2 8.2 1.9 1.9 3.7-4.1', stroke: '#fff', strokeWidth: 1.6 }));
      if (state === 'active') return h('svg', svg, h('circle', { cx: 8, cy: 8, r: 6.5, opacity: 0.25 }), h('path', { className: 'cfp-spin', d: 'M8 1.5a6.5 6.5 0 0 1 6.5 6.5' }));
      if (state === 'held') return h('svg', svg, h('circle', { cx: 8, cy: 8, r: 6.5 }), h('path', { d: 'M8 4.5V8l2.4 1.6' }));
      if (state === 'failed') return h('svg', svg, h('circle', { cx: 8, cy: 8, r: 7, fill: 'currentColor', stroke: 'none' }), h('path', { d: 'm5.6 5.6 4.8 4.8M10.4 5.6l-4.8 4.8', stroke: '#fff', strokeWidth: 1.6 }));
      if (state === 'skipped') return h('svg', svg, h('circle', { cx: 8, cy: 8, r: 6.5, strokeDasharray: '2.4 2.6' }));
      return h('svg', svg, h('circle', { cx: 8, cy: 8, r: 6.5 }));
    }
    function Pipeline({ feed, loadDetail, ui }) {
      if (ui) useUi(ui);
      const snapshot = React.useSyncExternalStore(feed.subscribe, feed.getSnapshot);
      const [picked, setPicked] = React.useState('');
      const [manual, setManual] = React.useState({ jobId: '', nodeId: '' });
      const [detail, setDetail] = React.useState({ jobId: '', status: 'idle', value: null, message: '' });
      const [expanded, setExpanded] = React.useState(0);
      const [copied, setCopied] = React.useState(false);
      const jobs = snapshot.jobs;
      // 自动跟随「最近创建」的活跃任务：如果按 updatedAt 挑选，一个还在跑的旧任务每保存一次
      // 就跳回队首，同会话连发多个任务时面板会在任务间跳变或卡在旧任务上。手选任务永远优先。
      const job = jobs.find(item => item.jobId === picked) || jobs.filter(item => ACTIVE_JOBS.has(item.status)).sort((a, b) => b.createdAt - a.createdAt)[0] || jobs[0];
      const nodes = job ? pipelineNodes(job) : PIPELINE.map(([id, label]) => ({ id, label: localText(label), state: 'waiting', since: '', stage: '' }));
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
      const view = { expanded, setExpanded, copied, setCopied, select: id => setManual({ jobId: job?.jobId || '', nodeId: id }) };
      const tone = job && jobTone(job);
      // The step count is read off the node states: finished steps over the steps this job will run.
      const finished = nodes.filter(node => node.state === 'done').length, planned = nodes.filter(node => node.state !== 'skipped').length;
      const lastRun = node => [...(job?.operations || [])].reverse().find(op => stageNode(op.stage) === node.id);
      const fresh = snapshot.status === 'error' ? uiText('连接中断 · 自动重试中', 'Disconnected · retrying automatically') : snapshot.status === 'loading' && !jobs.length ? uiText('正在读取…', 'Loading…') : snapshot.updatedAt ? uiText(`更新于 ${stamp(snapshot.updatedAt)}`, `Updated at ${stamp(snapshot.updatedAt)}`) : '';
      const live = node => node.state === 'active' || node.state === 'held';
      const current = nodes.find(node => node.id === nodeId);
      return h('div', { className: 'cfp' }, h('style', null, pipelineStyles),
        h('div', { className: 'cfp-eyebrow' }, uiText('CLIPFORGE · 制作进度', 'CLIPFORGE · Production progress')),
        !jobs.length && h('div', { className: 'cfp-hero', 'data-tone': snapshot.status === 'error' ? 'broken' : 'idle', role: 'status' },
          h('span', { className: 'cfp-hero-icon' }, h(ProgressGlyph, { size: 22 })),
          h('strong', null, snapshot.status === 'error' ? uiText('无法读取任务记录', 'Could not load job records') : snapshot.status === 'idle' ? uiText('正在读取任务记录', 'Loading job records') : uiText('还没有任务', 'No jobs yet')),
          h('p', null, snapshot.status === 'error' ? uiText(`无法读取任务记录：${snapshot.message}`, `Could not load job records: ${snapshot.message}`) : snapshot.status === 'idle' ? uiText('任务记录会显示在这里。', 'Job records will appear here.') : uiText('在对话中发送商品链接或上传商品图即可开始，进度会实时显示在这里。', 'Send a product link or upload product images in chat to start; progress is shown here in real time.'))),
        jobs.length && job && h('div', { className: 'cfp-body' },
          h('div', { className: 'cfp-panel cfp-head' },
            h('label', { className: 'cfp-pick' }, h('span', { className: 'cfp-sr' }, uiText('任务', 'Job')),
              h('select', { 'aria-label': uiText('任务', 'Job'), value: job.jobId, onChange: event => { setPicked(event.target.value); setManual({ jobId: '', nodeId: '' }); } },
                jobs.slice(0, 30).map(item => h('option', { key: item.jobId, value: item.jobId }, `${item.title} · ${jobStatusText(item.status)}`)))),
            h('p', { className: 'cfp-head-meta' }, [modeName(job.adMode), job.durationSec ? uiText(`${job.durationSec} 秒`, `${job.durationSec}s`) : '', clock(job.createdAt)].filter(Boolean).join(' · ')),
            h('div', { className: 'cfp-head-foot' },
              h('span', { className: 'cfp-pill', 'data-tone': job.status === 'awaiting_approval' ? 'held' : tone, 'data-pulse': ACTIVE_JOBS.has(job.status) ? 'true' : undefined }, jobStatusText(job.status)),
              h('span', { className: 'cfp-steps' }, uiText(`已完成 ${finished}/${planned} 步`, `${finished}/${planned} steps done`)),
              h('span', { className: 'cfp-fresh', role: 'status', 'data-tone': snapshot.status === 'error' ? 'broken' : snapshot.status === 'loading' ? 'loading' : 'live' }, fresh))),
          job.error && h('p', { className: 'cfp-error', role: 'status' }, job.error),
          h('ol', { className: 'cfp-nodes', 'aria-label': uiText('制作流程', 'Production pipeline') }, nodes.map(node => {
            const liveNode = node.state === 'active', run = node.state === 'done' ? lastRun(node) : undefined;
            const taken = !run?.startedAt || !run?.finishedAt ? '' : Date.parse(run.finishedAt) - Date.parse(run.startedAt) < 1000 ? uiText('不足 1 秒', '<1s') : elapsed(run.startedAt, Date.parse(run.finishedAt));
            const runningFor = liveNode && node.since ? runningClock(node.since, now) : '';
            return h('li', { key: node.id, 'data-state': node.state, 'data-reached': node.state === 'done' || node.state === 'active' }, h('button', { type: 'button', className: 'cfp-node', 'data-state': node.state, 'aria-current': node.id === nodeId ? 'step' : undefined, 'aria-label': uiText(`${node.label}：${stateLabel(node)}`, `${node.label}: ${stateLabel(node)}`), onClick: () => view.select(node.id) },
              h('span', { className: 'cfp-dot', 'data-state': node.state, 'aria-hidden': true }, h(NodeMark, { state: node.state })),
              h('span', { className: 'cfp-node-main' }, h('span', { className: 'cfp-node-label' }, node.label),
                liveNode && node.id !== 'approval' && node.stage ? h('span', { className: 'cfp-node-stage' }, stageText(node.stage)) : null,
                liveNode && node.id === 'approval' ? h('span', { className: 'cfp-node-stage' }, uiText('等待你确认费用', 'Waiting for your cost confirmation')) : null),
              h('span', { className: 'cfp-node-state', title: taken ? uiText(`本步用时 ${taken}`, `Step time ${taken}`) : undefined }, runningFor || taken || stateLabel(node))));
          })),
          h('div', { className: 'cfp-detail-wrap' },
            h('div', { className: 'cfp-detail-head' }, h('h4', null, current.label), h('span', { className: 'cfp-pill', 'data-tone': NODE_TONE[current.state], 'data-pulse': live(current) ? 'true' : undefined }, stateLabel(current))),
            h('section', { className: 'cfp-detail', 'aria-label': uiText(current.label + '详情', current.label + ' details'), 'aria-live': 'polite' },
              detail.value && detail.jobId === job.jobId ? nodeDetail(nodeId, detail.value, nodes, now, view)
                : detail.status === 'error' ? h('p', { className: 'cfp-empty', role: 'status' }, uiText(`无法读取任务详情：${detail.message}`, `Could not load job details: ${detail.message}`))
                : h('div', { className: 'cfp-skeleton', role: 'status', 'aria-label': uiText('正在读取…', 'Loading…') }, h('span', { style: { width: '42%' } }), h('span', { style: { width: '88%' } }), h('span', { style: { width: '70%' } }))))));
    }
    // The tool card sits in the conversation stream, outside the progress tab: it carries its own sheet.
    const toolStyles = `.cfp-tool{--cfp-accent:var(--dsw-alias-brand-primary,#356cf4);--cfp-ok:var(--dsw-alias-state-success-primary,#3fb27f);--cfp-warn:var(--dsw-alias-state-warn-primary,#e8a354);--cfp-bad:var(--dsw-alias-state-error-primary,#d95c5c);--cfp-ok-ink:#2f9e74;--cfp-warn-ink:#b97a2a;--cfp-bad-ink:#c2410c;--cfp-live:#2f62f3;--cfp-live-ink:#2456e0;--cfp-ink:var(--dsw-alias-label-primary,#1d2433);--cfp-ink-2:var(--dsw-alias-label-secondary,#6b7486);--cfp-ink-3:var(--dsw-alias-label-tertiary,#98a1b3);--cfp-line:var(--dsw-alias-border-l4,#e6e8ee);--cfp-line-2:var(--dsw-alias-border-l2,#cfd5e0);--cfp-card:var(--dsw-alias-bg-layer-1,#fff);--cfp-field:var(--dsw-alias-bg-layer-2,#f6f7fa);--cfp-soft:var(--dsw-alias-interactive-bg-hover,#f4f5f9);}
.cfp-tool *{box-sizing:border-box}
.cfp-tool{display:flex;align-items:center;gap:8px;min-width:0;height:calc(24px + var(--dsh-content-font-delta,0px));font-size:var(--dsh-content-font-size-secondary,13px);color:var(--cfp-ink-2);font-family:inherit}
.cfp-tool-text{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.cfp-tool-time{font-variant-numeric:tabular-nums}
.cfp-tool-live{display:inline-flex;flex:none;width:6px;height:6px;border-radius:50%;background:var(--cfp-live);animation:cfp-pulse 2s ease-in-out infinite}
.cfp .cfp-tool-link,.cfp-tool-link{flex:none;border:.5px solid var(--cfp-line-2);border-radius:999px;background:var(--dsw-alias-bg-base,#fff);color:var(--cfp-ink-2);font:inherit;font-size:11px;line-height:16px;height:auto;padding:2px 8px;cursor:pointer;transition:background .15s,color .15s}
.cfp-tool-link:hover{background:var(--dsw-alias-interactive-bg-hover-solid,#eceef3);color:var(--cfp-ink)}
@keyframes cfp-pulse{0%,100%{opacity:1}50%{opacity:.3}}
body[data-ds-dark-theme] .cfp-tool{--cfp-ok-ink:#5fd0a5;--cfp-warn-ink:#e8b56a;--cfp-bad-ink:#ff8f6b;--cfp-live:#6b86ff;--cfp-live-ink:#93a9ff}
@media(prefers-reduced-motion:reduce){.cfp-tool *{animation:none!important;transition:none!important}}
`;
    function ToolProgress({ feed, reveal, toolName, ui }) {
      if (ui) useUi(ui);
      const snapshot = React.useSyncExternalStore(feed.subscribe, feed.getSnapshot);
      React.useEffect(() => { if (toolName !== 'clipforge_commerce_status') reveal(); }, [toolName]);
      // 与进度面板同一规则：跟最近创建的活跃任务，不被旧任务的保存顶掉。
      const job = snapshot.jobs.filter(item => ACTIVE_JOBS.has(item.status)).sort((a, b) => b.createdAt - a.createdAt)[0] || snapshot.jobs[0];
      const current = job && pipelineNodes(job).find(node => node.state === 'active');
      const live = Boolean(job && ACTIVE_JOBS.has(job.status));
      const now = useClock(live);
      const wait = live && current?.since ? runningClock(current.since, now) : '';
      return h('div', { className: 'cfp-tool' }, h('style', null, toolStyles),
        job ? h('span', { className: current ? 'cfp-tool-live' : '', 'aria-hidden': true }) : null,
        h('span', { className: 'cfp-tool-text' }, job ? `${job.title} · ${current ? (current.id === 'approval' ? uiText('等待确认费用', 'Waiting for cost confirmation') : stageText(current.stage)) : jobStatusText(job.status)}` : uiText('电商广告任务', 'Commerce ads job'), wait ? h('span', { className: 'cfp-tool-time' }, ` · ${wait}`) : null),
        h('button', { type: 'button', className: 'cfp-tool-link', onClick: reveal }, uiText('查看进度', 'View progress')));
    }
    // Colours come from the DSH theme tokens with light fallbacks, so the tab follows the host theme.
    const pipelineStyles = `
.cfp,.cfp-tool{--cfp-accent:var(--dsw-alias-brand-primary,#356cf4);--cfp-ok:var(--dsw-alias-state-success-primary,#3fb27f);--cfp-warn:var(--dsw-alias-state-warn-primary,#e8a354);--cfp-bad:var(--dsw-alias-state-error-primary,#d95c5c);--cfp-ok-ink:#2f9e74;--cfp-warn-ink:#b97a2a;--cfp-bad-ink:#c2410c;--cfp-live:#2f62f3;--cfp-live-ink:#2456e0;--cfp-ink:var(--dsw-alias-label-primary,#1d2433);--cfp-ink-2:var(--dsw-alias-label-secondary,#6b7486);--cfp-ink-3:var(--dsw-alias-label-tertiary,#98a1b3);--cfp-line:var(--dsw-alias-border-l4,#e6e8ee);--cfp-line-2:var(--dsw-alias-border-l2,#cfd5e0);--cfp-card:var(--dsw-alias-bg-layer-1,#fff);--cfp-field:var(--dsw-alias-bg-layer-2,#f6f7fa);--cfp-soft:var(--dsw-alias-interactive-bg-hover,#f4f5f9);}
.cfp{box-sizing:border-box;display:flex;flex-direction:column;gap:12px;min-height:100%;padding:14px 14px 18px;color:var(--cfp-ink);font:calc(12.5px + var(--dsh-content-font-delta,0px))/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",sans-serif;-webkit-font-smoothing:antialiased}
.cfp-body{display:flex;flex-direction:column;gap:12px;min-width:0}
.cfp *{box-sizing:border-box}
.cfp-eyebrow{display:flex;align-items:center;gap:10px;font-size:10px;letter-spacing:.16em;font-weight:600;color:var(--cfp-ink-3);white-space:nowrap}
.cfp-eyebrow:after{content:'';flex:1;height:1px;background:var(--cfp-line)}
.cfp-panel{min-width:0;border:1px solid var(--cfp-line);border-radius:12px;background:var(--cfp-card);box-shadow:0 1px 2px #14203c0a,0 10px 24px -18px #14203c59}
.cfp-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.cfp-pick{position:relative;display:block}
.cfp-pick select{appearance:none;-webkit-appearance:none;width:100%;height:34px;margin:0;padding:0 32px 0 12px;border:1px solid var(--cfp-line-2);border-radius:9px;background:var(--cfp-field);color:var(--cfp-ink);font:inherit;font-size:13px;font-weight:600;white-space:nowrap;text-overflow:ellipsis;cursor:pointer;transition:border-color .15s,box-shadow .15s,background .15s}
.cfp-pick select:hover:not(:disabled){border-color:color-mix(in srgb,var(--cfp-accent) 45%,var(--cfp-line-2));background:var(--cfp-card)}
.cfp-pick select:focus-visible{outline:0;border-color:var(--cfp-accent);box-shadow:0 0 0 3px color-mix(in srgb,var(--cfp-accent) 22%,transparent)}
.cfp-pick:after{content:'';position:absolute;right:13px;top:14px;width:6px;height:6px;border-right:1.5px solid var(--cfp-ink-2);border-bottom:1.5px solid var(--cfp-ink-2);transform:rotate(45deg);pointer-events:none}
.cfp-pick:focus-within:after{border-color:var(--cfp-accent)}
.cfp-head{display:flex;flex-direction:column;gap:9px;padding:12px;background:linear-gradient(135deg,color-mix(in srgb,var(--cfp-accent) 5%,var(--cfp-card)),var(--cfp-card) 62%)}
.cfp-head-meta{margin:0;font-size:11.5px;color:var(--cfp-ink-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cfp-head-foot{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.cfp-pill{--p:var(--cfp-ink-3);display:inline-flex;align-items:center;gap:5px;height:20px;padding:0 8px 0 7px;border-radius:999px;font-size:11px;font-weight:600;line-height:1;white-space:nowrap;background:color-mix(in srgb,var(--p) 13%,transparent);color:var(--p)}
.cfp-pill:before{content:'';width:5px;height:5px;border-radius:50%;background:currentColor}
.cfp-pill[data-tone=done]{--p:var(--cfp-ok-ink)}
.cfp-pill[data-tone=active]{--p:var(--cfp-warn-ink)}
.cfp-pill[data-tone=held]{--p:var(--cfp-warn-ink)}
.cfp-pill[data-tone=broken]{--p:var(--cfp-bad-ink)}
.cfp-pill[data-tone=active]{--p:var(--cfp-live-ink);--p-fill:var(--cfp-live)}
.cfp-pill[data-pulse]:before{animation:cfp-pulse 2s ease-in-out infinite}
.cfp-steps{font-size:11.5px;color:var(--cfp-ink-2);font-variant-numeric:tabular-nums;white-space:nowrap}
.cfp-fresh{--p:var(--cfp-ok);margin-left:auto;display:inline-flex;align-items:center;gap:5px;font-size:10.5px;color:var(--cfp-ink-3);font-variant-numeric:tabular-nums;white-space:nowrap}
.cfp-fresh:before{content:'';width:6px;height:6px;border-radius:50%;background:var(--p)}
.cfp-fresh[data-tone=live]:before{animation:cfp-pulse 2.4s ease-in-out infinite}
.cfp-fresh[data-tone=loading]{--p:var(--cfp-warn)}
.cfp-fresh[data-tone=broken]{--p:var(--cfp-bad);color:var(--cfp-bad-ink)}
.cfp-sub{margin:0;font-size:11.5px;color:var(--cfp-ink-2)}
.cfp-error{margin:0;padding:8px 10px;border-radius:9px;background:color-mix(in srgb,var(--cfp-bad) 10%,transparent);color:var(--cfp-bad-ink);font-size:11.5px;line-height:1.6;word-break:break-word}
.cfp-nodes{list-style:none;margin:0;padding:4px;display:flex;flex-direction:column}
.cfp-nodes li{position:relative}
.cfp-nodes li:not(:last-child):before{content:'';position:absolute;left:19.5px;top:27px;width:1px;height:calc(100% - 17px);background:var(--cfp-line-2);border-radius:1px}
.cfp-nodes li:not(:last-child)[data-reached=true]:before{background:color-mix(in srgb,var(--cfp-ok) 60%,var(--cfp-line))}
.cfp-nodes li:not(:last-child)[data-state=active]:before{background:linear-gradient(180deg,var(--cfp-live),color-mix(in srgb,var(--cfp-live) 20%,var(--cfp-line)))}
.cfp .cfp-node{display:grid;grid-template-columns:16px minmax(0,1fr) auto;align-items:start;gap:10px;width:100%;min-height:40px;margin:0;padding:8px 10px 8px 8px;border:0;border-radius:9px;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer;transition:background .15s}
.cfp .cfp-node:hover{background:var(--cfp-soft)}
.cfp .cfp-node:focus-visible{outline:2px solid var(--cfp-accent);outline-offset:-2px}
.cfp .cfp-node[aria-current]:not([data-state=active]){background:color-mix(in srgb,var(--cfp-accent) 9%,transparent)}
.cfp .cfp-node[data-state=active]{position:relative;background:linear-gradient(90deg,color-mix(in srgb,var(--cfp-live) 12%,transparent),color-mix(in srgb,var(--cfp-live) 4%,transparent) 72%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--cfp-live) 10%,transparent)}
.cfp .cfp-node[data-state=active]:after{content:'';position:absolute;left:0;top:10px;bottom:10px;width:2px;border-radius:2px;background:linear-gradient(180deg,color-mix(in srgb,var(--cfp-live) 55%,white),var(--cfp-live));animation:cfp-breathe 2.4s ease-in-out infinite}
@keyframes cfp-breathe{0%,100%{opacity:.5}50%{opacity:1}}
.cfp-dot[data-state=active]{color:var(--cfp-live)}
.cfp-dot[data-state=held]{color:var(--cfp-warn)}
.cfp-dot{position:relative;display:block;width:16px;height:16px;margin-top:2px;color:var(--cfp-line-2);flex:none}
.cfp-dot[data-state=active]{color:var(--cfp-live);animation:cfp-breathe 2.4s ease-in-out infinite}
.cfp-dot[data-state=held]{color:var(--cfp-warn);animation:cfp-breathe 3.6s ease-in-out infinite}
.cfp-dot[data-state=done]{color:var(--cfp-ok)}
.cfp-dot[data-state=failed]{color:var(--cfp-bad)}
.cfp-mark{display:block;transition:color .2s}
.cfp-mark .cfp-spin{transform-box:view-box;transform-origin:8px 8px;animation:cfp-rotate .9s linear infinite}
.cfp-node-main{min-width:0;display:flex;flex-direction:column;gap:1px}
.cfp-node-label{font-size:13px;font-weight:600;line-height:20px;color:var(--cfp-ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cfp-node[data-state=waiting] .cfp-node-label,.cfp-node[data-state=skipped] .cfp-node-label{font-weight:500;color:var(--cfp-ink-2)}
.cfp-node[data-state=skipped] .cfp-node-label{color:var(--cfp-ink-3)}
.cfp-node-stage{font-size:11px;line-height:16px;color:var(--cfp-ink-2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cfp-node-state{font-size:11px;line-height:20px;color:var(--cfp-ink-3);white-space:nowrap;font-variant-numeric:tabular-nums}
.cfp-node[data-state=active] .cfp-node-state{color:var(--cfp-live-ink);font-weight:600}
.cfp-node[data-state=held] .cfp-node-state{color:var(--cfp-warn-ink);font-weight:600}
.cfp-node[data-state=active] .cfp-node-stage{color:var(--cfp-live-ink);opacity:.85}
.cfp-node[data-state=failed] .cfp-node-state{color:var(--cfp-bad-ink);font-weight:600}
.cfp-detail-wrap{display:flex;flex-direction:column;gap:6px;min-width:0}
.cfp-detail-head{display:flex;align-items:center;gap:8px;min-height:20px;padding:0 4px}
.cfp-detail-head h4{margin:0;font-size:13px;font-weight:650;color:var(--cfp-ink)}
.cfp-detail{padding:12px;border:1px solid var(--cfp-line);border-radius:12px;background:var(--cfp-card);box-shadow:0 1px 2px #14203c0a;display:flex;flex-direction:column;gap:10px;min-width:0}
.cfp-detail h4{margin:0;font-size:14px;font-weight:650}
.cfp-kv{margin:0;display:grid;grid-template-columns:auto minmax(0,1fr);gap:6px 12px;font-size:12px}
.cfp-kv dt{color:var(--cfp-ink-2);white-space:nowrap}
.cfp-kv dd{margin:0;word-break:break-word;font-weight:500}
.cfp-text{margin:0;white-space:pre-wrap;word-break:break-word;font-size:12px;line-height:1.65}
.cfp-empty{margin:0;font-size:12px;color:var(--cfp-ink-3);line-height:1.65}
.cfp-note{margin:0;padding:8px 10px;border-radius:9px;background:var(--cfp-soft);color:var(--cfp-ink-2);font-size:11.5px;line-height:1.65}
.cfp-warning{margin:0;padding:8px 10px;border-radius:9px;background:color-mix(in srgb,var(--cfp-warn) 14%,transparent);color:var(--cfp-warn-ink);font-size:11.5px;line-height:1.65}
.cfp-card{padding:10px 12px;border:1px solid color-mix(in srgb,var(--cfp-warn) 28%,transparent);border-radius:10px;background:color-mix(in srgb,var(--cfp-warn) 10%,transparent);box-shadow:none}
.cfp-skeleton{display:flex;flex-direction:column;gap:10px;padding:2px 0}
.cfp-skeleton span{display:block;height:12px;border-radius:6px;background:linear-gradient(90deg,var(--cfp-soft) 25%,var(--cfp-line) 50%,var(--cfp-soft) 75%);background-size:200% 100%;animation:cfp-shimmer 1.4s linear infinite}
.cfp-hero{display:flex;flex-direction:column;align-items:center;text-align:center;gap:4px;padding:28px 16px;border:1px dashed var(--cfp-line-2);border-radius:12px;background:var(--cfp-card)}
.cfp-hero-icon{display:grid;place-items:center;width:44px;height:44px;margin-bottom:6px;border-radius:13px;background:color-mix(in srgb,var(--cfp-accent) 11%,transparent);color:var(--cfp-accent)}
.cfp-hero[data-tone=broken] .cfp-hero-icon{background:color-mix(in srgb,var(--cfp-bad) 12%,transparent);color:var(--cfp-bad-ink)}
.cfp-hero strong{font-size:13.5px;font-weight:650;color:var(--cfp-ink)}
.cfp-hero p{margin:0;max-width:260px;font-size:12px;line-height:1.7;color:var(--cfp-ink-2);word-break:break-word}
.cfp-thumbs{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.cfp-thumbs li{min-width:0;display:flex;flex-direction:column;gap:4px}
.cfp-thumbs li:has(.cfp-thumb[aria-expanded=true]){grid-column:1/-1}
.cfp .cfp-thumb{display:block;width:100%;aspect-ratio:3/4;margin:0;padding:0;border:1px solid var(--cfp-line);border-radius:9px;overflow:hidden;background:var(--cfp-soft);cursor:zoom-in;color:var(--cfp-ink-3);font:inherit;transition:border-color .15s,box-shadow .15s}
.cfp .cfp-thumb:hover:not(.cfp-thumb-missing){border-color:color-mix(in srgb,var(--cfp-accent) 45%,var(--cfp-line));box-shadow:0 0 0 3px color-mix(in srgb,var(--cfp-accent) 14%,transparent)}
.cfp .cfp-thumb[aria-expanded=true]{cursor:zoom-out;aspect-ratio:auto}
.cfp-thumb img{display:block;width:100%;height:100%;object-fit:cover;max-height:520px}
.cfp .cfp-thumb-missing{display:grid;place-items:center;aspect-ratio:3/4;cursor:default}
.cfp-thumb-caption{font-size:10.5px;line-height:1.5;color:var(--cfp-ink-2);word-break:break-word}
.cfp-thumb-desc{font-size:10.5px;line-height:1.5;color:var(--cfp-ink-3);display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.cfp-scenes{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
.cfp-scenes li{padding:8px 10px;border-radius:9px;background:var(--cfp-soft);display:flex;flex-direction:column;gap:4px}
.cfp-scene-head{font-size:11px;font-weight:600;color:var(--cfp-ink-2)}
.cfp-line{margin:0;padding-left:8px;border-left:2px solid var(--cfp-accent);font-size:12px;line-height:1.65}
.cfp-tags{display:flex;gap:4px;flex-wrap:wrap}
.cfp-tag{padding:1px 6px;border-radius:5px;background:var(--cfp-card);box-shadow:inset 0 0 0 1px var(--cfp-line);font-size:10px;color:var(--cfp-ink-2)}
.cfp-prompt{display:flex;flex-direction:column;gap:6px;min-width:0}
.cfp-prompt-head{display:flex;justify-content:space-between;align-items:center;font-size:11px;color:var(--cfp-ink-3)}
.cfp .cfp-link{border:0;background:transparent;margin:0;padding:2px 4px;color:var(--cfp-accent);font:inherit;font-size:11.5px;cursor:pointer;border-radius:6px;align-self:flex-start}
.cfp .cfp-link:hover{background:color-mix(in srgb,var(--cfp-accent) 10%,transparent)}
.cfp-pre{margin:0;padding:10px 12px;max-height:360px;overflow:auto;border-radius:9px;background:var(--cfp-soft);font:11.5px/1.6 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;white-space:pre-wrap;word-break:break-word;user-select:text}
.cfp-editor summary{cursor:pointer;font-size:11.5px;color:var(--cfp-ink-2)}
.cfp-issues{display:flex;flex-direction:column;gap:4px;font-size:11.5px;color:var(--cfp-bad-ink)}
.cfp-issues b{font-size:11.5px}
.cfp-list{margin:0;padding-left:16px;display:flex;flex-direction:column;gap:3px;word-break:break-word}
.cfp-title{display:inline-flex;align-items:center;gap:6px}
.cfp-breathe{display:inline-block;width:6px;height:6px;border-radius:50%;background:var(--cfp-live);box-shadow:0 0 0 3px color-mix(in srgb,var(--cfp-live) 10%,transparent);animation:cfp-pulse 2s ease-in-out infinite}
@keyframes cfp-pulse{0%,100%{opacity:1}50%{opacity:.35}}
@keyframes cfp-rotate{to{transform:rotate(360deg)}}
@keyframes cfp-shimmer{to{background-position:-200% 0}}
body[data-ds-dark-theme] .cfp{--cfp-ok-ink:#5fd0a5;--cfp-warn-ink:#e8b56a;--cfp-bad-ink:#ff8f6b;--cfp-live:#6b86ff;--cfp-live-ink:#93a9ff}
@media(prefers-reduced-motion:reduce){.cfp *,.cfp-mark .cfp-spin,.cfp-skeleton span,.cfp-pill[data-pulse]:before,.cfp-fresh:before,.cfp-node[data-state=active]:after,.cfp-breathe{animation:none!important;transition:none!important}}
`;
    return {
      inject: ['slots', 'configForms'],
      apply(ctx) {
        const scope = ctx.configForms.get('clipforge-commerce');
        let hostLocale;
        const ui = createUiStore(scope, () => hostLocale);
        ctx.inject(['locale'], localeCtx => {
          const service = (typeof localeCtx.get === 'function' ? localeCtx.get('locale') : undefined) || localeCtx.locale || localeCtx;
          hostLocale = service;
          return ui.attachLocale(service);
        });
        // The Host halves of the panel speak over the Harness connection RPC, never a second HTTP server.
        const connection = () => (typeof ctx.get === 'function' ? ctx.get('connection') : undefined) || ctx.connection;
        const rpc = createRpc(connection);
        const feed = createFeed(() => rpc('clipforge-commerce/jobs', null));
        const loadDetail = (jobId, signal) => rpc('clipforge-commerce/job', { jobId }, signal);
        const update = createUpdate(rpc);
        const content = () => h('div', { style: { height: '100%', overflow: 'auto' } }, h(Panel, { scope, jobFeed: feed, rpc, ui }));
        ctx.inject(['layout'], pageCtx => pageCtx.slots.inject('main', () => {
          const stopPage = pageCtx.slots.register({ name: 'main', key: 'clipforge-commerce' }, content);
          let stopSidebar = () => {};
          const mountSidebar = () => {
            stopSidebar();
            stopSidebar = pageCtx.slots.inject('sidebar.panellist', () => pageCtx.slots.register({
              name: 'sidebar.panellist', id: 'clipforge-commerce', order: 20, label: () => uiText('电商广告', 'Commerce ads'),
            }, () => h('svg', { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, 'aria-hidden': true },
              h('rect', { x: 3, y: 4, width: 18, height: 16, rx: 3 }), h('path', { d: 'm10 8 6 4-6 4Z' }))));
          };
          mountSidebar();
          const stopUi = ui.subscribe(mountSidebar);
          return () => { stopUi(); stopSidebar(); stopPage(); };
        }));
        // The progress tab lives in DSH's own right sidebar: a page type opened by kind, with its body and chip in that tab's slots.
        let reveal = () => {};
        ctx.inject(['sidebarRightTabs', 'sidebarRight', 'slots'], tabCtx => {
          reveal = () => { try { tabCtx.sidebarRight.openTab(PROGRESS_KIND, { revealIfOpened: true }); } catch {} };
          tabCtx.effect(() => {
            let stopTab = () => {};
            const mountTab = () => {
              stopTab();
              stopTab = tabCtx.sidebarRightTabs.register({ id: PROGRESS_TAB, kind: PROGRESS_KIND, title: () => uiText('制作进度', 'Production progress'), guide: [{ id: 'overview', order: 40, title: () => uiText('电商广告制作进度', 'Commerce ads production progress'), description: () => uiText('商品解析到交付的逐节点进度、提示词与质检', 'Node-by-node progress from product parsing to delivery, prompts, and QA'), icon: ProgressGlyph }] });
            };
            mountTab();
            const stopUi = ui.subscribe(mountTab);
            return () => { stopUi(); stopTab(); };
          });
          tabCtx.effect(() => tabCtx.slots.inject('sidebar.right.pane.tab.title', () => tabCtx.slots.register({ name: 'sidebar.right.pane.tab.title', key: PROGRESS_TAB }, () => h(ProgressTitle, { feed, ui }))));
          tabCtx.effect(() => tabCtx.slots.inject('sidebar.right.pane.tab', () => tabCtx.slots.register({ name: 'sidebar.right.pane.tab', key: PROGRESS_TAB }, () => h('div', { style: { height: '100%', overflow: 'auto' } }, h(Pipeline, { feed, loadDetail, ui })))));
          return () => { reveal = () => {}; };
        });
        // The commerce tool calls otherwise show as a generic row for minutes; each becomes a live line into the progress tab.
        ctx.inject(['slots'], toolCtx => {
          for (const toolName of ['clipforge_commerce_create', 'clipforge_commerce_resume', 'clipforge_commerce_status']) {
            toolCtx.slots.inject('tool.call.toolview', () => toolCtx.slots.register({ name: 'tool.call.toolview', key: toolName }, () => h(ToolProgress, { feed, reveal, toolName, ui })));
          }
        });
    // Effect showcase on the plugin's own detail page: each card plays while the pointer rests on it.
    const SHOWCASE_GROUPS = [
      { id: 'talking', mode: '电商口播', note: '主播手持商品讲解卖点，原生口型', cards: [
        { title: '咖啡机', clips: [{ name: 'talking-espresso', ratio: 9 / 16 }], meta: '30 秒' },
        { title: '免洗洗发巾', clips: [{ name: 'talking-towel', ratio: 9 / 16 }], meta: '15 秒 · 带字幕' },
        { title: '透明饮料手提袋', clips: [{ name: 'talking-tote', ratio: 9 / 16 }], meta: '15 秒 · 带字幕' }] },
      { id: 'remake', mode: '复刻爆款', note: '沿用原片的场景、光线和机位，换成新的商品和人物重拍', cards: [
        { title: 'LV OnTheGo 托特包', clips: [{ name: 'lv-original', ratio: 676 / 900, tag: '原片' }, { name: 'lv-remake', ratio: 676 / 900, tag: '复刻成片' }] },
        { title: '馋典贝 黄鱼酥', clips: [{ name: 'fish-original', ratio: 9 / 16, tag: '原片' }, { name: 'fish-remake', ratio: 9 / 16, tag: '复刻成片' }] }] },
      { id: 'fashion', mode: '时尚广告', note: '街头时装构图与材质特写，无口播', cards: [
        { title: '奶油色挂脖长裙', clips: [{ name: 'fashion-halter', ratio: 9 / 16 }], meta: '15 秒' },
        { title: '玫瑰金腕表', clips: [{ name: 'fashion-watch', ratio: 9 / 16 }], meta: '20 秒' }] },
    ];
    const showcaseStyles = `
.cf-show{--cfs-line:#e4e5ea;--cfs-tile:#f6f7f9;--cfs-ink:#1f2025;--cfs-muted:#7a7d87;--cfs-accent:#3a64e4;--cfs-stage:#101216;box-sizing:border-box;display:flex;flex-direction:column;gap:12px;margin:16px 0 0;color:var(--dsw-alias-label-primary,var(--cfs-ink));font:13px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif}
.cf-show *{box-sizing:border-box}
.cf-show-head{display:flex;align-items:center;gap:10px}
.cf-show-head h4{margin:0;font-size:14px;line-height:20px;font-weight:500}
.cf-show-hint{font-size:12px;color:var(--cfs-muted)}
.cf-show-sound{margin-left:auto;flex:none;display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 10px;border:1px solid var(--cfs-line);border-radius:8px;background:transparent;color:var(--cfs-ink);font-family:inherit;font-size:12px;line-height:1;cursor:pointer}
.cf-show-sound:hover{border-color:var(--cfs-accent);color:var(--cfs-accent)}
.cf-show-group{display:grid;grid-template-columns:200px minmax(0,1fr);gap:18px;align-items:start;padding:14px 16px;border:1px solid var(--cfs-line);border-radius:12px;background:var(--cfs-tile)}
.cf-show-mode{font-size:14px;line-height:20px;font-weight:600}
.cf-show-note{margin-top:4px;font-size:12px;line-height:1.6;color:var(--cfs-muted)}
.cf-show-cards{display:flex;flex-wrap:wrap;align-items:flex-start;gap:14px}
.cf-show-card{cursor:pointer;outline:none}
.cf-show-card:focus-visible .cf-show-frame{outline:2px solid var(--cfs-accent);outline-offset:2px}
.cf-show-frame{position:relative;border-radius:10px;overflow:hidden;background:var(--cfs-stage);box-shadow:0 1px 2px rgba(15,18,28,.08),0 6px 18px rgba(15,18,28,.10)}
.cf-show-row{display:flex}
.cf-show-stage{position:relative;flex:none;background:var(--cfs-stage)}
.cf-show-stage video{display:block;width:100%;height:100%;object-fit:cover}
.cf-show-tag{position:absolute;top:8px;left:8px;padding:1px 7px;border-radius:6px;background:rgba(12,14,20,.72);color:#fff;font-size:11px;line-height:18px}
.cf-show-badge{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);padding:3px 9px;border-radius:999px;background:rgba(12,14,20,.78);color:#fff;font-size:11px;line-height:18px;white-space:nowrap}
.cf-show-play{position:absolute;top:50%;left:50%;width:40px;height:40px;margin:-20px 0 0 -20px;border-radius:50%;background:rgba(12,14,20,.62);color:#fff;display:flex;align-items:center;justify-content:center;transition:opacity .15s,transform .15s}
.cf-show-play svg{width:18px;height:18px;margin-left:2px}
.cf-show-card:hover .cf-show-play,.cf-show-card:focus-visible .cf-show-play{opacity:0;transform:scale(1.12)}
.cf-show-caption{display:flex;align-items:baseline;gap:8px;margin-top:8px}
.cf-show-title{font-size:12.5px;font-weight:500}
.cf-show-meta{margin-left:auto;font-size:12px;color:var(--cfs-muted)}
body[data-ds-dark-theme] .cf-show{--cfs-line:#3a3b42;--cfs-tile:#23242b;--cfs-ink:#e6e7ea;--cfs-muted:#a3a6ae;--cfs-accent:#7d9bff;--cfs-stage:#0b0c10}
body[data-ds-dark-theme] .cf-show-frame{box-shadow:none}
@media(max-width:720px){.cf-show-group{grid-template-columns:1fr}}
`;
    const SHOWCASE_TEXT_EN = {
      groups: {
        talking: { mode: 'E-commerce talking', note: 'Presenter holds the product and explains selling points with native lip sync' },
        remake: { mode: 'Viral remake', note: 'Keep the original scene, lighting, and camera, then reshoot with a new product and presenter' },
        fashion: { mode: 'Fashion ad', note: 'Street-fashion composition and material close-ups, no dialogue' },
      },
      cards: {
        '咖啡机': { title: 'Espresso machine', meta: '30s' },
        '免洗洗发巾': { title: 'No-rinse shampoo towel', meta: '15s · subtitled' },
        '透明饮料手提袋': { title: 'Clear drink tote bag', meta: '15s · subtitled' },
        'LV OnTheGo 托特包': { title: 'LV OnTheGo tote' },
        '馋典贝 黄鱼酥': { title: 'Chandi Bei yellow croaker crisps' },
        '奶油色挂脖长裙': { title: 'Cream halter dress', meta: '15s' },
        '玫瑰金腕表': { title: 'Rose-gold watch', meta: '20s' },
      },
      tags: { '原片': 'Original', '复刻成片': 'Remake' },
    };
    const showcaseGroupText = group => {
      if (currentLanguage !== 'en') return group;
      const copy = SHOWCASE_TEXT_EN.groups[group.id] || {};
      return {
        ...group,
        mode: copy.mode || group.mode,
        note: copy.note || group.note,
        cards: group.cards.map(card => {
          const text = SHOWCASE_TEXT_EN.cards[card.title] || {};
          return {
            ...card,
            title: text.title || card.title,
            meta: text.meta ?? card.meta,
            clips: card.clips.map(clip => ({ ...clip, tag: clip.tag ? (SHOWCASE_TEXT_EN.tags[clip.tag] || clip.tag) : clip.tag })),
          };
        }),
      };
    };
    const showcaseCache = new Map();
    const loadShowcase = (rpc, name) => {
      if (!showcaseCache.has(name)) {
        showcaseCache.set(name, rpc('clipforge-commerce/showcase', { name }).then(file => ({
          url: URL.createObjectURL(new Blob([Uint8Array.from(atob(file.bytes), char => char.charCodeAt(0))], { type: file.type })),
        })).catch(error => { showcaseCache.delete(name); throw error; }));
      }
      return showcaseCache.get(name);
    };
    function ShowcaseCard({ rpc, card, sound, onSoundBlocked, tall }) {
      const videos = React.useRef([]);
      const hovered = React.useRef(false);
      const [state, setState] = React.useState(() => card.clips.map(() => ({ poster: null, loading: false, failed: false })));
      const patch = (index, change) => setState(list => list.map((item, at) => at === index ? { ...item, ...change } : item));
      React.useEffect(() => {
        let live = true;
        card.clips.forEach((clip, index) => loadShowcase(rpc, `${clip.name}.jpg`).then(
          file => { if (live) patch(index, { poster: file.url }); },
          () => { if (live) patch(index, { failed: true }); }));
        return () => { live = false; };
      }, []);
      React.useEffect(() => { for (const video of videos.current) if (video) video.muted = !sound; }, [sound]);
      const start = video => {
        video.muted = !sound;
        if (sound) video.play().catch(() => {
          // Without a click the browser may refuse sound; the card then plays silently and says so.
          video.muted = true;
          video.play().catch(() => {});
          onSoundBlocked();
        });
        else video.play().catch(() => {});
      };
      const play = async () => {
        hovered.current = true;
        await Promise.all(card.clips.map(async (clip, index) => {
          if (videos.current[index]?.src) return;
          patch(index, { loading: true });
          try {
            const file = await loadShowcase(rpc, `${clip.name}.mp4`);
            if (videos.current[index]) videos.current[index].src = file.url;
            patch(index, { loading: false, failed: false });
          } catch { patch(index, { loading: false, failed: true }); }
        }));
        if (hovered.current) for (const video of videos.current) if (video?.src) start(video);
      };
      const stop = () => { hovered.current = false; for (const video of videos.current) video?.pause(); };
      const ended = () => {
        const list = videos.current.filter(video => video?.src);
        if (!list.every(video => video.ended)) return;
        for (const video of list) video.currentTime = 0;
        if (hovered.current) for (const video of list) start(video);
      };
      const height = tall ? 352 : 236;
      return h('div', { className: 'cf-show-card', tabIndex: 0, onPointerEnter: play, onPointerLeave: stop, onFocus: play, onBlur: stop,
        'aria-label': uiText(`${card.title}，悬停或聚焦播放`, `Hover or focus to play ${card.title}`) },
        h('div', { className: 'cf-show-frame' },
          h('div', { className: 'cf-show-row' }, card.clips.map((clip, index) => h('div', { key: clip.name, className: 'cf-show-stage', style: { width: Math.round(height * clip.ratio), height } },
            h('video', { ref: node => { videos.current[index] = node; }, poster: state[index].poster, preload: 'none', playsInline: true, muted: !sound, onEnded: ended }),
            clip.tag ? h('span', { className: 'cf-show-tag' }, clip.tag) : null,
            state[index].loading ? h('span', { className: 'cf-show-badge' }, uiText('正在加载…', 'Loading…')) : null,
            state[index].failed ? h('span', { className: 'cf-show-badge' }, uiText('暂时无法播放', 'Temporarily unavailable')) : null))),
          !state.some(item => item.loading || item.failed) ? h('span', { className: 'cf-show-play', 'aria-hidden': 'true' },
            h('svg', { viewBox: '0 0 24 24', fill: 'currentColor' }, h('path', { d: 'M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z' }))) : null),
        h('div', { className: 'cf-show-caption' }, h('span', { className: 'cf-show-title' }, card.title), card.meta ? h('span', { className: 'cf-show-meta' }, card.meta) : null));
    }
    function DetailShowcase({ subject, rpc, ui }) {
      if (ui) useUi(ui);
      const mine = (subject?.kind === 'bundle' || subject?.kind === 'row') && subject.pkg?.name === 'dsh-clipforge-commerce';
      return mine ? h(ShowcaseSection, { rpc, ui }) : null;
    }
    function ShowcaseSection({ rpc, ui }) {
      if (ui) useUi(ui);
      const [sound, setSound] = React.useState(true);
      return h('section', { className: 'cf-show', 'data-plugin-showcase': '' }, h('style', null, showcaseStyles),
        h('div', { className: 'cf-show-head' }, h('h4', null, uiText('效果展示', 'Showcase')), h('span', { className: 'cf-show-hint' }, uiText('鼠标悬停播放，移开暂停', 'Hover to play, move away to pause')),
          h('button', { type: 'button', className: 'cf-show-sound', 'aria-pressed': sound, onClick: () => setSound(!sound) }, sound ? uiText('声音：开', 'Sound: on') : uiText('声音：关', 'Sound: off'))),
        SHOWCASE_GROUPS.map(rawGroup => { const group = showcaseGroupText(rawGroup); return h('div', { key: group.id, className: 'cf-show-group' },
          h('div', null, h('div', { className: 'cf-show-mode' }, group.mode), h('div', { className: 'cf-show-note' }, group.note)),
          h('div', { className: 'cf-show-cards' }, group.cards.map(card =>
            h(ShowcaseCard, { key: card.title, rpc, card, sound, tall: group.id !== 'remake', onSoundBlocked: () => setSound(false) })))); }));
    }
        // The Host's own version check asks the registry the profile is configured for and does not know the plugin
        // source, so the plugin's page gets its check and its Versions section from the plugin itself.
        ctx.inject(['slots'], slotCtx => slotCtx.slots.inject('plugins.detail.section', () => slotCtx.slots.register({
          name: 'plugins.detail.section', id: 'clipforge-commerce',
        }, ({ subject }) => h(DetailVersions, { subject, update, ui }))));
        ctx.inject(['slots'], slotCtx => slotCtx.slots.inject('plugins.detail.section', () => slotCtx.slots.register({
          name: 'plugins.detail.section', id: 'clipforge-showcase', order: -10,
        }, ({ subject }) => h(DetailShowcase, { subject, rpc, ui }))));
      },
    };
  },
});
