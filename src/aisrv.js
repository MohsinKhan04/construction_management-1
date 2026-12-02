/* ================= AI through the company server =================
   Inside claude.ai the page uses Claude directly. On the company server (Railway) the same AI features — the assistant,
   AI reading of a messy BOQ and the AI WBS proposal — go through the server's /api/ai, which works only when the
   administrator has set ANTHROPIC_API_KEY there. Without it, the assistant answers from the built-in search and the
   BOQ / WBS use the built-in rules. */
let AI_SRV;
const aiErr = (code, message) => Object.assign(new Error(message || code), { code });
async function aiPost(body, signal) {
  let r; try { r = await fetch('/api/ai', { method: 'POST', credentials: 'same-origin', cache: 'no-store', signal, headers: { 'Content-Type': 'application/json', 'X-PM': '1' }, body: JSON.stringify(body) }); }
  catch (x) { if (signal && signal.aborted) throw aiErr('aborted'); throw aiErr('network', 'Could not reach the server'); }
  let j = null; try { j = await r.json(); } catch (x) { j = null; }
  if (!r.ok) throw aiErr(r.status === 429 ? 'rate_limited' : r.status === 413 ? 'prompt_too_large' : r.status === 503 ? 'sampling_disabled' : r.status === 401 || r.status === 403 ? 'not_granted' : 'server', (j && j.error) || 'AI error ' + r.status);
  return j;
}
function srvSampler(info) {
  const run = async (input, opts = {}) => {
    const tools = (opts.tools || []).filter(t => t && t.name);
    let msgs = typeof input === 'string' ? [{ role: 'user', content: input }] : (input || []).map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content || '') }));
    let text = '', truncated = false;
    for (let round = 0; round < 8; round++) {
      const r = await aiPost({ messages: msgs, tools: tools.map(t => ({ name: t.name, description: t.description || '', input_schema: t.inputSchema || { type: 'object', properties: {} } })), max: opts.json ? 16000 : 4000 }, opts.signal);
      const blocks = r.content || []; const t = blocks.filter(b => b.type === 'text').map(b => b.text).join('');
      if (t) { text = t; if (opts.onText) { try { opts.onText({ text, delta: t }); } catch (x) { /* display only */ } } }
      truncated = r.stop_reason === 'max_tokens';
      const uses = blocks.filter(b => b.type === 'tool_use'); if (r.stop_reason !== 'tool_use' || !uses.length) break;
      const results = [];
      for (const u of uses) { const tool = tools.find(x => x.name === u.name); let out; try { out = tool ? await tool.execute(u.input || {}) : { error: 'Unknown tool ' + u.name }; } catch (x) { out = { error: String((x && x.message) || x) }; } results.push({ type: 'tool_result', tool_use_id: u.id, content: (typeof out === 'string' ? out : JSON.stringify(out == null ? null : out)).slice(0, 60000) }); }
      msgs = msgs.concat([{ role: 'assistant', content: blocks }, { role: 'user', content: results }]);
    }
    return { text, truncated };
  };
  const sm = (input, opts) => run(input, opts);
  sm.json = async (input, opts = {}) => { const r = await run(typeof input === 'string' ? input + '\n\nReply with the JSON only, no other text.' : input, { ...opts, json: true }); const s = r.text || ''; const a = s.indexOf('{'), b = s.lastIndexOf('}'); try { return JSON.parse(s.slice(a, b + 1)); } catch (x) { throw aiErr('bad_json', 'The AI reply could not be read'); } };
  sm.limits = async () => ({ images: false });
  sm.server = true; sm.model = info.model;
  return sm;
}
/* the AI sampler for this view: Claude inside claude.ai, the company server's AI when set up, otherwise none */
async function aiSampler() {
  try { if (window.claude && window.claude.use) { const s = await window.claude.use('sample'); if (s) return s; } } catch (x) { /* not inside Claude */ }
  if (typeof SYNC === 'undefined' || SYNC.mode !== 'server' || !SYNC.me) return null;
  if (AI_SRV === undefined) { try { const r = await fetch('/api/ai', { credentials: 'same-origin', cache: 'no-store' }); const j = r.ok ? await r.json() : null; AI_SRV = j && j.enabled ? srvSampler(j) : null; } catch (x) { AI_SRV = null; } }
  return AI_SRV;
}
