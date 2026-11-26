import { useNavigate } from "react-router";
import { getGameRoute } from "../../app/routes";
import GamesCatalogue from "./components/games-catalogue";
import { getTotalVotes, useGamesCatalogue } from "../../hooks/use-games-catalogue";
import styles from "./games-catalogue-page.module.css";

export const GamesCataloguePage = () => {
  const navigate = useNavigate();
  const {
    activeFilter,
    catalogueLastSeen,
    filteredGames,
    searchValue,
    setActiveFilter,
    setSearchValue,
    votes,
  } = useGamesCatalogue();

  const catalogueGames = filteredGames.map((game) => ({
    ...game,
    likes: getTotalVotes(votes, game.id),
  }));

  return (
    <main className={styles.fullScreenCatalogue}>
      <GamesCatalogue
        games={catalogueGames}
        searchValue={searchValue}
        setSearchValue={setSearchValue}
        activeFilter={activeFilter}
        setActiveFilter={setActiveFilter}
        catalogueLastSeen={catalogueLastSeen}
        onPlay={(gameId) => navigate(getGameRoute(gameId))}
      />
    </main>
  );
};
