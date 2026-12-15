# Servidor local para probar 2DTODAY v2.0 sin Vercel.
# Uso:  python server.py   (o doble clic en iniciar.bat en Windows)
# Abre: http://localhost:8000
import http.server, socketserver, webbrowser, threading
PORT = 8000
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
with socketserver.TCPServer(("", PORT), H) as httpd:
    threading.Timer(1, lambda: webbrowser.open(f"http://localhost:{PORT}")).start()
    print(f"2DTODAY en http://localhost:{PORT}  (Ctrl+C para parar)")
    httpd.serve_forever()
