import { Router } from 'express';
import { z } from 'zod';
import { Jugador } from '../models/Jugador';
import { Pieza, type IPieza } from '../models/Pieza';
import { Robot } from '../models/Robot';
import { AppError, asyncHandler } from '../utils/errors';

export const robotsRouter = Router();

// Esquema de validación con Zod para API 27 (ensamblar robot)
const ensamblarRobotSchema = z.object({
  robot_id: z.string().trim().min(1, 'El robot_id es obligatorio'),
  armas_ids: z
    .array(z.string().trim().min(1, 'Cada ID de arma es obligatorio'))
    .max(2, 'Un robot puede equipar máximo 2 armas')
    .refine((ids) => new Set(ids).size === ids.length, {
      message: 'No se permiten IDs de armas duplicados',
    }),
  escudo_id: z.string().trim().min(1, 'El escudo_id debe ser válido').nullable().optional(),
});

// Esquema de validación con Zod para API 28 (desmontar robot)
const desmontarRobotSchema = z.object({
  robot_id: z.string().trim().min(1, 'El robot_id es obligatorio'),
});
// API 27: POST /api/v1/jugadores/:id/robots/ensamblar
robotsRouter.post(
  '/:id/robots/ensamblar',
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const { robot_id, armas_ids, escudo_id } = ensamblarRobotSchema.parse(req.body);
    const escudoIdNormalizado = escudo_id ?? null;

    // 1. Validar que el jugador exista
    const jugadorExiste = await Jugador.exists({ _id: id });
    if (!jugadorExiste) {
      throw new AppError('Jugador no encontrado', 404, 'PLAYER_NOT_FOUND');
    }

    // 2. Validar que el robot exista y pertenezca al jugador
    const robot = await Robot.findOne({ _id: robot_id, jugador_id: id });
    if (!robot) {
      throw new AppError('Robot no encontrado para este jugador', 404, 'ROBOT_NOT_FOUND');
    }

    // 3. Obtener el chasis del robot para calcular stats al vuelo
    const chasis = await Pieza.findById(robot.chasis_pieza_id);
    if (!chasis) {
      throw new AppError('Chasis del robot no encontrado', 404, 'CHASIS_NOT_FOUND');
    }

    // 4. Validar que todas las piezas existan, pertenezcan al jugador, tengan tipo correcto
    //    y no estén equipadas actualmente en otro robot del jugador
    const piezasSolicitadasIds = escudoIdNormalizado
      ? [...armas_ids, escudoIdNormalizado]
      : [...armas_ids];

    const armasEquipadas: IPieza[] = [];
    let escudoEquipado: IPieza | null = null;

    if (piezasSolicitadasIds.length > 0) {
      const piezasEncontradas = await Pieza.find({
        _id: { $in: piezasSolicitadasIds },
        jugador_id: id,
      });

      const mapaPiezas = new Map<string, IPieza>(
        piezasEncontradas.map((pieza) => [pieza._id.toString(), pieza])
      );

      for (const armaId of armas_ids) {
        const arma = mapaPiezas.get(armaId);
        if (!arma) {
          throw new AppError(
            `Arma no encontrada en el inventario del jugador: ${armaId}`,
            404,
            'PIEZA_NOT_FOUND'
          );
        }
        if (arma.tipo !== 'arma') {
          throw new AppError(
            `La pieza '${armaId}' no es de tipo 'arma'`,
            400,
            'TIPO_PIEZA_INVALIDO'
          );
        }
        armasEquipadas.push(arma);
      }

      if (escudoIdNormalizado) {
        const escudo = mapaPiezas.get(escudoIdNormalizado);
        if (!escudo) {
          throw new AppError(
            `Escudo no encontrado en el inventario del jugador: ${escudoIdNormalizado}`,
            404,
            'PIEZA_NOT_FOUND'
          );
        }
        if (escudo.tipo !== 'escudo') {
          throw new AppError(
            `La pieza '${escudoIdNormalizado}' no es de tipo 'escudo'`,
            400,
            'TIPO_PIEZA_INVALIDO'
          );
        }
        escudoEquipado = escudo;
      }

      const otroRobotConPieza = await Robot.findOne({
        jugador_id: id,
        _id: { $ne: robot._id },
        $or: [
          { armas_ids: { $in: piezasSolicitadasIds } },
          { escudo_id: { $in: piezasSolicitadasIds } },
        ],
      });

      if (otroRobotConPieza) {
        throw new AppError(
          'Una o más piezas ya están equipadas en otro robot del jugador',
          409,
          'PIEZA_EN_USO'
        );
      }
    }

    // 5. Actualizar las piezas equipadas en el documento del robot
    robot.armas_ids = armasEquipadas.map((arma) => arma._id);
    robot.escudo_id = escudoEquipado ? escudoEquipado._id : null;
    await robot.save();

    // 6. Calcular estadísticas totales al vuelo (sin persistir en BD)
    const fuerzaTotal =
      chasis.fuerza_bono + armasEquipadas.reduce((acum, arma) => acum + arma.fuerza_bono, 0);
    const defensaTotal = chasis.defensa_bono + (escudoEquipado?.defensa_bono ?? 0);

    res.status(200).json({
      robot_id: robot._id.toString(),
      fuerza_total: fuerzaTotal,
      defensa_total: defensaTotal,
    });
  })
);

// API 28: POST /api/v1/jugadores/:id/robots/desmontar
robotsRouter.post(
  '/:id/robots/desmontar',
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const { robot_id } = desmontarRobotSchema.parse(req.body);

    // 1. Validar que el jugador exista
    const jugadorExiste = await Jugador.exists({ _id: id });
    if (!jugadorExiste) {
      throw new AppError('Jugador no encontrado', 404, 'PLAYER_NOT_FOUND');
    }

    // 2. Validar que el robot exista y pertenezca al jugador
    const robot = await Robot.findOne({ _id: robot_id, jugador_id: id });
    if (!robot) {
      throw new AppError('Robot no encontrado para este jugador', 404, 'ROBOT_NOT_FOUND');
    }

    // 3. Obtener los atributos nativos del chasis del robot
    const chasis = await Pieza.findById(robot.chasis_pieza_id);
    if (!chasis) {
      throw new AppError('Chasis del robot no encontrado', 404, 'CHASIS_NOT_FOUND');
    }

    // 4. Limpiar armas y escudo equipados
    robot.armas_ids = [];
    robot.escudo_id = null;
    await robot.save();

    // 5. Responder según especificación
    res.status(200).json({
      robot_id: robot._id.toString(),
      estado: 'CHASIS_NUDO',
      stats_base: {
        fuerza: chasis.fuerza_bono,
        defensa: chasis.defensa_bono,
      },
    });
  })
);

// API 29: GET /api/v1/jugadores/:id/robots/alineacion
robotsRouter.get(
  '/:id/robots/alineacion',
  asyncHandler(async (req, res) => {
    const id = req.params.id;

    // 1. Validar que el jugador exista
    const jugadorExiste = await Jugador.exists({ _id: id });
    if (!jugadorExiste) {
      throw new AppError('Jugador no encontrado', 404, 'PLAYER_NOT_FOUND');
    }

    // 2. Consultar todos los robots del jugador junto con sus piezas pobladas
    const robots = await Robot.find({ jugador_id: id })
      .populate<{
        chasis_pieza_id: IPieza | null;
        armas_ids: IPieza[];
        escudo_id: IPieza | null;
      }>(['chasis_pieza_id', 'armas_ids', 'escudo_id'])
      .lean();

    // 3. Construir la alineación con stats calculados al vuelo y snapshots de piezas
    const alineacion = robots.map((robot) => {
      const chasis = robot.chasis_pieza_id;
      if (!chasis) {
        throw new AppError(
          `Chasis no encontrado para el robot '${robot._id.toString()}'`,
          404,
          'CHASIS_NOT_FOUND'
        );
      }

      const armas = robot.armas_ids ?? [];
      const escudo = robot.escudo_id ?? null;

      const fuerzaTotal =
        chasis.fuerza_bono + armas.reduce((acum, arma) => acum + arma.fuerza_bono, 0);
      const defensaTotal = chasis.defensa_bono + (escudo?.defensa_bono ?? 0);

      return {
        robot_id: robot._id.toString(),
        nombre_robot: robot.nombre_robot,
        hp_actual: robot.hp_actual,
        listo_combate: chasis.hp_actual >= 25,
        fuerza_total: fuerzaTotal,
        defensa_total: defensaTotal,
        chasis: {
          pieza_instancia_id: chasis._id.toString(),
          sku: chasis.sku,
          nombre_item: chasis.nombre_item,
          precio_lista: chasis.precio_lista,
          hp_actual: chasis.hp_actual,
          imagen_url: chasis.imagen_url,
        },
        armas: armas.map((arma) => ({
          pieza_instancia_id: arma._id.toString(),
          sku: arma.sku,
          nombre_item: arma.nombre_item,
          precio_lista: arma.precio_lista,
          fuerza_bono: arma.fuerza_bono,
          hp_actual: arma.hp_actual,
          imagen_url: arma.imagen_url,
        })),
        escudo: escudo
          ? {
            pieza_instancia_id: escudo._id.toString(),
            sku: escudo.sku,
            nombre_item: escudo.nombre_item,
            precio_lista: escudo.precio_lista,
            defensa_bono: escudo.defensa_bono,
            hp_actual: escudo.hp_actual,
            imagen_url: escudo.imagen_url,
          }
          : null,
      };
    });

    res.status(200).json({ alineacion });
  })
);
