import { useEffect, useState } from "react";
import { Copy, RotateCcw } from "lucide-react";
import { api, total, type Plan, type State } from "./domain";

export function Scenario({ board }: { board: State }) {
  const { hubs, shelters, trips } = board;
  const original = Object.fromEntries(hubs.map((h) => [h.id, h.stock]));
  const [stock, setStock] = useState(original);
  const [plan, setPlan] = useState<Plan>();
  const [error, setError] = useState(false);
  const [appeal, setAppeal] = useState("");
  const [copied, setCopied] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let current = true;
    const timer = setTimeout(async () => {
      try {
        const result = await api<Plan>("plan", { stock });
        if (current) setPlan(result);
      } catch {
        if (current) setError(true);
      }
    }, 130);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [stock, retry]);
  function change(next: typeof stock) {
    setStock(next);
    setPlan(undefined);
    setAppeal("");
    setCopied(false);
    setError(false);
  }
  const demand = total(shelters, (p) => p.need);
  const rows = shelters.map((p) => {
    const fixed = total(
      trips.filter((t) => t.dest === p.id && t.phase !== "Delivered"),
      (t) => t.qty,
    );
    const proposed = total(
      plan?.rows.filter((r) => r.dest === p.id) ?? [],
      (r) => r.qty,
    );
    return { ...p, fixed, proposed, gap: p.need - fixed - proposed };
  });
  const available = total(hubs, (h) => stock[h.id]);
  const gap = total(rows, (r) => r.gap);
  const initialGap = Math.max(
    0,
    total(rows, (r) => r.need - r.fixed) - total(hubs, (h) => h.stock),
  );
  const needs = rows
    .filter((r) => r.gap > 0)
    .map((r) => r.name + " (" + r.gap + ")")
    .join(", ");
  const ready = plan?.rev === board.rev;
  function cover() {
    let left = gap;
    const next = { ...stock };
    for (const hub of hubs) {
      const add = Math.min(left, 1000 - next[hub.id]);
      next[hub.id] += add;
      left -= add;
    }
    change(next);
  }
  return (
    <>
      <p>
        Try a hub closure or donation. Existing pickups stay assigned. Changes
        here are a preview only.
      </p>
      <div className="scenario">
        <div>
          <div className="row">
            <b>Available blankets</b>
            <button className="link" onClick={() => change(original)}>
              <RotateCcw />
              Reset stock
            </button>
          </div>
          {hubs.map((h) => (
            <div className="slider" key={h.id}>
              <div className="row">
                <label htmlFor={h.id}>{h.name}</label>
                <b>{stock[h.id]}</b>
              </div>
              <input
                type="range"
                id={h.id}
                value={stock[h.id]}
                max={Math.min(1000, Math.max(100, h.stock + 50, stock[h.id]))}
                onChange={(e) =>
                  change({ ...stock, [h.id]: Number(e.target.value) })
                }
              />
              <div className="choices">
                {[0, h.stock, Math.min(1000, stock[h.id] + 20)].map((value, i) => (
                  <button
                    key={i}
                    disabled={value === stock[h.id]}
                    onClick={() => change({ ...stock, [h.id]: value })}
                  >
                    {["Close hub", "Original", "+20"][i]}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="forecast" aria-live="polite">
          <div className="row">
            <b>{ready ? gap + " short" : "Calculating…"}</b>
            <span>{available} available</span>
          </div>
          <small>Original shortage · {initialGap} blankets</small>
          {error ? (
            <button
              onClick={() => {
                setError(false);
                setRetry(retry + 1);
              }}
            >
              Connection failed. Retry
            </button>
          ) : plan && !ready ? (
            <p>Board changed. Reopen the simulator.</p>
          ) : (
            ready && (
              <>
                {rows.map((r) => (
                  <div className="coverage" key={r.id}>
                    <div className="row">
                      <span>{r.name}</span>
                      <b>
                        {r.need - r.gap} / {r.need}
                      </b>
                    </div>
                    <div className="track">
                      <div
                        style={{ width: (100 * r.fixed) / (r.need || 1) + "%" }}
                      />
                      <div
                        style={{
                          width: (100 * r.proposed) / (r.need || 1) + "%",
                        }}
                      />
                    </div>
                  </div>
                ))}
                <div className="key">
                  <span>Assigned</span>
                  <span>Planned</span>
                  <span>Shortfall</span>
                </div>
              </>
            )
          )}
        </div>
      </div>
      {ready && (
        <>
          {gap ? (
            <div className="row scenActions">
              <button
                className="outline"
                onClick={() => {
                  setAppeal(
                    "Raahat • Delhi NCR • SIMULATION\nWe need " +
                      gap +
                      " more blankets. Please confirm quantities before pickup.\n" +
                      needs +
                      "\n\nअभ्यास के लिए • दिल्ली एनसीआर में " +
                      gap +
                      " और कंबलों की ज़रूरत है। कृपया पिकअप से पहले संख्या की पुष्टि करें।\n" +
                      needs,
                  );
                }}
              >
                Draft donation request
              </button>
              <button className="btn" onClick={cover}>
                Simulate +{gap} blankets
              </button>
            </div>
          ) : (
            <div className="soft">
              All {demand} requested blankets are covered in this scenario.
            </div>
          )}
          {appeal && (
            <>
              <textarea
                aria-label="Sample donation request"
                readOnly
                value={appeal}
              />
              <button
                className="link"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(appeal);
                    setCopied(true);
                  } catch {
                    document.querySelector("textarea")?.select();
                  }
                }}
              >
                <Copy />
                {copied ? "Copied" : "Copy English and Hindi request"}
              </button>
            </>
          )}
        </>
      )}
    </>
  );
}
