import { createApp } from './app.js';
import { connectDatabase } from './config/database.js';
import { loadConfig } from './config/env.js';

let config;
try {
  config = loadConfig();
} catch (error) {
  console.error('Invalid server configuration:', error.message);
  process.exit(1);
}

try {
  await connectDatabase(config.mongoUri);
  const app = createApp(config, { serveClient: config.production || process.argv.includes('--serve-frontend') });
  app.listen(config.port, config.production ? '0.0.0.0' : undefined, () => console.log('AttendFlow listening on port ' + config.port))
    .on('error', (error) => {
      console.error('Server could not listen:', error.code);
      process.exit(1);
    });
} catch (error) {
  console.error('Startup failed:', error.name);
  process.exit(1);
}
