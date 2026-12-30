"""Server lokal Apex GT3. Antrean koneksi bawaan http.server hanya 5, sehingga sebagian berkas ditolak saat game dimuat."""
import os
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class Penangan(SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"  # satu koneksi dipakai berulang, pemuatan lebih cepat
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".mjs": "text/javascript", ".glb": "model/gltf-binary"}

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_message(self, *args):
        pass


class Server(ThreadingHTTPServer):
    request_queue_size = 128
    daemon_threads = True


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8096
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    print(f"Apex GT3 berjalan di http://127.0.0.1:{port}/  (tutup jendela ini untuk berhenti)")
    Server(("127.0.0.1", port), Penangan).serve_forever()
