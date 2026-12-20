from copy import deepcopy
import pytest
from dispatch import seed, plan, comparison, expire, mutate, Conflict, pending


def test_plan():
    s = seed(0)
    rows = plan(s)
    assert comparison(s, rows) == dict(critical=60, fifo=32, optimized=60)
    assert sum(r["qty"] for r in rows) == 120
    assert max(r["qty"] for r in rows) <= 30
    mutate(s, dict(op="approve"), 20)
    assert sum(pending(s).values()) == 28
    assert not plan(s)
    with pytest.raises(Conflict):
        mutate(s, dict(op="approve"), 21)


def test_reroute():
    s = seed(0)
    mutate(s, dict(op="need", id="gate", qty=5), 10)
    parts = [
        (t["dest"], t["qty"]) for t in s["trips"] if t["driver"] == s["drivers"][0]
    ]
    assert sorted(parts) == [("gate", 5), ("pushta", 15)]
    assert sum(h["stock"] for h in s["hubs"]) == 120


def test_release_before_divert():
    s = seed(0)
    mutate(s, dict(op="approve"), 1)
    mutate(s, dict(op="need", id="gate", qty=10), 2)
    assert s["hubs"][0]["stock"] == 25
    assert sum(pending(s).values()) == 18
    assert sum(t["qty"] for t in s["trips"] if t["phase"] == "In transit") == 32


def test_expiry_and_pin():
    s = seed(0)
    mutate(s, dict(op="approve"), 0)
    t = s["trips"][3]
    args = dict(id=t["id"], driver=s["drivers"][2])
    mutate(s, dict(op="claim", **args), 1)
    assert not expire(s, 900)
    assert expire(s, 901)
    assert t["phase"] == "Open"
    mutate(s, dict(op="claim", **args), 910)
    with pytest.raises(Conflict):
        mutate(s, dict(op="claim", **args), 911)
    mutate(s, dict(op="collect", **args), 912)
    before = deepcopy(s)
    with pytest.raises(Conflict):
        mutate(s, dict(op="deliver", pin="0000", **args), 913)
    assert s == before
    mutate(s, dict(op="deliver", pin=t["pin"], **args), 914)
    assert t["phase"] == "Delivered" and s["shelters"][0]["need"] == 20
    with pytest.raises(Conflict):
        mutate(s, dict(op="deliver", pin=t["pin"], **args), 915)


@pytest.mark.parametrize("qty", [-1, 1.1, True, 99999, ""])
def test_invalid_quantities(qty):
    with pytest.raises(Conflict):
        mutate(seed(0), dict(op="donate", id="south", qty=qty), 2)
