import mongoose from 'mongoose';
import { pino } from 'pino';
import { createApp } from './app.js';
import { readConfig } from './config.js';
import { updateContent } from './seed.js';

let config;
try { config = readConfig(); } catch (e) { console.error(e.message); process.exit(1); }
const logger = pino({ level: config.logLevel });

try {
  await mongoose.connect(config.mongoUrl, { serverSelectionTimeoutMS: 5000 });
} catch (e) {
  logger.fatal(`MongoDB could not be reached. Is it running, and is MONGODB_URL right? ${e.message}`);
  process.exit(1);
}
// The unique indexes protect against duplicate accounts, so they must exist before the first request.
await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
if (await updateContent(logger)) logger.info('The anatomy content of the database is up to date with this version.');

const server = createApp(config, logger).listen(config.port, config.host, (error) => {
  if (error) { logger.fatal(error.message); process.exit(1); }
  logger.info(`API ready on http://${config.host}:${config.port}/api`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close(async () => { await mongoose.disconnect(); process.exit(0); }));
}
