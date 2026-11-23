import {readFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {homedir} from 'node:os';
import {parseDocument} from 'yaml';

// Only read the selected profile's persisted plugin entry. Never scan other
// profiles or silently substitute preference defaults when the entry is absent.
export async function readHostConfig(profileFile,env=process.env){
 const path=resolve(profileFile||env.CLIPFORGE_PROFILE_FILE||join(env.DSH_HOME||join(homedir(),'.dsh'),'profiles',env.CLIPFORGE_PROFILE||'web','cordis.patch.yml'));
 let text;try{text=await readFile(path,'utf8');}catch{throw new Error(`无法读取 Harness 配置 ${path}；请指定 --profile-file 或 CLIPFORGE_PROFILE_FILE，或通过插件工具运行。不会使用默认性别和生成模式。`);}
 const doc=parseDocument(text,{uniqueKeys:true});if(doc.errors.length)throw new Error('Harness 配置 YAML 无效，已停止，未回退默认值');
 const rows=doc.toJS({maxAliasCount:100});if(!Array.isArray(rows))throw new Error('Harness 配置必须是配置条目数组');
 const matches=rows.filter(row=>row?.id==='clipforge-commerce');
 if(matches.length!==1||matches[0].disabled===true||!matches[0].config||typeof matches[0].config!=='object'||Array.isArray(matches[0].config))throw new Error('指定 Host profile 中没有唯一可用的电商广告配置；请在插件面板保存设置，不会使用默认值');
 const config=matches[0].config;
 for(const key of ['presenterGender','language','generationMode'])if(config[key]===undefined)throw new Error(`Host 配置尚未保存 ${key}；请先在当前插件面板保存设置，不会使用默认值`);
 return {config,source:{kind:'host-profile',path,entryId:'clipforge-commerce'}};
}
