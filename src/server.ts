import { createApp } from './app';
import { connectDatabase } from './config/database';
import { loadEnv } from './config/env';

async function bootstrap(): Promise<void> {
  const env = loadEnv();
  const app = createApp(env.CORS_ORIGIN);

  app.listen(env.PORT, '0.0.0.0', () => {
    console.log(`Módulo 3 corriendo en http://0.0.0.0:${env.PORT}`);
  });

  await connectDatabase(env.MONGODB_URI);
  console.log('Conectado a MongoDB (jugadores_garaje_db)');
}

bootstrap().catch((err: unknown) => {
  console.error('Error al iniciar el servidor:', err);
  process.exit(1);
});
