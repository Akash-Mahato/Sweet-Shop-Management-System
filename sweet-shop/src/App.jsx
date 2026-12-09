import { useEffect, useState } from 'react';
import { UIProvider } from './ui.jsx';
import Storefront from './Storefront.jsx';
import Admin from './Admin.jsx';
import { useLocalStorage } from './utils';

// Two views in one app:   /            -> customer shop
//                         /#/admin     -> owner panel (password protected)
const isAdminRoute = () => window.location.hash.startsWith('#/admin');

export default function App() {
  const [admin, setAdmin] = useState(isAdminRoute());
  const [theme, setTheme] = useLocalStorage('sweetshop_theme', 'light');

  useEffect(() => {
    const onHash = () => {
      setAdmin(isAdminRoute());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));

  return (
    <UIProvider>
      {admin ? <Admin theme={theme} toggleTheme={toggleTheme} /> : <Storefront theme={theme} toggleTheme={toggleTheme} />}
    </UIProvider>
  );
}
