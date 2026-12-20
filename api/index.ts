import { createApiApp } from '../server/app';

const app = createApiApp({ attachApiNotFound: true });

export default app;
