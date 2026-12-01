import { AppShell } from './components/shell/AppShell';
import { ThemeProvider } from './core/context/ThemeContext';
import { WorkspaceProvider } from './core/context/WorkspaceContext';
import { RouterProvider } from './core/router';

export function App() {
  return (
    <ThemeProvider>
      <WorkspaceProvider>
        <RouterProvider>
          <AppShell />
        </RouterProvider>
      </WorkspaceProvider>
    </ThemeProvider>
  );
}

export default App;
