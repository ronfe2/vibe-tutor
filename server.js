const http = require('http');
const https = require('https');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const {
  handleApi,
  send,
  tasks,
  DEFAULT_SCENE_MODEL,
  DEFAULT_AUDIO_MODEL,
  API_ENDPOINT_URL,
  TTS_PROVIDER,
  TTS_API_ENDPOINT_URL,
  STT_API_ENDPOINT_URL,
  DEFAULT_TTS_MODEL,
  DEFAULT_TTS_VOICE,
  DEFAULT_STT_MODEL
} = require('./lib/core');

const HOST = process.env.HOST || '0.0.0.0';
const USE_HTTPS = /^(1|true|yes)$/i.test(process.env.HTTPS || '') || Boolean(process.env.HTTPS_KEY_FILE && process.env.HTTPS_CERT_FILE);
const PORT = Number(process.env.PORT || (USE_HTTPS ? 3443 : 3000));
const PUBLIC_DIR = path.join(__dirname, 'public');
const CERT_DIR = path.join(__dirname, '.cert');
const DEFAULT_KEY_FILE = path.join(CERT_DIR, 'localhost-key.pem');
const DEFAULT_CERT_FILE = path.join(CERT_DIR, 'localhost-cert.pem');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

function serveStatic(req, res, pathname) {
  const safePath = path.normalize(decodeURIComponent(pathname)).replace(/^([.][.][/\\])+/, '');
  let filePath = path.join(PUBLIC_DIR, safePath === '/' ? 'index.html' : safePath);
  if (!filePath.startsWith(PUBLIC_DIR)) return send(res, 403, 'Forbidden');
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) filePath = path.join(PUBLIC_DIR, 'index.html');
    fs.readFile(filePath, (readErr, data) => {
      if (readErr) return send(res, 404, 'Not found');
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Cache-Control': ['.html', '.css', '.js'].includes(ext) ? 'no-store' : 'public, max-age=3600',
        'X-Robots-Tag': 'noindex, nofollow, noarchive'
      });
      res.end(data);
    });
  });
}

function getLanIps() {
  const ips = [];
  for (const items of Object.values(os.networkInterfaces())) {
    for (const item of items || []) {
      if (item.family === 'IPv4' && !item.internal) ips.push(item.address);
    }
  }
  return ips;
}

function ensureDevCertificate() {
  const keyFile = process.env.HTTPS_KEY_FILE || DEFAULT_KEY_FILE;
  const certFile = process.env.HTTPS_CERT_FILE || DEFAULT_CERT_FILE;
  if (fs.existsSync(keyFile) && fs.existsSync(certFile)) return { keyFile, certFile };

  fs.mkdirSync(path.dirname(keyFile), { recursive: true });
  fs.mkdirSync(path.dirname(certFile), { recursive: true });
  const san = ['DNS:localhost', 'IP:127.0.0.1', ...getLanIps().map(ip => `IP:${ip}`)].join(',');
  console.log(`Generating dev HTTPS certificate with SAN: ${san}`);
  execFileSync('openssl', [
    'req',
    '-x509',
    '-newkey', 'rsa:2048',
    '-sha256',
    '-nodes',
    '-days', '365',
    '-keyout', keyFile,
    '-out', certFile,
    '-subj', '/CN=localhost',
    '-addext', `subjectAltName=${san}`
  ], { stdio: 'ignore' });
  return { keyFile, certFile };
}

function createAppServer() {
  const handler = async (req, res) => {
    try {
      const protocol = USE_HTTPS ? 'https' : 'http';
      const url = new URL(req.url, `${protocol}://${req.headers.host || 'localhost'}`);
      if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url.pathname);
      return serveStatic(req, res, url.pathname);
    } catch (error) {
      return send(res, error.status || 500, { error: error.message || 'Server error' });
    }
  };

  if (!USE_HTTPS) return http.createServer(handler);
  const { keyFile, certFile } = ensureDevCertificate();
  return https.createServer({
    key: fs.readFileSync(keyFile),
    cert: fs.readFileSync(certFile)
  }, handler);
}

const server = createAppServer();

server.listen(PORT, HOST, () => {
  const protocol = USE_HTTPS ? 'https' : 'http';
  const lanIps = getLanIps();
  console.log(`Vibe Tutor Speaking H5 running on ${protocol}://${HOST}:${PORT}`);
  console.log(`Local: ${protocol}://localhost:${PORT}`);
  for (const ip of lanIps) console.log(`LAN:   ${protocol}://${ip}:${PORT}`);
  if (USE_HTTPS) {
    const certFile = process.env.HTTPS_CERT_FILE || DEFAULT_CERT_FILE;
    console.log(`Dev certificate: ${certFile}`);
    console.log('For mobile microphone access, the browser must trust this certificate.');
  }
  console.log(`Tasks: ${tasks.length}; scene model: ${DEFAULT_SCENE_MODEL}; audio model: ${DEFAULT_AUDIO_MODEL}`);
  console.log(`LLM API endpoint: ${API_ENDPOINT_URL}`);
  console.log(`TTS provider: ${TTS_PROVIDER}; endpoint: ${TTS_API_ENDPOINT_URL}; model: ${DEFAULT_TTS_MODEL}; voice: ${DEFAULT_TTS_VOICE}`);
  console.log(`STT endpoint: ${STT_API_ENDPOINT_URL}; model: ${DEFAULT_STT_MODEL}`);
});
