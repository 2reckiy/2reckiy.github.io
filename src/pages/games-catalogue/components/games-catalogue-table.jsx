import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { Search, ChevronDown, Heart, Clock, X, SlidersHorizontal, Gamepad2, Star, Play, Loader2 } from "lucide-react";

/* ----------------------------- design tokens ----------------------------- */

const CSS = `
.glc-root {
  --bg: #0a0d14;
  --surface: #12161f;
  --surface-2: #161b27;
  --surface-3: #1b2130;
  --border: #232838;
  --border-soft: #1b2030;
  --text: #e8ebf2;
  --text-2: #93a0b8;
  --text-3: #5b6478;
  --mint: #4fd1ae;
  --mint-soft: rgba(79, 209, 174, 0.14);
  --amber: #f5a623;
  --amber-soft: rgba(245, 166, 35, 0.16);
  --radius: 10px;
  --font-display: Inter, "Segoe UI", system-ui, -apple-system, sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-family: var(--font-display);
  color: var(--text);
  background:
    radial-gradient(ellipse 900px 320px at 20% -10%, rgba(79, 209, 174, 0.08), transparent 60%),
    radial-gradient(ellipse 700px 280px at 90% 0%, rgba(139, 124, 246, 0.06), transparent 55%),
    var(--bg);
  border: 1px solid var(--border-soft);
  border-radius: 16px;
  padding: 20px;
  max-width: 980px;
  margin: 0 auto;
}
.glc-root * { box-sizing: border-box; }
.glc-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
}
.glc-title-row { display: flex; align-items: center; gap: 9px; }
.glc-title-row svg { color: var(--mint); flex-shrink: 0; }
.glc-title-row h2 {
  margin: 0;
  font-size: 19px;
  font-weight: 800;
  letter-spacing: 0.02em;
  text-transform: uppercase;
}
.glc-count {
  display: block;
  margin-top: 3px;
  font-size: 12.5px;
  color: var(--text-3);
  font-family: var(--font-mono);
}
.glc-controls { display: flex; gap: 10px; flex-wrap: wrap; }
.glc-search {
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 0 10px;
  height: 38px;
  min-width: 230px;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}
.glc-search:focus-within {
  border-color: var(--mint);
  box-shadow: 0 0 0 3px var(--mint-soft);
}
.glc-search svg { color: var(--text-3); flex-shrink: 0; }
.glc-search input {
  background: none;
  border: none;
  outline: none;
  color: var(--text);
  font-size: 13.5px;
  font-family: var(--font-display);
  width: 100%;
}
.glc-search input::placeholder { color: var(--text-3); }
.glc-search-clear {
  background: none;
  border: none;
  color: var(--text-3);
  cursor: pointer;
  display: flex;
  padding: 2px;
  border-radius: 5px;
}
.glc-search-clear:hover { color: var(--text); background: var(--surface-3); }
.glc-sort {
  display: flex;
  align-items: center;
  gap: 7px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 0 10px;
  height: 38px;
}
.glc-sort svg { color: var(--text-3); flex-shrink: 0; }
.glc-sort select {
  background: none;
  border: none;
  outline: none;
  color: var(--text);
  font-size: 13.5px;
  font-family: var(--font-display);
  cursor: pointer;
}
.glc-sort select option { background: var(--surface-2); color: var(--text); }

.glc-tagbar {
  display: flex;
  align-items: center;
  gap: 7px;
  overflow-x: auto;
  padding-bottom: 12px;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--border-soft);
  scrollbar-width: thin;
}
.glc-tagbar::-webkit-scrollbar { height: 6px; }
.glc-tagbar::-webkit-scrollbar-thumb { background: var(--surface-3); border-radius: 4px; }
.glc-chip {
  flex-shrink: 0;
  background: var(--surface);
  border: 1px solid var(--border);
  color: var(--text-2);
  font-size: 12.5px;
  font-family: var(--font-display);
  padding: 6px 12px;
  border-radius: 999px;
  cursor: pointer;
  transition: border-color 0.15s ease, color 0.15s ease, background 0.15s ease;
}
.glc-chip:hover { border-color: var(--text-3); color: var(--text); }
.glc-chip.is-active {
  background: var(--mint-soft);
  border-color: var(--mint);
  color: var(--mint);
}
.glc-clear-tags {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 4px;
  background: none;
  border: 1px dashed var(--border);
  color: var(--text-3);
  font-size: 12px;
  padding: 6px 10px;
  border-radius: 999px;
  cursor: pointer;
}
.glc-clear-tags:hover { color: var(--text); border-color: var(--text-3); }

.glc-table { display: flex; flex-direction: column; }
.glc-row-head {
  display: grid;
  grid-template-columns: 50px 1.6fr 90px 1.4fr 120px 28px;
  gap: 14px;
  padding: 0 14px 8px;
  font-size: 11px;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--text-3);
}
.glc-row-group { border-top: 1px solid var(--border-soft); }
.glc-row {
  width: 100%;
  display: grid;
  grid-template-columns: 50px 1.6fr 90px 1.4fr 120px 28px;
  gap: 14px;
  align-items: center;
  padding: 11px 14px;
  background: none;
  border: none;
  text-align: left;
  cursor: pointer;
  color: var(--text);
  font-family: var(--font-display);
  border-radius: 8px;
  transition: background 0.12s ease;
}
.glc-row:hover { background: var(--surface); }
.glc-row:focus-visible {
  outline: none;
  box-shadow: inset 0 0 0 2px var(--mint);
}
.glc-row.is-expanded { background: var(--surface); }

.glc-cover {
  width: 38px;
  height: 38px;
  clip-path: polygon(0% 0%, 72% 0%, 100% 28%, 100% 100%, 0% 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--font-mono);
  font-weight: 700;
  font-size: 12px;
  color: #06110d;
  flex-shrink: 0;
}
.glc-cover.lg {
  width: 92px;
  height: 92px;
  font-size: 24px;
  border-radius: 4px 14px 4px 4px;
}

.glc-title-cell { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.glc-game-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.glc-dev { font-size: 12px; color: var(--text-3); }
.glc-row-meta-mobile { display: none; }

.glc-likes {
  display: flex;
  align-items: center;
  gap: 6px;
  font-family: var(--font-mono);
  font-size: 13px;
  color: var(--text-2);
}
.glc-likes svg { color: var(--amber); flex-shrink: 0; }

.glc-tagcell { display: flex; gap: 6px; flex-wrap: wrap; min-width: 0; }
.glc-tagpill {
  font-size: 11px;
  font-style: normal;
  color: var(--text-2);
  border: 1px solid var(--border);
  border-radius: 999px;
  padding: 2px 8px;
  white-space: nowrap;
}
.glc-tagmore { font-size: 11px; color: var(--text-3); align-self: center; }

.glc-updated {
  display: flex;
  align-items: center;
  gap: 6px;
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--text-3);
}
.glc-updated svg { flex-shrink: 0; }

.glc-chevron { color: var(--text-3); display: flex; transition: transform 0.18s ease; }
.glc-chevron.is-open { transform: rotate(180deg); color: var(--mint); }

.glc-detail { padding: 0 14px 16px; animation: glc-fade 0.18s ease; }
@keyframes glc-fade { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: translateY(0); } }
.glc-detail-inner {
  display: grid;
  grid-template-columns: 180px 1fr;
  gap: 22px;
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-left: 3px solid var(--mint);
  border-radius: 10px;
  padding: 18px 20px;
}
.glc-detail-left { display: flex; flex-direction: column; gap: 14px; }
.glc-meta-list { display: flex; flex-direction: column; gap: 7px; margin: 0; }
.glc-meta-list > div { display: flex; justify-content: space-between; gap: 10px; font-size: 12px; }
.glc-meta-list dt { color: var(--text-3); margin: 0; }
.glc-meta-list dd { color: var(--text-2); margin: 0; text-align: right; }
.glc-mono { font-family: var(--font-mono); }
.glc-actions { display: flex; gap: 8px; }
.glc-play {
  display: flex;
  align-items: center;
  gap: 6px;
  background: var(--mint);
  color: #06140f;
  border: none;
  font-size: 12.5px;
  font-weight: 700;
  padding: 8px 12px;
  border-radius: 7px;
  cursor: pointer;
  flex: 1;
  justify-content: center;
}
.glc-play:hover { filter: brightness(1.08); }
.glc-fav {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  background: none;
  border: 1px solid var(--border);
  color: var(--text-3);
  border-radius: 7px;
  cursor: pointer;
}
.glc-fav:hover { border-color: var(--amber); color: var(--amber); }
.glc-fav.is-fav { border-color: var(--amber); color: var(--amber); background: var(--amber-soft); }

.glc-desc { font-size: 13.5px; line-height: 1.6; color: var(--text-2); margin: 0 0 14px; }
.glc-stats-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
  margin-bottom: 14px;
}
.glc-stat {
  background: var(--surface);
  border: 1px solid var(--border-soft);
  border-radius: 8px;
  padding: 8px 10px;
}
.glc-stat-label { font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.04em; color: var(--text-3); }
.glc-stat-value { font-family: var(--font-mono); font-size: 15px; font-weight: 600; color: var(--text); margin-top: 2px; }
.glc-shots { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 14px; }
.glc-shot { height: 64px; border-radius: 7px; opacity: 0.85; }
.glc-tags-full { display: flex; gap: 6px; flex-wrap: wrap; }

.glc-empty, .glc-end {
  padding: 32px 14px;
  text-align: center;
  color: var(--text-3);
  font-size: 13px;
}
.glc-sentinel {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 18px;
  color: var(--text-3);
  font-size: 12.5px;
  font-family: var(--font-mono);
}
.glc-spin { animation: glc-spin 0.8s linear infinite; }
@keyframes glc-spin { to { transform: rotate(360deg); } }

@media (max-width: 720px) {
  .glc-row-head { display: none; }
  .glc-row, .glc-row.is-expanded { grid-template-columns: 42px 1fr 24px; }
  .glc-likes, .glc-tagcell, .glc-updated { display: none; }
  .glc-row-meta-mobile {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-top: 3px;
    font-size: 11.5px;
    color: var(--text-3);
    font-family: var(--font-mono);
  }
  .glc-row-meta-mobile svg { width: 12px; height: 12px; }
  .glc-detail-inner { grid-template-columns: 1fr; }
  .glc-stats-grid { grid-template-columns: repeat(2, 1fr); }
  .glc-shots { grid-template-columns: repeat(3, 1fr); }
}

@media (prefers-reduced-motion: reduce) {
  .glc-root *, .glc-root *::before, .glc-root *::after {
    transition: none !important;
    animation: none !important;
  }
}
`;

/* ------------------------------ mock dataset ------------------------------ */

const TAGS = [
  "Platformer",
  "Puzzle",
  "Physics",
  "Arcade",
  "Roguelike",
  "Shooter",
  "Strategy",
  "RPG",
  "Sandbox",
  "Multiplayer",
  "Pixel Art",
  "Retro",
  "Casual",
  "Card Game",
  "Simulation",
];

const ADJECTIVES = [
  "Neon",
  "Pixel",
  "Glitch",
  "Quantum",
  "Velvet",
  "Crimson",
  "Lunar",
  "Static",
  "Feral",
  "Hollow",
  "Iron",
  "Echo",
  "Frost",
  "Solar",
  "Wandering",
  "Crooked",
  "Paper",
  "Phantom",
  "Tidal",
  "Amber",
];

const NOUNS = [
  "Drifters",
  "Orchard",
  "Sanctuary",
  "Marbles",
  "Raiders",
  "Foundry",
  "Atlas",
  "Cascade",
  "Outpost",
  "Garden",
  "Circuit",
  "Tundra",
  "Harbor",
  "Mirage",
  "Vortex",
  "Bastion",
  "Meadow",
  "Express",
  "Reverie",
  "Anomaly",
];

const DEVELOPERS = [
  "Tiny Foundry",
  "Glasswing Games",
  "Loose Thread Studio",
  "Driftwood Interactive",
  "Paper Lantern Co.",
  "Static Field Games",
  "Hollow Coast",
  "North Star Pixels",
];

const PLATFORM_POOL = ["Windows", "macOS", "Linux", "iOS", "Android"];

const CARTRIDGE_COLORS = [
  { base: "#4fd1ae", dark: "#2f9b7e" },
  { base: "#f5a623", dark: "#c97e0f" },
  { base: "#8b7cf6", dark: "#5d4fc9" },
  { base: "#f2685b", dark: "#c43f33" },
  { base: "#5bb8f5", dark: "#2c8dcc" },
  { base: "#b7e36a", dark: "#86b53b" },
];

const DESCRIPTION_TEMPLATES = [
  (t, a, b) =>
    `${t} drops you into a ${a.toLowerCase()} world where every choice ripples outward — equal parts ${b.toLowerCase()} tension and quiet curiosity.`,
  (t, a, b) =>
    `Part ${a.toLowerCase()}, part ${b.toLowerCase()} experiment, ${t} rewards patience over reflexes and curiosity over completion.`,
  (t, a) =>
    `${t} is a small, sharp ${a.toLowerCase()} game built around one idea taken further than it has any right to go.`,
  (t, a, b) =>
    `Built for short sessions and long obsessions, ${t} blends ${a.toLowerCase()} mechanics with a ${b.toLowerCase()} mood that lingers.`,
  (t, a) =>
    `${t} started as a weekend prototype and grew into a full ${a.toLowerCase()} world — still rough around the edges, deliberately.`,
  (t, a, b) => `If ${a.toLowerCase()} and ${b.toLowerCase()} had a quiet argument, ${t} would be the result.`,
  (t, a) =>
    `${t} trades tutorials for trust, dropping players straight into its ${a.toLowerCase()} systems and letting them find the rhythm.`,
  (t, a) =>
    `A ${a.toLowerCase()} game about momentum, mistakes, and the occasional happy accident — that's ${t} in one line.`,
];

function hashStr(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function pickN(arr, n) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, n);
}

function buildDescription(title, tags) {
  const idx = hashStr(title + tags.join("")) % DESCRIPTION_TEMPLATES.length;
  return DESCRIPTION_TEMPLATES[idx](title, tags[0], tags[1] || tags[0]);
}

function initialsOf(title) {
  return title
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function generateGames(count) {
  const used = new Set();
  const games = [];
  let guard = 0;
  while (games.length < count && guard < 3000) {
    guard++;
    const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
    const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
    const title = `${adj} ${noun}`;
    if (used.has(title)) continue;
    used.add(title);

    const tags = pickN(TAGS, 2 + Math.floor(Math.random() * 3));
    const likes = 3 + Math.floor(Math.random() * 4200);
    const daysAgo = Math.floor(Math.random() * 420);
    const updatedAt = new Date(Date.now() - daysAgo * 86400000);
    const developer = DEVELOPERS[Math.floor(Math.random() * DEVELOPERS.length)];
    const platforms = ["Web", ...pickN(PLATFORM_POOL, 1 + Math.floor(Math.random() * 3))];
    const rating = (3.4 + Math.random() * 1.6).toFixed(1);
    const plays = likes * (4 + Math.floor(Math.random() * 20));
    const version = `v${1 + Math.floor(Math.random() * 3)}.${Math.floor(Math.random() * 10)}.${Math.floor(Math.random() * 10)}`;
    const size = 12 + Math.floor(Math.random() * 460);
    const colorIndex = hashStr(title) % CARTRIDGE_COLORS.length;

    games.push({
      id: `${guard}-${title}`,
      title,
      tags,
      likes,
      updatedAt,
      developer,
      platforms: [...new Set(platforms)],
      rating,
      plays,
      version,
      size,
      colorIndex,
      description: buildDescription(title, tags),
    });
  }
  return games;
}

function sortGames(list, sortBy) {
  const copy = [...list];
  if (sortBy === "likes_desc") copy.sort((a, b) => b.likes - a.likes);
  else if (sortBy === "title_asc") copy.sort((a, b) => a.title.localeCompare(b.title));
  else copy.sort((a, b) => b.updatedAt - a.updatedAt);
  return copy;
}

function formatDate(d) {
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function formatCompact(n) {
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}K`;
  return String(n);
}

const PAGE_SIZE = 12;

/* ------------------------------- subcomponents ------------------------------- */

function GameCover({ title, colorIndex, size = "sm" }) {
  const color = CARTRIDGE_COLORS[colorIndex % CARTRIDGE_COLORS.length];
  return (
    <div
      className={`glc-cover${size === "lg" ? " lg" : ""}`}
      style={{ background: `linear-gradient(135deg, ${color.base}, ${color.dark})` }}
      aria-hidden="true"
    >
      {initialsOf(title)}
    </div>
  );
}

function GameDetailPanel({ game }) {
  const color = CARTRIDGE_COLORS[game.colorIndex % CARTRIDGE_COLORS.length];
  const [favorited, setFavorited] = useState(false);

  return (
    <div className="glc-detail" role="row">
      <div className="glc-detail-inner" style={{ borderLeftColor: color.base }}>
        <div className="glc-detail-left">
          <GameCover title={game.title} colorIndex={game.colorIndex} size="lg" />
          <dl className="glc-meta-list">
            <div>
              <dt>Developer</dt>
              <dd>{game.developer}</dd>
            </div>
            <div>
              <dt>Version</dt>
              <dd className="glc-mono">{game.version}</dd>
            </div>
            <div>
              <dt>Size</dt>
              <dd className="glc-mono">{game.size} MB</dd>
            </div>
            <div>
              <dt>Platforms</dt>
              <dd>{game.platforms.join(" · ")}</dd>
            </div>
          </dl>
          <div className="glc-actions">
            <button className="glc-play" type="button">
              <Play size={13} /> Play now
            </button>
            <button
              type="button"
              className={`glc-fav${favorited ? " is-fav" : ""}`}
              aria-pressed={favorited}
              aria-label={favorited ? "Remove from favorites" : "Add to favorites"}
              onClick={() => setFavorited((v) => !v)}
            >
              <Star size={15} fill={favorited ? "currentColor" : "none"} />
            </button>
          </div>
        </div>

        <div className="glc-detail-right">
          <p className="glc-desc">{game.description}</p>

          <div className="glc-stats-grid">
            <div className="glc-stat">
              <div className="glc-stat-label">Likes</div>
              <div className="glc-stat-value">{game.likes.toLocaleString("en-US")}</div>
            </div>
            <div className="glc-stat">
              <div className="glc-stat-label">Plays</div>
              <div className="glc-stat-value">{game.plays.toLocaleString("en-US")}</div>
            </div>
            <div className="glc-stat">
              <div className="glc-stat-label">Rating</div>
              <div className="glc-stat-value">{game.rating} / 5</div>
            </div>
            <div className="glc-stat">
              <div className="glc-stat-label">Updated</div>
              <div className="glc-stat-value" style={{ fontSize: 13 }}>
                {formatDate(game.updatedAt)}
              </div>
            </div>
          </div>

          <div className="glc-shots">
            {[0, 1, 2].map((i) => {
              const c = CARTRIDGE_COLORS[(game.colorIndex + i + 1) % CARTRIDGE_COLORS.length];
              return (
                <div
                  key={i}
                  className="glc-shot"
                  style={{ background: `linear-gradient(160deg, ${c.base}33, ${c.dark}55)` }}
                  aria-hidden="true"
                />
              );
            })}
          </div>

          <div className="glc-tags-full">
            {game.tags.map((tag) => (
              <em key={tag} className="glc-tagpill">
                {tag}
              </em>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function GameRow({ game, expanded, onToggle }) {
  return (
    <div className="glc-row-group">
      <button
        type="button"
        className={`glc-row${expanded ? " is-expanded" : ""}`}
        role="row"
        aria-expanded={expanded}
        onClick={() => onToggle(game.id)}
      >
        <span className="col-cover" role="cell">
          <GameCover title={game.title} colorIndex={game.colorIndex} />
        </span>

        <span className="col-title glc-title-cell" role="cell">
          <span className="glc-game-title">{game.title}</span>
          <span className="glc-dev">{game.developer}</span>
          <span className="glc-row-meta-mobile">
            <Heart size={12} fill="currentColor" /> {formatCompact(game.likes)}
            <Clock size={12} /> {formatDate(game.updatedAt)}
          </span>
        </span>

        <span className="glc-likes" role="cell">
          <Heart size={14} fill="currentColor" /> {formatCompact(game.likes)}
        </span>

        <span className="glc-tagcell" role="cell">
          {game.tags.slice(0, 3).map((tag) => (
            <em key={tag} className="glc-tagpill">
              {tag}
            </em>
          ))}
          {game.tags.length > 3 && <span className="glc-tagmore">+{game.tags.length - 3}</span>}
        </span>

        <span className="glc-updated" role="cell">
          <Clock size={12} /> {formatDate(game.updatedAt)}
        </span>

        <span className="col-chevron" role="cell">
          <ChevronDown size={16} className={`glc-chevron${expanded ? " is-open" : ""}`} />
        </span>
      </button>

      {expanded && <GameDetailPanel game={game} />}
    </div>
  );
}

/* --------------------------------- main component --------------------------------- */

export default function GameLibraryCatalogue({ games: gamesProp } = {}) {
  const allGames = useMemo(() => (gamesProp && gamesProp.length ? gamesProp : generateGames(64)), [gamesProp]);

  const [query, setQuery] = useState("");
  const [activeTags, setActiveTags] = useState(() => new Set());
  const [sortBy, setSortBy] = useState("updated_desc");
  const [expandedId, setExpandedId] = useState(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [loading, setLoading] = useState(false);

  const loadingRef = useRef(false);
  const sentinelRef = useRef(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allGames.filter((g) => {
      const matchesQuery = !q || g.title.toLowerCase().includes(q) || g.tags.some((t) => t.toLowerCase().includes(q));
      const matchesTags = activeTags.size === 0 || g.tags.some((t) => activeTags.has(t));
      return matchesQuery && matchesTags;
    });
  }, [allGames, query, activeTags]);

  const sorted = useMemo(() => sortGames(filtered, sortBy), [filtered, sortBy]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [query, activeTags, sortBy]);

  useEffect(() => {
    if (expandedId && !sorted.some((g) => g.id === expandedId)) setExpandedId(null);
  }, [sorted, expandedId]);

  const displayed = sorted.slice(0, visibleCount);
  const hasMore = visibleCount < sorted.length;

  const loadMore = useCallback(() => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setLoading(true);
    setTimeout(() => {
      setVisibleCount((v) => v + PAGE_SIZE);
      setLoading(false);
      loadingRef.current = false;
    }, 550);
  }, []);

  useEffect(() => {
    if (!hasMore) return;
    const el = sentinelRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) loadMore();
      },
      { rootMargin: "200px" },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [hasMore, loadMore, displayed.length]);

  function toggleTag(tag) {
    setActiveTags((prev) => {
      const next = new Set(prev);
      if (next.has(tag)) next.delete(tag);
      else next.add(tag);
      return next;
    });
  }

  function clearTags() {
    setActiveTags(new Set());
  }

  function toggleExpand(id) {
    setExpandedId((prev) => (prev === id ? null : id));
  }

  return (
    <div className="glc-root">
      <style>{CSS}</style>

      <header className="glc-header">
        <div className="glc-title-row">
          <Gamepad2 size={20} aria-hidden="true" />
          <div>
            <h2>Game library</h2>
            <span className="glc-count">{sorted.length} cartridges on the shelf</span>
          </div>
        </div>

        <div className="glc-controls">
          <div className="glc-search">
            <Search size={15} aria-hidden="true" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by title or tag…"
              aria-label="Search games"
            />
            {query && (
              <button type="button" className="glc-search-clear" aria-label="Clear search" onClick={() => setQuery("")}>
                <X size={14} />
              </button>
            )}
          </div>

          <div className="glc-sort">
            <SlidersHorizontal size={13} aria-hidden="true" />
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} aria-label="Sort games">
              <option value="updated_desc">Recently updated</option>
              <option value="likes_desc">Most liked</option>
              <option value="title_asc">Title A–Z</option>
            </select>
          </div>
        </div>
      </header>

      <div className="glc-tagbar" role="group" aria-label="Filter by tag">
        {TAGS.map((tag) => (
          <button
            key={tag}
            type="button"
            className={`glc-chip${activeTags.has(tag) ? " is-active" : ""}`}
            aria-pressed={activeTags.has(tag)}
            onClick={() => toggleTag(tag)}
          >
            {tag}
          </button>
        ))}
        {activeTags.size > 0 && (
          <button type="button" className="glc-clear-tags" onClick={clearTags}>
            <X size={12} /> Clear filters
          </button>
        )}
      </div>

      <div className="glc-table" role="table" aria-label="Games list">
        <div className="glc-row-head" role="row">
          <span role="columnheader" aria-hidden="true" />
          <span role="columnheader">Title</span>
          <span role="columnheader">Likes</span>
          <span role="columnheader">Tags</span>
          <span role="columnheader">Updated</span>
          <span role="columnheader" aria-hidden="true" />
        </div>

        {displayed.length === 0 ? (
          <div className="glc-empty">
            No cartridges match{query ? ` "${query}"` : " these filters"}. Try a different search or clear filters.
          </div>
        ) : (
          displayed.map((game) => (
            <GameRow key={game.id} game={game} expanded={expandedId === game.id} onToggle={toggleExpand} />
          ))
        )}

        {displayed.length > 0 && hasMore && (
          <div ref={sentinelRef} className="glc-sentinel">
            {loading && (
              <>
                <Loader2 size={14} className="glc-spin" /> Loading more cartridges…
              </>
            )}
          </div>
        )}

        {displayed.length > 0 && !hasMore && <div className="glc-end">You've reached the end of the shelf.</div>}
      </div>
    </div>
  );
}
