// Harness browser entry: modules are supplied by the host, never a second React copy.
window.__ModuleLoader__.load({
  id: 'dsh-clipforge-commerce',
  factory: require => {
    const React = require('react');
    const h = React.createElement;
    const languages = [{"locale": "zh-CN", "label": "简体中文（普通话）", "target": "zh"}, {"locale": "zh-TW", "label": "繁体中文（普通话）", "target": "zh-tw"}, {"locale": "en-US", "label": "英语", "target": "en"}, {"locale": "ja-JP", "label": "日语", "target": "ja"}, {"locale": "ko-KR", "label": "韩语", "target": "ko"}, {"locale": "th-TH", "label": "泰语", "target": "th"}, {"locale": "vi-VN", "label": "越南语", "target": "vi"}, {"locale": "id-ID", "label": "印度尼西亚语", "target": "id"}, {"locale": "ms-MY", "label": "马来语", "target": "ms"}, {"locale": "fr-FR", "label": "法语", "target": "fr"}, {"locale": "de-DE", "label": "德语", "target": "de"}, {"locale": "es-ES", "label": "西班牙语", "target": "es"}, {"locale": "pt-BR", "label": "葡萄牙语（巴西）", "target": "pt"}, {"locale": "pt-PT", "label": "葡萄牙语（葡萄牙）", "target": "pt"}, {"locale": "it-IT", "label": "意大利语", "target": "it"}, {"locale": "ru-RU", "label": "俄语", "target": "ru"}, {"locale": "ar-SA", "label": "阿拉伯语", "target": "ar"}, {"locale": "hi-IN", "label": "印地语", "target": "hi"}, {"locale": "tr-TR", "label": "土耳其语", "target": "tr"}, {"locale": "nl-NL", "label": "荷兰语", "target": "nl"}, {"locale": "pl-PL", "label": "波兰语", "target": "pl"}, {"locale": "uk-UA", "label": "乌克兰语", "target": "uk"}, {"locale": "el-GR", "label": "希腊语", "target": "el"}, {"locale": "hu-HU", "label": "匈牙利语", "target": "hu"}, {"locale": "ro-RO", "label": "罗马尼亚语", "target": "ro"}, {"locale": "cs-CZ", "label": "捷克语", "target": "cs"}, {"locale": "sv-SE", "label": "瑞典语", "target": "sv"}, {"locale": "da-DK", "label": "丹麦语", "target": "da"}, {"locale": "fi-FI", "label": "芬兰语", "target": "fi"}, {"locale": "nb-NO", "label": "挪威语", "target": "no"}, {"locale": "ta-IN", "label": "泰米尔语", "target": "ta"}, {"locale": "te-IN", "label": "泰卢固语", "target": "te"}, {"locale": "ne-NP", "label": "尼泊尔语", "target": "ne"}, {"locale": "fa-IR", "label": "波斯语", "target": "fa"}, {"locale": "az-AZ", "label": "阿塞拜疆语", "target": "az"}, {"locale": "kk-KZ", "label": "哈萨克语", "target": "kk"}, {"locale": "uz-UZ", "label": "乌兹别克语", "target": "uz"}, {"locale": "mn-MN", "label": "蒙古语", "target": "mn"}, {"locale": "ug-CN", "label": "维吾尔语", "target": "ug"}, {"locale": "be-BY", "label": "白俄罗斯语", "target": "be"}, {"locale": "bg-BG", "label": "保加利亚语", "target": "bg"}, {"locale": "sr-RS", "label": "塞尔维亚语", "target": "sr"}, {"locale": "hr-HR", "label": "克罗地亚语", "target": "hr"}, {"locale": "bs-BA", "label": "波斯尼亚语", "target": "bs"}, {"locale": "sl-SI", "label": "斯洛文尼亚语", "target": "sl"}, {"locale": "sk-SK", "label": "斯洛伐克语", "target": "sk"}, {"locale": "mk-MK", "label": "马其顿语", "target": "mk"}, {"locale": "lv-LV", "label": "拉脱维亚语", "target": "lv"}, {"locale": "lt-LT", "label": "立陶宛语", "target": "lt"}, {"locale": "ga-IE", "label": "爱尔兰语", "target": "ga"}, {"locale": "lb-LU", "label": "卢森堡语", "target": "lb"}, {"locale": "af-ZA", "label": "南非荷兰语", "target": "af"}, {"locale": "la", "label": "拉丁语", "target": "la"}, {"locale": "ce-RU", "label": "车臣语", "target": "ce"}, {"locale": "inh-RU", "label": "印古什语", "target": "inh"}, {"locale": "chm-RU", "label": "马里语", "target": "chm"}];
    const fields = [
      ['language', '广告语言', languages.map(item => [item.locale, item.label])],
      ['presenterGender', '主播性别', [['female', '女性'], ['male', '男性'], ['auto', '根据商品自动选择']]],
      ['durationSec', '广告时长', Array.from({ length: 115 }, (_, i) => [i + 6, `${i + 6} 秒`])],
      ['subtitles', '成片字幕', [[true, '开启'], [false, '关闭']]],
      ['generationMode', '生成模式', [['prepare', '准备参考图与分镜（图像模型计费）'], ['generate', '直接生成广告片']]],
      ['videoGenerationEnabled', '视频模型调用', [[false, '关闭'], [true, '开启（按模型计费）']]],
      ['imageTranslationMode', '商品图片文字翻译', [['auto', '配置密钥后自动翻译'], ['required', '必须翻译（失败则停止）'], ['off', '关闭']]],
      ['imageTranslationRegion', '图片翻译服务地域', [['intl', '新加坡（国际）'], ['cn', '北京（中国内地）']]],
      ['adMode', '广告模式', [['commerce', '电商广告'], ['fashion', '时尚广告'], ['replicate', '复制爆款视频（OpenMotion）']]],
      ['referenceSetMode', '参考图精修', [['on', '开启'], ['off', '关闭']]],
      ['replicateMode', '复刻工作流', [['reference_video', 'Wan 3.0 全参考（固定）']]],
      ['videoResolution', '视频分辨率', [['720P', '720P（默认）'], ['1080P', '1080P'], ['480P', '480P']]],
    ];
    const styles = `
.cf{--cf-bg:#f5f6fa;--cf-card:#fff;--cf-ink:#202738;--cf-muted:#727b8e;--cf-line:#e6e9f0;--cf-accent:#4f5fe9;box-sizing:border-box;background:var(--cf-bg);color:var(--cf-ink);font:14px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",sans-serif;min-height:100%;padding:30px 32px 0}
.cf *{box-sizing:border-box}.cf header,.cf-layout,.cf-footer{max-width:1120px;margin:0 auto}.cf header{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:24px}.cf-eyebrow{font-size:11px;letter-spacing:2px;font-weight:650;color:var(--cf-muted);margin-bottom:5px}.cf h2{font-size:28px;line-height:1.3;letter-spacing:-.7px;font-weight:700;margin:0}.cf header p{margin:9px 0 0;color:var(--cf-muted);font-size:13px}.cf-brand{width:46px;height:46px;border-radius:14px;background:#e9ecff;color:#5263de;display:grid;place-items:center;flex-shrink:0}
.cf fieldset{border:0;padding:0;margin:0;min-width:0}.cf-layout{display:grid;grid-template-columns:minmax(0,1fr) 280px;gap:22px;align-items:start}.cf-main{display:grid;gap:18px;min-width:0}.cf-card{background:var(--cf-card);border:1px solid var(--cf-line);border-radius:16px;padding:22px 24px;box-shadow:0 2px 5px #15234203}.cf-title{display:flex;gap:11px;align-items:center;margin-bottom:18px}.cf-number{display:grid;place-items:center;width:28px;height:28px;border-radius:8px;background:var(--cf-bg);color:var(--cf-muted);font-size:11px;font-weight:650}.cf h3{margin:0;font-size:15px;font-weight:650}.cf-subtitle{margin:2px 0 0;color:var(--cf-muted);font-size:12px}.cf-grid{display:grid;grid-template-columns:1fr 1fr;gap:16px 18px}.cf-field{display:flex;flex-direction:column;gap:7px;font-size:12px;font-weight:550;min-width:0}.cf-control{appearance:auto;width:100%;border:1px solid var(--cf-line);border-radius:9px;background:var(--cf-card);color:var(--cf-ink);font:400 13px/1.5 inherit;font-family:inherit;font-size:13px;padding:10px 12px;min-height:41px;transition:border-color .15s,box-shadow .15s}.cf-control:focus{outline:none;border-color:var(--cf-accent);box-shadow:0 0 0 3px #5666ed19}.cf-control::placeholder{color:#9aa2b1;font-size:12px}.cf textarea{resize:vertical;min-height:76px}.cf-wide{margin-top:16px}.cf details{border-top:1px solid var(--cf-line);margin-top:18px;padding-top:14px}.cf summary{cursor:pointer;color:var(--cf-muted);font-size:12px}.cf summary:focus-visible,.cf button:focus-visible{outline:3px solid #7481ee;outline-offset:3px}.cf details textarea{margin-top:12px}.cf-help{font-size:11px;line-height:1.7;color:var(--cf-muted);margin:8px 0 0}.cf-note{font-size:12px;margin:15px 0 0;padding:10px 12px;background:var(--cf-bg);border-radius:9px;color:var(--cf-muted)}.cf-warning{background:#fff5e6;color:#9a6619}.cf-tags{display:flex;gap:7px;flex-wrap:wrap;margin:12px 0 16px}.cf-tag{padding:3px 8px;border:1px solid var(--cf-line);border-radius:6px;font-size:10px;color:var(--cf-muted);font-weight:500}.cf-tag-accent{background:#eef1ff;border-color:#e2e6ff;color:#5363d8}
.cf-aside{position:sticky;top:24px;display:grid;gap:16px}.cf-preview{background:#232c43;border-radius:16px;padding:23px;color:#fff;overflow:hidden}.cf-preview-label{color:#bac4df;font-size:11px;letter-spacing:1px}.cf-preview-title{font-size:22px;font-weight:650;margin:13px 0 5px}.cf-preview-meta{font-size:12px;color:#b6c0d5}.cf-preview-rule{height:1px;background:#ffffff1c;margin:22px 0 17px}.cf-stat-row{display:flex;justify-content:space-between;gap:10px;font-size:12px;margin:10px 0;color:#c5cee1}.cf-stat-row strong{font-weight:550;color:#fff}.cf-pill{display:inline-flex;align-items:center;gap:6px;padding:4px 9px;border-radius:6px;background:#ffffff12;color:#dbe1fa;font-size:10px;margin-top:15px}.cf-pill:before{content:'';width:5px;height:5px;border-radius:50%;background:#a5b4fc}.cf-flow{padding:20px}.cf-flow h3{font-size:13px}.cf-flow ol{list-style:none;padding:0;margin:17px 0 0;display:grid;gap:16px}.cf-flow li{display:flex;align-items:start;gap:10px;font-size:12px}.cf-step{color:#8c96b1;font-size:11px;padding-top:1px}.cf-flow small{display:block;color:var(--cf-muted);font-size:11px;margin-top:2px}.cf-aside-tip{font-size:11px;color:var(--cf-muted);padding:0 7px;line-height:1.8}.cf-footer{position:sticky;bottom:0;z-index:2;padding:15px 0 18px;background:var(--cf-bg);display:flex;align-items:center;justify-content:space-between;gap:16px;border-top:1px solid var(--cf-line);margin-top:22px}.cf-status{font-size:12px;color:var(--cf-muted);max-width:65%;margin:0}.cf-actions{display:flex;gap:9px;flex-shrink:0}.cf button{font:550 12px/1.5 inherit;font-family:inherit;font-size:12px;border:1px solid var(--cf-line);border-radius:9px;background:var(--cf-card);color:var(--cf-ink);padding:10px 17px;cursor:pointer}.cf button.cf-primary{background:var(--cf-accent);border-color:var(--cf-accent);color:#fff;box-shadow:0 3px 8px #4f5fe91a}.cf button:disabled{opacity:.45;cursor:default;box-shadow:none}.cf fieldset:disabled .cf-control{opacity:.65}.cf-banner{max-width:1120px;margin:0 auto 16px;padding:12px 16px;border-radius:10px;background:#fff5e6;color:#9a6619;font-size:12px}
@media(max-width:1000px){.cf{padding:24px 22px 0}.cf-layout{grid-template-columns:minmax(0,1fr) 240px;gap:16px}.cf-card{padding:19px}.cf-preview{padding:20px}}
@media(max-width:800px){.cf-layout{grid-template-columns:1fr}.cf-aside{display:none}.cf header p{max-width:440px}.cf h2{font-size:25px}}
@media(max-width:480px){.cf{padding:20px 14px 0}.cf-grid{grid-template-columns:1fr;gap:14px}.cf-brand{display:none}.cf-card{padding:18px}.cf-status{max-width:none;font-size:11px}.cf-footer{align-items:stretch;flex-direction:column;gap:10px}.cf-actions{justify-content:flex-end}.cf header p{font-size:12px}}
@media(prefers-color-scheme:dark){.cf{--cf-bg:#171a22;--cf-card:#202530;--cf-ink:#e7eaf3;--cf-muted:#9da7bb;--cf-line:#323949;--cf-accent:#7582f4}.cf-brand,.cf-tag-accent{background:#2d3552;color:#b7c1ff;border-color:#3a4566}.cf-warning,.cf-banner{background:#3d3121;color:#e5c08a}}
:where(.dark,[data-theme="dark"]) .cf{--cf-bg:#171a22;--cf-card:#202530;--cf-ink:#e7eaf3;--cf-muted:#9da7bb;--cf-line:#323949;--cf-accent:#7582f4}
 .cf-modal-root{position:fixed;inset:0;z-index:50;display:grid;place-items:center;background:#0b102080;padding:24px}.cf-modal{width:min(760px,100%);max-height:min(82vh,860px);display:flex;flex-direction:column;background:var(--cf-card);border:1px solid var(--cf-line);border-radius:16px;box-shadow:0 18px 50px #0b102030;overflow:hidden}.cf-modal-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 18px;border-bottom:1px solid var(--cf-line)}.cf-modal-head h3{margin:0;font-size:15px;font-weight:650}.cf-modal-head p{margin:3px 0 0;font-size:11px;color:var(--cf-muted)}.cf-modal-x{border:0;background:transparent;color:var(--cf-muted);font-size:20px;line-height:1;cursor:pointer;padding:4px 8px;border-radius:8px}.cf-modal-x:hover{background:var(--cf-bg)}.cf-modal-filter{padding:12px 18px 0}.cf-modal-filter .cf-control{min-height:36px}.cf-modal-grid{overflow:auto;padding:14px 18px 18px;display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px;align-content:start}.cf-tpl{border:1px solid var(--cf-line);border-radius:12px;overflow:hidden;cursor:pointer;background:var(--cf-card);text-align:left;padding:0;font:inherit;color:inherit;transition:border-color .15s,box-shadow .15s}.cf-tpl:hover{border-color:var(--cf-accent);box-shadow:0 0 0 3px #5666ed19}.cf-tpl-img{display:block;width:100%;aspect-ratio:9/16;object-fit:cover;background:#0b102066}.cf-tpl-name{display:block;padding:8px 10px 2px;font-size:12px;font-weight:550;line-height:1.4}.cf-tpl-meta{display:block;padding:0 10px 10px;font-size:10px;color:var(--cf-muted)}.cf-modal-empty{grid-column:1/-1;padding:30px 10px;text-align:center;color:var(--cf-muted);font-size:12px}.cf-modal-foot{padding:12px 18px;border-top:1px solid var(--cf-line);font-size:11px;color:var(--cf-muted)}.cf-rep-note{display:flex;gap:10px;align-items:flex-start;margin-top:14px;padding:11px 13px;border:1px solid var(--cf-line);border-radius:11px;background:var(--cf-bg)}.cf-rep-note strong{font-size:12px}.cf-rep-note span{font-size:11px;color:var(--cf-muted);line-height:1.6}
`;
    function TemplateModal({ openmotionUrl, onClose, onSelect }) {
      const [templates, setTemplates] = React.useState(null);
      const [error, setError] = React.useState('');
      const [query, setQuery] = React.useState('');
      React.useEffect(() => {
        let cancelled = false;
        fetch(openmotionUrl + '/api/templates')
          .then(r => (r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status))))
          .then(data => { if (!cancelled) setTemplates(data.templates || []); })
          .catch(() => { if (!cancelled) setError('连不上 OpenMotion 服务：请先在 openmotion 仓库运行 npm start，或在下方模型连接区修正服务地址后重新打开。'); });
        return () => { cancelled = true; };
      }, [openmotionUrl]);
      const shown = (templates || []).filter(t => !query || ((t.title || '') + (t.subtitle || '')).toLowerCase().includes(query.toLowerCase()));
      return h('div', { className: 'cf-modal-root', role: 'dialog', 'aria-modal': 'true', onClick: event => { if (event.target === event.currentTarget) onClose(); } },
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
    function Panel({ scope }) {
      const state = React.useSyncExternalStore(callback => scope.subscribe(callback), () => scope.getSnapshot());
      const [draft, setDraft] = React.useState({});
      const [revision, setRevision] = React.useState();
      const [saving, setSaving] = React.useState(false);
      const [message, setMessage] = React.useState('');
      const [templateModal, setTemplateModal] = React.useState(false);
      const ready = state.status === 'ready';
      const value = { ...state.value, ...draft };
      if(value.referenceSetMode==='auto')value.referenceSetMode='on';
      const dirty = Object.keys(draft).length > 0;
      function change(key, next) {
        if (!dirty) setRevision(state.revision);
        setDraft(previous => ({ ...previous, [key]: next, ...(key === 'adMode' ? { subtitles: next !== 'fashion', durationSec: next === 'fashion' ? 15 : Math.max(15, value.durationSec || 30) } : {}) }));
        setMessage('');
      }
      async function save(event) {
        event.preventDefault(); setSaving(true); setMessage('');
        try {
          const accepted = await scope.mutate(Object.entries(draft).map(([key, next]) => ({ op: 'set', path: [key], value: next })), revision);
          const current = scope.getSnapshot();
          if (accepted === false || !Object.entries(draft).every(([key, next]) => current.value?.[key] === next)) {
            setMessage('保存未成功或设置已在其他窗口更新。请重新载入设置后再保存。');
          } else {
            setDraft({}); setRevision(undefined); setMessage('已保存。接下来在对话中发送商品链接或上传商品图，即可按这些设置生成。');
          }
        } catch { setMessage('保存失败，请检查 Harness 连接后重试。'); }
        finally { setSaving(false); }
      }
      const select = index => {
        const [key, label, choices] = fields[index];
        const options = key === 'durationSec' && value.adMode !== 'fashion' ? choices.filter(([v]) => v >= 15) : choices;
        return h('label', { key, className: 'cf-field' }, label,
          h('select', { className: 'cf-control', value: String(value[key] ?? ''), onChange: event => change(key, options.find(([v]) => String(v) === event.target.value)[0]) },
            options.map(([v, text]) => h('option', { key: String(v), value: String(v) }, text))));
      };
      const textField = (key, label, placeholder, maxLength, multiline = false) => h('label', { className: 'cf-field cf-wide' }, label,
        h(multiline ? 'textarea' : 'input', { className: 'cf-control', ...(multiline ? { rows: 2 } : { type: 'text' }), placeholder, maxLength, value: value[key] ?? '', onChange: event => change(key, event.target.value) }));
      const title = (number, label, hint) => h('div', { className: 'cf-title' }, h('span', { className: 'cf-number', 'aria-hidden': true }, number), h('div', null, h('h3', null, label), hint && h('p', { className: 'cf-subtitle' }, hint)));
      const language = languages.find(item => item.locale === value.language)?.label || '—';
      const gender = { female: '女性主播', male: '男性主播', auto: '自动选择' }[value.presenterGender] || '—';
      const mode = value.generationMode === 'generate' && value.videoGenerationEnabled ? '直接生成广告片' : '准备参考图与分镜（图像模型计费）';
      return h('form', { onSubmit: save, className: 'cf' },
        h('style', null, styles),
        templateModal && h(TemplateModal, { openmotionUrl: value.openmotionUrl || 'http://localhost:4173', onClose: () => setTemplateModal(false), onSelect: t => { change('replicateTemplateId', t.id); setTemplateModal(false); } }),
        h('header', null, h('div', null, h('div', { className: 'cf-eyebrow' }, '创作工作台'), h('h2', null, '电商广告'),
          h('p', null, '选择电商口播或时尚视觉广告，保存后发送商品链接或上传商品图。')),
          h('div', { className: 'cf-brand', 'aria-hidden': true }, h('svg', { width: 24, height: 24, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6 }, h('rect', { x: 3, y: 4, width: 18, height: 16, rx: 4 }), h('path', { d: 'm10 8 6 4-6 4Z' })))),
        !ready && h('p', { role: 'status', className: 'cf-banner' }, state.status === 'loading' ? '正在加载设置…' : '暂时无法加载插件设置，请检查 Harness 连接。'),
        ready && !state.writable && h('p', { role: 'status', className: 'cf-banner' }, '当前连接仅可查看设置，请在本机 Harness 中修改。'),
        h('fieldset', { disabled: !ready || !state.writable || saving },
          h('div', { className: 'cf-layout' },
            h('div', { className: 'cf-main' },
              h('section', { className: 'cf-card' }, title('01', '广告设定', '选择广告模式，定义画面风格与节奏'),
                h('div', { className: 'cf-grid' }, [8, 0, 1, 2, 3].map(select)),
                value.adMode === 'replicate' && h('div', { className: 'cf-rep-note' },
                  h('div', null,
                    h('strong', null, '复制爆款视频 · wan3 全参考工作流'),
                    h('div', { style: { marginTop: 8 } }, '固定模式：Wan 3.0 · reference_video 全参考 · 使用目标角色与商品原图'),
                    h('div', { style: { display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' } },
                      h('button', { type: 'button', className: 'cf-primary', onClick: () => setTemplateModal(true) }, value.replicateTemplateId ? '更换爆款模板' : '选择爆款模板'),
                      h('input', { className: 'cf-control', style: { flex: '1 1 200px', minHeight: 0 }, type: 'text', value: value.replicateReferenceVideo ?? '', placeholder: '或直接粘贴爆款视频链接（与模板二选一）', onChange: event => change('replicateReferenceVideo', event.target.value) }),
                      h('input', { className: 'cf-control', style: { flex: '1 1 170px', minHeight: 0 }, type: 'text', value: value.openmotionUrl ?? '', placeholder: 'OpenMotion 服务地址', onChange: event => change('openmotionUrl', event.target.value) })),
                    h('span', null, '固化工作流：原片直接作为 wan3 reference_video 运动参考输入（模型能看见原片），人物和穿搭锁定目标角色图，商品锁定目标商品图；默认剥离原片音轨防原声泄漏，默认 720P，画幅 adaptive 保原片比例、copy 封装零重编码。硬限：原片单段 1–15s、原片+输出≤30s，计费时长=原片+输出。' + (value.replicateTemplateId ? ' 已选模板 ' + value.replicateTemplateId + '。' : '')))),
                textField('voice', '音色与语速', '例如：温柔自然、语速适中，带一点分享感', 100),
                h('details', null, h('summary', null, '自定义主播外观与场景'), textField('presenter', '主播外观与场景', '例如：年轻女性，在明亮的客厅中展示商品', 8000, true))),
              h('section', { className: 'cf-card' }, title('02', '生成方式', '先审核脚本，或直接制作完整广告'),
                h('div', { className: 'cf-grid' }, [4, 5, 9, 11].map(select)),
                h('label', {className:'cf-field'}, '精修审核不合格返修次数', h('input',{className:'cf-control',type:'number',min:0,step:1,value:value.referenceReviewRetries??2,onChange:event=>change('referenceReviewRetries',Number(event.target.value))})),
                value.generationMode === 'generate' && !value.videoGenerationEnabled && h('p', { className: 'cf-note cf-warning', role: 'status' }, '开启视频模型调用后，才能直接生成广告片。当前会先准备脚本。'),
                textField('requirements', '创意补充', '想强调的卖点、开场方式，或需要避免的内容…', 20000, true)),
              h('section', { className: 'cf-card' }, title('03', '商品图翻译', '先翻译图中文字，再生成脚本与视频'),
                h('div', { className: 'cf-grid' }, [6, 7].map(select)),
                h('div', { className: 'cf-tags' }, h('span', { className: 'cf-tag' }, value.imageTranslationModel || '使用配置文件中的翻译模型'), h('span', { className: 'cf-tag cf-tag-accent' }, '按接口配置调用'), h('span', { className: 'cf-tag' }, '目标语言：', language)),
                textField('imageTranslationEnvFile', '本机密钥文件路径', '填写运行 Harness 的本机 .env 文件路径', 4096),
                h('p', { className: 'cf-help' }, '读取文件中的 DASHSCOPE_API_KEY。留空时使用环境变量或默认文件；密钥不会保存到面板。'),
                h('details', null, h('summary', null, '翻译流程与进度'), h('p', { className: 'cf-help' }, '按配置协议翻译后，先精修参考图并对照原图审核，再编写分镜。精修或审核失败会停止，不会将未通过的图片交给视频模型。'))),
              h('section', { className: 'cf-card' }, title('04', '模型连接', '配置调用地址与本机密钥文件'),
                h('p', { className: 'cf-help' }, '面板非空值优先，其次环境变量，再读取所选 .env。留空不会绑定内置模型。精修使用图像编辑模型，审核可复用脚本视觉模型。'),
                h('details', null, h('summary', null, '脚本与图片分析模型 · OpenAI 兼容接口'),
                  textField('xcoderBaseUrl', '脚本模型 API 地址', '填写兼容接口根地址', 2048),
                  textField('xcoderEndpoint', '脚本模型接口路径', '/chat/completions', 2048),
                  textField('xcoderModel', '脚本模型名称', '填写模型 ID', 200),
                  textField('xcoderRuntimeJson', '脚本模型运行参数 JSON（毫秒）', '{"requestTimeoutMs":0}', 8000, true),
                  textField('xcoderOptionsJson', '脚本模型请求参数 JSON', '{}', 8000, true),
                  textField('envFile', '通用模型配置文件路径', '本机 .env；留空依次查找工作目录与 ~/.dsh/.env', 4096),
                  textField('apiKeyEnv', '脚本模型密钥变量名', 'XCODER_API_KEY', 100)),
                ...[['imageTranslation','图片翻译','dashscope-image-translation / dashscope-multimodal / openai-images-edit'],['image','参考图精修','dashscope-multimodal / openai-images-edit'],['review','图片与脚本审核','openai-chat'],['video','视频生成','dashscope-video']].map(([prefix,label,protocol]) =>
                  h('details', {key:prefix}, h('summary', null, label+'模型'),
                    textField(prefix+'Protocol', label+'接口协议', protocol, 100),
                    textField(prefix+'Model', label+'模型名称', '填写模型 ID；审核全部留空时复用脚本连接', 200),
                    textField(prefix+'BaseUrl', label+' API 地址', '填写服务根地址', 2048),
                    textField(prefix+'Endpoint', label+'接口路径', '按服务文档填写路径', 2048),
                    textField(prefix+'EnvFile', label+'配置文件路径', '留空使用通用模型配置文件', 4096),
                    textField(prefix+'ApiKeyEnv', label+'密钥变量名', '留空使用该阶段约定环境变量', 100),
                    textField(prefix+'RuntimeJson', label+'运行参数 JSON（毫秒）', '{"requestTimeoutMs":0,"downloadTimeoutMs":0}', 8000, true),
                    textField(prefix+'OptionsJson', label+'请求参数 JSON', '{}', 8000, true))),
                textField('planningOptionsJson', '分镜限制 JSON（0 表示不限）', '{"minSceneSec":0,"maxSceneSec":0,"minScenes":1,"maxScenes":0,"firstSceneMaxSec":0,"requireTransitions":false}', 8000, true),
                textField('runtimeOptionsJson', '通用运行参数 JSON（毫秒）', '{"requestTimeoutMs":0,"pollTimeoutMs":0,"pollIntervalMs":5000}', 8000, true),
                h('p', {className:'cf-help'}, '超时为 0 表示不设截止时间，仍可取消任务。各模型运行参数可覆盖通用设置；运行参数不发送给模型。'),
                textField('videoPollEndpoint', '视频任务查询路径', '/tasks/{id}', 2048),
                h('p', { className: 'cf-help' }, '只填写文件路径和变量名，不要在面板粘贴密钥。保存后可在对话中让助手检查模型连接。'))),
            h('aside', { className: 'cf-aside', 'aria-label': '当前成片预设' },
              h('div', { className: 'cf-preview' }, h('div', { className: 'cf-preview-label' }, '成片预设'), h('div', { className: 'cf-preview-title' }, language, ' · ', value.durationSec || '—', ' 秒'), h('div', { className: 'cf-preview-meta' }, value.adMode === 'fashion' ? '时尚 · 趣味 · 高级视觉广告' : '第一人称口播广告'),
                h('div', { className: 'cf-preview-rule' }),
                [['主播', gender], ['画幅', '9:16 竖屏'], ['字幕', value.subtitles ? '开启' : '关闭'], ['图片文字', value.imageTranslationMode === 'off' ? '保留原图' : '按配置翻译']].map(([label, detail]) => h('div', { className: 'cf-stat-row', key: label }, h('span', null, label), h('strong', null, detail))),
                h('span', { className: 'cf-pill' }, mode)),
              h('section', { className: 'cf-card cf-flow' }, h('h3', null, '从商品到广告，三步完成'), h('ol', null,
                [['01', '保存创作设置', '新任务自动使用当前预设'], ['02', '提供商品素材', '商品链接，或直接上传商品图片'], ['03', '查看生成结果', '在对话中查询进度与成片']].map(([n, label, hint]) => h('li', { key: n }, h('span', { className: 'cf-step' }, n), h('div', null, label, h('small', null, hint)))))),
              h('p', { className: 'cf-aside-tip' }, '对话中明确提出的要求优先。指定人物参考图时，以参考图为准；已创建任务保留原有设置。'))),
          h('footer', { className: 'cf-footer' },
            h('p', { role: 'status', 'aria-live': 'polite', className: 'cf-status' }, message || (dirty ? '有未保存的更改' : '设置会应用到接下来创建的广告任务')),
            h('div', { className: 'cf-actions' },
              h('button', { type: 'button', disabled: !dirty, onClick: () => { setDraft({}); setRevision(undefined); setMessage(''); } }, '重新载入设置'),
              h('button', { type: 'submit', disabled: !dirty, className: 'cf-primary' }, saving ? '正在保存…' : '保存设置')))));

    }
    return {
      inject: ['slots', 'configForms'],
      apply(ctx) {
        const scope = ctx.configForms.get('clipforge-commerce');
        const content = () => h('div', { style: { height: '100%', overflow: 'auto' } }, h(Panel, { scope }));
        ctx.inject(['layout'], pageCtx => pageCtx.slots.inject('main', () => {
          const stopPage = pageCtx.slots.register({ name: 'main', key: 'clipforge-commerce' }, content);
          const stopSidebar = pageCtx.slots.inject('sidebar.panellist', () => pageCtx.slots.register({
            name: 'sidebar.panellist', id: 'clipforge-commerce', order: 20, label: '电商广告',
          }, () => h('svg', { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, 'aria-hidden': true },
            h('rect', { x: 3, y: 4, width: 18, height: 16, rx: 3 }), h('path', { d: 'm10 8 6 4-6 4Z' }))));
          const stopAction = pageCtx.slots.inject('plugins.detail.actions', () => pageCtx.slots.register({
            name: 'plugins.detail.actions', id: 'clipforge-commerce-open', order: 20,
          }, ({ subject }) => {
            if (!['bundle', 'row'].includes(subject?.kind) || subject.pkg?.name !== 'dsh-clipforge-commerce' ||
              (subject.kind === 'row' && subject.row?.moduleName !== 'dsh-clipforge-commerce')) return null;
            return h('button', { type: 'button', onClick: () => pageCtx.layout.selectPanel('clipforge-commerce') }, '打开电商广告');
          }));
          return () => { stopAction(); stopSidebar(); stopPage(); };
        }));
        for (const name of ['plugins.item', 'settings.section']) ctx.slots.inject(name, () => ctx.slots.register({
          name, id: 'clipforge-commerce', order: 20, label: '电商广告',
        }, content));
      },
    };
  },
});
