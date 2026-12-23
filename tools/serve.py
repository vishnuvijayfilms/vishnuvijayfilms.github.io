"""Preview the site: python3 tools/serve.py  then open http://localhost:4327
Supports range requests, which browsers need to jump around inside a video."""
import http.server, os, re, sys
class H(http.server.SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def send_head(self):
        m = re.match(r'bytes=(\d+)-(\d*)$', self.headers.get('Range', '')); p = self.translate_path(self.path)
        self.left = None
        if not m or not os.path.isfile(p): return super().send_head()
        size = os.path.getsize(p); a = int(m[1]); b = min(int(m[2] or size - 1), size - 1)
        if a >= size: self.send_error(416); return None
        f = open(p, 'rb'); f.seek(a); self.left = b - a + 1
        self.send_response(206); self.send_header('Content-Type', self.guess_type(p)); self.send_header('Accept-Ranges', 'bytes')
        self.send_header('Content-Range', f'bytes {a}-{b}/{size}'); self.send_header('Content-Length', str(self.left)); self.end_headers(); return f
    def copyfile(self, src, out):
        try:
            if self.left is None: return super().copyfile(src, out)
            while self.left > 0 and (d := src.read(min(65536, self.left))): out.write(d); self.left -= len(d)
        except (BrokenPipeError, ConnectionResetError): self.close_connection = True
    def log_message(self, *a): pass
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
http.server.ThreadingHTTPServer(('127.0.0.1', int(sys.argv[1]) if len(sys.argv) > 1 else 4327), H).serve_forever()
