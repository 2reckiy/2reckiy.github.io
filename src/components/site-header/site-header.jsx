import { Gamepad2, UserRound } from "lucide-react";
import { NavLink } from "react-router";
import { ROUTES } from "../../app/routes";
import styles from "./site-header.module.css";
import SpotifyWidget from '../spotify/spotify-widget/spotify-widget';

export const SiteHeader = ({ catalogueVersion }) => (
  <header className={styles.siteHeader}>
    <NavLink className={styles.brand} to={ROUTES.HOME} end aria-label="2reckiy playground home">
      <span className={styles.brandMark}><Gamepad2 size={17} aria-hidden="true" /></span>
      <span>2reckiy <strong>plgrnd</strong> {catalogueVersion}</span>
    </NavLink>

    <nav className={styles.navigation} aria-label="Main navigation">
      <NavLink
        className={({ isActive }) => `${styles.navLink}${isActive ? ` ${styles.active}` : ""}`}
        to={ROUTES.HOME}
        end
      >
        Home
      </NavLink>
      <NavLink
        className={({ isActive }) => `${styles.navLink}${isActive ? ` ${styles.active}` : ""}`}
        to={ROUTES.GAMES}
      >
        Catalogue
      </NavLink>
    </nav>

    <div className={styles.headerActions}>
      <SpotifyWidget compact />
      <div className={styles.accountPlaceholder} role="img" aria-label="Account placeholder">
        <UserRound size={17} aria-hidden="true" />
      </div>
    </div>
  </header>
);
