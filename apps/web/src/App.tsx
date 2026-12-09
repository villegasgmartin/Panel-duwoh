import { BrowserRouter } from 'react-router-dom';
import { AppRoutes } from './app/AppRoutes';
import { SessionProvider } from './session/SessionProvider';
import { ThemeModeProvider } from './theme/ThemeModeProvider';

export function App() {
  return (
    <ThemeModeProvider>
      <SessionProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </SessionProvider>
    </ThemeModeProvider>
  );
}
