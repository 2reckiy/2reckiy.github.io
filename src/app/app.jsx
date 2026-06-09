
import { createBrowserRouter, RouterProvider } from 'react-router';
import { routes } from './routes';
import styles from './app.module.css';

const router = createBrowserRouter(routes);

export function App() {
  return (
    <div className={styles.appThemeWrapper}>
      <RouterProvider router={router} />
    </div>
  );
}