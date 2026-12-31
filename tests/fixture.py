"""Disposable sync server for tests/sync.mjs. No Wi-Fi listener or personal storage."""
import pathlib
import sys
import tempfile

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "scripts"))
from launch import Handler, ThreadingHTTPServer, Planner

with tempfile.TemporaryDirectory() as folder:
    with ThreadingHTTPServer(('127.0.0.1',4192),Handler) as server:
        server.planner=Planner(folder)
        server.serve_forever()
