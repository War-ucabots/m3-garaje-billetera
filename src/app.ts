import cors from 'cors';
import express from 'express';
import swaggerUi from 'swagger-ui-express';
import { swaggerSpec } from './config/swagger';
import { errorHandler } from './middleware/errorHandler';
import { jugadoresRouter } from './routes/jugadores.routes';
import { robotsRouter } from './routes/robots.routes';

  

export function createApp(corsOrigin = '*'): express.Express {
  const app = express();

  app.use(cors({ origin: corsOrigin === '*' ? true : corsOrigin.split(',') }));
  app.use(express.json());

  app.get('/', (_req, res) => {
    res.status(200).json({
      servicio: 'WAR-BOTS - Módulo 3: Garaje, Ensamblador y Billetera',
      estado: 'activo',
      health: '/health',
      docs: '/docs',
    });
  });

  app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

  app.get('/health', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      modulo: 'M3 - Garaje, Ensamblador y Billetera',
    });
  });

  app.use('/api/v1/jugadores', jugadoresRouter);
  app.use('/api/v1/jugadores', robotsRouter);
 
  app.use(errorHandler);

  return app;
}
