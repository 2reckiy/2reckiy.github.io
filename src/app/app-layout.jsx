import { Outlet } from "react-router";
import { SiteHeader } from "../components/site-header/site-header";
import styles from "./app-layout.module.css";
import { catalogueVersion } from '../data/playground-catalogue';
import SpotifyPopup from '../components/spotify/spotify-popup/spotify-popup';

export const AppLayout = () => (
  <>
    <SiteHeader catalogueVersion={catalogueVersion}  />
    <div className={styles.routeContent}>
      <Outlet />
    </div>

    <SpotifyPopup />
  </>
);
