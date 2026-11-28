import { Outlet } from "react-router";
import { SiteHeader } from "../components/site-header/site-header";
import styles from "./app-layout.module.css";
import { catalogueVersion } from '../data/playground-catalogue';

export const AppLayout = () => (
  <>
    <SiteHeader catalogueVersion={catalogueVersion}  />
    <div className={styles.routeContent}>
      <Outlet />
    </div>
  </>
);
