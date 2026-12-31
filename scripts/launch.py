"""Serve Daymark on a fixed loopback origin and a separate paired Wi-Fi endpoint."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
import pathlib
import threading
import urllib.request
import webbrowser

from relay import Planner, api, listen

folder = pathlib.Path(__file__).resolve().parent.parent / 'dist'
os.chdir(folder)
url = 'http://127.0.0.1:4173/'
os.umask(0o077)


class Handler(SimpleHTTPRequestHandler):
    extensions_map = dict(SimpleHTTPRequestHandler.extensions_map, **{
        '.webmanifest': 'application/manifest+json', '.js': 'text/javascript'
    })

    def do_POST(self):
        api(self, local=True)

    def end_headers(self):
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    try:
        server = ThreadingHTTPServer(('127.0.0.1', 4173), Handler)
    except OSError:
        with urllib.request.urlopen(url, timeout=3) as response:
            if b'<title>Daymark' not in response.read(4096):
                raise RuntimeError('Port 4173 is already in use by another app')
        webbrowser.open(url)
    else:
        server.planner = Planner(pathlib.Path.home() / 'Library/Application Support/Daymark')
        stop = threading.Event()
        worker = threading.Thread(target=listen, args=(server.planner, stop), daemon=True)
        worker.start()
        print('Daymark is running at', url, '· Press Control+C to stop.', flush=True)
        webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
        finally:
            stop.set()
            server.server_close()
