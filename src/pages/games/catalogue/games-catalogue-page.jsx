import classNames from "classnames";
import { FaPlay, FaPuzzlePiece } from "react-icons/fa6";
import { GamePage } from "../../../components/game-page/game-page";
import { CATALOGUE_NEW_GAME_THRESHOLD } from '../../../constants/catalogue';
import { getTotalVotes, useGamesCatalogue } from './use-games-catalogue';
import styles from "./games-catalogue-page.module.css";

export const GamesCataloguePage = () => {
  const {
    activeFilter,
    buildsCount,
    catalogueLastSeen,
    featuredGames,
    filteredGames,
    gamePath,
    gamesList,
    handleSelectGame,
    handleVote,
    isVoted,
    searchValue,
    selectedGame,
    selectedVersion,
    setActiveFilter,
    setSearchValue,
    setSelectedGameId,
    setSelectedVersion,
    votes,
    votesCount,
  } = useGamesCatalogue();

  return (
    <div className={styles.appShell}>
      {!selectedGame ? (
        <main className={styles.cataloguePage}>
          <section className={styles.introPanel}>
            <div className={styles.introCopy}>
              <p className={styles.eyebrow}>2reckiy playground</p>
              <h1 className={styles.introTitle}>A small archive of browser game experiments.</h1>
              <p className={styles.introText}>
                Most projects here were built in plain HTML, CSS, and JavaScript, then wrapped into this React shell so
                the whole collection can live in one place.
              </p>
            </div>

            <div className={styles.introStats}>
              <div className={styles.introStat}>
                <span className={styles.introStatValue}>{gamesList.length}</span>
                <span className={styles.introStatLabel}>games</span>
              </div>
              <div className={styles.introStat}>
                <span className={styles.introStatValue}>
                  {buildsCount}
                </span>
                <span className={styles.introStatLabel}>builds</span>
              </div>
              <div className={styles.introStat}>
                <span className={styles.introStatValue}>HTML</span>
                <span className={styles.introStatLabel}>core medium</span>
              </div>
            </div>
          </section>

          <section className={styles.sectionBlock}>
            <div className={styles.sectionHeading}>
              <div>
                <p className={styles.sectionEyebrow}>Featured</p>
                <h2>Start with a few favorites</h2>
              </div>
            </div>

            <div className={styles.featuredGrid}>
              {featuredGames.map((game) => (
                <article key={game.id} className={styles.gameCard}>
                  <div
                    className={styles.gameCardVisual}
                    style={{
                      backgroundImage: game.backgroundImage,
                      backgroundColor: game.backgroundColor,
                    }}
                  >
                    {!game.backgroundImage && <span className={styles.gameCardVisualLabel}>{game.title}</span>}
                  </div>

                  <div className={styles.gameCardBody}>
                    <div className={styles.gameMetaRow}>
                      {catalogueLastSeen - game.updatedAt <= CATALOGUE_NEW_GAME_THRESHOLD && (
                        <span className={classNames(styles.metaPill, styles.metaPillNew)}>New</span>
                      )}
                      <span className={classNames(styles.metaPill, styles.metaPillType)}>{game.typeLabel}</span>
                      <span className={classNames(styles.metaPill, styles.metaPillBuilds)}>
                        {game.versions.length + 1} builds
                      </span>
                    </div>
                    <h3>{game.title}</h3>
                    <p>{game.summary}</p>
                    <p className={styles.gameVotesCount}>{game.totalVotes} votes</p>
                    <button type="button" className={styles.actionButton} onClick={() => handleSelectGame(game.id)}>
                      <FaPlay />
                      Open game
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className={styles.sectionBlock}>
            <div className={classNames(styles.sectionHeading, styles.sectionHeadingSplit)}>
              <div>
                <p className={styles.sectionEyebrow}>Catalogue</p>
                <h2>Browse the full library</h2>
              </div>

              <div className={styles.catalogueControls}>
                <label className={styles.searchField}>
                  <input
                    type="text"
                    value={searchValue}
                    onChange={(event) => setSearchValue(event.target.value)}
                    placeholder="Find a game"
                  />
                </label>

                <div className={styles.filterGroup} role="tablist" aria-label="Game filters">
                  {[
                    ["all", "All"],
                    ["new", "New"],
                    ["html", "HTML"],
                    ["native", "Native"],
                  ].map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      className={classNames(styles.filterButton, {
                        [styles.filterButtonActive]: activeFilter === value,
                      })}
                      onClick={() => setActiveFilter(value)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className={styles.catalogueGrid}>
              {filteredGames.map((game) => {
                const totalVotes = getTotalVotes(votes, game.id);

                return (
                  <article key={game.id} className={styles.gameCard}>
                    <div
                      className={classNames(styles.gameCardVisual, styles.gameCardVisualCompact)}
                      style={{
                        backgroundImage: game.backgroundImage,
                        backgroundColor: game.backgroundColor,
                      }}
                    >
                      {!game.backgroundImage && <span className={styles.gameCardVisualLabel}>{game.title}</span>}
                    </div>

                    <div className={styles.gameCardBody}>
                      <div>
                        <div className={styles.gameMetaRow}>
                          {catalogueLastSeen - game.updatedAt <= CATALOGUE_NEW_GAME_THRESHOLD && (
                            <span className={classNames(styles.metaPill, styles.metaPillNew)}>New</span>
                          )}
                          <span className={classNames(styles.metaPill, styles.metaPillType)}>{game.typeLabel}</span>
                          <span className={classNames(styles.metaPill, styles.metaPillBuilds)}>
                            {game.versions.length + 1} builds
                          </span>
                        </div>
                        <h3>{game.title}</h3>
                      </div>

                      <p className={styles.catalogueSummary}>{game.summary}</p>
                      <p className={styles.gameVotesCount}>{totalVotes} votes</p>

                      <div className={styles.catalogueFooter}>
                        <button
                          type="button"
                          className={classNames(styles.actionButton, styles.actionButtonCompact)}
                          onClick={() => handleSelectGame(game.id)}
                        >
                          <FaPuzzlePiece />
                          Play
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </main>
      ) : (
        <GamePage
          game={selectedGame}
          gamePath={gamePath}
          selectedVersion={selectedVersion}
          setSelectedVersion={setSelectedVersion}
          votesCount={votesCount}
          isVoted={isVoted}
          onVote={handleVote}
          onBack={() => setSelectedGameId(null)}
        />
      )}
    </div>
  );
};
