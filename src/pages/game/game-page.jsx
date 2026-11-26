import { useState } from "react";
import classNames from "classnames";
import { NavLink, useNavigate, useParams } from "react-router";
import { ArrowLeft, Maximize2, Minimize2 } from "lucide-react";
import cartridgeUrl from '../../assets/images/cartridge.png';
import { getGameRoute, ROUTES } from "../../app/routes";
import { useGamesCatalogue } from "../../hooks/use-games-catalogue";
import { AudioProvider } from "../../providers/audio-provider";
import { GameVoting } from "../../components/game-voting/game-voting";
import { GameFrame } from "./components/game-frame/game-frame";
import styles from "./game-page.module.css";

const LostCartridge = () => (
  <main className={styles.notFoundPage}>
    <section className={styles.lostCard} aria-labelledby="lost-cartridge-title">
      <p className={styles.errorCode}>404</p>
      <img 
        src={cartridgeUrl} 
        className={styles.cartridgeIcon}
        alt="Cartridge Icon" 
        width={100} 
        height={100} 
      />
      <h1 id="lost-cartridge-title" className={styles.glitchTitle} data-text="Lost Cartridge">
        Lost Cartridge
      </h1>
      <p className={styles.lostMessage}>This game got lost in the static. It must be on another shelf.</p>
      <NavLink className={styles.backLink} to={ROUTES.GAMES}>
        Back to catalogue
      </NavLink>
    </section>
  </main>
);

export const GamePage = () => {
  const { gameId, gameVersion } = useParams();
  const navigate = useNavigate();
  const [isFocused, setIsFocused] = useState(true);
  const { gamesList, votes, userVotes, handleVote } = useGamesCatalogue();
  const game = gamesList.find((entry) => entry.id === gameId);
  const isValidVersion = game && (!gameVersion || game.versions.includes(gameVersion));

  if (!game || !isValidVersion) return <LostCartridge />;

  const selectedVersion = gameVersion ?? "";
  const voteKey = `${game.id}-v${selectedVersion}`;
  const votesCount = votes[voteKey] ?? 0;
  const isVoted = Boolean(userVotes[voteKey]);
  const lastSlash = game.path?.lastIndexOf("/") ?? -1;
  const gameDirectory = lastSlash >= 0 ? game.path.slice(0, lastSlash) : "";
  const gamePath = selectedVersion
    ? `${gameDirectory}/${selectedVersion}.html`
    : game.path;
  const NativeGame = game.render;

  return (
    <div className={classNames(styles.gamePage, { [styles.gamePageFocused]: isFocused })}>
      <header className={classNames(styles.gameHeader, { [styles.gameHeaderCompact]: isFocused })}>
        <div className={styles.gameHeaderMain}>
          <div className={styles.gameHeaderLead}>
            <button
              type="button"
              className={styles.backButton}
              onClick={() => navigate(ROUTES.GAMES)}
              aria-label="Back to catalogue"
            >
              <ArrowLeft size={18} />
            </button>

            <div className={styles.gameHeading}>
              <p className={styles.sectionEyebrow}>Now playing</p>
              <h2>{game.title}</h2>
            </div>
          </div>

          <div className={styles.gameTools}>
            <button type="button" className={styles.ghostButton} onClick={() => setIsFocused((current) => !current)}>
              {isFocused ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
              {isFocused ? "Details" : "Full screen"}
            </button>

            <div className={classNames(styles.gameSelectWrap, { [styles.gameSelectWrapSingle]: !game.versions?.length })}>
              {game.versions?.length ? (
                <select
                  className={styles.gameSelect}
                  aria-label="Select build"
                  value={selectedVersion}
                  onChange={(event) => navigate(getGameRoute(game.id, event.target.value))}
                >
                  <option value="">Origin</option>
                  {game.versions.map((version) => (
                    <option key={`${game.id}-${version}`} value={version}>
                      {version}
                    </option>
                  ))}
                </select>
              ) : (
                <span className={styles.gameBadge}>Origin</span>
              )}
            </div>

            <GameVoting
              gameId={game.id}
              version={selectedVersion}
              votesCount={votesCount}
              voted={isVoted}
              onVote={handleVote}
              compact={isFocused}
            />
          </div>
        </div>
      </header>

      <main className={styles.gameMain}>
        {!isFocused && (
          <section className={styles.gameInfoPanel}>
            <div className={styles.gameInfoBlock}>
              <p className={styles.sectionEyebrow}>Project</p>
              <h3>{game.title}</h3>
            </div>

            <div className={styles.gameInfoBlock}>
              <p>{game.summary}</p>
            </div>

            <div className={styles.gameInfoGrid}>
              <div>
                <span className={styles.infoLabel}>Type</span>
                <strong>{game.isFramed ? "HTML archive" : "Native React"}</strong>
              </div>
              <div>
                <span className={styles.infoLabel}>Builds</span>
                <strong>{game.versions.length + 1}</strong>
              </div>
            </div>
          </section>
        )}

        <section className={styles.gameContent}>
          <AudioProvider>
            {game.isFramed ? <GameFrame gamePath={gamePath} /> : NativeGame && <NativeGame />}
          </AudioProvider>
        </section>
      </main>
    </div>
  );
};
