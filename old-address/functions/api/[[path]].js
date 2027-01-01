// the website hands everything under /api to the shared spaces
export const onRequest = ({ request, env }) => env.SPACES.fetch(request);
