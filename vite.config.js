import { defineConfig } from 'vite';
import { networkInterfaces } from 'node:os';

// the address of this computer on the Wi-Fi, for the QR code that makes a phone the controller (src/ui/pad.js)
const lan = s => { s.middlewares.use('/__lan', (req, res) => {
  const ips = Object.entries(networkInterfaces()).filter(([n]) => !/^(docker|br-|veth|virbr|vmnet|vboxnet|tailscale|zt|tun|wg)/i.test(n)).flatMap(([n, l]) => l.filter(a => a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')).map(a => ({ ip: a.address, k: /^(wl|wi|en|eth)/i.test(n) ? 0 : 1 }))).sort((a, b) => a.k - b.k).map(a => a.ip);
  res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ ips }));
}); };
export default defineConfig({
  server: { port: 5173, host: true },
  plugins: [{ name: 'lan-address', configureServer: lan, configurePreviewServer: lan }],
  optimizeDeps: { include: ['peerjs', 'qrcode-generator'] },   // (found only when the button is pressed: made ready, so the page is not loaded anew)
  build: { target: 'es2022', chunkSizeWarningLimit: 2000, rollupOptions: { input: ['index.html', 'animations.html', 'pad.html'] } },
  assetsInclude: ['**/*.glb', '**/*.bin'],
});
