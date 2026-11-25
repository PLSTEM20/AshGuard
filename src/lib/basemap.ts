import * as L from "leaflet";

/**
 * An offline, illustrated basemap used for the pilot workspace. It is
 * intentionally schematic — it is not a survey or a street map — so the
 * interface remains usable without a tile server or third-party requests.
 */
export function createIllustratedLayer(): L.GridLayer {
  const Illustrated = (L.GridLayer as unknown as { extend: (options: object) => new () => L.GridLayer }).extend({
    createTile(this: L.GridLayer, coords: L.Coords) {
      const tile = document.createElement("canvas");
      const size = this.getTileSize();
      tile.width = size.x;
      tile.height = size.y;
      tile.setAttribute("aria-hidden", "true");
      const context = tile.getContext("2d");
      if (!context) return tile;

      const w = tile.width;
      const h = tile.height;
      let seed = (coords.x * 374761393 + coords.y * 668265263 + coords.z * 1442695041) >>> 0;
      const random = () => {
        seed += 0x6d2b79f5;
        let value = seed;
        value = Math.imul(value ^ (value >>> 15), value | 1);
        value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
        return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
      };

      // Warm paper background.
      context.fillStyle = "#f2f1e7";
      context.fillRect(0, 0, w, h);

      // Soft neighborhood blocks.
      const blockColors = ["#e8eddd", "#e2ead7", "#edf0e4", "#e5ecdc"];
      for (let i = 0; i < 7; i += 1) {
        const bx = random() * w;
        const by = random() * h;
        const bw = 24 + random() * 72;
        const bh = 20 + random() * 64;
        context.fillStyle = blockColors[i % blockColors.length];
        context.beginPath();
        context.roundRect(bx, by, bw, bh, 5);
        context.fill();
      }

      // Canopy clusters, drawn as overlapping translucent circles.
      for (let i = 0; i < 11; i += 1) {
        const cx = random() * w;
        const cy = random() * h;
        const radius = 4 + random() * 11;
        context.fillStyle = random() > 0.45 ? "rgba(123, 160, 91, .22)" : "rgba(167, 201, 87, .16)";
        context.beginPath();
        context.arc(cx, cy, radius, 0, Math.PI * 2);
        context.fill();
      }

      // Streets aligned to a calm, repeating grid.
      context.strokeStyle = "#fbfaf5";
      context.lineWidth = 15;
      context.lineCap = "round";
      context.beginPath();
      context.moveTo(-8, 46);
      context.lineTo(w + 8, 46);
      context.moveTo(-8, 198);
      context.lineTo(w + 8, 198);
      context.moveTo(70, -8);
      context.lineTo(70, h + 8);
      context.moveTo(218, -8);
      context.lineTo(218, h + 8);
      context.stroke();

      context.strokeStyle = "#e4e7db";
      context.lineWidth = 1;
      context.setLineDash([3, 7]);
      context.beginPath();
      context.moveTo(-8, 46);
      context.lineTo(w + 8, 46);
      context.moveTo(-8, 198);
      context.lineTo(w + 8, 198);
      context.moveTo(70, -8);
      context.lineTo(70, h + 8);
      context.moveTo(218, -8);
      context.lineTo(218, h + 8);
      context.stroke();
      context.setLineDash([]);

      // A few footpaths curving through the blocks.
      context.strokeStyle = "rgba(106, 135, 95, .28)";
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(0, 118);
      context.bezierCurveTo(60, 106, 100, 142, 150, 120);
      context.bezierCurveTo(185, 104, 226, 124, 256, 111);
      context.stroke();

      // Barely-there contour marks.
      context.strokeStyle = "rgba(90, 115, 82, .1)";
      context.lineWidth = 1;
      for (let i = 0; i < 3; i += 1) {
        context.beginPath();
        context.ellipse(
          40 + i * 62,
          86 + i * 18,
          55,
          23,
          -0.12,
          0,
          Math.PI * 2,
        );
        context.stroke();
      }

      return tile;
    },
  });
  return new Illustrated();
}
