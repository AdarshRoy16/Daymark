"""Start the local production build on a stable origin for persistent browser data."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
import pathlib
import urllib.request
import webbrowser

folder = pathlib.Path(__file__).resolve().parent.parent / 'dist'
os.chdir(folder)
url = 'http://127.0.0.1:4173/'

class Handler(SimpleHTTPRequestHandler):
    extensions_map = dict(SimpleHTTPRequestHandler.extensions_map, **{
        '.webmanifest': 'application/manifest+json', '.js': 'text/javascript'
    })

try:
    server = ThreadingHTTPServer(('127.0.0.1', 4173), Handler)
except OSError:
    with urllib.request.urlopen(url, timeout=3) as response:
        if b'<title>Daymark' not in response.read(4096):
            raise RuntimeError('Port 4173 is already in use by another app')
    webbrowser.open(url)
else:
    print('Daymark is running at', url, '· Press Control+C to stop.')
    webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.server_close()
