import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile} from 'node:fs/promises';
import {resolveStandaloneConfig,resolveConfig} from '../config.mjs';
const base={presenterGender:'male',language:'ja-JP',generationMode:'generate',adMode:'fashion',durationSec:8,subtitles:false,presenter:'Adult man in a black coat',voice:'Low male voice',requirements:'Natural scene',imageTranslationMode:'off',videoGenerationEnabled:true,xcoderModel:'custom-script',imageModel:'custom-editor',reviewModel:'custom-review',videoModel:'custom-video',imageTranslationModel:'custom-translation'};
test('standalone reads creative preferences from Host profile and model IDs from env',async()=>{
 const dir=await mkdtemp('/tmp/host-config-'),profileFile=dir+'/cordis.patch.yml';
 const save=async config=>writeFile(profileFile,JSON.stringify([{id:'clipforge-commerce',config}]));await save(base);
 const modelEnv={CLIPFORGE_ENV_FILE:'/tmp/absent-clipforge.env',XCODER_MODEL:'custom-script',XCODER_BASE_URL:'https://script.example',XCODER_API_KEY:'fixture',CLIPFORGE_IMAGE_MODEL:'custom-editor',CLIPFORGE_IMAGE_BASE_URL:'https://image.example',CLIPFORGE_IMAGE_API_KEY:'fixture',CLIPFORGE_REVIEW_MODEL:'custom-review',CLIPFORGE_REVIEW_BASE_URL:'https://review.example',CLIPFORGE_REVIEW_API_KEY:'fixture',CLIPFORGE_VIDEO_MODEL:'custom-video',CLIPFORGE_VIDEO_BASE_URL:'https://video.example',CLIPFORGE_VIDEO_API_KEY:'fixture',CLIPFORGE_TRANSLATION_MODEL:'custom-translation',CLIPFORGE_TRANSLATION_BASE_URL:'https://translation.example',CLIPFORGE_TRANSLATION_API_KEY:'fixture'};
 let c=await resolveStandaloneConfig({profileFile},modelEnv);
 for(const key of ['presenterGender','language','generationMode','presenter','voice','adMode','durationSec','subtitles','requirements'])assert.equal(c.preferences[key],base[key]);
 assert.equal(c.videoGenerationEnabled,true);assert.equal(c.configurationSource.path,profileFile);
 for(const [key,value]of [['llm','custom-script'],['imageRefinement','custom-editor'],['review','custom-review'],['video','custom-video'],['imageTranslation','custom-translation']])assert.equal(c[key].model,value);
 await save({...base,presenterGender:'female',language:'en-US',generationMode:'prepare',videoGenerationEnabled:false});
 c=await resolveConfig(undefined, {CLIPFORGE_PROFILE_FILE:profileFile});assert.equal(c.preferences.presenterGender,'female');assert.equal(c.preferences.language,'en-US');assert.equal(c.preferences.generationMode,'prepare');assert.equal(c.videoGenerationEnabled,false);
});
test('missing, ambiguous, incomplete and invalid profiles fail without preference fallback',async()=>{
 const dir=await mkdtemp('/tmp/host-config-invalid-'),profileFile=dir+'/cordis.patch.yml';
 await assert.rejects(resolveStandaloneConfig({profileFile},{}),/不会使用默认/);
 for(const rows of [[],[{id:'clipforge-commerce',config:{}}],[{id:'clipforge-commerce',config:base},{id:'clipforge-commerce',config:base}]]){await writeFile(profileFile,JSON.stringify(rows));await assert.rejects(resolveStandaloneConfig({profileFile},{}),/不会使用默认/);}
 await writeFile(profileFile,'[');await assert.rejects(resolveStandaloneConfig({profileFile},{}),/YAML 无效/);
});
