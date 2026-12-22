import http.client
import json
import sys
import threading
import time
from pathlib import Path

import pytest
from gpiozero import Device
from gpiozero.pins.mock import MockFactory

sys.path.insert(0, str(Path(__file__).parent.parent / "receiver"))
import blaster_receiver as receiver

MS = 1_000_000


@pytest.fixture
def pins():
    Device.pin_factory = MockFactory()
    yield Device.pin_factory
    Device.pin_factory.reset()
    Device.pin_factory = None


@pytest.fixture
def running(pins):
    """A receiver on mock pins, with its server on a free port."""
    config = receiver.load_config({"BLASTER_PORT": "0", "BLASTER_POWER_PIN": "21", "BLASTER_MIN_GAP_MS": "50"})
    hub = receiver.HitHub()
    devices = receiver.watch_sensor(config, hub)
    server = receiver.make_server(config, hub, "127.0.0.1")
    threading.Thread(target=server.serve_forever, daemon=True).start()
    yield pins, hub, server.server_address[1]
    server.shutdown()
    server.server_close()
    for device in devices:
        device.close()


def get(port, path):
    conn = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
    conn.request("GET", path)
    return conn.getresponse()


def pulse(pin):
    pin.drive_low()
    time.sleep(0.003)
    pin.drive_high()


def next_event(stream):
    while line := stream.readline():
        if line.startswith(b"data:"):
            return json.loads(line[5:])


def test_defaults():
    assert receiver.load_config({}) == {"signal_pin": 3, "power_pin": None, "port": 8765, "min_gap_ms": 100}
    assert receiver.load_config({"BLASTER_POWER_PIN": " 21 "})["power_pin"] == 21


def test_gate_needs_a_quiet_line_before_each_shot():
    gate = receiver.PulseGate(100)
    assert gate.pulse_start(0)
    gate.pulse_end(5 * MS)
    assert not gate.pulse_start(60 * MS)  # the same burst, broken up
    gate.pulse_end(65 * MS)
    assert not gate.pulse_start(160 * MS)  # 160 ms after the shot, but only 95 ms of quiet
    gate.pulse_end(165 * MS)
    assert gate.pulse_start(265 * MS)


def test_default_pin_works(pins):
    sensor, power = receiver.watch_sensor(receiver.load_config({}), receiver.HitHub())
    assert not sensor.is_active
    assert power is None
    sensor.close()


def test_hits_are_streamed_in_order(running):
    pins, _, port = running
    stream = get(port, "/events")
    assert stream.getheader("Content-Type") == "text/event-stream"
    assert stream.readline() == b": hb\n"
    sensor = pins.pin(3)
    pulse(sensor)
    first = next_event(stream)
    assert first["type"] == "hit" and first["seq"] == 1 and isinstance(first["t_ms"], int)
    time.sleep(0.08)
    pulse(sensor)
    assert next_event(stream)["seq"] == 2


def test_heartbeat(running):
    stream = get(running[2], "/events")
    stream.readline(), stream.readline()
    start = time.monotonic()
    assert stream.readline() == b": hb\n"
    assert 1.5 < time.monotonic() - start < 3


def test_health_and_power_pin(running):
    pins, hub, port = running
    assert pins.pin(21).state
    hub.hit(0)
    assert json.load(get(port, "/health")) == {"ok": True, "hits": 1, "signal_pin": 3, "power_pin": 21}
    assert get(port, "/other").status == 404


def test_disconnected_clients_are_dropped(running):
    _, hub, port = running
    stream = get(port, "/events")
    stream.readline()
    assert len(hub.clients) == 1
    stream.close()
    deadline = time.monotonic() + 8
    while hub.clients and time.monotonic() < deadline:
        time.sleep(0.1)
    assert not hub.clients
