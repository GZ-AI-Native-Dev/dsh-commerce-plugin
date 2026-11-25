import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile} from 'node:fs/promises';
import {resolveConfig} from '../config.mjs';
test('all model connections come from env while the panel retains creative controls',async()=>{
 const dir=await mkdtemp('/tmp/clipforge-config-'),path=dir+'/.env';
 await writeFile(path,'XCODER_MODEL=file-script\nXCODER_BASE_URL=https://file.example/v1\nXCODER_API_KEY=fixture\nCLIPFORGE_IMAGE_MODEL=file-image\nCLIPFORGE_IMAGE_BASE_URL=https://image.example/v1\nCLIPFORGE_IMAGE_API_KEY=image-fixture\n');
 const env={CLIPFORGE_ENV_FILE:path,CLIPFORGE_IMAGE_MODEL:'alternative-editor',CLIPFORGE_IMAGE_PROTOCOL:'openai-images-edit',CLIPFORGE_IMAGE_ENDPOINT:'/images/edits',CLIPFORGE_VIDEO_MODEL:'future-video-model',CLIPFORGE_VIDEO_PROVIDER:'custom'};
 const c=await resolveConfig({xcoderModel:'ignored-panel-model',imageTranslationMode:'off',adMode:'fashion',language:'ja-JP',presenterGender:'male',durationSec:8,voice:'低沉自然男声',requirements:'石墙街头',subtitles:false},env);
 assert.equal(c.llm.model,'file-script');assert.equal(c.llm.baseUrl,'https://file.example/v1');assert.equal(c.review.model,'file-script');assert.equal(c.imageRefinement.model,'alternative-editor');assert.equal(c.imageRefinement.protocol,'openai-images-edit');assert.equal(c.imageRefinement.endpoint,'/images/edits');assert.equal(c.video.model,'future-video-model');
 for(const [k,v]of Object.entries({language:'ja-JP',presenterGender:'male',durationSec:8,voice:'低沉自然男声',requirements:'石墙街头',subtitles:false}))assert.equal(c.preferences[k],v);
});
test('missing model configuration stays empty; no built-in model or host silently wins',async()=>{
 const c=await resolveConfig({imageTranslationMode:'off'},{CLIPFORGE_ENV_FILE:'/tmp/absent-clipforge.env'});
 for(const key of ['llm','review','imageRefinement','video']){assert.equal(c[key].model,'');assert.equal(c[key].baseUrl,'');}
});
test('translation accepts a configured model; partial translation is explicit failure',async()=>{
 const env={CLIPFORGE_TRANSLATION_MODEL:'custom-translator',CLIPFORGE_TRANSLATION_BASE_URL:'https://translate.example/v1',CLIPFORGE_TRANSLATION_API_KEY:'fixture'};
 env.CLIPFORGE_ENV_FILE='/tmp/absent-clipforge.env';const c=await resolveConfig({},env);assert.equal(c.imageTranslation.model,'custom-translator');assert.equal(c.imageTranslation.enabled,true);
 await assert.rejects(resolveConfig({},{CLIPFORGE_ENV_FILE:'/tmp/absent-clipforge.env',DASHSCOPE_API_KEY:'fixture'}),/翻译配置不完整/);
});
