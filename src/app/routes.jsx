import { HomePage } from "../pages/home/home-page";
import { GamesCataloguePage } from "../pages/games-catalogue/games-catalogue-page";

export const ROUTES = {
  HOME: "/",
  GAMES: "/games",
};

export const routes = [
  {
    path: ROUTES.HOME,
    element: <HomePage />,
  },
  {
    path: ROUTES.GAMES,
    element: <GamesCataloguePage />,
  },
];
