// OpenMotion MCP stdio 客户端：拉起 openmotion 仓库的 mcp.ts，走 MCP 标准 stdio 传输
// （换行分隔 JSON-RPC），只做 initialize / tools/list / tools/call。
// 不重新实现 openmotion 的任何能力——项目创建、模板应用、资产导入、工程编辑、
// 导出渲染与校验全部由 openmotion 自己的 MCP 服务器完成。
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

export class OpenMotionClient {
  #dir; #dataDir; #browserPath; #child; #pending = new Map(); #seq = 0; #buffer = ''; #stderr = ''; #ready;
  constructor(openmotionDir, dataDir, { browserPath } = {}) {
    this.#dir = openmotionDir; this.#dataDir = dataDir; this.#browserPath = browserPath;
  }
  get dataDir() { return this.#dataDir; }
  get dir() { return this.#dir; }
  async start() {
    const entry = join(this.#dir, 'mcp.ts');
    if (!existsSync(entry)) throw new Error(`OpenMotion 仓库入口不存在：${entry}；请检查 openmotionDir 配置`);
    this.#child = spawn(process.execPath, ['--experimental-strip-types', 'mcp.ts'], {
      cwd: this.#dir, stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...process.env, MOTION_DATA_DIR: this.#dataDir, ...(this.#browserPath ? { MOTION_BROWSER_PATH: this.#browserPath } : {}), OPENMOTION_TELEMETRY: process.env.OPENMOTION_TELEMETRY || '0' },
    });
    this.#child.stdout.on('data', chunk => this.#onData(chunk));
    this.#child.stderr.on('data', chunk => { this.#stderr = (this.#stderr + chunk.toString()).slice(-4096); });
    this.#child.on('error', error => this.#failAll(new Error('OpenMotion MCP 进程启动失败：' + error.message)));
    this.#child.on('exit', () => this.#failAll(new Error('OpenMotion MCP 进程意外退出' + (this.#stderr ? '：' + this.#stderr.split('\n').slice(-3).join(' | ') : ''))));
    this.#ready = (async () => {
      await this.#request('initialize', { protocolVersion: '2025-03-15', capabilities: {}, clientInfo: { name: 'clipforge-commerce', version: '0.8.3' } }, 60000);
      this.#notify('notifications/initialized');
    })();
  }
  async tools() { await this.#ready; const result = await this.#request('tools/list', {}, 60000); return (result.tools || []).map(t => t.name); }
  async tool(name, args = {}, timeoutMs = 300000) {
    await this.#ready;
    const result = await this.#request('tools/call', { name, arguments: args }, timeoutMs);
    if (result?.isError) throw new Error(`openmotion ${name} 失败：${this.#text(result)}`);
    return this.#parse(this.#text(result));
  }
  async close() {
    if (!this.#child) return;
    const child = this.#child; this.#child = null;
    await new Promise(resolve => {
      const done = () => resolve();
      child.once('exit', done);
      try { child.kill(); } catch { done(); }
      setTimeout(() => { try { child.kill('SIGKILL'); } catch {} done(); }, 3000).unref();
    });
    this.#failAll(new Error('OpenMotion MCP 已关闭'));
  }
  #failAll(error) { for (const [, wait] of this.#pending) wait.reject(error); this.#pending.clear(); }
  #onData(chunk) {
    this.#buffer += chunk.toString();
    let index;
    while ((index = this.#buffer.indexOf('\n')) >= 0) {
      const line = this.#buffer.slice(0, index).trim();
      this.#buffer = this.#buffer.slice(index + 1);
      if (!line) continue;
      let message;
      try { message = JSON.parse(line); } catch { continue; }
      const wait = message.id !== undefined && this.#pending.get(message.id);
      if (!wait) continue;
      this.#pending.delete(message.id);
      clearTimeout(wait.timer);
      if (message.error) wait.reject(new Error(`openmotion ${message.error.code ?? ''} ${message.error.message || 'JSON-RPC 错误'}`.trim()));
      else wait.resolve(message.result);
    }
  }
  #notify(method) { this.#child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method }) + '\n'); }
  #request(method, params, timeoutMs) {
    if (!this.#child?.stdin?.writable) return Promise.reject(new Error('OpenMotion MCP 未启动或已退出'));
    const id = ++this.#seq;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.#pending.delete(id); reject(new Error(`openmotion ${method} 超时（${timeoutMs}ms）`)); }, timeoutMs);
      this.#pending.set(id, { resolve, reject, timer });
      this.#child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
    });
  }
  #text(result) {
    const parts = (result?.content || []).filter(x => x?.type === 'text').map(x => x.text || '');
    return parts.join('\n') || JSON.stringify(result ?? {});
  }
  #parse(text) {
    const trimmed = text.trim();
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) { try { return JSON.parse(trimmed); } catch {} }
    const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (fence) { try { return JSON.parse(fence[1].trim()); } catch {} }
    return { text: trimmed };
  }
  async waitIdle(ms = 200) { await sleep(ms); }
}
