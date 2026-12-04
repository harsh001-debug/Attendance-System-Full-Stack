import { createApp } from './app.js';
import { connectDatabase } from './config/database.js';
import { loadConfig } from './config/env.js';

try {
  const config = loadConfig();
  await connectDatabase(config.mongoUri);
  const app = createApp(config, { serveClient: config.production || process.argv.includes('--serve-client') });
  app.listen(config.port, () => console.log('AttendFlow listening on port ' + config.port))
    .on('error', (error) => {
      console.error('Server could not listen:', error.code);
      process.exit(1);
    });
} catch (error) {
  console.error('Startup failed:', error.name === 'Error' ? error.message : error.name);
  process.exit(1);
}
