import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api.js';

// Public server settings: is this the demo site, and are sign-ups open? Loaded once, before anyone logs in.
// This request also quietly wakes a sleeping free-tier server while the visitor is still reading the page.
const ConfigContext = createContext({ demo: false, demoAccount: false, allowSignup: true, loaded: true });

export function ConfigProvider({ children }) {
  const [cfg, setCfg] = useState({ demo: false, demoAccount: false, allowSignup: true });
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    api.get('/config', { skipAuthRedirect: true })
      .then((d) => { if (alive) setCfg({ demo: !!d.demo, demoAccount: !!d.demoAccount || !!d.demo, allowSignup: d.allowSignup !== false }); })
      .catch(() => { /* an older server without /config: keep the defaults */ })
      .finally(() => { if (alive) setLoaded(true); });
    return () => { alive = false; };
  }, []);

  const value = useMemo(() => ({ ...cfg, loaded }), [cfg, loaded]);
  return <ConfigContext.Provider value={value}>{children}</ConfigContext.Provider>;
}

export const useAppConfig = () => useContext(ConfigContext);
