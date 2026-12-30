export const swaggerSpec: Record<string, unknown> = {
  openapi: '3.0.3',
  info: {
    title: 'WAR-BOTS — Módulo 3: Garaje, Ensamblador y Billetera',
    version: '1.0.0',
    description:
      'API REST del Módulo 3 (APIs 21–30) para gestión de jugadores, billetera digital, inventario de piezas, ensamblaje de robots y rescate por bancarrota.',
  },
  servers: [
    {
      url: '/',
      description: 'Servidor actual (Local o Render)',
    },
    {
      url: 'https://m3-garaje-billetera.onrender.com',
      description: 'Producción (Render)',
    },
    {
      url: 'http://localhost:3003',
      description: 'Desarrollo local',
    },
  ],
  tags: [
    { name: 'Jugadores y Billetera', description: 'APIs 21, 22, 23 y 30 (Disponibles)' },
    { name: 'Inventario y Embargos', description: 'APIs 24, 25 y 26 (En desarrollo)' },
    { name: 'Ensamblador y Alineación', description: 'APIs 27, 28 y 29 (En desarrollo)' },
  ],
  paths: {
    '/api/v1/jugadores/registro': {
      post: {
        tags: ['Jugadores y Billetera'],
        summary: 'API 21 — Registrar jugador',
        description: 'Registra un nuevo piloto y crea su billetera con 1000 créditos iniciales.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['alias', 'email'],
                properties: {
                  alias: { type: 'string', example: 'piloto_01' },
                  email: { type: 'string', format: 'email', example: 'piloto01@warbots.com' },
                },
              },
            },
          },
        },
        responses: {
          '201': {
            description: 'Jugador registrado exitosamente',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    jugador_id: { type: 'string' },
                    saldo_inicial: { type: 'number', example: 1000 },
                    garaje_id: { type: 'string' },
                  },
                },
              },
            },
          },
          '400': { description: 'Datos inválidos' },
          '409': { description: 'El email ya está registrado' },
        },
      },
    },
    '/api/v1/jugadores/{id}/perfil': {
      get: {
        tags: ['Jugadores y Billetera'],
        summary: 'API 22 — Consultar perfil',
        description: 'Obtiene el perfil, saldo actual y nivel del jugador.',
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'string' },
            description: 'ID del jugador (ObjectId)',
          },
        ],
        responses: {
          '200': { description: 'Perfil del jugador' },
          '400': { description: 'ID inválido' },
          '404': { description: 'Jugador no encontrado' },
        },
      },
    },
    '/api/v1/jugadores/{id}/saldo': {
      put: {
        tags: ['Jugadores y Billetera'],
        summary: 'API 23 — Actualizar saldo (Débito / Crédito)',
        description:
          'Realiza débitos o créditos atómicos. Rechaza saldo negativo con 409 Conflict y soporta idempotencia mediante referencia_operacion.',
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'string' },
            description: 'ID del jugador (ObjectId)',
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['monto', 'operacion', 'concepto'],
                properties: {
                  monto: { type: 'number', example: 300 },
                  operacion: { type: 'string', enum: ['DEBITO', 'CREDITO'], example: 'CREDITO' },
                  concepto: { type: 'string', example: 'premio_combate' },
                  referencia_operacion: { type: 'string', example: 'cmb_001_premio' },
                },
              },
            },
          },
        },
        responses: {
          '200': { description: 'Saldo actualizado' },
          '400': { description: 'Datos o ID inválidos' },
          '404': { description: 'Jugador no encontrado' },
          '409': { description: 'Saldo insuficiente para débito' },
        },
      },
    },
    '/api/v1/jugadores/{id}/bancarrota/reset': {
      post: {
        tags: ['Jugadores y Billetera'],
        summary: 'API 30 — Rescate por bancarrota',
        description:
          'Otorga un único rescate de 500 créditos si el saldo es 0, rescate_utilizado es false y no hay robots operativos (HP >= 25%).',
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'string' },
            description: 'ID del jugador (ObjectId)',
          },
        ],
        responses: {
          '200': { description: 'Rescate otorgado (500 créditos)' },
          '404': { description: 'Jugador no encontrado' },
          '409': { description: 'No cumple condiciones o rescate ya utilizado' },
        },
      },
    },
    '/api/v1/jugadores/{id}/inventario': {
      get: {
        tags: ['Inventario y Embargos'],
        summary: 'API 24 — Consultar inventario (En desarrollo)',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'Robots y piezas sueltas del jugador' } },
      },
      post: {
        tags: ['Inventario y Embargos'],
        summary: 'API 25 — Ingresar pieza al inventario (En desarrollo)',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['pieza_payload'],
                properties: {
                  pieza_payload: {
                    type: 'object',
                    properties: {
                      sku: { type: 'string', example: 'ARM-LASER-01' },
                      nombre_item: { type: 'string', example: 'Láser Plasma X' },
                      tipo: { type: 'string', enum: ['chasis', 'arma', 'escudo'], example: 'arma' },
                      fuerza_bono: { type: 'number', example: 10 },
                      defensa_bono: { type: 'number', example: 0 },
                      precio_lista: { type: 'number', example: 450 },
                      imagen_url: { type: 'string', example: 'https://ejemplo.test/laser.png' },
                      origen: { type: 'string', enum: ['FABRICA', 'CHATARRERIA'], example: 'FABRICA' },
                      hp_actual: { type: 'number', example: 100 },
                    },
                  },
                },
              },
            },
          },
        },
        responses: { '201': { description: 'Pieza ingresada al inventario' } },
      },
    },
    '/api/v1/jugadores/{id}/embargo-piezas': {
      post: {
        tags: ['Inventario y Embargos'],
        summary: 'API 26 — Procesar embargo de piezas (En desarrollo)',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['piezas_confiscadas_ids'],
                properties: {
                  piezas_confiscadas_ids: {
                    type: 'array',
                    items: { type: 'string' },
                    example: ['pza_001'],
                  },
                  motivo: {
                    type: 'string',
                    enum: ['EMBARGO', 'DEVOLUCION', 'VENTA_EXPRESS'],
                    example: 'EMBARGO',
                  },
                },
              },
            },
          },
        },
        responses: { '200': { description: 'Piezas removidas del inventario' } },
      },
    },
    '/api/v1/jugadores/{id}/robots/ensamblar': {
      post: {
        tags: ['Ensamblador y Alineación'],
        summary: 'API 27 — Ensamblar robot (En desarrollo)',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['robot_id', 'armas_ids'],
                properties: {
                  robot_id: { type: 'string', example: 'rob_001' },
                  armas_ids: {
                    type: 'array',
                    items: { type: 'string' },
                    example: ['pza_001', 'pza_002'],
                  },
                  escudo_id: { type: 'string', nullable: true, example: 'pza_003' },
                },
              },
            },
          },
        },
        responses: { '200': { description: 'Robot ensamblado con fuerza y defensa totales' } },
      },
    },
    '/api/v1/jugadores/{id}/robots/desmontar': {
      post: {
        tags: ['Ensamblador y Alineación'],
        summary: 'API 28 — Desmontar robot a Chasis Nudo (En desarrollo)',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['robot_id'],
                properties: {
                  robot_id: { type: 'string', example: 'rob_001' },
                },
              },
            },
          },
        },
        responses: { '200': { description: 'Robot desmontado a CHASIS_NUDO' } },
      },
    },
    '/api/v1/jugadores/{id}/robots/alineacion': {
      get: {
        tags: ['Ensamblador y Alineación'],
        summary: 'API 29 — Consultar alineación para combate (En desarrollo)',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'Snapshot completo de robots para la Arena' } },
      },
    },
  },
};
