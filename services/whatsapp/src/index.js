import { handle, tick } from './service.js';

export default {
  fetch: (req, env) => handle(req, env, Date.now()),
  scheduled: (event, env) => tick(env, Date.now()),
};
