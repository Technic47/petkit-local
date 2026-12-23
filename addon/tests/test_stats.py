"""The Stats tab's API: aggregation over the event history, the stats_daily
persistence and the retention prune.

Events are built the way the device sends them (`ingest.from_event_report` on a
numeric event_type form) and anchored at LOCAL NOON like test_panel_media's
`_midday` — a day-bucketed test written at `now` can straddle midnight and
fail only in the last seconds of a day.
"""
import time
from datetime import datetime

import pytest
from aiohttp import web
from aiohttp.test_utils import TestClient, TestServer

from petkit_local.ai.pets import PetRegistry
from petkit_local.events import ingest
from petkit_local.events.store import EventStore
from petkit_local.utils.timeutil import local_offset_hours
from petkit_local.web.api.stats import api_stats


class _Dev:
    petkit_id = 100
    device_type = "t5"


def _noon(day_offset: int = 0) -> float:
    """Local noon today (or `day_offset` days back) — a safe day-bucket anchor."""
    return (datetime.now().replace(hour=12, minute=0, second=0, microsecond=0)
            .timestamp() - day_offset * 86400)


def _visit_form(event_id: str, ts: float, weight=None, pet_voice: int = 0):
    content = {"time_in": ts - 60, "time_out": ts}
    if weight is not None:
        content["pet_weight"] = weight
    if pet_voice:
        content["petVoice"] = pet_voice
    return {"eventType": "10", "eventId": event_id, "content": content, "state": {}}


@pytest.fixture
async def stats_env(tmp_path):
    store = EventStore(tmp_path / "petkit.db")
    await store.connect()
    live: dict = {}
    app = web.Application()
    app["event_store"] = store
    app["live_config"] = live
    app["pet_registry"] = PetRegistry(store, str(tmp_path / "faces"))
    app.router.add_get("/api/stats", api_stats)
    client = TestClient(TestServer(app))
    await client.start_server()
    try:
        yield store, live, client
    finally:
        await client.close()
        await store.close()


async def _seed_visit(store, event_id, ts, pet_id=None, weight=None, pet_voice=0):
    row = ingest.from_event_report(_Dev(), _visit_form(event_id, ts, weight, pet_voice))
    if pet_id is not None:
        row["pet_id"] = pet_id
    await store.upsert_event(row)


async def test_aggregates_visits_weight_alerts_faults_cleanings(stats_env):
    store, _live, client = stats_env
    await store.upsert_pet({"name": "Murka", "created_at": time.time()})
    noon = _noon()
    await _seed_visit(store, "100_a", noon, pet_id=1, weight=2200)
    await _seed_visit(store, "100_b", noon - 300, pet_id=1, weight=2300)
    await _seed_visit(store, "100_c", noon - 600, pet_id=1, weight=2250, pet_voice=1)
    await _seed_visit(store, "100_u", noon - 900)  # unattributed: no pet_id
    await store.upsert_event({"device_id": 100, "event_type": "error_start",
                              "event_kind": "error", "ts": noon, "content_json": "{}"})
    await store.upsert_event({"device_id": 100, "event_type": "clean_over",
                              "event_kind": "cleaning", "ts": noon, "content_json": "{}"})

    r = await client.get("/api/stats?days=7")
    assert r.status == 200
    body = await r.json()
    t = body["totals"]
    assert t["visits"] == 4
    assert t["visit_ms"] == 4 * 60_000
    assert t["alerts"] == 1
    assert t["faults"] == 1
    assert t["cleanings"] == 1
    assert t["weight_min"] == 2200 and t["weight_max"] == 2300
    pet1 = [row for row in body["series"] if row["pet_id"] == 1]
    assert sum(row["visits"] for row in pet1) == 3
    unknown = [row for row in body["series"] if row["pet_id"] is None]
    assert sum(row["visits"] for row in unknown) == 1
    assert body["pets"][0]["name"] == "Murka"
    # The computed days are persisted — stats_daily is the storage the
    # retention setting limits.
    assert await store.stats_day_count() >= 1


async def test_pet_filter_narrows_the_series(stats_env):
    store, _live, client = stats_env
    await store.upsert_pet({"name": "Murka", "created_at": time.time()})
    await store.upsert_pet({"name": "Barsik", "created_at": time.time()})
    noon = _noon()
    await _seed_visit(store, "100_a", noon, pet_id=1, weight=2200)
    await _seed_visit(store, "100_b", noon - 300, pet_id=2)

    body = await (await client.get("/api/stats?days=7&pet=1")).json()
    assert body["series"]
    assert all(row["pet_id"] == 1 for row in body["series"])
    body = await (await client.get("/api/stats?days=7&pet=2")).json()
    assert sum(row["visits"] for row in body["series"]) == 1
    body = await (await client.get("/api/stats?days=7&pet=99")).json()
    assert body["series"] == []


async def test_retention_prunes_old_stats_days(stats_env):
    store, live, client = stats_env
    today_idx = int((time.time() + local_offset_hours() * 3600) // 86400)
    await store.upsert_stats_day({"day": today_idx - 400, "pet_id": 1, "visits": 5,
                                  "visit_ms": 0, "alerts": 0, "faults": 0,
                                  "cleanings": 0, "seen": 0})
    live["stats_retention"] = "90"
    await _seed_visit(store, "100_a", _noon(), pet_id=1, weight=2200)

    body = await (await client.get("/api/stats?days=30")).json()
    assert body["stored"]["retention_days"] == 90
    # The 400-day-old row is gone; only today's freshly computed row remains.
    assert await store.stats_day_count() == 1


async def test_device_filter_does_not_persist(stats_env):
    store, _live, client = stats_env
    await _seed_visit(store, "100_a", _noon(), pet_id=1, weight=2200)
    body = await (await client.get("/api/stats?days=7&device=100")).json()
    assert body["stored"]["rows"] == 0
    assert await store.stats_day_count() == 0


async def test_days_is_clamped(stats_env):
    _store, _live, client = stats_env
    body = await (await client.get("/api/stats?days=9999")).json()
    assert body["days"] == 365


async def test_missing_store_answers_400():
    app = web.Application()
    app.router.add_get("/api/stats", api_stats)
    client = TestClient(TestServer(app))
    await client.start_server()
    try:
        r = await client.get("/api/stats")
        assert r.status == 400
    finally:
        await client.close()