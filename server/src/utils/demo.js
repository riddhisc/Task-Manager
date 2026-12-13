// "Demo mode" is for a public showcase site (for example a portfolio link): the demo account is created automatically
// on every start, real email is never sent, the shared password cannot be changed and task counts are capped.
export const isDemo = (env = process.env) => env.DEMO_MODE === 'true';
export const DEMO_TASK_LIMIT = 100;

// Optional shared "try it" account for visitors who do not want to sign up. Unlike DEMO_MODE it changes nothing for real
// users: it is just one extra account (demo@taskme.com / demo1234) that is created if missing and cannot have its
// profile or password edited. On by default; set DEMO_ACCOUNT=false to turn it off.
export const DEMO_EMAIL = 'demo@taskme.com';
export const isDemoAccountEnabled = (env = process.env) => isDemo(env) || env.DEMO_ACCOUNT !== 'false';
export const isDemoUser = (user, env = process.env) => isDemoAccountEnabled(env) && user?.email === DEMO_EMAIL;
