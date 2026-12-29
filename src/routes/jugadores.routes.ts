import { Router } from 'express';
import { z } from 'zod';
import { Jugador } from '../models/Jugador';
import { MovimientoSaldo } from '../models/MovimientoSaldo';
import { Robot } from '../models/Robot';
import { AppError, asyncHandler } from '../utils/errors';

export const jugadoresRouter = Router();

// 1. Esquema de validación con Zod para el body de registro
const registroSchema = z.object({
  alias: z.string().trim().min(1, 'El alias es obligatorio'),
  email: z.string().trim().email('El email no es válido'),
});

// API 21: POST /api/v1/jugadores/registro
jugadoresRouter.post(
  '/registro',
  asyncHandler(async (req, res) => {
    // Valida req.body; si falla, Zod lanza ZodError y errorHandler responde 400
    const { alias, email } = registroSchema.parse(req.body);

    // Crea el jugador en MongoDB (saldo: 1000, nivel: 1, garaje_id automático)
    // Si el email ya existe, Mongo lanza error 11000 y errorHandler responde 409
    const jugador = await Jugador.create({ alias, email });

    res.status(201).json({
      jugador_id: jugador._id.toString(),
      saldo_inicial: jugador.saldo,
      garaje_id: jugador.garaje_id.toString(),
    });
  })
);

// API 22: GET /api/v1/jugadores/:id/perfil
jugadoresRouter.get(
  '/:id/perfil',
  asyncHandler(async (req, res) => {
    // Si req.params.id no tiene formato ObjectId, Mongoose lanza CastError (400)
    const jugador = await Jugador.findById(req.params.id);

    if (!jugador) {
      throw new AppError('Jugador no encontrado', 404, 'PLAYER_NOT_FOUND');
    }

    res.status(200).json({
      jugador_id: jugador._id.toString(),
      alias: jugador.alias,
      saldo: jugador.saldo,
      nivel: jugador.nivel,
    });
  })
);

// API 23: PUT /api/v1/jugadores/:id/saldo
const actualizarSaldoSchema = z.object({
  monto: z.number().positive('El monto debe ser mayor a 0'),
  operacion: z.enum(['DEBITO', 'CREDITO']),
  concepto: z.string().trim().min(1, 'El concepto es obligatorio'),
  referencia_operacion: z.string().trim().min(1).optional(),
});

// API 23: PUT /api/v1/jugadores/:id/saldo
jugadoresRouter.put(
  '/:id/saldo',
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const { monto, operacion, concepto, referencia_operacion } =
      actualizarSaldoSchema.parse(req.body);

    // 1. Idempotencia: si la misma referencia ya fue procesada, devolvemos ese resultado
    if (referencia_operacion) {
      const movExistente = await MovimientoSaldo.findOne({
        jugador_id: id,
        referencia_operacion,
      });

      if (movExistente) {
        res.status(200).json({
          jugador_id: id,
          saldo_anterior: movExistente.saldo_anterior,
          nuevo_saldo: movExistente.nuevo_saldo,
        });
        return;
      }
    }

    // 2. Actualización atómica del saldo
    let jugadorActualizado;

    if (operacion === 'DEBITO') {
      jugadorActualizado = await Jugador.findOneAndUpdate(
        { _id: id, saldo: { $gte: monto } },
        { $inc: { saldo: -monto } },
        { new: true }
      );

      if (!jugadorActualizado) {
        const existe = await Jugador.exists({ _id: id });
        if (!existe) {
          throw new AppError('Jugador no encontrado', 404, 'PLAYER_NOT_FOUND');
        }
        throw new AppError('Saldo insuficiente para realizar el débito', 409, 'SALDO_INSUFICIENTE');
      }
    } else {
      jugadorActualizado = await Jugador.findByIdAndUpdate(
        id,
        { $inc: { saldo: monto } },
        { new: true }
      );

      if (!jugadorActualizado) {
        throw new AppError('Jugador no encontrado', 404, 'PLAYER_NOT_FOUND');
      }
    }

    // 3. Calcular saldo anterior y registrar el movimiento para auditoría
    const nuevoSaldo = jugadorActualizado.saldo;
    const saldoAnterior = operacion === 'DEBITO' ? nuevoSaldo + monto : nuevoSaldo - monto;

    await MovimientoSaldo.create({
      jugador_id: jugadorActualizado._id,
      monto,
      operacion,
      concepto,
      saldo_anterior: saldoAnterior,
      nuevo_saldo: nuevoSaldo,
      referencia_operacion,
    });

    // 4. Responder según especificación
    res.status(200).json({
      jugador_id: jugadorActualizado._id.toString(),
      saldo_anterior: saldoAnterior,
      nuevo_saldo: nuevoSaldo,
    });
  })
);

// API 30: POST /api/v1/jugadores/:id/bancarrota/reset
jugadoresRouter.post(
  '/:id/bancarrota/reset',
  asyncHandler(async (req, res) => {
    const id = req.params.id;

    // 1. Verificar que el jugador exista
    const jugador = await Jugador.findById(id);
    if (!jugador) {
      throw new AppError('Jugador no encontrado', 404, 'PLAYER_NOT_FOUND');
    }

    // 2. Validar las 3 reglas de bancarrota en el servidor
    if (jugador.rescate_utilizado) {
      throw new AppError('El rescate por bancarrota ya fue utilizado', 409, 'RESCATE_YA_UTILIZADO');
    }

    if (jugador.saldo !== 0) {
      throw new AppError(
        'El jugador debe tener saldo 0 para solicitar el rescate',
        409,
        'SALDO_NO_ES_CERO'
      );
    }

    const tieneRobotOperativo = await Robot.exists({
      jugador_id: id,
      hp_actual: { $gte: 25 },
    });

    if (tieneRobotOperativo) {
      throw new AppError(
        'El jugador aún tiene robots operativos (HP >= 25%)',
        409,
        'TIENE_ROBOTS_OPERATIVOS'
      );
    }

    // 3. Actualización atómica (protege contra doble clic simultáneo)
    const actualizado = await Jugador.findOneAndUpdate(
      { _id: id, saldo: 0, rescate_utilizado: false },
      { $set: { saldo: 500, rescate_utilizado: true } },
      { new: true }
    );

    if (!actualizado) {
      throw new AppError('No se pudo otorgar el rescate por bancarrota', 409, 'RESCATE_CONFLICTO');
    }

    // 4. Registrar el movimiento en el historial de saldo
    await MovimientoSaldo.create({
      jugador_id: actualizado._id,
      monto: 500,
      operacion: 'CREDITO',
      concepto: 'rescate_bancarrota',
      saldo_anterior: 0,
      nuevo_saldo: 500,
    });

    // 5. Responder según especificación
    res.status(200).json({
      rescate_otorgado: true,
      nuevo_saldo: actualizado.saldo,
    });
  })
);