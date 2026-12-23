"""The Stats tab: per-day, per-pet aggregates over a window of event history.

Nothing here re-implements what the Timeline already knows how to read. The
window's raw events go through `events/sessions.py::group_sessions` — the same
grouping the Timeline renders — so a Stats chart can never disagree with the
day view about what a visit was, who it belonged to, how long it lasted or
what it weighed. The aggregates are then bucketed by LOCAL day (the same
offset convention `local_day_bounds` uses) and per pet.

Two storage rules keep this honest:

* Every computed day is upserted into `stats_daily` (models.py), so the
  "statistics retention" setting has real storage to limit. Pruning deletes
  derived rows only — the raw event history the Timeline reads is untouched.
* A device-filtered query does NOT persist: one day's rows for one device
  would overwrite the household-wide aggregates with a partial view. Pet-
  filtered queries are safe to persist (they write that pet's own rows).

Weights are the device's own numbers, in GRAMS (the `pet_weight` content
field — `ha/publisher.py` publishes them the same way); unit conversion is a
display concern and lives in the panel.
"""
from __future__ import annotations

import logging
import time
from typing import Any

from aiohttp import web

from petkit_local.events import codes, ingest
from petkit_local.utils.coerce import to_int
from petkit_local.utils.timeutil import local_offset_hours
from petkit_local.web.api._common import _pets_by_id

log = logging.getLogger(__name__)

#: Longest window one call will aggregate. A year of a busy box is still a
#: few tens of thousands of events; beyond that the chart stops being a chart.
MAX_DAYS = 365
DAY = 86400.0
#: query_timeline's default is 200 — a Stats window needs the whole thing.
ROW_LIMIT = 20000


def _day_index(ts: float, off: float) -> int:
    """The LOCAL day index of a timestamp (integer days since the epoch,
    shifted by the server's UTC offset so midnight-to-midnight is one bucket).
    """
    return int((ts + off) // DAY)


async def api_stats(request: web.Request) -> web.Response:
    """`GET /api/stats?days=30&pet=&device=` — the Stats tab's one endpoint.

    Answers `{days, from_ts, to_ts, tz_offset, pets, series, totals, stored}`:

    * `series` — one row per (local day, pet), `pet_id: null` for the
      unattributed bucket: `{day, day_ts, label, pet_id, visits, visit_ms,
      weight_min, weight_max, weight_last, alerts, faults, cleanings, seen}`.
      `alerts` counts sessions whose content carried `petVoice` (the yowl /
      health-detection signal — a visit can be BOTH a visit and an alert,
      exactly like the Timeline's health chip), `faults` device errors,
      `cleanings` completed cleaning cycles, `seen` appearance detections.
    * `pets` — every configured pet `{id, name, weight}` (current weight from
      the pets table; the chart series carries the history).
    * `stored` — `{rows, retention_days}` for the settings panel's readout.

    `days` is clamped to 1..`MAX_DAYS`; an unparseable value falls back to 30
    rather than erroring, matching the panel's existing query contract.
    """
    store = request.app.get("event_store")
    if store is None:
        return web.json_response({"error": "event store not available"}, status=400)

    days = to_int(request.query.get("days"), 30) or 30
    days = max(1, min(days, MAX_DAYS))
    pet_id = to_int(request.query.get("pet"), None)
    device_id = to_int(request.query.get("device"), None)

    now = time.time()
    off = local_offset_hours(now) * 3600.0
    today = _day_index(now, off)
    first_day = today - (days - 1)
    from_ts = first_day * DAY - off

    rows = await store.query_timeline(device_id=device_id, start_ts=from_ts,
                                      limit=ROW_LIMIT)
    sessions = ingest.group_sessions(rows)
    # Narrowing by pet BEFORE aggregating, like the Timeline: picking a cat
    # means "this is her statistics".
    if pet_id is not None:
        sessions = [s for s in sessions if s.get("pet_id") == pet_id]

    agg: dict[tuple[int, int], dict[str, Any]] = {}
    for s in sessions:
        ts = s.get("display_ts") or s.get("ts") or 0
        day = _day_index(ts, off)
        if day < first_day:
            # A visit that BEGAN before the window and was only reported
            # inside it — its day belongs to the past, not to this chart.
            continue
        key = (day, s.get("pet_id") or 0)
        r = agg.setdefault(key, {
            "visits": 0, "visit_ms": 0, "w_min": None, "w_max": None,
            "w_last": None, "w_last_ts": 0.0, "alerts": 0, "faults": 0,
            "cleanings": 0, "seen": 0,
        })
        kind = s.get("kind")
        ekind = s.get("event_kind")
        if kind == "visit":
            r["visits"] += 1
            dur = s.get("duration_sec")
            if dur:
                r["visit_ms"] += int(round(float(dur) * 1000))
            w = s.get("weight")
            if w is not None:
                w = float(w)
                r["w_min"] = w if r["w_min"] is None else min(r["w_min"], w)
                r["w_max"] = w if r["w_max"] is None else max(r["w_max"], w)
                if ts >= r["w_last_ts"]:
                    r["w_last"], r["w_last_ts"] = w, ts
        content = s.get("content") or {}
        if content.get("petVoice"):
            r["alerts"] += 1
        if ekind == codes.KIND_ERROR:
            r["faults"] += 1
        elif ekind == codes.KIND_CLEANING:
            r["cleanings"] += 1
        elif ekind in (codes.KIND_PET, codes.KIND_MOTION) and kind != "visit":
            r["seen"] += 1

    # Persist what was computed — stats_daily is the storage the retention
    # setting limits. Bookkeeping failures never break the charts.
    live = request.app.get("live_config") or {}
    retention = to_int(live.get("stats_retention"), 0) or 0
    retention = max(0, retention)
    stored_rows = 0
    if device_id is None:
        try:
            for (day, pid), r in agg.items():
                await store.upsert_stats_day({
                    "day": day, "pet_id": pid,
                    "visits": r["visits"], "visit_ms": r["visit_ms"],
                    "weight_min": r["w_min"], "weight_max": r["w_max"],
                    "weight_last": r["w_last"],
                    "alerts": r["alerts"], "faults": r["faults"],
                    "cleanings": r["cleanings"], "seen": r["seen"],
                })
            if retention > 0:
                await store.prune_stats(today - retention + 1)
            stored_rows = await store.stats_day_count()
        except Exception:  # noqa: BLE001 - a storage hiccup is not a chart outage
            log.exception("stats: could not persist stats_daily")

    pets = await _pets_by_id(request)
    pet_list = [{"id": p["id"], "name": p.get("name") or f"Pet {p['id']}",
                 "weight": p.get("weight")}
                for p in sorted(pets.values(), key=lambda p: (p.get("name") or "").lower())]

    series = [{
        "day": day,
        "day_ts": int(day * DAY - off),
        "label": time.strftime("%m-%d", time.gmtime(day * DAY)),
        "pet_id": pid or None,
        "visits": r["visits"], "visit_ms": r["visit_ms"],
        "weight_min": r["w_min"], "weight_max": r["w_max"], "weight_last": r["w_last"],
        "alerts": r["alerts"], "faults": r["faults"],
        "cleanings": r["cleanings"], "seen": r["seen"],
    } for (day, pid), r in sorted(agg.items())]
    # The label formats in SERVER-local time (gmtime of the shifted midnight)
    # so it agrees with the server's idea of "today"; the chart is index-based
    # anyway, so a browser in another timezone only loses the printed month-day
    # on the two boundary days — the same trade the Timeline's tz_offset makes.

    totals: dict[str, Any] = {k: sum(r[k] for r in agg.values())
                              for k in ("visits", "visit_ms", "alerts",
                                        "faults", "cleanings", "seen")}
    wmins = [r["w_min"] for r in agg.values() if r["w_min"] is not None]
    wmaxs = [r["w_max"] for r in agg.values() if r["w_max"] is not None]
    totals["weight_min"] = min(wmins) if wmins else None
    totals["weight_max"] = max(wmaxs) if wmaxs else None

    return web.json_response({
        "days": days, "from_ts": from_ts, "to_ts": now,
        "tz_offset": int(round(off)),
        "pets": pet_list, "series": series, "totals": totals,
        "stored": {"rows": stored_rows, "retention_days": retention},
    })