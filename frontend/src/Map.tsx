import { useEffect, useRef, useState } from "react";

import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  House,
  Warehouse,
  Truck,
  Plus,
  Minus,
  Maximize2,
  Minimize2,
  Layers,
  LocateFixed,
} from "lucide-react";
import type { State, Point } from "./domain";
const labels: [string, number, number][] = [
  ["NEW DELHI", 28.611, 77.215],
  ["DELHI", 28.654, 77.217],
  ["Shahdara", 28.678, 77.291],
  ["Patparganj", 28.628, 77.304],
  ["Laxmi Nagar", 28.632, 77.272],
  ["Karol Bagh", 28.662, 77.191],
  ["Connaught Place", 28.635, 77.231],
  ["Civil Lines", 28.679, 77.218],
  ["Naraina", 28.628, 77.14],
  ["Rajouri Garden", 28.638, 77.119],
  ["Kirti Nagar", 28.654, 77.142],
  ["Punjabi Bagh", 28.673, 77.126],
  ["Jor Bagh", 28.591, 77.215],
  ["Chanakyapuri", 28.605, 77.18],
  ["Noida", 28.58, 77.33],
  ["Yamuna", 28.612, 77.262],
  ["Saket", 28.525, 77.216],
  ["Rohini", 28.724, 77.111],
  ["Vivek Vihar", 28.671, 77.324],
  ["Ghaziabad", 28.667, 77.42],
  ["Dwarka", 28.591, 77.052],
  ["Lodhi Colony", 28.586, 77.227],
  ["Kashmere Gate", 28.665, 77.233],
  ["Anand Vihar", 28.655, 77.31],
];
const types = ["Relief hubs", "Shelters", "In transit"];
const coords = (p: Point): L.LatLngTuple => [p.lat, p.lng];
export function ReliefMap({
  s,
  open,
}: {
  s: State;
  open: (kind: string, id: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null),
    mapRef = useRef<L.Map | null>(null),
    callback = useRef(open);
  callback.current = open;
  const [large, setLarge] = useState(false),
    [layers, setLayers] = useState(false),
    [shown, setShown] = useState(types);
  function fit() {
    const map = mapRef.current!;
    map.invalidateSize();
    map.fitBounds([...s.hubs, ...s.shelters].map(coords), {
      paddingTopLeft: [50, 52],
      paddingBottomRight: [60, 68],
      maxZoom: 13,
      animate: false,
    });
  }
  useEffect(() => {
    const map = (mapRef.current = L.map(ref.current!, {
      zoomSnap: 0.1,
      zoomDelta: 0.5,
      zoomControl: false,
      attributionControl: false,
      scrollWheelZoom: false,
      minZoom: 10,
      maxZoom: 15,
    }));
    const bounds = L.latLngBounds(
      map.unproject([2924 * 256, 1706 * 256], 12),
      map.unproject([2930 * 256, 1710 * 256], 12),
    );
    map.setMaxBounds(bounds);
    L.imageOverlay("/delhi.webp", bounds).addTo(map);
    const names = labels.map(([name, x, y]) =>
      L.marker([x, y], {
        interactive: false,
        keyboard: false,
        zIndexOffset: -1000,
        icon: L.divIcon({
          className:
            "place " +
            (name === name.toUpperCase()
              ? "city"
              : name === "Yamuna"
                ? "river"
                : ""),
          html: name,
          iconSize: [120, 16],
        }),
      }),
    );
    function place() {
      names.forEach((m, i) => {
        if (
          map.getZoom() > 12.45 ||
          (i < 16 && map.getZoom() > 11.4) ||
          [0, 1, 2, 3, 8, 11, 15].includes(i)
        )
          m.addTo(map);
        else m.remove();
      });
    }
    map.on("zoomend", place);
    fit();
    place();
    const resize = new ResizeObserver(fit);
    resize.observe(ref.current!);
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLarge(false);
    };
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("keydown", esc);
      resize.disconnect();
      map.remove();
    };
  }, []);
  useEffect(() => {
    const map = mapRef.current!,
      g = L.layerGroup().addTo(map);
    function pin(
      pos: L.LatLngTuple,
      kind: string,
      id: string,
      color: string,
      name: string,
      amount: string,
    ) {
      const shape =
        kind === "hub"
          ? '<path d="M3 21V8l9-5 9 5v13H3ZM7 21V11h10v10M7 14h10M7 17h10"/>'
          : kind === "trip"
            ? '<path d="M2 17V5h12v12H8m-4 0H2m12-9h4l4 5v4h-2m-4 0h-2"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>'
            : '<path d="M3 21V10l9-8 9 8v11h-6v-8H9v8Z"/>';
      const html =
        '<div class="pin ' +
        color +
        '"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="white" stroke-width="2.3" stroke-linejoin="round">' +
        shape +
        "</svg></div>";
      L.marker(pos, {
        title: name,
        icon: L.divIcon({
          html,
          className: "symbol",
          iconSize: [36, 36],
          iconAnchor: [18, kind === "trip" ? 18 : 39],
        }),
      })
        .bindTooltip(name + " · " + amount, {
          direction: "top",
          offset: [0, -37],
        })
        .on("click", () => callback.current(kind, id))
        .addTo(g);
    }
    if (shown.includes(types[0]))
      s.hubs.forEach((h) =>
        pin(coords(h), "hub", h.id, "green", h.name, h.stock + " available"),
      );
    if (shown.includes(types[1]))
      s.shelters.forEach((p) =>
        pin(
          coords(p),
          "shelter",
          p.id,
          p.need ? p.priority : "green",
          p.name,
          p.need + " needed",
        ),
      );
    if (shown.includes(types[2]))
      s.trips
        .filter((t) => t.phase === "In transit")
        .forEach((t) => {
          const a = s.hubs.find((h) => h.id === t.origin)!,
            b = s.shelters.find((p) => p.id === t.dest)!;
          const mid: L.LatLngTuple = [
            (a.lat + b.lat) / 2 + 0.005,
            (a.lng + b.lng) / 2,
          ];
          const line: L.LatLngTuple[] = [
            coords(a),
            [a.lat, mid[1] - 0.005],
            mid,
            [mid[0], b.lng],
            coords(b),
          ];
          L.polyline(line, { color: "white", weight: 6 }).addTo(g);
          L.polyline(line, {
            color: "#457ef5",
            weight: 3,
            dashArray: "7 6",
            className: "route",
          }).addTo(g);
          pin(mid, "trip", t.id, "blue", t.driver, t.qty + " in transit");
        });
    return () => {
      g.remove();
    };
  }, [s, shown]);
  return (
    <section className={"panel mapbox " + (large ? "large" : "")}>
      <div className="panelhead">
        <h2>Relief map</h2>
        <span className="live">
          <i />
          Live
        </span>
        <div className="grow" />
        <button className="outline small" onClick={() => setLayers(!layers)}>
          <Layers size={16} />
          Layers
        </button>
        <button
          className="icon outline small"
          aria-label={large ? "Collapse map" : "Expand map"}
          onClick={() => setLarge(!large)}
        >
          {large ? <Minimize2 /> : <Maximize2 />}
        </button>
        {layers && (
          <div className="float layers">
            {types.map((k) => (
              <label key={k}>
                <input
                  type="checkbox"
                  checked={shown.includes(k)}
                  onChange={() =>
                    setShown(
                      shown.includes(k)
                        ? shown.filter((t) => t !== k)
                        : [...shown, k],
                    )
                  }
                />
                {k}
              </label>
            ))}
          </div>
        )}
      </div>
      <div className="canvas">
        <div ref={ref} className="map" />
        <div className="mapbuttons">
          <button aria-label="Zoom in" onClick={() => mapRef.current?.zoomIn()}>
            <Plus />
          </button>
          <button
            aria-label="Zoom out"
            onClick={() => mapRef.current?.zoomOut()}
          >
            <Minus />
          </button>
          <button aria-label="Center map" onClick={fit}>
            <LocateFixed />
          </button>
        </div>
        <div className="legend">
          <span>
            <Warehouse />
            Relief hub
          </span>
          <span>
            <House />
            Shelter
          </span>
          <span>
            <Truck />
            In transit
          </span>
        </div>
        <a
          className="credit"
          target="_blank"
          rel="noreferrer"
          href="https://www.openstreetmap.org/copyright"
        >
          OpenFreeMap · © OpenStreetMap
        </a>
      </div>
    </section>
  );
}
