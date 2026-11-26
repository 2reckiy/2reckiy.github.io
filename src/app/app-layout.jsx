import { Outlet } from "react-router";
import { SiteHeader } from "../components/site-header/site-header";
import styles from "./app-layout.module.css";

export const AppLayout = () => (
  <>
    <SiteHeader />
    <div className={styles.routeContent}>
      <Outlet />
    </div>
  </>
);
