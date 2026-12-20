"""Small, synthetic, one-shift dispatch board. All counts are blankets."""

from math import radians, cos, hypot
from secrets import randbelow
from uuid import uuid4
import networkx as nx


class Conflict(Exception):
    pass


def require(condition, message="This dispatch changed. Refresh and try again."):
    if not condition:
        raise Conflict(message)


def record(s, now, text):
    s["events"] = [{"at": now, "text": text}] + s["events"][:39]


def trip(origin, dest, qty, phase="Open", driver="", now=0):
    return dict(
        id=uuid4().hex,
        origin=origin,
        dest=dest,
        qty=qty,
        phase=phase,
        driver=driver,
        until=0,
        pin=str(1000 + randbelow(9000)),
        updated=now,
    )


def seed(now):
    shelters = [
        ("gate", "Kashmere Gate", 28.668, 77.229, 45, 3, 18),
        ("pushta", "Yamuna Pushta", 28.648, 77.274, 35, 3, 14),
        ("nizam", "Nizamuddin", 28.593, 77.248, 30, 4, 9),
        ("rajouri", "Rajouri Garden", 28.647, 77.12, 28, 5, 6),
        ("shelter", "Bangla Sahib", 28.626, 77.207, 22, 6, 4),
        ("patel", "Patel Nagar", 28.655, 77.167, 20, 7, 2),
    ]
    hubs = [
        ("karol", "Karol Bagh Hub", 28.643, 77.191, 50),
        ("mayur", "Mayur Vihar Hub", 28.608, 77.298, 40),
        ("south", "Dhaula Kuan Hub", 28.595, 77.161, 30),
    ]
    drivers = [
        "Aarav Singh",
        "Meera Joshi",
        "Kabir Sharma",
        "Ananya Roy",
        "Arjun Das",
        "Zoya Ali",
        "Diya Jain",
        "Dev Verma",
    ]
    return dict(
        shelters=[
            dict(
                id=i,
                name=n,
                lat=x,
                lng=y,
                need=q,
                temp=t,
                vulnerable=v,
                requested=now - delay,
            )
            for (i, n, x, y, q, t, v), delay in zip(
                shelters, [840, 540, 1380, 1720, 2400, 1980]
            )
        ],
        hubs=[dict(id=i, name=n, lat=x, lng=y, stock=q) for i, n, x, y, q in hubs],
        drivers=drivers,
        trips=[
            trip("karol", "gate", 20, "In transit", drivers[0], now - 120),
            trip("mayur", "nizam", 12, "In transit", drivers[1], now - 310),
            trip("south", "shelter", 15, "Delivered", drivers[3], now - 1150),
        ],
        events=[
            dict(at=now - delay, text=msg)
            for delay, msg in [
                (120, "Aarav Singh picked up 20 blankets at Karol Bagh Hub"),
                (310, "Meera Joshi picked up 12 blankets at Mayur Vihar Hub"),
                (540, "Yamuna Pushta requested 35 blankets"),
                (1150, "Ananya Roy delivered 15 blankets to Bangla Sahib"),
            ]
        ],
    )


def priority(sh):
    return (
        "Critical"
        if sh["temp"] <= 3 or sh["vulnerable"] >= 12
        else "High"
        if sh["temp"] <= 5 or sh["vulnerable"] >= 6
        else "Moderate"
    )


def distance(a, b):
    return round(
        1110
        * hypot(
            a["lat"] - b["lat"],
            (a["lng"] - b["lng"]) * cos(radians((a["lat"] + b["lat"]) / 2)),
        )
    )


def lookup(items, ident):
    row = next((p for p in items if p["id"] == ident), None)
    require(row is not None, "Record unavailable. Refresh the board.")
    return row


def pending(s):
    needs = {p["id"]: p["need"] for p in s["shelters"]}
    for t in s["trips"]:
        if t["phase"] != "Delivered":
            needs[t["dest"]] -= t["qty"]
    return needs


def plan(s):
    """Maximum flow, then minimize urgency penalties and blanket-distance."""
    needs = pending(s)
    g = nx.DiGraph()
    for h in s["hubs"]:
        g.add_edge("origin", h["id"], capacity=h["stock"])
        for p in s["shelters"]:
            cost = {"Critical": 0, "High": 1000, "Moderate": 2000}[priority(p)]
            g.add_edge(
                h["id"], p["id"], capacity=h["stock"], weight=cost + distance(h, p)
            )
            g.add_edge(p["id"], "dest", capacity=needs[p["id"]])
    flow = nx.max_flow_min_cost(g, "origin", "dest")
    rows = []
    for h in s["hubs"]:
        for p in s["shelters"]:
            q = flow[h["id"]][p["id"]]
            while q:
                rows.append(
                    dict(
                        origin=h["id"],
                        dest=p["id"],
                        qty=min(30, q),
                        km=distance(h, p) / 10,
                    )
                )
                q -= min(30, q)
    order = {p["id"]: i for i, p in enumerate(s["shelters"])}
    return sorted(rows, key=lambda r: order[r["dest"]])


def expire(s, now):
    changed = False
    for t in s["trips"]:
        if t["phase"] == "Reserved" and t["until"] <= now:
            record(s, now, f"{t['driver']}’s reservation expired. Pickup reopened.")
            t.update(phase="Open", driver="", until=0, updated=now)
            changed = True
    return changed


def revise(s, sh, q, now):
    """Free uncollected excess first. Redirect physical cargo without minting stock."""
    sh["need"] = q
    needs = pending(s)
    excess = -needs[sh["id"]]
    for phase in ("Open", "Reserved", "In transit"):
        for t in list(s["trips"]):
            if excess <= 0 or t["dest"] != sh["id"] or t["phase"] != phase:
                continue
            spare = min(excess, t["qty"])
            t["qty"] -= spare
            excess -= spare
            if not t["qty"]:
                s["trips"].remove(t)
            if phase != "In transit":
                lookup(s["hubs"], t["origin"])["stock"] += spare
                record(
                    s, now, f"{spare} uncollected blankets released from {sh['name']}"
                )
                continue
            for p in sorted(
                s["shelters"],
                key=lambda p: (
                    ["Critical", "High", "Moderate"].index(priority(p)),
                    distance(sh, p),
                ),
            ):
                take = min(spare, needs[p["id"]])
                if take <= 0:
                    continue
                s["trips"].insert(
                    0, trip(t["origin"], p["id"], take, phase, t["driver"], now)
                )
                record(
                    s,
                    now,
                    f"{t['driver']} redirected {take} blankets from {sh['name']} to {p['name']}",
                )
                needs[p["id"]] -= take
                spare -= take
            require(
                not spare,
                "No shelter can take the excess cargo. Arrange a return before reducing this request.",
            )
    record(s, now, f"{sh['name']} updated remaining need to {q} blankets")


def mutate(s, b, now):
    op = b["op"]
    if op == "reset":
        return seed(now)
    if op == "approve":
        rows = plan(s)
        require(rows, "No unallocated stock or uncovered demand.")
        for row in rows:
            lookup(s["hubs"], row["origin"])["stock"] -= row["qty"]
            s["trips"].append(trip(row["origin"], row["dest"], row["qty"], now=now))
        record(
            s,
            now,
            f"Approved {sum(r['qty'] for r in rows)} blankets across {len(rows)} pickups",
        )
    elif op in ("donate", "need"):
        q = b["qty"]
        require(type(q) is int and 0 <= q <= 500, "Enter a whole number from 0 to 500.")
        if op == "need":
            revise(s, lookup(s["shelters"], b["id"]), q, now)
        else:
            h = lookup(s["hubs"], b["id"])
            require(
                0 < q and h["stock"] + q <= 1000,
                "Donations must be positive. Hub capacity is 1,000.",
            )
            h["stock"] += q
            record(s, now, f"{h['name']} received {q} blankets")
    else:
        t = lookup(s["trips"], b["id"])
        driver = b["driver"]
        require(driver in s["drivers"], "Select a volunteer.")
        name = lookup(s["shelters"], t["dest"])["name"]
        if op == "claim":
            require(
                t["phase"] == "Open", "Already claimed. Choose another open pickup."
            )
            require(
                not any(
                    r["driver"] == driver and r["phase"] != "Delivered"
                    for r in s["trips"]
                ),
                "Finish the active run or switch volunteers.",
            )
            t.update(phase="Reserved", driver=driver, until=now + 900)
            verb = "reserved"
        else:
            require(t["driver"] == driver)
            if op == "collect":
                require(t["phase"] == "Reserved")
                t.update(phase="In transit", until=0)
                verb = "picked up"
            elif op == "release":
                require(t["phase"] == "Reserved")
                t.update(phase="Open", driver="", until=0)
                verb = "released"
            else:
                require(op == "deliver" and t["phase"] == "In transit")
                require(
                    b["pin"] == t["pin"], "Incorrect shelter PIN. Please try again."
                )
                lookup(s["shelters"], t["dest"])["need"] -= t["qty"]
                t.update(phase="Delivered")
                verb = "delivered"
        t["updated"] = now
        record(s, now, f"{driver} {verb} {t['qty']} blankets for {name}")
    require(len(s["trips"]) <= 150, "Demo shift full. Reset to start another.")
    assert min(pending(s).values()) >= 0
    return s


def comparison(s, rows):
    """Compare new critical allocations with FIFO, keeping prior allocations fixed."""
    needs = pending(s)
    stock = sum(h["stock"] for h in s["hubs"])
    critical = {p["id"] for p in s["shelters"] if priority(p) == "Critical"}
    fifo = 0
    for p in sorted(s["shelters"], key=lambda p: p["requested"]):
        take = min(needs[p["id"]], stock)
        if p["id"] in critical:
            fifo += take
        stock -= take
    return dict(
        fifo=fifo,
        optimized=sum(r["qty"] for r in rows if r["dest"] in critical),
        critical=sum(needs[i] for i in critical),
    )
