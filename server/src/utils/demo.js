// "Demo mode" is for a public showcase site (for example a portfolio link): the demo account is created automatically
// on every start, real email is never sent, the shared password cannot be changed and task counts are capped.
export const isDemo = (env = process.env) => env.DEMO_MODE === 'true';
export const DEMO_TASK_LIMIT = 100;
