import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api.js';

// Public server settings: is this the demo site, and are sign-ups open? Loaded once, before anyone logs in.
const ConfigContext = createContext({ demo: false, allowSignup: true, loaded: true, slow: false });

export function ConfigProvider({ children }) {
  const [cfg, setCfg] = useState({ demo: false, allowSignup: true });
  const [loaded, setLoaded] = useState(false);
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    let alive = true;
    // A free host that was asleep needs up to a minute to wake: after 3 s tell the visitor what is happening.
    const t = setTimeout(() => { if (alive) setSlow(true); }, 3000);
    api.get('/config', { skipAuthRedirect: true })
      .then((d) => { if (alive) setCfg({ demo: !!d.demo, allowSignup: d.allowSignup !== false }); })
      .catch(() => { /* an older server without /config: keep the defaults */ })
      .finally(() => { if (alive) { setLoaded(true); setSlow(false); } });
    return () => { alive = false; clearTimeout(t); };
  }, []);

  const value = useMemo(() => ({ ...cfg, loaded, slow }), [cfg, loaded, slow]);
  return <ConfigContext.Provider value={value}>{children}</ConfigContext.Provider>;
}

export const useAppConfig = () => useContext(ConfigContext);
