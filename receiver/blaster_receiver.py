"""IR Laser Blaster receiver: watches a TSOP38238 and streams each hit to the laptop.

Runs on the Raspberry Pi. Settings come from the environment (see blaster.env).
"""

import json
import logging
import os
import queue
import socket
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HEARTBEAT_S = 2.0
log = logging.getLogger("blaster")


def load_config(env=os.environ):
    power = env.get("BLASTER_POWER_PIN", "").strip()
    return {
        "signal_pin": int(env.get("BLASTER_SIGNAL_PIN", "3")),
        "power_pin": int(power) if power else None,
        "port": int(env.get("BLASTER_PORT", "8765")),
        "min_gap_ms": float(env.get("BLASTER_MIN_GAP_MS", "100")),
    }


class PulseGate:
    """Turns raw edges into shots.

    The sensor can break one long burst into several pulses, so a pulse only
    counts if the line was idle for min_gap_ms before it.
    """

    def __init__(self, min_gap_ms):
        self.min_gap_ns = min_gap_ms * 1e6
        self.busy = False
        self.idle_since = None

    def pulse_start(self, now_ns):
        rested = self.idle_since is None or now_ns - self.idle_since >= self.min_gap_ns
        counted = not self.busy and rested
        self.busy = True
        return counted

    def pulse_end(self, now_ns):
        self.busy = False
        self.idle_since = now_ns


class HitHub:
    """Numbers the hits and hands each one to every connected client."""

    def __init__(self):
        self.lock = threading.Lock()
        self.clients = set()
        self.hits = 0

    def add_client(self):
        q = queue.Queue()
        with self.lock:
            self.clients.add(q)
        return q

    def remove_client(self, q):
        with self.lock:
            self.clients.discard(q)

    def hit(self, now_ns):
        with self.lock:
            self.hits += 1
            event = {"type": "hit", "seq": self.hits, "t_ms": now_ns // 1_000_000}
            for q in self.clients:
                q.put(event)
        log.info("hit %d", event["seq"])


def watch_sensor(config, hub):
    """Open the GPIO pins. Keep the returned devices alive."""
    from gpiozero import DigitalInputDevice, DigitalOutputDevice

    power = None
    if config["power_pin"] is not None:
        power = DigitalOutputDevice(config["power_pin"], initial_value=True)
        time.sleep(0.01)  # let the sensor settle before listening

    # The sensor pulls its output low during a burst, so "active" means low.
    sensor = DigitalInputDevice(config["signal_pin"], pull_up=True)
    gate = PulseGate(config["min_gap_ms"])

    def started():
        now = time.monotonic_ns()
        if gate.pulse_start(now):
            hub.hit(now)

    sensor.when_activated = started
    sensor.when_deactivated = lambda: gate.pulse_end(time.monotonic_ns())
    return sensor, power


def make_server(config, hub, host="0.0.0.0"):
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            if self.path == "/events":
                self.stream_events()
            elif self.path == "/health":
                self.send_health()
            else:
                self.send_error(404)

        def send_health(self):
            body = json.dumps({
                "ok": True,
                "hits": hub.hits,
                "signal_pin": config["signal_pin"],
                "power_pin": config["power_pin"],
            }).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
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
                self.wfile.write(b": hb\n\n")
                while True:
                    try:
                        event = q.get(timeout=HEARTBEAT_S)
                        self.wfile.write(f"data: {json.dumps(event)}\n\n".encode())
                    except queue.Empty:
                        self.wfile.write(b": hb\n\n")
            except OSError:
                pass  # the laptop went away
            finally:
                hub.remove_client(q)

        def log_message(self, *args):
            pass

    server = ThreadingHTTPServer((host, config["port"]), Handler)
    server.daemon_threads = True
    return server


def main():
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    config = load_config()
    hub = HitHub()
    try:
        devices = watch_sensor(config, hub)
    except Exception:
        log.exception("Could not open the GPIO pins")
        return 1
    server = make_server(config, hub)
    log.info("Listening on GPIO%d, serving on port %d", config["signal_pin"], config["port"])
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        for device in devices:
            if device is not None:
                device.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
