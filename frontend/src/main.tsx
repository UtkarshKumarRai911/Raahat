import { Scenario } from "./Scenario";
import { SlidersHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  ArrowRight,
  Bell,
  Boxes,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  CloudSnow,
  Copy,
  FlaskConical,
  House,
  LayoutDashboard,
  MapPin,
  Navigation,
  RotateCcw,
  Sparkles,
  Truck,
  Users,
  Warehouse,
  X,
  CircleHelp,
  PackageCheck,
  CheckCircle2,
  ArrowUpRight,
  Timer,
} from "lucide-react";
import { ReliefMap } from "./Map";
import { Art } from "./Art";
import {
  api,
  initials,
  time,
  total,
  type Plan,
  type State,
  type Trip,
  type Shelter,
} from "./domain";
import "./style.css";

const tabs = ["Overview", "Dispatch", "Shelters", "Inventory", "Volunteers"];
const icons = [LayoutDashboard, Truck, House, Boxes, Users];
const trips = ["All", "Open", "Reserved", "In transit", "Delivered"];
const title = [
  "Operations overview",
  "Dispatch board",
  "Shelter requests",
  "Relief inventory",
  "Volunteers",
];
const intro = [
  "",
  "Claim a pickup, confirm collection and verify each drop-off.",
  "Check remaining demand and update a shelter’s request.",
  "Record incoming blankets at each collection hub.",
  "Select a volunteer to manage their deliveries.",
];
type Dialog = { kind: string; id: string; rev: number };
function badge(p: string) {
  return (
    <span className={"badge " + p.split(" ")[0]}>
      <i />
      {p}
    </span>
  );
}
function DialogBox({
  name,
  close,
  children,
}: {
  name: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
    return () => ref.current?.close();
  }, []);
  return (
    <dialog
      aria-label={name}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="inner">
        <div className="row">
          <h2>{name}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

function App() {
  const [s, set] = useState<State>(),
    [online, connect] = useState(true),
    [tab, setTab] = useState(0),
    [d, dialog] = useState<Dialog>(),
    [busy, wait] = useState(false),
    [toast, notify] = useState(""),
    [error, fail] = useState(""),
    [plan, planned] = useState<Plan>(),
    [preview, propose] = useState<State>(),
    [qty, amount] = useState(""),
    [driver, choose] = useState("Kabir Sharma"),
    [filter, select] = useState("All"),
    [read, mark] = useState(0);
  const timer = useRef<number>(0);
  function accept(data: State) {
    set((old) => (!old || old.rev < data.rev ? data : old));
    connect(true);
  }
  async function sync() {
    try {
      accept(await api());
    } catch {
      connect(false);
    }
  }
  useEffect(() => {
    sync();
    const interval = setInterval(() => {
      if (!document.hidden) sync();
    }, 8000);
    window.addEventListener("focus", sync);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", sync);
    };
  }, []);
  function message(t: string) {
    notify(t);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => notify(""), 3800);
  }
  function close() {
    dialog(undefined);
    fail("");
    propose(undefined);
    planned(undefined);
    amount("");
  }
  function go(n: number, phase = "All") {
    close();
    select(phase);
    setTab(n);
    window.scrollTo(0, 0);
  }
  async function show(kind: string, id = "") {
    close();
    dialog({ kind, id, rev: s!.rev });
    if (kind === "trip") {
      const person = s!.trips.find((t) => t.id === id)?.driver;
      if (person) choose(person);
    }
    if (kind === "shelter")
      amount(String(s!.shelters.find((p) => p.id === id)!.need));
    if (kind === "activity") mark(s!.rev);
    if (kind === "plan") {
      try {
        planned(await api<Plan>("plan"));
      } catch (e) {
        fail((e as Error).message);
      }
    }
  }
  async function action(op: string, args: object = {}, msg = "Board updated") {
    wait(true);
    fail("");
    try {
      const result = await api(op, {
        rev: d?.rev ?? s!.rev,
        id: d?.id,
        driver,
        ...args,
      });
      if (op === "preview") {
        propose(result);
        return;
      }
      accept(result);
      close();
      message(msg);
      if (op === "approve") go(1, "Open");
      if (op === "reset") {
        go(0);
        choose("Kabir Sharma");
      }
      if (
        op === "claim" ||
        op === "collect" ||
        op === "release" ||
        op === "deliver"
      )
        go(
          1,
          op === "claim"
            ? "Reserved"
            : op === "collect"
              ? "In transit"
              : op === "release"
                ? "Open"
                : "Delivered",
        );
    } catch (e) {
      fail((e as Error).message);
      sync();
    } finally {
      wait(false);
    }
  }
  if (!s)
    return (
      <div className="loading">
        <img width="52" src="/mark.svg" />
        <h2>
          {online ? "Loading Raahat…" : "Unable to reach the dispatch board"}
        </h2>
        {!online && (
          <button className="btn" onClick={sync}>
            Retry
          </button>
        )}
      </div>
    );
  const { shelters, hubs, drivers } = s;
  const hub = (id: string) => hubs.find((h) => h.id === id)!,
    shelter = (id: string) => shelters.find((p) => p.id === id)!;
  const active = (name: string) =>
    s.trips.filter((t) => t.driver === name && t.phase !== "Delivered");
  const moving = s.trips.filter((t) => t.phase === "In transit");
  const available = total(hubs, (h) => h.stock),
    demand = total(shelters, (p) => p.need),
    transit = total(moving, (t) => t.qty),
    delivered = total(
      s.trips.filter((t) => t.phase === "Delivered"),
      (t) => t.qty,
    );
  const assigned = (p: Shelter) =>
    total(
      s.trips.filter((t) => t.dest === p.id && t.phase !== "Delivered"),
      (t) => t.qty,
    );
  const requests = shelters
    .filter((p) => p.need > 0)
    .sort(
      (a, b) => Number(b.need > assigned(b)) - Number(a.need > assigned(a)),
    );
  const summary = [
    ["Available stock", available, "blankets"],
    ["Shelter demand", demand, "blankets"],
    ["In transit", transit, "blankets"],
    ["Volunteers", drivers.length, "active"],
  ];
  const trip = s.trips.find((t) => t.id === d?.id),
    target = shelters.find((p) => p.id === d?.id),
    store = hubs.find((h) => h.id === d?.id);

  const picker = (
    <label className="picker">
      Volunteer
      <select value={driver} onChange={(e) => choose(e.target.value)}>
        {drivers.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  );
  function shelterRow(p: Shelter, full = false) {
    return (
      <button className="item" key={p.id} onClick={() => show("shelter", p.id)}>
        <span className={"tile " + p.priority}>
          <House />
        </span>
        <span className="grow">
          <b>{p.name}</b>
          <small>
            {p.need} blankets needed
            {full || (assigned(p) === p.need && p.need)
              ? " · " + assigned(p) + " allocated"
              : ""}
          </small>
        </span>
        {badge(p.need ? p.priority : "Fulfilled")}
        <ChevronRight className="end" />
      </button>
    );
  }
  function events(n: number) {
    return s!.events.slice(0, n).map((e, i) => (
      <div className="item" key={i}>
        <span className="tile green">
          {e.text.includes("delivered") ? (
            <PackageCheck />
          ) : e.text.includes("picked up") ? (
            <Truck />
          ) : (
            <Activity />
          )}
        </span>
        <span className="grow">{e.text}</span>
        <small>{time(e.at)} IST</small>
      </div>
    ));
  }
  function run(t: Trip) {
    const h = hub(t.origin),
      p = shelter(t.dest);
    if (t.driver && t.driver !== driver) {
      const next = s!.trips.find(
        (other) => other.phase === "Open" && other.id !== t.id,
      );
      return (
        <>
          <p>
            {t.driver} has this pickup. {driver} can choose a different bundle.
          </p>
          {next ? (
            <button className="btn" onClick={() => show("trip", next.id)}>
              Next pickup · {shelter(next.dest).name} · {next.qty} blankets
            </button>
          ) : (
            <button className="outline" onClick={() => go(1)}>
              View dispatch board
            </button>
          )}
        </>
      );
    }
    const pickup = ["Reserved", "Open"].includes(t.phase);
    const location = pickup ? h : p;
    return (
      <>
        <div className="row">
          {badge(t.phase)}
          <b>{t.qty} blankets</b>
        </div>
        <div className="soft">
          <p>
            <Warehouse />
            {h.name}
          </p>
          <p>
            <House />
            {p.name}
          </p>
        </div>
        {t.phase === "Open" ? (
          picker
        ) : (
          <p>
            <Users />
            {t.driver}
          </p>
        )}
        {t.phase !== "Delivered" && (
          <a
            className="link"
            target="_blank"
            rel="noreferrer"
            href={
              "https://www.google.com/maps/dir/?api=1&destination=" +
              location.lat +
              "," +
              location.lng
            }
          >
            <Navigation size={16} />
            Directions to {pickup ? "hub" : "shelter"}
            <ArrowUpRight size={15} />
          </a>
        )}
        {t.phase === "Open" && (
          <>
            <p>
              Claims hold the pickup for 15 minutes. Volunteers can carry up to
              30 blankets per run.
            </p>
            <button
              disabled={busy}
              className="btn"
              onClick={() =>
                action("claim", {}, "Pickup reserved for " + driver)
              }
            >
              Claim pickup
            </button>
          </>
        )}
        {t.phase === "Reserved" && (
          <>
            <p>
              <Timer />
              Reserved until {time(t.until)} IST
            </p>
            <div className="row">
              <button
                className="outline"
                disabled={busy}
                onClick={() =>
                  action("release", { driver: t.driver }, "Pickup reopened")
                }
              >
                Release
              </button>
              <button
                className="btn"
                disabled={busy}
                onClick={() =>
                  action(
                    "collect",
                    { driver: t.driver },
                    "Collection confirmed",
                  )
                }
              >
                Confirm pickup
              </button>
            </div>
          </>
        )}
        {t.phase === "In transit" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              action(
                "deliver",
                { pin: qty, driver: t.driver },
                "Delivery verified",
              );
            }}
          >
            <label>
              Shelter PIN
              <input
                required
                autoComplete="off"
                inputMode="numeric"
                pattern="[0-9]{4}"
                placeholder="4-digit PIN"
                value={qty}
                onChange={(e) => amount(e.target.value)}
              />
            </label>
            <small>
              Demo PIN from {p.name} · <b>{t.pin}</b>
            </small>
            <button disabled={busy} className="btn">
              Confirm delivery
            </button>
          </form>
        )}
        {t.phase === "Delivered" && (
          <p>
            <CheckCircle2 />
            Verified at {time(t.updated)} IST
          </p>
        )}
      </>
    );
  }
  const lostClaim =
    d?.kind === "trip" && trip?.driver && trip.driver !== driver;
  const needsReview =
    d &&
    d.rev !== s.rev &&
    ["hub", "shelter", "trip", "plan", "reset"].includes(d.kind) &&
    !lostClaim;
  const titles: Record<string, string> = {
    scenario: "Shortage simulator",
    demo: "Demo controls",
    profile: "Coordinator",
    activity: "Activity log",
    shelter: target?.name || "Shelter",
    trip: "Delivery details",
    hub: store?.name || "Relief hub",
    plan: "Optimize distribution",
    reset: "Reset this demo?",
    help: "How Raahat works",
  };
  return (
    <>
      <header>
        <div className="wrap bar">
          <button className="brand" onClick={() => go(0)}>
            <img src="/mark.svg" alt="" />
            Raahat
          </button>
          <nav>
            {tabs.map((t, i) => {
              const Icon = icons[i];
              return (
                <button
                  key={t}
                  className={i === tab ? "active" : ""}
                  onClick={() => go(i)}
                >
                  <Icon />
                  {t}
                </button>
              );
            })}
          </nav>
          <div className="user">
            <button
              className="icon bell"
              aria-label="Activity notifications"
              onClick={() => show("activity")}
            >
              <Bell />
              {s.rev > read && <i />}
            </button>
            <button
              className="profile"
              aria-label="Coordinator profile"
              onClick={() => show("profile")}
            >
              <span className="avatar">UR</span>
              <span>
                Utkarsh Rai<small>Coordinator</small>
              </span>
              <ChevronDown size={16} />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <div className="title">
          <div>
            <h1>{title[tab]}</h1>
            {!tab ? (
              <div className="meta">
                <MapPin />
                Delhi NCR
                <em />
                <CloudSnow />
                4°C <em />
                <CalendarDays />
                20 Dec 2026
              </div>
            ) : (
              <p>{intro[tab]}</p>
            )}
          </div>
          <div className="actions">
            {tab === 0 && (
              <button
                className="outline simulate"
                onClick={() => show("scenario")}
              >
                <SlidersHorizontal />
                Simulate shortage
              </button>
            )}
            <button className="outline" onClick={() => show("demo")}>
              <FlaskConical />
              Demo mode
              <ChevronDown size={15} />
            </button>
            {(tab === 0 || tab === 1) && (
              <button className="btn" onClick={() => show("plan")}>
                <Sparkles />
                Optimize distribution
              </button>
            )}
          </div>
        </div>
        {!online && (
          <p className="warning">
            Connection lost. Showing the last synced state. Reconnecting…
          </p>
        )}
        {tab === 0 && (
          <>
            <div className="metrics">
              {summary.map(([name, num, unit], i) => (
                <button
                  className="panel metric"
                  onClick={() =>
                    go([3, 2, 1, 4][i], i === 2 ? "In transit" : "All")
                  }
                  key={i}
                >
                  <span>
                    {name}
                    <strong>
                      {num} <small>{unit}</small>
                    </strong>
                  </span>
                  <Art kind={i} />
                </button>
              ))}
            </div>
            <div className="grid">
              <ReliefMap s={s} open={show} />
              <section className="panel priority">
                <div className="panelhead">
                  <h2>Priority requests</h2>
                  <span className="count">{requests.length}</span>
                </div>
                <div className="items">
                  {requests.slice(0, 4).map((p) => shelterRow(p))}
                  {!requests.length && <p>All requests fulfilled.</p>}
                </div>
                <button className="view" onClick={() => go(2)}>
                  View all requests <ArrowRight />
                </button>
              </section>
            </div>
            <section className="panel recent">
              <div className="panelhead">
                <h2>Recent activity</h2>
                <div className="grow" />
                <button className="link" onClick={() => show("activity")}>
                  View all <ArrowRight />
                </button>
              </div>
              <div className="items">{events(3)}</div>
            </section>
          </>
        )}
        {tab === 1 && (
          <section className="panel page">
            <div className="filters">
              <div>
                {trips.map((phase) => (
                  <button
                    className={filter === phase ? "selected" : ""}
                    key={phase}
                    onClick={() => select(phase)}
                  >
                    {phase}
                  </button>
                ))}
              </div>
              {picker}
            </div>
            <div className="items">
              {s.trips
                .filter((t) => filter === "All" || filter === t.phase)
                .sort(
                  (a, b) =>
                    Number(b.driver === driver) - Number(a.driver === driver) ||
                    b.updated - a.updated,
                )
                .map((t) => (
                  <button
                    className="item"
                    key={t.id}
                    onClick={() => show("trip", t.id)}
                  >
                    <span className="tile blue">
                      <Truck />
                    </span>
                    <span className="grow">
                      <b>
                        {hub(t.origin).name} → {shelter(t.dest).name}
                      </b>
                      <small>
                        {t.qty} blankets · {t.driver || "Unassigned"}
                      </small>
                    </span>
                    {badge(t.phase)}
                    <ChevronRight className="end" />
                  </button>
                ))}
              {filter !== "All" && !s.trips.some((t) => t.phase === filter) && (
                <p className="empty">
                  No {filter.toLowerCase()} pickups.{" "}
                  {filter === "Open"
                    ? "Optimize distribution to plan new runs."
                    : ""}
                </p>
              )}
            </div>
          </section>
        )}
        {tab === 2 && (
          <section className="panel page">
            <div className="panelhead">
              <h2>{demand} blankets needed</h2>
            </div>
            <div className="items">
              {shelters.map((p) => shelterRow(p, true))}
            </div>
          </section>
        )}
        {tab === 3 && (
          <section className="panel page">
            <div className="panelhead">
              <h2>
                {available} available · {delivered} delivered
              </h2>
            </div>
            <div className="items">
              {hubs.map((h) => (
                <button
                  key={h.id}
                  className="item"
                  onClick={() => show("hub", h.id)}
                >
                  <span className="tile green">
                    <Warehouse />
                  </span>
                  <span className="grow">
                    <b>{h.name}</b>
                    <small>
                      {h.stock} available ·{" "}
                      {total(
                        s.trips.filter(
                          (t) =>
                            t.origin === h.id &&
                            ["Open", "Reserved"].includes(t.phase),
                        ),
                        (t) => t.qty,
                      )}{" "}
                      set aside
                    </small>
                  </span>
                  <span className="link">Add stock</span>
                  <ChevronRight className="end" />
                </button>
              ))}
            </div>
          </section>
        )}
        {tab === 4 && (
          <section className="panel page">
            <div className="items">
              {drivers.map((v) => (
                <button
                  className="item"
                  key={v}
                  onClick={() => {
                    choose(v);
                    go(1, active(v)[0]?.phase || "Open");
                  }}
                >
                  <span className="avatar">{initials(v)}</span>
                  <span className="grow">
                    <b>{v}</b>
                    <small>
                      {active(v).length
                        ? active(v)
                            .map((t) => shelter(t.dest).name)
                            .join(" · ")
                        : "Available for pickup"}
                    </small>
                  </span>
                  {badge(active(v)[0]?.phase || "Available")}
                  <ChevronRight className="end" />
                </button>
              ))}
            </div>
          </section>
        )}
        <footer>
          <span>Simulated winter shift · Delhi NCR</span>
          <button onClick={() => show("help")}>
            <CircleHelp size={15} />
            How it works
          </button>
        </footer>
      </main>
      {d && needsReview && (
        <DialogBox name="Board updated" close={close}>
          <p>
            The board changed while this window was open. Review the latest
            details before continuing.
          </p>
          {d.kind === "trip" && !trip ? (
            <button className="btn" onClick={() => go(1)}>
              View dispatch board
            </button>
          ) : (
            <button className="btn" onClick={() => show(d.kind, d.id)}>
              Review latest details
            </button>
          )}
        </DialogBox>
      )}
      {d && !needsReview && (
        <DialogBox name={titles[d.kind]} close={close}>
          {d.kind === "scenario" && <Scenario board={s} key={s.rev} />}
          {d.kind === "activity" && <div className="items">{events(40)}</div>}
          {d.kind === "profile" && (
            <>
              <p>
                <span className="avatar">UR</span>Utkarsh Rai · Demo coordinator
              </p>
              <button className="outline" onClick={() => go(4)}>
                Switch to a volunteer
              </button>
              <button className="outline" onClick={() => show("help")}>
                How it works
              </button>
            </>
          )}
          {d.kind === "demo" && (
            <>
              <p>
                Fictional Delhi relief shift. Try each role or share this board
                with another browser to test simultaneous claims. Anyone with
                the link can edit this simulation.
              </p>
              <div className="soft">
                <b>{s.store}</b>
                <p>
                  Board revision {s.rev} · {online ? "Connected" : "Offline"}
                </p>
              </div>
              <button
                className="btn"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(location.href);
                    close();
                    message("Shared board link copied");
                  } catch {
                    fail("Copy the URL from your address bar.");
                  }
                }}
              >
                <Copy />
                Copy board link
              </button>
              <button className="outline" onClick={() => show("reset")}>
                <RotateCcw />
                Reset scenario
              </button>
              <button className="link" onClick={() => show("help")}>
                How it works <ArrowRight />
              </button>
            </>
          )}
          {d.kind === "reset" && (
            <>
              <p>
                This replaces all changes on this shared demo board with the
                original sample data.
              </p>
              <button
                className="btn"
                disabled={busy}
                onClick={() => action("reset", {}, "Scenario restored")}
              >
                Reset scenario
              </button>
            </>
          )}
          {d.kind === "help" && (
            <>
              <p>
                1. Optimize distribution to allocate stock. Review and approve
                the proposed pickups.
              </p>
              <p>
                2. On Dispatch, choose an available volunteer, claim an open
                pickup and confirm collection.
              </p>
              <p>
                3. Change a shelter’s need to redirect surplus in transit. Enter
                the demo PIN to confirm delivery.
              </p>
              <small>
                Demo data only. Positions and route lines are illustrative. Map
                data © OpenStreetMap contributors via OpenFreeMap and
                OpenMapTiles.
              </small>
            </>
          )}
          {d.kind === "trip" &&
            (trip ? (
              run(trip)
            ) : (
              <p>This pickup was reassigned. Check Dispatch.</p>
            ))}
          {store && d.kind === "hub" && (
            <>
              <p>{store.stock} blankets available at this hub.</p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  action("donate", { qty: Number(qty) }, "Stock received");
                }}
              >
                <label>
                  Incoming blankets
                  <input
                    type="number"
                    required
                    min={1}
                    max={500}
                    value={qty}
                    onChange={(e) => amount(e.target.value)}
                  />
                </label>
                <button className="btn" disabled={busy}>
                  Add stock
                </button>
              </form>
            </>
          )}
          {target && d.kind === "shelter" && (
            <>
              <div className="row">
                {badge(target.priority)}
                <span>
                  {target.temp}°C · {target.vulnerable} vulnerable residents
                </span>
              </div>
              <small>Requested at {time(target.requested)} IST</small>
              <div className="soft">
                {target.need} needed · {assigned(target)} allocated ·{" "}
                {target.need - assigned(target)} uncovered
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  action(
                    preview ? "need" : "preview",
                    { qty: Number(qty) },
                    "Request and assignments updated",
                  );
                }}
              >
                <label>
                  Remaining need in blankets
                  <input
                    type="number"
                    required
                    min="0"
                    max="500"
                    value={qty}
                    onChange={(e) => {
                      amount(e.target.value);
                      propose(undefined);
                    }}
                  />
                </label>
                {preview && (
                  <div className="soft">
                    {preview.events
                      .filter(
                        (e) =>
                          !s.events.some(
                            (a) => e.at === a.at && e.text === a.text,
                          ),
                      )
                      .map((e, i) => (
                        <p key={i}>{e.text}</p>
                      ))}
                  </div>
                )}
                <button
                  className="btn"
                  disabled={busy || target.need === Number(qty)}
                >
                  {preview ? "Approve update" : "Preview changes"}
                </button>
              </form>
            </>
          )}
          {d.kind === "plan" &&
            (!plan ? (
              !error && <p>Calculating routes…</p>
            ) : plan.rows.length === 0 ? (
              <>
                <p>
                  {available
                    ? "All current requests have stock allocated."
                    : "All available blankets have been allocated."}
                </p>
                <button className="btn" onClick={() => go(1)}>
                  View dispatch board
                </button>
              </>
            ) : (
              <>
                <div className="soft">
                  <b>
                    {total(plan.rows, (r) => r.qty)} blankets ·{" "}
                    {plan.rows.length} pickups
                  </b>
                  <p>
                    {demand -
                      total(shelters, assigned) -
                      total(plan.rows, (r) => r.qty)}{" "}
                    still uncovered after this plan
                  </p>
                </div>
                {plan.critical > 0 && (
                  <section className="compare">
                    <b>New coverage at critical shelters</b>
                    {[
                      ["First come", plan.fifo],
                      ["Raahat", plan.optimized],
                    ].map(([k, v]) => (
                      <div key={k}>
                        <span>{k}</span>
                        <progress max={plan.critical} value={v} />
                        <b>
                          {v} / {plan.critical}
                        </b>
                      </div>
                    ))}
                  </section>
                )}
                <small>
                  Minimum-cost flow favors colder shelters and vulnerable
                  residents, then shorter distances. Up to 30 per trip,
                  straight-line distances.
                </small>
                <div className="plan">
                  {plan.rows.map((r, i) => (
                    <div className="item" key={i}>
                      <span className="tile green">{r.qty}</span>
                      <span className="grow">
                        <b>{shelter(r.dest).name}</b>
                        <small>
                          {hub(r.origin).name} · {r.km} km
                        </small>
                      </span>
                      {badge(shelter(r.dest).priority)}
                    </div>
                  ))}
                </div>
                <button
                  className="btn"
                  disabled={busy || plan.rev !== s.rev}
                  onClick={() =>
                    action(
                      "approve",
                      { rev: plan.rev },
                      "Distribution approved",
                    )
                  }
                >
                  {plan.rev === s.rev
                    ? "Approve distribution"
                    : "Board changed · reopen planner"}
                  <ArrowRight />
                </button>
              </>
            ))}
          {error && (
            <p role="alert" className="warning">
              {error}
            </p>
          )}
        </DialogBox>
      )}
      {toast && (
        <div role="status" className="toast">
          <CheckCircle2 size={18} />
          {toast}
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
