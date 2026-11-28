import { startTransition, useDeferredValue, useEffect, useMemo, useState } from "react";
import catalogue from '../data/playground-catalogue';
import snakeImage from "../assets/images/snake-logo.jpg";
import catcherImage from "../assets/images/catcher-logo.png";
import gcgImage from "../assets/images/gcg-logo.png";
import { GameCatcher } from "../components/game-catcher/game-catcher";
import { GameSnake } from "../components/game-snake/game-snake";
import { GameColorsOnGrid } from '../games/game-colors-on-grid/game-colors-on-grid';
import { useFirebaseSync } from "../firebase/use-firebase-sync";
import { useGamesStore } from "../store/games-store";
import { CATALOGUE_NEW_GAME_THRESHOLD } from "../constants/catalogue";
import { GameSoundRivals } from '../games/game-sound-rivals/game-sound-rivals';

const NATIVE_GAMES = {
  snake: {
    id: "snake",
    title: "Snake",
    summary: "A small built-in arcade game made directly in React.",
    backgroundImage: `url(${snakeImage})`,
    isFramed: false,
    versions: [],
    typeLabel: "Native",
    createdAt: new Date(2026, 4, 15).getTime(),
    updatedAt: new Date(2026, 4, 15).getTime(),
    render: GameSnake,
  },
  catcher: {
    id: "catcher",
    title: "Catcher",
    summary: "A bright reflex game sitting alongside the HTML archive.",
    backgroundImage: `url(${catcherImage})`,
    isFramed: false,
    versions: [],
    typeLabel: "Native",
    createdAt: new Date(2026, 4, 15).getTime(),
    updatedAt: new Date(2026, 4, 15).getTime(),
    render: GameCatcher,
  },
  colorsOnGrid: {
    id: "colorsOnGrid",
    title: "Colors on Grid",
    summary: "A bright reflex game sitting alongside the HTML archive.",
    backgroundImage: `url(${gcgImage})`,
    isFramed: false,
    versions: [],
    typeLabel: "Native",
    createdAt: new Date(2026, 10, 26).getTime(),
    updatedAt: new Date(2026, 10, 26).getTime(),
    render: GameColorsOnGrid,
  },
  soundRivals: {
    id: "soundRivals",
    title: "Sound Rivals",
    summary: "A bright reflex game sitting alongside the HTML archive.",
    backgroundImage: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAAEElEQVR4nGLaXrATEAAA//8DygHjffUiUAAAAABJRU5ErkJggg==",
    isFramed: false,
    versions: [],
    typeLabel: "Native",
    createdAt: new Date(2026, 10, 28).getTime(),
    updatedAt: new Date(2026, 10, 28).getTime(),
    render: GameSoundRivals,
  },
};

const prettifyTitle = (value) =>
  value
    .replace(/-/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (char) => char.toUpperCase());

const buildGamesMap = () => {
  const games = { ...NATIVE_GAMES };

  catalogue?.games.forEach((game) => {
    if (games[game.id]) {
      return;
    }

    games[game.id] = {
      id: game.id,
      title: game.title || prettifyTitle(game.id),
      summary: `${game.versions.length + 1} playable build${game.versions.length ? "s" : ""} from the HTML/CSS/JS archive.`,
      isFramed: true,
      versions: game.versions,
      typeLabel: "HTML",
      createdAt: game.createdAt,
      updatedAt: game.updatedAt,
      path: `${catalogue.path}/${game.id}/${game.path}`,
    };
  });

  return games;
};

export const getTotalVotes = (votes, gameId) =>
  Object.entries(votes).reduce((sum, [voteKey, count]) => {
    return voteKey.startsWith(`${gameId}-v`) ? sum + count : sum;
  }, 0);

export const useGamesCatalogue = () => {
  const { votes, userVotes, toggleVote, setCatalogue } = useGamesStore();
  const [selectedGameId, setSelectedGameId] = useState(null);
  const [selectedVersion, setSelectedVersion] = useState("");
  const [searchValue, setSearchValue] = useState("");
  const [activeFilter, setActiveFilter] = useState("all");
  const deferredSearchValue = useDeferredValue(searchValue);

  const games = useMemo(buildGamesMap, []);
  const gamesList = useMemo(() => Object.values(games), [games]);
  const catalogueLastSeen = Date.now();
  const selectedGame = selectedGameId ? games[selectedGameId] : null;
  const isVoted = selectedGame && !!userVotes[`${selectedGame.id}-v${selectedVersion}`];
  const votesCount = (selectedGame && votes[`${selectedGame.id}-v${selectedVersion}`]) || 0;
  const buildsCount = useMemo(
    () => catalogue.games.reduce((sum, game) => sum + game.versions.length + 1, Object.keys(NATIVE_GAMES).length),
    [],
  );

  useFirebaseSync();

  useEffect(() => {
    setCatalogue(catalogue);
  }, [setCatalogue]);

  useEffect(() => {
    setSelectedVersion("");
  }, [selectedGameId]);

  const filteredGames = useMemo(() => {
    const normalizedQuery = deferredSearchValue.trim().toLowerCase();

    return gamesList
      .filter((game) => {
        if (activeFilter === "native") {
          return !game.isFramed;
        }

        if (activeFilter === "html") {
          return game.isFramed;
        }

        if (activeFilter === "new") {
          return catalogueLastSeen - game.updatedAt <= CATALOGUE_NEW_GAME_THRESHOLD;
        }

        return true;
      })
      .filter((game) => {
        if (!normalizedQuery) {
          return true;
        }

        const searchText = [game.title, game.id, game.summary].join(" ").toLowerCase();
        return searchText.includes(normalizedQuery);
      })
      .sort((gameA, gameB) => gameA.title.localeCompare(gameB.title));
  }, [activeFilter, deferredSearchValue, gamesList, catalogueLastSeen]);

  const featuredGames = useMemo(
    () =>
      gamesList
        .map((game) => ({
          ...game,
          totalVotes: getTotalVotes(votes, game.id),
        }))
        .sort((gameA, gameB) => {
          if (gameB.totalVotes !== gameA.totalVotes) {
            return gameB.totalVotes - gameA.totalVotes;
          }

          return gameA.title.localeCompare(gameB.title);
        })
        .slice(0, 4),
    [gamesList, votes],
  );

  const gamePath = useMemo(() => {
    if (!selectedGame) return undefined;
    if (!selectedVersion || !selectedGame.path) return selectedGame.path;

    const lastSlash = selectedGame.path.lastIndexOf("/");
    const gameDirectory = selectedGame.path.slice(0, lastSlash);
    return `${gameDirectory}/${selectedVersion}.html`;
  }, [selectedGame, selectedVersion]);

  const handleSelectGame = (gameId) => {
    startTransition(() => {
      setSelectedGameId(gameId);
    });
  };

  const handleVote = (gameId, version) => {
    toggleVote(gameId, version);
  };

  return {
    catalogueVersion: catalogue.version,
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
    userVotes,
    votes,
    votesCount,
  };
};
