# WAR-BOTS — Módulo 3: Backend (Garaje, Ensamblador y Billetera)

Servicio backend del **Módulo 3** de la plataforma **WAR-UCABOTS**.

## Despliegue en Producción (Render)

- **URL Base:** `https://m3-garaje-billetera.onrender.com`
- **Healthcheck:** `https://m3-garaje-billetera.onrender.com/health`

---

## Stack Tecnológico

- **Runtime y Framework:** Node.js + Express + TypeScript
- **Base de datos:** MongoDB (`jugadores_garaje_db`) con Mongoose
- **Validación:** Zod
- **Pruebas:** Vitest + Supertest + `mongodb-memory-server`

---

## Cómo levantar el Backend en local

1. **Instalar dependencias:**
   ```powershell
   npm install
   ```

2. **Configurar variables de entorno:**
   Copia `.env.example` a `.env` y coloca tu URL de MongoDB Atlas (base `jugadores_garaje_db`):
   ```env
   PORT=3003
   MONGODB_URI=mongodb+srv://USUARIO:CLAVE@cluster0.xxxxx.mongodb.net/jugadores_garaje_db?retryWrites=true&w=majority
   CORS_ORIGIN=*
   NODE_ENV=development
   ```
   > **Importante:** Nunca subas `.env` a GitHub (ya está protegido en `.gitignore`).

3. **Iniciar el servidor en modo desarrollo:**
   ```powershell
   npm run dev
   ```
   Deberías ver:
   ```text
   Conectado a MongoDB (jugadores_garaje_db)
   Módulo 3 corriendo en http://localhost:3003
   ```

4. **Verificar tipos TypeScript y build:**
   ```powershell
   npm run typecheck
   npm run build
   ```

5. **Probar que responde:**
   Abre `http://localhost:3003/health` o ejecuta en PowerShell:
   ```powershell
   Invoke-RestMethod -Method GET -Uri "http://localhost:3003/health"
   ```

---

## Estructura (`src/`)

```text
src/
├── config/
│   ├── env.ts              # Valida variables de entorno con Zod
│   └── database.ts         # Conexión / desconexión a MongoDB con Mongoose
├── middleware/
│   └── errorHandler.ts     # Convierte AppError, ZodError, CastError y duplicados (11000) en JSON
├── models/
│   ├── Jugador.ts          # Colección jugadores (saldo inicial 1000, índice único en email)
│   ├── Pieza.ts            # Colección piezas (instancias físicas en inventario)
│   ├── Robot.ts            # Colección robots (chasis + hasta 2 armas + 1 escudo)
│   └── MovimientoSaldo.ts  # Colección movimientos_saldo (auditoría + idempotencia)
├── routes/
│   ├── jugadores.routes.ts   # APIs 21, 22, 23 y 30 (listo)
│   ├── inventario.routes.ts  # APIs 24, 25 y 26 (pendiente)
│   └── robots.routes.ts      # APIs 27, 28 y 29 (pendiente)
├── utils/
│   └── errors.ts           # Clase AppError y wrapper asyncHandler
├── app.ts                  # Configuración de Express, montaje de rutas y errorHandler
└── server.ts               # Arranque del servidor y conexión a BD
```

---

## Estado de las APIs (21–30)

### Implementadas (`src/routes/jugadores.routes.ts`)
- **API 21:** `POST /api/v1/jugadores/registro` — Crea jugador con `1000` créditos iniciales.
- **API 22:** `GET /api/v1/jugadores/:id/perfil` — Consulta perfil y saldo actual.
- **API 23:** `PUT /api/v1/jugadores/:id/saldo` — Débitos/créditos atómicos (`409` si no alcanza el saldo) con idempotencia por `referencia_operacion` y registro en `movimientos_saldo`.
- **API 30:** `POST /api/v1/jugadores/:id/bancarrota/reset` — Rescate único de `500` créditos si `saldo === 0`, `rescate_utilizado === false` y sin robots operativos (`hp_actual >= 25`).

### Pendientes por implementar

#### 1. `src/routes/inventario.routes.ts` (`inventarioRouter`)
- **API 24:** `GET /:id/inventario`
  - Devuelve `{ robots, piezas_sueltas }`.
  - Los robots deben incluir `fuerza_total` y `defensa_total` calculadas al vuelo (chasis + bonos equipados), y `piezas_sueltas` son las piezas del jugador que **no** están equipadas en ningún robot.
- **API 25:** `POST /:id/inventario`
  - Ingresa una pieza al inventario (`origen` por defecto `'FABRICA'` con `hp_actual = 100`; si es `'CHATARRERIA'`, `hp_actual = 50`).
  - **Regla clave:** si `tipo === 'chasis'`, crea automáticamente el documento en `robots` en estado `CHASIS_NUDO` (y si vienen `piezas_adjuntas` de una subasta de M2, también las crea y las equipa al robot).
- **API 26:** `POST /:id/embargo-piezas`
  - Recibe `{ piezas_confiscadas_ids, motivo? }` (`EMBARGO`, `DEVOLUCION` o `VENTA_EXPRESS`).
  - Retira las piezas o robots completos del inventario y los desequipa de cualquier robot si estaban montados.

#### 2. `src/routes/robots.routes.ts` (`robotsRouter`)
- **API 27:** `POST /:id/robots/ensamblar`
  - Recibe `{ robot_id, armas_ids, escudo_id? }`.
  - Valida que el robot y las piezas pertenezcan al jugador, máximo `2` armas de tipo `'arma'`, `0` o `1` escudo de tipo `'escudo'`, y que no estén equipadas en otro robot.
  - Devuelve `{ robot_id, fuerza_total, defensa_total }`.
- **API 28:** `POST /:id/robots/desmontar`
  - Recibe `{ robot_id }`, limpia `armas_ids = []` y `escudo_id = null`, y devuelve `{ robot_id, estado: 'CHASIS_NUDO', stats_base: { fuerza, defensa } }`.
- **API 29:** `GET /:id/robots/alineacion`
  - Devuelve el snapshot completo de robots para la Arena (M4), con `listo_combate: chasis.hp_actual >= 25`.

> **Cómo conectar los nuevos routers en `src/app.ts`:**
> Móntalos **antes** de `app.use(errorHandler);`:
> ```ts
> app.use('/api/v1/jugadores', jugadoresRouter);
> app.use('/api/v1/jugadores', inventarioRouter);
> app.use('/api/v1/jugadores', robotsRouter);
>
> app.use(errorHandler);
> ```
