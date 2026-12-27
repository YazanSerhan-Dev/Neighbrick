// A tiny stand-in for ntfy, so tests never touch the internet.
import http from 'node:http';

export async function startFakeRelay() {
  const topics = new Map();
  const relay = { log: [], refuse: 0, left: null, resets: 3600 };
  const topic = (name) => topics.get(name) ?? topics.set(name, { messages: [], listeners: new Set() }).get(name);
  const event = (type, more) => `${JSON.stringify({ id: String(Math.random()), time: Math.floor(Date.now() / 1000), event: type, ...more })}\n`;
  const server = http.createServer(async (req, res) => {
    const [path] = req.url.slice(1).split('?');
    if (relay.refuse) return res.writeHead(relay.refuse).end();
    if (req.method === 'POST') {
      let body = '';
      for await (const part of req) body += part;
      relay.log.push({ topic: path, body, headers: req.headers });
      const text = event('message', { topic: path, message: body });
      const t = topic(path);
      t.messages.push(text);
      for (const listener of t.listeners) listener.write(text);
      if (relay.left !== null) res.setHeader('ratelimit', `"requests";r=59;t=5, "messages";r=${--relay.left};t=${relay.resets}`);
      return res.end(text);
    }
    const t = topic(path.replace(/\/json$/, ''));
    res.writeHead(200, { 'Content-Type': 'application/x-ndjson' });
    res.write(event('open') + t.messages.join(''));
    t.listeners.add(res);
    req.on('close', () => t.listeners.delete(res));
  });
  await new Promise((resolve) => server.listen(Number(process.env.PORT) || 0, '127.0.0.1', resolve));
  relay.url = `http://127.0.0.1:${server.address().port}`;
  relay.replay = (name, body) => { for (const l of topic(name).listeners) l.write(event('message', { message: body })); };
  relay.dropLines = () => { for (const t of topics.values()) for (const l of t.listeners) l.destroy(); };
  relay.stop = () => { server.closeAllConnections(); server.close(); };
  return relay;
}
