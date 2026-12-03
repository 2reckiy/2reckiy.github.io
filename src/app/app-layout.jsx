import { Outlet } from "react-router";
import { Header } from "./components/header/header";
import styles from "./app-layout.module.css";
import { catalogueVersion } from '../data/playground-catalogue';
import SpotifyPopup from '../components/spotify/spotify-popup/spotify-popup';
import { ErrorBoundary } from "../components/error-boundary/error-boundary";

export const AppLayout = () => (
  <>
    <Header catalogueVersion={catalogueVersion} />
    <div className={styles.routeContent}>
      <Outlet />
    </div>

    <ErrorBoundary>
      <SpotifyPopup />
    </ErrorBoundary>
  </>
);
