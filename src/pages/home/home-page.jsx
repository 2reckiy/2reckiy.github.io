import { useMemo } from "react";
import { ArrowRight, Clock3, Gamepad2, Play, Rocket, Trophy } from "lucide-react";
import { NavLink } from "react-router";
import { getGameRoute, ROUTES } from "../../app/routes";
import { CATALOGUE_NEW_GAME_THRESHOLD } from "../../constants/catalogue";
import { useGamesCatalogue } from "../../hooks/use-games-catalogue";
import styles from "./home-page.module.css";
import SpotifyWidget from '../../components/spotify/spotify-widget/spotify-widget';

const formatDate = (timestamp) => {
  if (!timestamp) return "Recently added";
  return new Date(timestamp).toLocaleDateString(undefined, { month: "short", day: "numeric" });
};

export const HomePage = () => {
  const { catalogueLastSeen, gamesList, votes } = useGamesCatalogue();

  const newGames = useMemo(
    () => gamesList
      .filter((game) => catalogueLastSeen - game.updatedAt <= CATALOGUE_NEW_GAME_THRESHOLD)
      .sort((gameA, gameB) => (gameB.updatedAt ?? 0) - (gameA.updatedAt ?? 0)),
    [catalogueLastSeen, gamesList],
  );

  const topBuilds = useMemo(() => gamesList
    .flatMap((game) => {
      const builds = [
        { version: "", label: "Origin" },
        ...game.versions.map((version) => ({ version, label: version })),
      ];

      return builds.map((build) => ({
        game,
        ...build,
        votes: votes[`${game.id}-v${build.version}`] ?? 0,
      }));
    })
    .filter((build) => build.votes > 0)
    .sort((buildA, buildB) =>
      buildB.votes - buildA.votes ||
      buildA.game.title.localeCompare(buildB.game.title) ||
      buildA.label.localeCompare(buildB.label),
    )
    .slice(0, 10), [gamesList, votes]);

  return (
    <main className={styles.homePage}>
      <section className={styles.hero}>
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow}>2reckiy made</p>
          <h1>Small games, many builds.</h1>
          <p className={styles.heroDescription}>
            A growing collection of browser experiments and playable versions.
          </p>
        </div>

        <aside className={styles.catalogueBanner}>
          <div className={styles.bannerIcon}><Gamepad2 size={21} /></div>
          <div className={styles.bannerCopy}>
            <span>Find your next game</span>
            <p>Browse the full collection, explore builds, and vote for favorites.</p>
          </div>
          <NavLink className={styles.bannerButton} to={ROUTES.GAMES}>
            Explore catalogue <ArrowRight size={16} />
          </NavLink>
        </aside>
      </section>

      {newGames.length > 0 && (
        <section className={styles.section} aria-labelledby="new-games-title">
          <div className={styles.sectionHeading}>
            <div className={styles.headingTitle}>
              <Rocket size={17} aria-hidden="true" />
              <h2 id="new-games-title">Fresh from the workshop</h2>
            </div>
            <span className={styles.sectionNote}>{newGames.length} new</span>
          </div>

          <div className={styles.newGamesRail}>
            {newGames.map((game) => (
              <NavLink
                className={styles.newGameCard}
                key={game.id}
                to={getGameRoute(game.id)}
              >
                <span className={styles.newGameType}>{game.typeLabel}</span>
                <strong>{game.title}</strong>
                <span className={styles.newGameDate}><Clock3 size={12} /> {formatDate(game.updatedAt)}</span>
              </NavLink>
            ))}
          </div>
        </section>
      )}

      <section className={styles.section} aria-labelledby="top-builds-title">
        <div className={styles.sectionHeading}>
          <div className={styles.headingTitle}>
            <Trophy size={17} aria-hidden="true" />
            <h2 id="top-builds-title">Most loved builds</h2>
          </div>
          <span className={styles.sectionNote}>Top 10 by votes</span>
        </div>

        {topBuilds.length > 0 ? (
          <div className={styles.ranking}>
            <div className={styles.rankingHeader}>
              <span>#</span><span>Game</span><span>Build</span><span>Votes</span><span />
            </div>
            {topBuilds.map((build, index) => (
              <div className={styles.rankingRow} key={`${build.game.id}-v${build.version}`}>
                <span className={styles.rankNumber}>{String(index + 1).padStart(2, "0")}</span>
                <span className={styles.rankedGame}>
                  <strong>{build.game.title}</strong>
                  <small>{build.game.typeLabel}</small>
                </span>
                <span className={styles.buildName}>{build.label}</span>
                <span className={styles.voteCount}>{build.votes.toLocaleString()}</span>
                <NavLink
                  className={styles.playButton}
                  aria-label={`Play ${build.game.title}, ${build.label}`}
                  to={getGameRoute(build.game.id, build.version)}
                >
                  <Play size={14} fill="currentColor" /> <span>Play</span>
                </NavLink>
              </div>
            ))}
          </div>
        ) : (
          <p className={styles.emptyRanking}>No votes yet. Play a game and help choose the favorites.</p>
        )}
      </section>
    </main>
  );
};
