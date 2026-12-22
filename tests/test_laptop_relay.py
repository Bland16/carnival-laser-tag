import http.client
import json
import socket
import subprocess
import sys
import threading
import time
from pathlib import Path

import pytest

ROOT = Path(__file__).parent.parent
sys.path.insert(0, str(ROOT / "laptop"))
import play


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


class FakePi:
    """Accepts one relay connection at a time and sends it whatever the test asks."""

    def __init__(self, port):
        self.listener = socket.create_server(("127.0.0.1", port))
        self.connected = threading.Event()
        self.conn = None
        threading.Thread(target=self.accept, daemon=True).start()

    def accept(self):
        try:
            while True:
                self.conn, _ = self.listener.accept()
                self.conn.recv(4096)
                self.conn.sendall(b"HTTP/1.0 200 OK\r\nContent-Type: text/event-stream\r\n\r\n: hb\n\n")
                self.connected.set()
        except OSError:
            pass

    def hit(self, seq):
        self.conn.sendall(f'data: {{"type":"hit","seq":{seq},"t_ms":0}}\n\n'.encode())

    def stop(self):
        self.listener.close()
        if self.conn:
            self.conn.close()


@pytest.fixture
def hub():
    return play.PageHub()


@pytest.fixture
def music(tmp_path):
    folder = tmp_path / "music"
    folder.mkdir()
    return folder


@pytest.fixture
def port(hub, music):
    server = play.GameServer(("127.0.0.1", 0), play.make_handler(hub, music))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    yield server.server_address[1]
    server.shutdown()
    server.server_close()


def get(port, path):
    conn = http.client.HTTPConnection("127.0.0.1", port, timeout=10)
    conn.request("GET", path)
    return conn.getresponse()


def next_event(stream):
    while line := stream.readline():
        if line.startswith(b"data:"):
            return json.loads(line[5:])


def test_relay_follows_the_pi_through_a_restart(hub, port):
    page = get(port, "/events")
    assert next_event(page) == {"type": "pi_checking"}

    pi_port = free_port()
    pi = FakePi(pi_port)
    relay = play.Relay(("127.0.0.1", pi_port), hub)
    relay.start()
    assert next_event(page) == {"type": "pi_up"}
    assert pi.connected.wait(5)
    for seq in (1, 2, 2, 1, 3):
        pi.hit(seq)
    assert [next_event(page)["seq"] for _ in range(3)] == [1, 2, 3]

    pi.stop()
    start = time.monotonic()
    assert next_event(page) == {"type": "pi_down"}
    assert time.monotonic() - start < 7

    pi = FakePi(pi_port)
    assert next_event(page) == {"type": "pi_up"}
    assert pi.connected.wait(5)
    pi.hit(1)  # numbering starts again after a restart
    assert next_event(page) == {"type": "hit", "seq": 1, "t_ms": 0}
    relay.stopping.set()
    pi.stop()


def test_a_silent_pi_counts_as_lost(hub, port, monkeypatch):
    monkeypatch.setattr(play, "PI_TIMEOUT_S", 0.5)
    pi_port = free_port()
    pi = FakePi(pi_port)
    page = get(port, "/events")
    next_event(page)
    relay = play.Relay(("127.0.0.1", pi_port), hub)
    relay.start()
    assert next_event(page) == {"type": "pi_up"}
    assert next_event(page) == {"type": "pi_down"}
    relay.stopping.set()
    pi.stop()


def test_static_files(port):
    home = get(port, "/")
    assert home.status == 200 and b"Shooting Gallery" in home.read()
    script = get(port, "/game/js/main.js")
    assert script.getheader("Content-Type").startswith("text/javascript")
    assert script.getheader("Cache-Control") == "no-cache"
    assert get(port, "/assets/audio/clowning-around.mp3").getheader("Content-Type") == "audio/mpeg"


def test_music_list(port, music):
    for name in ("b song.mp3", "A.MP3", "notes.txt"):
        (music / name).write_bytes(b"sound")
    (music / "credits.json").write_text('{"A.MP3": {"title": "Alpha", "artist": "Ann"}}')
    data = json.load(get(port, "/api/music"))
    assert data["tracks"] == [
        {"file": "A.MP3", "title": "Alpha", "artist": "Ann", "url": "/music/A.MP3"},
        {"file": "b song.mp3", "title": "b song", "artist": "", "url": "/music/b%20song.mp3"},
    ]
    assert data["fallback"]["title"] == "Clowning Around"
    assert get(port, "/music/b%20song.mp3").read() == b"sound"
    assert get(port, "/music/notes.txt").status == 404


@pytest.mark.parametrize("bad", ["not json", "[]", '{"a.mp3": "text"}'])
def test_broken_credits_fall_back_to_file_names(port, music, bad):
    (music / "a.mp3").write_bytes(b"")
    (music / "credits.json").write_text(bad)
    assert json.load(get(port, "/api/music"))["tracks"][0]["title"] == "a"


@pytest.mark.parametrize("path", [
    "/music/../laptop/play.py",
    "/music/%2e%2e/laptop/play.py",
    "/game/../laptop/play.py",
    "/game/%2e%2e/laptop/play.py",
    "/game/..%5claptop%5cplay.py",
    "/laptop/play.py",
])
def test_files_outside_the_game_are_not_served(port, path):
    assert get(port, path).status == 404


def run_play(*args):
    return subprocess.run([sys.executable, str(ROOT / "laptop" / "play.py"), "--no-browser", *args],
                          capture_output=True, text=True, timeout=20)


def test_second_copy_reuses_the_running_game(port):
    again = run_play("--port", str(port))
    assert again.returncode == 0 and "Already running at" in again.stdout
    changed = run_play("--port", str(port), "--pi", "10.0.0.1:8765")
    assert changed.returncode != 0 and "Close the other window first" in changed.stdout


def test_receiver_address():
    assert play.pi_address("blaster.local") == ("blaster.local", 8765)
    assert play.pi_address("http://10.12.194.1:9000/") == ("10.12.194.1", 9000)
    for bad in ("pi:abc", "pi:99999", ""):
        with pytest.raises(ValueError):
            play.pi_address(bad)


def test_port_taken_by_another_program():
    with socket.create_server(("127.0.0.1", 0)) as other:
        port = other.getsockname()[1]
        result = run_play("--port", str(port))
    assert result.returncode != 0
    assert str(port) in result.stdout and "--port" in result.stdout
