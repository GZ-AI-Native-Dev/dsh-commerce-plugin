import {test} from 'node:test';import assert from 'node:assert/strict';
import {resolveConfig} from '../config.mjs';
test('panel refinement switch overrides environment and supports restoring auto',async()=>{
 const clean={CLIPFORGE_ENV_FILE:'/tmp/nonexistent-clipforge-config'};
 const env={...clean,CLIPFORGE_REFERENCE_SET_MODE:'auto'};
 const off=await resolveConfig({envFile:'/tmp/nonexistent-clipforge-config',referenceSetMode:'off'},env);assert.equal(off.imageRefinement.enabled,false);assert.equal(off.referenceFailurePolicy,'fallback');assert.equal(off.planning.maxSceneSec,0);
 const auto=await resolveConfig({envFile:'/tmp/nonexistent-clipforge-config',referenceSetMode:'auto',planningOptionsJson:'{"maxSceneSec":12}'},clean);assert.equal(auto.imageRefinement.enabled,true);assert.equal(auto.planning.maxSceneSec,12);
 await assert.rejects(resolveConfig({envFile:'/tmp/nonexistent-clipforge-config',planningOptionsJson:'{"maxScenes":-1}'},clean),/Invalid planning/);
});
