export type Point = { id: string; name: string; lat: number; lng: number };
export type Shelter = Point & {
  temp: number;
  vulnerable: number;
  need: number;
  priority: string;
  requested: number;
};
export type Hub = Point & { stock: number };
export type Leg = { origin: string; dest: string; qty: number };
export type Trip = Leg & {
  id: string;
  phase: string;
  driver: string;
  updated: number;
  until: number;
  pin: string;
};
export type State = {
  hubs: Hub[];
  shelters: Shelter[];
  drivers: string[];
  events: { at: number; text: string }[];
  trips: Trip[];
  rev: number;
  store: string;
};
export type Plan = {
  fifo: number;
  optimized: number;
  critical: number;
  rows: (Leg & { km: number })[];
  rev: number;
};
export const uid = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
export const room = /^#[a-f0-9]{32}$/.test(location.hash)
  ? location.hash.slice(1)
  : uid();
history.replaceState(null, "", "#" + room);
export async function api<T = State>(
  op = "read",
  args: object = {},
): Promise<T> {
  const payload = JSON.stringify({ room, op, token: uid(), ...args });
  for (let i = 0; ; i++) {
    let r: Response;
    try {
      r = await fetch("/api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        signal: AbortSignal.timeout(12000),
      });
    } catch {
      if (i === 0) continue;
      throw Error("Connection lost. Check the board before retrying.");
    }
    if (r.status >= 500 && i === 0) continue;
    const data = await r.json();
    if (!r.ok) throw Error(data.error || "Try again shortly.");
    return data;
  }
}
export const time = (at: number) =>
  new Date(at * 1000).toLocaleTimeString("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
export const total = <T>(xs: T[], f: (x: T) => number) =>
  xs.reduce((n, x) => n + f(x), 0);
export const initials = (name: string) =>
  name
    .split(" ")
    .slice(0, 2)
    .map((x) => x[0])
    .join("");
