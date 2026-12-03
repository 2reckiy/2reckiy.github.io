import { Gamepad2, UserRound } from "lucide-react";
import { NavLink } from "react-router";
import { ROUTES } from "../../routes";
import SpotifyWidget from "../../../components/spotify/spotify-widget/spotify-widget";
import { ErrorBoundary } from "../../../components/error-boundary/error-boundary";
import errorBoundaryStyles from "../../../components/error-boundary/error-boundary.module.css";
import styles from "./header.module.css";

export const Header = ({ catalogueVersion }) => (
  <header className={styles.header}>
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
      <ErrorBoundary fallback={<span className={errorBoundaryStyles.fallback}>Spotify unavailable</span>}>
        <SpotifyWidget compact showListeningLabel />
      </ErrorBoundary>
      <div className={styles.accountPlaceholder} role="img" aria-label="Account placeholder">
        <UserRound size={17} aria-hidden="true" />
      </div>
    </div>
  </header>
);
