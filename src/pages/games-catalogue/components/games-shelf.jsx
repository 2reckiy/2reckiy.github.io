import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  Search,
  ChevronDown,
  Heart,
  Clock,
  X,
  SlidersHorizontal,
  Gamepad2,
  Star,
  Play,
  Loader2,
} from 'lucide-react';
import './games-shelf.css';

/* ------------------------------ mock dataset ------------------------------ */

const TAGS = [
  'Platformer',
  'Puzzle',
  'Physics',
  'Arcade',
  'Roguelike',
  'Shooter',
  'Strategy',
  'RPG',
  'Sandbox',
  'Multiplayer',
  'Pixel Art',
  'Retro',
  'Casual',
  'Card Game',
  'Simulation',
];

const ADJECTIVES = [
  'Neon',
  'Pixel',
  'Glitch',
  'Quantum',
  'Velvet',
  'Crimson',
  'Lunar',
  'Static',
  'Feral',
  'Hollow',
  'Iron',
  'Echo',
  'Frost',
  'Solar',
  'Wandering',
  'Crooked',
  'Paper',
  'Phantom',
  'Tidal',
  'Amber',
];

const NOUNS = [
  'Drifters',
  'Orchard',
  'Sanctuary',
  'Marbles',
  'Raiders',
  'Foundry',
  'Atlas',
  'Cascade',
  'Outpost',
  'Garden',
  'Circuit',
  'Tundra',
  'Harbor',
  'Mirage',
  'Vortex',
  'Bastion',
  'Meadow',
  'Express',
  'Reverie',
  'Anomaly',
];

const DEVELOPERS = [
  'Tiny Foundry',
  'Glasswing Games',
  'Loose Thread Studio',
  'Driftwood Interactive',
  'Paper Lantern Co.',
  'Static Field Games',
  'Hollow Coast',
  'North Star Pixels',
];

const PLATFORM_POOL = ['Windows', 'macOS', 'Linux', 'iOS', 'Android'];

const CARTRIDGE_COLORS = [
  { base: '#4fd1ae', dark: '#2f9b7e' },
  { base: '#f5a623', dark: '#c97e0f' },
  { base: '#8b7cf6', dark: '#5d4fc9' },
  { base: '#f2685b', dark: '#c43f33' },
  { base: '#5bb8f5', dark: '#2c8dcc' },
  { base: '#b7e36a', dark: '#86b53b' },
];

const DESCRIPTION_TEMPLATES = [
  (t, a, b) =>
    `${t} drops you into a ${a.toLowerCase()} world where every choice ripples outward — equal parts ${b?.toLowerCase()} tension and quiet curiosity.`,
  (t, a, b) =>
    `Part ${a.toLowerCase()}, part ${b?.toLowerCase()} experiment, ${t} rewards patience over reflexes and curiosity over completion.`,
  (t, a) =>
    `${t} is a small, sharp ${a.toLowerCase()} game built around one idea taken further than it has any right to go.`,
  (t, a, b) =>
    `Built for short sessions and long obsessions, ${t} blends ${a.toLowerCase()} mechanics with a ${b?.toLowerCase()} mood that lingers.`,
  (t, a) =>
    `${t} started as a weekend prototype and grew into a full ${a.toLowerCase()} world — still rough around the edges, deliberately.`,
  (t, a, b) =>
    `If ${a.toLowerCase()} and ${b?.toLowerCase()} had a quiet argument, ${t} would be the result.`,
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
  const idx = hashStr(title + tags.join('')) % DESCRIPTION_TEMPLATES.length;
  return DESCRIPTION_TEMPLATES[idx](title, tags[0], tags[1] || tags[0]);
}

function initialsOf(title) {
  return title
    .split(' ')
    .map((w) => w[0])
    .join('')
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
    const platforms = [
      'Web',
      ...pickN(PLATFORM_POOL, 1 + Math.floor(Math.random() * 3)),
    ];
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
  if (sortBy === 'likes_desc') copy.sort((a, b) => b.likes - a.likes);
  else if (sortBy === 'title_asc')
    copy.sort((a, b) => a.title.localeCompare(b.title));
  else copy.sort((a, b) => b.updatedAt - a.updatedAt);
  return copy;
}

function formatDate(d) {
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatCompact(n) {
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(n);
}

const PAGE_SIZE = 12;

/* ------------------------------- subcomponents ------------------------------- */

function GameCover({ title, colorIndex, size = 'sm' }) {
  const color = CARTRIDGE_COLORS[colorIndex % CARTRIDGE_COLORS.length];
  return (
    <div
      className={`glc-cover${size === 'lg' ? ' lg' : ''}`}
      style={{
        background: `linear-gradient(135deg, ${color.base}, ${color.dark})`,
      }}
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
          <GameCover
            title={game.title}
            colorIndex={game.colorIndex}
            size="lg"
          />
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
              <dd>{game.platforms.join(' · ')}</dd>
            </div>
          </dl>
          <div className="glc-actions">
            <button className="glc-play" type="button">
              <Play size={13} /> Play now
            </button>
            <button
              type="button"
              className={`glc-fav${favorited ? ' is-fav' : ''}`}
              aria-pressed={favorited}
              aria-label={
                favorited ? 'Remove from favorites' : 'Add to favorites'
              }
              onClick={() => setFavorited((v) => !v)}
            >
              <Star size={15} fill={favorited ? 'currentColor' : 'none'} />
            </button>
          </div>
        </div>

        <div className="glc-detail-right">
          <p className="glc-desc">{game.description}</p>

          <div className="glc-stats-grid">
            <div className="glc-stat">
              <div className="glc-stat-label">Likes</div>
              <div className="glc-stat-value">
                {game.likes.toLocaleString('en-US')}
              </div>
            </div>
            <div className="glc-stat">
              <div className="glc-stat-label">Plays</div>
              <div className="glc-stat-value">
                {game.plays.toLocaleString('en-US')}
              </div>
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
              const c =
                CARTRIDGE_COLORS[
                  (game.colorIndex + i + 1) % CARTRIDGE_COLORS.length
                ];
              return (
                <div
                  key={i}
                  className="glc-shot"
                  style={{
                    background: `linear-gradient(160deg, ${c.base}33, ${c.dark}55)`,
                  }}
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
        className={`glc-row${expanded ? ' is-expanded' : ''}`}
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
          {game.tags.length > 3 && (
            <span className="glc-tagmore">+{game.tags.length - 3}</span>
          )}
        </span>

        <span className="glc-updated" role="cell">
          <Clock size={12} /> {formatDate(game.updatedAt)}
        </span>

        <span className="col-chevron" role="cell">
          <ChevronDown
            size={16}
            className={`glc-chevron${expanded ? ' is-open' : ''}`}
          />
        </span>
      </button>

      {expanded && <GameDetailPanel game={game} />}
    </div>
  );
}

/* --------------------------------- main component --------------------------------- */

export default function GameLibraryCatalogue({ games: gamesProp } = {}) {
  const allGames = useMemo(
    () => (gamesProp && gamesProp.length ? gamesProp : generateGames(64)),
    [gamesProp],
  );

  const [query, setQuery] = useState('');
  const [activeTags, setActiveTags] = useState(() => new Set());
  const [sortBy, setSortBy] = useState('updated_desc');
  const [expandedId, setExpandedId] = useState(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [loading, setLoading] = useState(false);

  const loadingRef = useRef(false);
  const sentinelRef = useRef(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allGames.filter((g) => {
      const matchesQuery =
        !q ||
        g.title.toLowerCase().includes(q) ||
        g.tags.some((t) => t.toLowerCase().includes(q));
      const matchesTags =
        activeTags.size === 0 || g.tags.some((t) => activeTags.has(t));
      return matchesQuery && matchesTags;
    });
  }, [allGames, query, activeTags]);

  const sorted = useMemo(() => sortGames(filtered, sortBy), [filtered, sortBy]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [query, activeTags, sortBy]);

  useEffect(() => {
    if (expandedId && !sorted.some((g) => g.id === expandedId))
      setExpandedId(null);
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
      { rootMargin: '200px' },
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
      <header className="glc-header">
        <div className="glc-title-row">
          <Gamepad2 size={20} aria-hidden="true" />
          <div>
            <h2>Game library</h2>
            <span className="glc-count">
              {sorted.length} cartridges on the shelf
            </span>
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
              <button
                type="button"
                className="glc-search-clear"
                aria-label="Clear search"
                onClick={() => setQuery('')}
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="glc-sort">
            <SlidersHorizontal size={13} aria-hidden="true" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort games"
            >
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
            className={`glc-chip${activeTags.has(tag) ? ' is-active' : ''}`}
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
            No cartridges match{query ? ` "${query}"` : ' these filters'}. Try a
            different search or clear filters.
          </div>
        ) : (
          displayed.map((game) => (
            <GameRow
              key={game.id}
              game={game}
              expanded={expandedId === game.id}
              onToggle={toggleExpand}
            />
          ))
        )}

        {displayed.length > 0 && hasMore && (
          <div ref={sentinelRef} className="glc-sentinel">
            {loading && (
              <>
                <Loader2 size={14} className="glc-spin" /> Loading more
                cartridges…
              </>
            )}
          </div>
        )}

        {displayed.length > 0 && !hasMore && (
          <div className="glc-end">You've reached the end of the shelf.</div>
        )}
      </div>
    </div>
  );
}
