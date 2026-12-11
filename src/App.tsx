import { Route, Routes } from 'react-router-dom';
import { EndingScreen } from './screens/ending-screen';
import { GameScreen } from './screens/game-screen';
import { HomeScreen } from './screens/home-screen';
import { LibraryScreen } from './screens/library-screen';
import { LobbyScreen } from './screens/lobby-screen';
import { NotFoundScreen } from './screens/not-found-screen';
import { RoomSetupScreen } from './screens/room-setup-screen';
import { Layout } from './ui/layout';

/**
 * Маршруты через HashRouter (GitHub Pages не умеет SPA-переадресацию):
 * адреса вида /two-minds/#/library.
 */
export function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<HomeScreen />} />
        <Route path="/library" element={<LibraryScreen />} />
        <Route path="/setup" element={<RoomSetupScreen />} />
        <Route path="/lobby" element={<LobbyScreen />} />
        <Route path="/game" element={<GameScreen />} />
        <Route path="/ending" element={<EndingScreen />} />
        <Route path="*" element={<NotFoundScreen />} />
      </Routes>
    </Layout>
  );
}
