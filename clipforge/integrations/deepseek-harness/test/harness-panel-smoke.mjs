// Run only against an isolated test profile; saves fashion / 8 seconds / no subtitles.
import {pathToFileURL} from 'node:url';
import {resolve,join} from 'node:path';
const packageDir=resolve(process.argv[2]);
const {chromium}=await import(pathToFileURL(join(packageDir,'node_modules/playwright/index.mjs')));
import assert from 'node:assert/strict';
const url=process.env.CLIPFORGE_TEST_HOST_URL;if(!url)throw new Error('Set CLIPFORGE_TEST_HOST_URL to the isolated Harness URL');
const browser=await chromium.launch({headless:true,channel:'chromium',args:process.getuid?.()===0?['--no-sandbox']:[]});
try{
 const page=await browser.newPage({viewport:{width:1440,height:1050}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 page.setDefaultTimeout(15000);
 await page.goto(url);await page.waitForTimeout(1800);await page.keyboard.press('Escape');
 for(const name of ['Continue','Close']){const b=page.getByRole('button',{name,exact:true});if(await b.isVisible())await b.click();}
 await page.waitForTimeout(500);await page.keyboard.press('Escape');
 await page.getByRole('button',{name:'电商广告',exact:true}).click();
 await page.getByLabel(/^广告模式/).waitFor();
 await page.waitForFunction(()=>document.querySelector('fieldset')?.disabled===false);
 if(process.argv.includes('--restart')){
  assert.equal(await page.getByRole('combobox',{name:/^参考图精修/}).inputValue(),'off');
  assert.equal(await page.getByLabel(/^广告模式/).inputValue(),'fashion');
  assert.equal(await page.getByLabel(/^广告时长/).inputValue(),'8');
  assert.equal(await page.getByLabel(/^成片字幕/).inputValue(),'false');
  assert.equal(await page.getByLabel(/^广告语言/).inputValue(),'ja-JP');
  assert.equal(await page.getByLabel(/^主播性别/).inputValue(),'male');
  assert.equal(await page.getByLabel(/^音色与语速/).inputValue(),'Low warm male voice');
  assert.equal(await page.getByLabel(/^参考图精修模型名称/).inputValue(),'panel-image-073');
  console.log('PASS: saved mode, duration and subtitle choice survive host restart');
 }else{
  await page.getByRole('combobox',{name:/^参考图精修/}).selectOption('off');
  await page.getByLabel(/^广告模式/).selectOption('fashion');
  assert.equal(await page.getByLabel(/^成片字幕/).inputValue(),'false');
  await page.getByLabel(/^广告时长/).selectOption('8');
  await page.getByLabel(/^广告语言/).selectOption('ja-JP');
  await page.getByLabel(/^主播性别/).selectOption('male');
  await page.getByLabel(/^生成模式/).selectOption('generate');
  await page.getByLabel(/^视频模型调用/).selectOption('true');
  await page.locator('summary').filter({hasText:'自定义主播外观与场景'}).click();
  await page.getByLabel(/^主播外观与场景/).fill('Adult man in a black coat');
  await page.getByLabel(/^音色与语速/).fill('Low warm male voice');
  await page.getByLabel(/^创意补充/).fill('Show tactile leather in soft daylight');
  await page.getByLabel(/^商品图片文字翻译/).selectOption('off');
  for(const label of ['脚本与图片分析模型 · OpenAI 兼容接口','参考图精修模型','图片与脚本审核模型','视频生成模型','图片翻译模型'])await page.locator('summary').filter({hasText:new RegExp('^'+label+'$')}).click();
  for(const [label,value]of [['通用模型配置文件路径','/tmp/clipforge-073-ui.env'],['脚本模型名称','panel-script-073'],['参考图精修模型名称','panel-image-073'],['图片与脚本审核模型名称','panel-review-073'],['视频生成模型名称','panel-video-073'],['图片翻译模型名称','panel-translate-073'],['通用运行参数 JSON','{"requestTimeoutMs":0,"pollIntervalMs":10000}'],['参考图精修运行参数 JSON','{"requestTimeoutMs":1800000}']])await page.getByLabel(new RegExp('^'+label)).fill(value);
  await page.getByRole('button',{name:'保存设置',exact:true}).click();
  await page.getByText('已保存。接下来在对话中发送商品链接或上传商品图，即可按这些设置生成。',{exact:true}).waitFor();
  await page.reload();await page.waitForTimeout(1000);await page.keyboard.press('Escape');
  const close=page.getByRole('button',{name:'Close',exact:true});if(await close.isVisible())await close.click();
  await page.getByRole('button',{name:'电商广告',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('fieldset')?.disabled===false);
  assert.equal(await page.getByRole('combobox',{name:/^参考图精修/}).inputValue(),'off');
  assert.equal(await page.getByLabel(/^广告模式/).inputValue(),'fashion');
  assert.equal(await page.getByLabel(/^广告时长/).inputValue(),'8');
  assert.equal(await page.getByLabel(/^广告语言/).inputValue(),'ja-JP');
  assert.equal(await page.getByLabel(/^主播性别/).inputValue(),'male');
  assert.equal(await page.getByLabel(/^脚本模型名称/).inputValue(),'panel-script-073');
  if(process.env.CLIPFORGE_TEST_SCREENSHOTS)await page.screenshot({path:join(process.env.CLIPFORGE_TEST_SCREENSHOTS,'clipforge-0.7.3-harness-fashion.png')});
  await page.setViewportSize({width:760,height:900});assert.ok(await page.locator('form.cf').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  if(process.env.CLIPFORGE_TEST_SCREENSHOTS)await page.screenshot({path:join(process.env.CLIPFORGE_TEST_SCREENSHOTS,'clipforge-0.7.3-harness-narrow.png')});
  console.log('PASS: isolated Host panel switches mode, saves and reloads, responsive layout');
 }
 assert.equal(await page.getByLabel(/^通用运行参数 JSON/).inputValue(),'{"requestTimeoutMs":0,"pollIntervalMs":10000}');
 assert.equal(await page.getByLabel(/^参考图精修运行参数 JSON/).inputValue(),'{"requestTimeoutMs":1800000}');
 assert.equal(await page.getByLabel(/^生成模式/).inputValue(),'generate');
 assert.equal(await page.getByLabel(/^视频模型调用/).inputValue(),'true');
 for(const [label,value]of [['脚本模型名称','panel-script-073'],['参考图精修模型名称','panel-image-073'],['图片与脚本审核模型名称','panel-review-073'],['视频生成模型名称','panel-video-073'],['图片翻译模型名称','panel-translate-073']])assert.equal(await page.getByLabel(new RegExp('^'+label)).inputValue(),value);
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
