import mongoose from 'mongoose';

export type TipoPieza = 'chasis' | 'arma' | 'escudo';
export type OrigenPieza = 'FABRICA' | 'CHATARRERIA';

export interface IPieza {
  _id: mongoose.Types.ObjectId;
  jugador_id: mongoose.Types.ObjectId;
  sku: string;
  nombre_item: string;
  tipo: TipoPieza;
  fuerza_bono: number;
  defensa_bono: number;
  precio_lista: number;
  hp_actual: number;
  hp_max: number;
  imagen_url: string;
  origen: OrigenPieza;
  created_at: Date;
}

const piezaSchema = new mongoose.Schema<IPieza>(
  {
    jugador_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Jugador',
      required: true,
      index: true,
    },
    sku: { type: String, required: true, trim: true },
    nombre_item: { type: String, required: true, trim: true },
    tipo: { type: String, required: true, enum: ['chasis', 'arma', 'escudo'] },
    fuerza_bono: { type: Number, required: true },
    defensa_bono: { type: Number, required: true },
    precio_lista: { type: Number, required: true, min: 0 },
    hp_actual: { type: Number, required: true, min: 0, max: 100 },
    hp_max: { type: Number, required: true, default: 100 },
    imagen_url: { type: String, required: true, trim: true },
    origen: { type: String, required: true, enum: ['FABRICA', 'CHATARRERIA'], default: 'FABRICA' },
  },
  {
    collection: 'piezas',
    timestamps: { createdAt: 'created_at', updatedAt: false },
    versionKey: false,
  }
);

export const Pieza =
  (mongoose.models.Pieza as mongoose.Model<IPieza>) ||
  mongoose.model<IPieza>('Pieza', piezaSchema);
