# Server lokal untuk pratinjau FatiCare, meniru Netlify:
# /dashboard membuka dashboard.html (alamat tanpa ".html").
# Jalankan dari folder proyek: python .claude/serve.py 5510
import http.server
import os
import sys


class Handler(http.server.SimpleHTTPRequestHandler):
    def send_head(self):
        jalur = self.path.split('?', 1)[0].split('#', 1)[0]
        berkas = self.translate_path(jalur)
        if not os.path.exists(berkas) and os.path.isfile(berkas + '.html'):
            sisa = self.path[len(jalur):]
            self.path = jalur + '.html' + sisa
        return super().send_head()


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 5510
    http.server.ThreadingHTTPServer(('', port), Handler).serve_forever()
