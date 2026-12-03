
import { useEffect } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { routes } from './routes';
import styles from './app.module.css';
import { useSpotifyStore } from '../store/use-spotify-store';

const router = createBrowserRouter(routes);

export function App() {
  const connect = useSpotifyStore((s) => s.connect);
  const disconnect = useSpotifyStore((s) => s.disconnect);

  useEffect(() => {
    connect(import.meta.env.VITE_DISCORD_USER_ID);
    return () => disconnect();
  }, [connect, disconnect]);

  return (
    <div className={styles.appThemeWrapper}>
      <RouterProvider router={router} />
    </div>
  );
}