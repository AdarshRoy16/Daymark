"""Single planner, compare-and-swap sync. Only the authenticated TLS API is on Wi-Fi."""
import hashlib
import ipaddress
import json
import os
import pathlib
import secrets
import socket
import sqlite3
import ssl
import subprocess
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

LIMIT = 3 * 1024 * 1024
PORT = 4174


def wifi_ip():
    for interface in ("en0", "en1"):
        result = subprocess.run(["/usr/sbin/ipconfig", "getifaddr", interface],
                                capture_output=True, text=True)
        if result.returncode == 0 and result.stdout.strip():
            addr = ipaddress.ip_address(result.stdout.strip())
            if addr.is_private and not addr.is_loopback and not addr.is_link_local:
                return str(addr)
    return None


class Planner:
    def __init__(self, folder):
        self.folder = pathlib.Path(folder)
        self.folder.mkdir(parents=True, mode=0o700, exist_ok=True)
        self.db = self.folder / "planner.sqlite"
        self.lock = threading.Lock()
        self.ip = None
        self.host = socket.gethostname().split('.')[0] + ".local"
        with sqlite3.connect(self.db) as db:
            db.execute("CREATE TABLE IF NOT EXISTS state (id INTEGER PRIMARY KEY, revision INTEGER, data TEXT, token TEXT, channel TEXT)")
            db.execute("INSERT OR IGNORE INTO state VALUES (1,0,NULL,?,?)",
                       (secrets.token_urlsafe(32), secrets.token_hex(16)))
            self.token, self.channel = db.execute("SELECT token,channel FROM state").fetchone()
        self.tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        self.tls.minimum_version = ssl.TLSVersion.TLSv1_2
        key = self.folder / "key.pem"
        cert = self.folder / "cert.pem"
        if not cert.exists() or not key.exists():
            subprocess.run(["/usr/bin/openssl", "req", "-x509", "-newkey", "rsa:3072",
                            "-sha256", "-nodes", "-days", "1825", "-subj", "/CN=Daymark",
                            "-keyout", str(key), "-out", str(cert)], check=True,
                           stderr=subprocess.DEVNULL)
        self.tls.load_cert_chain(cert, key)
        self.pin = hashlib.sha256(ssl.PEM_cert_to_DER_cert(cert.read_text())).hexdigest()

    def pair(self):
        return dict(daymarkPair=1, channel=self.channel, host=self.host, ip=self.ip,
                    token=self.token, pin=self.pin)

    def revoke(self):
        with self.lock, sqlite3.connect(self.db) as db:
            token = secrets.token_urlsafe(32)
            db.execute("UPDATE state SET token=?", (token,))
            self.token = token

    def exchange(self, req, auth=None):
        with self.lock, sqlite3.connect(self.db) as db:
            if auth is not None and not secrets.compare_digest(auth.encode(), ("Bearer " + self.token).encode()):
                return 401, {}
            if req.get("channel", self.channel) != self.channel:
                return 409, {}
            if "data" in req:
                data = req["data"]
                if not isinstance(data, dict) or data.get("version") != 1 or not all(
                    isinstance(data.get(k), list) for k in ("tasks","habits","goals","sessions")
                ) or not isinstance(req.get("revision"), int):
                    return 400, {}
                changed = db.execute("UPDATE state SET revision=revision+1,data=? WHERE revision=?",
                                     (json.dumps(data, ensure_ascii=False), req["revision"]))
                if not changed.rowcount:
                    return 409, {}
            rev, raw = db.execute("SELECT revision,data FROM state").fetchone()
            result = dict(channel=self.channel, revision=rev)
            if req.get("known") != rev and "data" not in req:
                result["data"] = json.loads(raw) if raw else None
            return 200, result


def api(handler, local=False):
    planner = handler.server.planner
    def respond(code, obj):
        body = json.dumps(obj, ensure_ascii=False, separators=(',', ':')).encode()
        handler.send_response(code)
        handler.send_header("Content-Type", "application/json")
        handler.send_header("Cache-Control", "no-store")
        handler.send_header("Content-Length", str(len(body)))
        handler.end_headers()
        handler.wfile.write(body)

    if local:
        host = "127.0.0.1:" + str(handler.server.server_port)
        if (handler.headers.get("Host") != host or handler.headers.get("Origin") != "http://" + host
                or handler.headers.get("X-Daymark") != "1"):
            return respond(403, {})
    try:
        length = int(handler.headers.get("Content-Length", "-1"))
        if not 0 < length <= LIMIT:
            return respond(413, {})
        req = json.loads(handler.rfile.read(length))
        if not isinstance(req, dict):
            return respond(400, {})
        if local and handler.path == "/api/pair":
            return respond(200, planner.pair())
        if local and handler.path == "/api/revoke":
            planner.revoke()
            return respond(200, {})
        if handler.path != "/api/sync":
            return respond(404, {})
        auth = None if local else handler.headers.get("Authorization", "")
        return respond(*planner.exchange(req, auth))
    except (ValueError, RecursionError):
        return respond(400, {})


class Remote(BaseHTTPRequestHandler):
    def do_POST(self):
        api(self)

    def log_message(self, *args):
        pass


class SecureServer(ThreadingHTTPServer):
    request_queue_size = 16

    def get_request(self):
        sock, addr = super().get_request()
        sock.settimeout(8)
        return self.planner.tls.wrap_socket(sock, server_side=True,
                                            do_handshake_on_connect=False), addr


def listen(planner, stop):
    server = None
    try:
        while not stop.is_set():
            ip = wifi_ip()
            if ip != planner.ip:
                if server:
                    server.shutdown()
                    server.server_close()
                    server = None
                planner.ip = None
                if ip:
                    try:
                        server = SecureServer((ip, PORT), Remote)
                        server.planner = planner
                        threading.Thread(target=server.serve_forever, daemon=True).start()
                        planner.ip = ip
                        print("Daymark Wi-Fi sync ready on", ip, flush=True)
                    except OSError as error:
                        print("Wi-Fi sync unavailable", error, flush=True)
            stop.wait(12)
    finally:
        if server:
            server.shutdown()
            server.server_close()
