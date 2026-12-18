"""The SSH fast path of run_cmd_capture: key management, the port gate, and
the fallback to the heartbeat queue when the fast path is unusable."""
import os
import shutil
import socket

import pytest

from petkit_local.devices.base import Device
from petkit_local.patchers import common
from petkit_local.patchers.common import (
    ensure_ssh_keypair, run_cmd_capture, ssh_key_path, ssh_pubkey_line, ssh_run,
)

HAVE_KEYGEN = shutil.which("ssh-keygen") is not None


def _free_port() -> int:
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    port = s.getsockname()[1]
    s.close()
    return port


async def test_keypair_generated_once(tmp_path):
    if not HAVE_KEYGEN:
        pytest.skip("ssh-keygen not installed")
    data = str(tmp_path)
    key = await ensure_ssh_keypair(data)
    assert key == ssh_key_path(data)
    assert os.path.isfile(key)
    pub = ssh_pubkey_line(data)
    assert pub and pub.startswith("ssh-rsa ")
    # second call: same path, the key is not regenerated
    mtime = os.path.getmtime(key)
    assert await ensure_ssh_keypair(data) == key
    assert os.path.getmtime(key) == mtime


async def test_ssh_run_without_key_answers_none(tmp_path):
    # The key's existence is the gate: no key, no probe — even an address
    # that would burn the probe timeout (TEST-NET-1) answers immediately.
    assert await ssh_run(str(tmp_path), "192.0.2.1", "df -k") is None


async def test_ssh_run_port_closed_answers_none(tmp_path, monkeypatch):
    if not HAVE_KEYGEN:
        pytest.skip("ssh-keygen not installed")
    await ensure_ssh_keypair(str(tmp_path))
    monkeypatch.setattr(common, "SSH_PORT", _free_port())
    assert await ssh_run(str(tmp_path), "127.0.0.1", "df -k", timeout=3) is None


async def test_run_cmd_capture_prefers_ssh(monkeypatch, tmp_path):
    async def fake_ssh(data_dir, device_ip, command, *, timeout=15.0):
        return "STORAGE /system"

    monkeypatch.setattr(common, "ssh_run", fake_ssh)
    d = Device(device_type="t5", petkit_id=1)
    out = await run_cmd_capture(d, "192.0.2.1", "[ -f /system/user.conf ]",
                                data_dir=str(tmp_path))
    assert out == "STORAGE /system"
    # the slow transport was never touched
    assert not d.command_queue


async def test_run_cmd_capture_falls_back_when_ssh_unusable(monkeypatch):
    async def dead_ssh(*args, **kwargs):
        return None

    monkeypatch.setattr(common, "ssh_run", dead_ssh)
    d = Device(device_type="t5", petkit_id=1)
    # 127.0.0.1 refuses instantly, so the slow path exhausts its short budget
    # instead of hanging on an unroutable address
    out = await run_cmd_capture(d, "127.0.0.1", "df -k", data_dir="/nonexistent",
                                timeout=0.2, poll_interval=0.1)
    assert out is None
    assert d.command_queue  # the heartbeat queue took the command