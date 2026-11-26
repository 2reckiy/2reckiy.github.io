import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  Clock,
  Heart,
  Loader2,
  Play,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { CATALOGUE_NEW_GAME_THRESHOLD } from "../../../constants/catalogue";
import styles from "./games-catalogue.module.css";

const PAGE_SIZE = 20;
const FILTERS = [
  ["all", "All"],
  ["new", "New"],
  ["html", "HTML"],
  ["native", "Native"],
];

function formatDate(timestamp) {
  if (!timestamp) return "—";
  return new Date(timestamp).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatCompact(value) {
  if (value >= 1000) return `${(value / 1000).toFixed(1).replace(/\.0$/, "")}K`;
  return String(value);
}

function initialsOf(title) {
  return title
    .split(/\s+/)
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function GameCover({ title, id, large = false }) {
  return (
    <span
      className={`${styles.gcCover}${large ? ` ${styles.lg}` : ""}`}
      style={{ background: "linear-gradient(135deg, var(--accent), var(--accent-strong))" }}
      aria-hidden="true"
    >
      {initialsOf(title)}
    </span>
  );
}

function GameDetailPanel({ game, onPlay }) {
  const isNew = game.updatedAt && Date.now() - game.updatedAt <= CATALOGUE_NEW_GAME_THRESHOLD;

  return (
    <div className={styles.gcDetail} role="row">
      <div className={styles.gcDetailInner}>
        <div className={styles.gcDetailLeft}>
          <GameCover title={game.title} id={game.id} large />
          <dl className={styles.gcMetaList}>
            <div>
              <dt>Type</dt>
              <dd>{game.typeLabel}</dd>
            </div>
            <div>
              <dt>Builds</dt>
              <dd className={styles.gcMono}>{game.versions.length + 1}</dd>
            </div>
            <div>
              <dt>Votes</dt>
              <dd className={styles.gcMono}>{game.likes.toLocaleString("en-US")}</dd>
            </div>
            <div>
              <dt>Updated</dt>
              <dd>{formatDate(game.updatedAt)}</dd>
            </div>
          </dl>
          <div className={styles.gcActions}>
            <button className={styles.gcPlay} type="button" onClick={() => onPlay(game.id)}>
              <Play size={13} /> Play
            </button>
          </div>
        </div>

        <div className={styles.gcDetailRight}>
          <p className={styles.gcDesc}>{game.summary}</p>
          <div className={styles.gcStatsGrid}>
            <div className={styles.gcStat}>
              <div className={styles.gcStatLabel}>Votes</div>
              <div className={styles.gcStatValue}>{game.likes.toLocaleString("en-US")}</div>
            </div>
            <div className={styles.gcStat}>
              <div className={styles.gcStatLabel}>Builds</div>
              <div className={styles.gcStatValue}>{game.versions.length + 1}</div>
            </div>
            <div className={styles.gcStat}>
              <div className={styles.gcStatLabel}>Updated</div>
              <div className={styles.gcStatValue}>{formatDate(game.updatedAt)}</div>
            </div>
            <div className={styles.gcStat}>
              <div className={styles.gcStatLabel}>Status</div>
              <div className={styles.gcStatValue}>{isNew ? "New" : "Archive"}</div>
            </div>
          </div>
          <div className={styles.gcTagsFull}>
            <em className={styles.gcTagpill}>{game.typeLabel}</em>
            {isNew && <em className={`${styles.gcTagpill} ${styles.gcNewPill}`}>New</em>}
          </div>
        </div>
      </div>
    </div>
  );
}

function GameRow({ game, expanded, isNew, onToggle, onPlay }) {
  const tags = [game.typeLabel];

  return (
    <div className={styles.gcRowGroup}>
      <button
        type="button"
        className={`${styles.gcRow}${expanded ? ` ${styles.isExpanded}` : ""}`}
        role="row"
        aria-expanded={expanded}
        onClick={() => onToggle(game.id)}
      >
        <span role="cell">
          <GameCover title={game.title} id={game.id} />
        </span>
        <span className={styles.gcTitleCell} role="cell">
          <span className={styles.gcGameTitle}>
            {game.title}
            {isNew && <span className={styles.gcNewPill}>New</span>}
          </span>
          <span className={styles.gcDev}>{game.typeLabel} game</span>
          <span className={styles.gcRowMetaMobile}>
            <Heart size={12} fill="currentColor" /> {formatCompact(game.likes)}
            <Clock size={12} /> {formatDate(game.updatedAt)}
          </span>
        </span>
        <span className={styles.gcLikes} role="cell">
          <Heart size={14} fill="currentColor" /> {formatCompact(game.likes)}
        </span>
        <span className={styles.gcTagcell} role="cell">
          {tags.map((tag) => <em key={tag} className={styles.gcTagpill}>{tag}</em>)}
          {isNew && <em className={`${styles.gcTagpill} ${styles.gcNewPill}`}>New</em>}
        </span>
        <span className={styles.gcUpdated} role="cell">
          <Clock size={12} /> {formatDate(game.updatedAt)}
        </span>
        <span role="cell">
          <ChevronDown
            size={16}
            className={`${styles.gcChevron}${expanded ? ` ${styles.isOpen}` : ""}`}
          />
        </span>
      </button>
      {expanded && <GameDetailPanel game={game} onPlay={onPlay} />}
    </div>
  );
}

export default function GamesCatalogue({
  games,
  searchValue,
  setSearchValue,
  activeFilter,
  setActiveFilter,
  catalogueLastSeen,
  onPlay,
}) {
  const [sortBy, setSortBy] = useState("updated_desc");
  const [expandedId, setExpandedId] = useState(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [loading, setLoading] = useState(false);
  const loadingRef = useRef(false);
  const sentinelRef = useRef(null);
  const rowsRef = useRef(null);

  const sortedGames = useMemo(() => {
    const sorted = [...games];
    if (sortBy === "votes_desc") sorted.sort((a, b) => b.likes - a.likes);
    else if (sortBy === "title_asc") sorted.sort((a, b) => a.title.localeCompare(b.title));
    else sorted.sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
    return sorted;
  }, [games, sortBy]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [searchValue, activeFilter, sortBy]);

  useEffect(() => {
    if (expandedId && !sortedGames.some((game) => game.id === expandedId)) setExpandedId(null);
  }, [sortedGames, expandedId]);

  const displayedGames = sortedGames.slice(0, visibleCount);
  const hasMore = visibleCount < sortedGames.length;

  const loadMore = useCallback(() => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setLoading(true);
    setTimeout(() => {
      setVisibleCount((count) => count + PAGE_SIZE);
      setLoading(false);
      loadingRef.current = false;
    }, 300);
  }, []);

  useEffect(() => {
    if (!hasMore || !sentinelRef.current || !rowsRef.current) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) loadMore();
      },
      { root: rowsRef.current, rootMargin: "200px" },
    );
    observer.observe(sentinelRef.current);
    return () => observer.disconnect();
  }, [hasMore, loadMore, displayedGames.length]);

  return (
    <div className={styles.gcRoot}>
      <header className={styles.gcHeader}>
        <div className={styles.gcTitleRow}>
          <div>
            <h2>Game library</h2>
            <span className={styles.gcCount}>{sortedGames.length} games</span>
          </div>
        </div>

        <div className={styles.gcControls}>
          <div className={styles.gcSearch}>
            <Search size={15} aria-hidden="true" />
            <input
              type="text"
              value={searchValue}
              onChange={(event) => setSearchValue(event.target.value)}
              placeholder="Search games…"
              aria-label="Search games"
            />
            {searchValue && (
              <button
                type="button"
                className={styles.gcSearchClear}
                aria-label="Clear search"
                onClick={() => setSearchValue("")}
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className={styles.gcSort}>
            <SlidersHorizontal size={13} aria-hidden="true" />
            <select value={sortBy} onChange={(event) => setSortBy(event.target.value)} aria-label="Sort games">
              <option value="updated_desc">Recently updated</option>
              <option value="votes_desc">Most votes</option>
              <option value="title_asc">Title A–Z</option>
            </select>
          </div>
        </div>
      </header>

      <div className={styles.gcTagbar} role="group" aria-label="Filter games">
        {FILTERS.map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={`${styles.gcChip}${activeFilter === value ? ` ${styles.isActive}` : ""}`}
            aria-pressed={activeFilter === value}
            onClick={() => setActiveFilter(value)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className={styles.gcTable} role="table" aria-label="Games list">
        <div className={styles.gcRowHead} role="row">
          <span role="columnheader" aria-hidden="true" />
          <span role="columnheader">Title</span>
          <span role="columnheader">Votes</span>
          <span role="columnheader">Type</span>
          <span role="columnheader">Updated</span>
          <span role="columnheader" aria-hidden="true" />
        </div>

        <div ref={rowsRef} className={styles.gcRows}>
          {displayedGames.length === 0 ? (
            <div className={styles.gcEmpty}>
              No games match{searchValue ? ` “${searchValue}”` : " this filter"}. Try another search or filter.
            </div>
          ) : (
            displayedGames.map((game) => (
              <GameRow
                key={game.id}
                game={game}
                isNew={Boolean(game.updatedAt && catalogueLastSeen - game.updatedAt <= CATALOGUE_NEW_GAME_THRESHOLD)}
                expanded={expandedId === game.id}
                onToggle={(id) => setExpandedId((current) => current === id ? null : id)}
                onPlay={onPlay}
              />
            ))
          )}

          {displayedGames.length > 0 && hasMore && (
            <div ref={sentinelRef} className={styles.gcSentinel}>
              {loading && <><Loader2 size={14} className={styles.gcSpin} /> Loading more games…</>}
            </div>
          )}
          {displayedGames.length > 0 && !hasMore && (
            <div className={styles.gcEnd}>You’ve reached the end of the catalogue.</div>
          )}
        </div>
      </div>
    </div>
  );
}
