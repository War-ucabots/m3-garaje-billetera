import { createApp } from './app';
import { connectDatabase } from './config/database';
import { loadEnv } from './config/env';

async function bootstrap(): Promise<void> {
  const env = loadEnv();
  await connectDatabase(env.MONGODB_URI);
  console.log('Conectado a MongoDB (jugadores_garaje_db)');

  const app = createApp(env.CORS_ORIGIN);
  app.listen(env.PORT, () => {
    console.log(`Módulo 3 corriendo en http://localhost:${env.PORT}`);
  });
}

bootstrap().catch((err: unknown) => {
  console.error('Error al iniciar el servidor:', err);
  process.exit(1);
});
