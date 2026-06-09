import { useEffect, useState } from "react";
import { FaArrowRight, FaGamepad } from "react-icons/fa6";
import styles from "./home-page.module.css";
import { NavLink } from 'react-router';
import { ROUTES } from '../../app/routes';

export const HomePage = () => {
  return (
    <main className={styles.homePage}>
      <section className={styles.introPanel}>
        <div className={styles.introCopy}>
          <p className={styles.eyebrow}>2reckiy playground</p>
        </div>
      </section>

      <section className={styles.sectionBlock}>
        <div className={styles.dashboardGrid}>
          <article className={styles.dashboardCard}>
            <div className={styles.dashboardIcon}>
              <FaGamepad />
            </div>

            <div className={styles.dashboardCardBody}>
              <div>
                <p className={styles.sectionEyebrow}>Games</p>
                <h3>Catalogue</h3>
              </div>
              <p>Browse the full game archive, open playable builds, switch versions, and vote for favorites.</p>

              <NavLink
                className={styles.actionButton}
                to={ROUTES.GAMES}
              >
                Open catalogue
                <FaArrowRight />
              </NavLink>
            </div>
          </article>
        </div>
      </section>
    </main>
  );
};
