"""IR Laser Blaster: serves the shooting gallery game on this laptop and passes on hits from the Pi."""

import argparse
import http.client
import json
import os
import queue
import socket
import sys
import threading
import urllib.request
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import quote, unquote, urlsplit

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_PI = "blaster.local:8765"
HEARTBEAT_S = 2.0
PI_TIMEOUT_S = 6.0
BACKOFF_S = (0.5, 1, 2, 4, 5)

# Spelled out because Windows often reports .js as text/plain, which browsers reject.
MIME = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json",
    ".svg": "image/svg+xml",
    ".woff2": "font/woff2",
    ".mp3": "audio/mpeg",
}

FALLBACK_TRACK = {
    "url": "/assets/audio/clowning-around.mp3",
    "title": "Clowning Around",
    "artist": "Shane Ivers",
    "credit": "Music: Clowning Around by Shane Ivers - https://www.silvermansound.com",
}


class PageHub:
    """Sends the receiver status and hits to every open game page."""

    def __init__(self):
        self.lock = threading.Lock()
        self.clients = set()
        self.status = {"type": "pi_checking"}

    def add_client(self):
        q = queue.Queue()
        with self.lock:
            q.put(self.status)
            self.clients.add(q)
        return q

    def remove_client(self, q):
        with self.lock:
            self.clients.discard(q)

    def send(self, event):
        with self.lock:
            for q in self.clients:
                q.put(event)

    def set_status(self, kind):
        with self.lock:
            if self.status["type"] == kind:
                return
            self.status = {"type": kind}
            for q in self.clients:
                q.put(self.status)
        print({"pi_up": "Receiver connected.", "pi_down": "Receiver not connected, retrying."}[kind])


class Relay(threading.Thread):
    """Keeps a connection to the Pi and forwards its hits to the pages."""

    def __init__(self, pi, hub):
        super().__init__(daemon=True)
        self.host, self.port = pi
        self.hub = hub
        self.last_ip = None
        self.stopping = threading.Event()

    def run(self):
        failures = 0
        while not self.stopping.is_set():
            try:
                self.follow()
            except (OSError, http.client.HTTPException, ValueError, KeyError):
                pass
            if self.hub.status["type"] == "pi_up":
                failures = 0
            self.hub.set_status("pi_down")
            self.stopping.wait(BACKOFF_S[min(failures, len(BACKOFF_S) - 1)])
            failures += 1

    def connect(self):
        """Try the last address that worked first; .local lookups can be slow."""
        if self.last_ip:
            try:
                return self.open_stream(self.last_ip)
            except (OSError, http.client.HTTPException):
                self.last_ip = None
        ip = socket.getaddrinfo(self.host, self.port, socket.AF_INET, socket.SOCK_STREAM)[0][4][0]
        stream = self.open_stream(ip)
        self.last_ip = ip
        return stream

    def open_stream(self, ip):
        conn = http.client.HTTPConnection(ip, self.port, timeout=PI_TIMEOUT_S)
        try:
            conn.request("GET", "/events", headers={"Host": self.host})
            response = conn.getresponse()
            if response.status != 200:
                raise http.client.HTTPException(f"status {response.status}")
        except BaseException:
            conn.close()
            raise
        return conn, response

    def follow(self):
        conn, response = self.connect()
        try:
            self.hub.set_status("pi_up")
            last_seq = 0
            # The Pi sends a heartbeat every 2 s, so a 6 s silence raises a timeout.
            while line := response.readline():
                if not line.startswith(b"data:"):
                    continue
                event = json.loads(line[5:])
                if event.get("type") == "hit" and event["seq"] > last_seq:
                    last_seq = event["seq"]
                    self.hub.send(event)
        finally:
            response.close()
            conn.close()


def list_music(music_dir):
    files = []
    if music_dir.is_dir():
        files = sorted((p for p in music_dir.iterdir() if p.is_file() and p.suffix.lower() == ".mp3"),
                       key=lambda p: p.name.lower())
    try:
        credits = json.loads((music_dir / "credits.json").read_text("utf-8-sig"))
    except FileNotFoundError:
        credits = {}
    except (OSError, ValueError) as error:
        print(f"Ignoring music/credits.json: {error}")
        credits = {}
    tracks = []
    for path in files:
        entry = credits.get(path.name) if isinstance(credits, dict) else None
        entry = entry if isinstance(entry, dict) else {}
        tracks.append({
            "file": path.name,
            "title": entry.get("title") or path.stem,
            "artist": entry.get("artist") or "",
            "url": "/music/" + quote(path.name),
        })
    return {"tracks": tracks, "fallback": FALLBACK_TRACK}


def find_static(url_path):
    """Map a URL to a file in game/ or assets/, or None."""
    if url_path == "/":
        return ROOT / "game" / "index.html"
    for folder in ("game", "assets"):
        if url_path.startswith(f"/{folder}/"):
            base = ROOT / folder
            path = (ROOT / url_path.lstrip("/")).resolve()
            if path.is_relative_to(base) and path.is_file():
                return path
    return None


def make_handler(hub, music_dir):
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            path = unquote(urlsplit(self.path).path)
            try:
                if path == "/events":
                    self.stream_events()
                elif path == "/api/music":
                    self.send_bytes(json.dumps(list_music(music_dir)).encode(), MIME[".json"])
                elif path.startswith("/music/"):
                    self.send_music(path.removeprefix("/music/"))
                elif (file := find_static(path)) is not None:
                    self.send_file(file)
                else:
                    self.send_error(404)
            except ConnectionError:
                pass  # the page was closed or reloaded

        def send_music(self, name):
            if name in {track["file"] for track in list_music(music_dir)["tracks"]}:
                self.send_file(music_dir / name)
            else:
                self.send_error(404)

        def send_file(self, path):
            self.send_bytes(path.read_bytes(), MIME.get(path.suffix.lower(), "application/octet-stream"))

        def send_bytes(self, body, mime):
            self.send_response(200)
            self.send_header("Content-Type", mime)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-cache")
            self.end_headers()
            self.wfile.write(body)

        def stream_events(self):
            self.connection.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
            q = hub.add_client()
            try:
                self.send_response(200)
                self.send_header("Content-Type", "text/event-stream")
                self.send_header("Cache-Control", "no-cache")
                self.end_headers()
                while True:
                    try:
                        event = q.get(timeout=HEARTBEAT_S)
                        self.wfile.write(f"data: {json.dumps(event)}\n\n".encode())
                    except queue.Empty:
                        self.wfile.write(b": hb\n\n")
            finally:
                hub.remove_client(q)

        def log_message(self, *args):
            pass

    return Handler


class GameServer(ThreadingHTTPServer):
    daemon_threads = True
    # On Windows, address reuse would let a second copy share the port.
    allow_reuse_address = os.name != "nt"

    def server_bind(self):
        if os.name == "nt":
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()


def game_is_running(url):
    try:
        with urllib.request.urlopen(url + "api/music", timeout=2) as response:
            data = json.load(response)
        return "tracks" in data and "fallback" in data
    except (OSError, ValueError, TypeError, http.client.HTTPException):
        return False


def port_number(text):
    port = int(text)
    if not 1 <= port <= 65535:
        raise ValueError
    return port


def pi_address(text):
    """Read "host" or "host:port", with or without http:// in front."""
    host, _, port = text.removeprefix("http://").rstrip("/").partition(":")
    if not host:
        raise ValueError
    return host, port_number(port or "8765")


def main(argv=None):
    parser = argparse.ArgumentParser(description="IR Laser Blaster shooting gallery")
    parser.add_argument("--pi", type=pi_address, help=f"receiver address (default {DEFAULT_PI})")
    parser.add_argument("--port", type=port_number, default=8000, help="port on this laptop (default 8000)")
    parser.add_argument("--music-dir", type=Path, help="folder with your own MP3s (default music/)")
    parser.add_argument("--no-browser", action="store_true", help="do not open the browser")
    args = parser.parse_args(argv)

    url = f"http://127.0.0.1:{args.port}/"
    hub = PageHub()
    music_dir = (args.music_dir or ROOT / "music").resolve()
    try:
        server = GameServer(("127.0.0.1", args.port), make_handler(hub, music_dir))
    except OSError:
        if not game_is_running(url):
            print(f"Port {args.port} is used by another program. Try: play.bat --port {args.port + 1}")
            return 1
        if args.pi or args.music_dir:
            print("Already running. Close the other window first to change settings.")
            return 1
        print(f"Already running at {url}")
        if not args.no_browser:
            webbrowser.open(url)
        return 0

    if not music_dir.is_dir():
        print(f"No music folder at {music_dir}, so the default song will play.")
    pi = args.pi or pi_address(DEFAULT_PI)
    print(f"The shooting gallery is open at {url}")
    print(f"Looking for the receiver at {pi[0]}. Close this window to stop the game.")
    Relay(pi, hub).start()
    if not args.no_browser:
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
