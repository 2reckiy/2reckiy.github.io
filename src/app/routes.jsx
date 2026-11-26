import { HomePage } from "../pages/home/home-page";
import { GamesCataloguePage } from "../pages/games-catalogue/games-catalogue-page";
import { GamePage as GamePageRoute } from "../pages/game/game-page";
import { AppLayout } from "./app-layout";

export const ROUTES = {
  HOME: "/",
  GAMES: "/games",
  GAME: "/game",
};

export const getGameRoute = (gameId, gameVersion = "") =>
  `${ROUTES.GAME}/${encodeURIComponent(gameId)}${gameVersion ? `/${encodeURIComponent(gameVersion)}` : ""}`;

export const routes = [{
  path: ROUTES.HOME,
  element: <AppLayout />,
  children: [
    { index: true, element: <HomePage /> },
    { path: "games", element: <GamesCataloguePage /> },
    { path: "game/:gameId/:gameVersion?", element: <GamePageRoute /> },
  ],
}];
