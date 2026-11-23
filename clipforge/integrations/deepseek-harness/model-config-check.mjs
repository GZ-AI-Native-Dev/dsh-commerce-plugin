export function requireConnection(c,label){for(const key of ['model','baseUrl','apiKey'])if(!c?.[key])throw new Error(`${label}缺少配置：${key}`);}
