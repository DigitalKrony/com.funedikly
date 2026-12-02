const net = require('node:net');

const EXPRESS_PORT = 4002;

module.exports = {
  // Express dev server port (see server/index.js). Kept outside browser-sync's
  // port-fallback range (3000, 3001, 3002, ...) so a stale browser-sync
  // instance can never push a new one onto the proxy target, which would
  // create a self-proxy loop that hangs every request.
  proxy: `http://localhost:${EXPRESS_PORT}`,
  port: 3000,
  ui: { port: 3001 },
  files: ['src/**/*'],
  ignore: ['node_modules'],
  middleware: [
    // Fail fast when the Express backend is down. Without this, http-proxy
    // never answers dead-target requests and the browser spins forever.
    function backendGuard(req, res, next) {
      if (req.url.startsWith('/browser-sync/')) return next();

      const probe = net.connect({ host: 'localhost', port: EXPRESS_PORT });
      probe.once('connect', () => {
        probe.destroy();
        next();
      });
      probe.once('error', () => {
        probe.destroy();
        res.writeHead(502, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(
          '<h1>502 — Express dev server is not running</h1>' +
          `<p>browser-sync could not reach <code>http://localhost:${EXPRESS_PORT}</code>.</p>` +
          '<p>Start the full dev stack with <code>npm start</code>, ' +
          'or just the server with <code>npm run start:server</code>.</p>'
        );
      });
    },
  ],
};
