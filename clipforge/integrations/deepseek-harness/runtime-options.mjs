import {Agent} from 'undici';

// Defaults are fallbacks, not fixed cutoffs. A zero deadline waits until the
// parent task is cancelled. Poll/settling intervals are configurable separately.
export const runtimeDefaults=Object.freeze({requestTimeoutMs:0,downloadTimeoutMs:0,pollRequestTimeoutMs:0,pollTimeoutMs:0,pollIntervalMs:5000,mediaTimeoutMs:0,browserTimeoutMs:0,browserInstallTimeoutMs:0,browserRequestTimeoutMs:0,browserNavigationTimeoutMs:0,browserIdleTimeoutMs:8000,browserSettleMs:1000});
export function resolveRuntimeOptions(...layers){
 const result={...runtimeDefaults};
 for(const layer of layers){if(layer===undefined||layer==='')continue;let value;try{value=typeof layer==='string'?JSON.parse(layer):layer;}catch{throw new Error('运行参数必须是有效 JSON');}
  if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('运行参数必须是 JSON 对象');
  for(const [key,n]of Object.entries(value)){
   if(!(key in runtimeDefaults))throw new Error(`未知运行参数 ${key}`);
   if(!Number.isInteger(n)||n<0||n>2147483647||(key==='pollIntervalMs'&&n===0))throw new Error(`运行参数 ${key} 必须是合法毫秒整数（轮询间隔须大于0）`);
   result[key]=n;
  }
 }
 return result;
}
export function timedSignal(signal,timeoutMs=0){
 if(!Number.isInteger(timeoutMs)||timeoutMs<0||timeoutMs>2147483647)throw new Error('Invalid timeoutMs');
 if(timeoutMs===0)return signal||new AbortController().signal;
 return AbortSignal.any([...(signal?[signal]:[]),AbortSignal.timeout(timeoutMs)]);
}
// Node fetch supplies its own 300s headers/body defaults. Override them at
// dispatch time; the explicit, configurable AbortSignal governs the full request.
const agent=new Agent({connectTimeout:0});
export const modelDispatcher={dispatch(options,handler){return agent.dispatch({...options,headersTimeout:0,bodyTimeout:0},handler);}};
export function requestOptions(connection,signal,key='requestTimeoutMs'){
 const runtime=resolveRuntimeOptions(connection?.runtime);
 return {signal:timedSignal(signal,runtime[key]),dispatcher:modelDispatcher};
}
