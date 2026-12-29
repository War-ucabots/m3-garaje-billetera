import mongoose from 'mongoose';

export interface IJugador {
  _id: mongoose.Types.ObjectId;
  alias: string;
  email: string;
  saldo: number;
  nivel: number;
  garaje_id: mongoose.Types.ObjectId;
  rescate_utilizado: boolean;
  created_at: Date;
  updated_at: Date;
}

const jugadorSchema = new mongoose.Schema<IJugador>(
  {
    alias: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true, unique: true },
    saldo: { type: Number, required: true, default: 1000, min: 0 },
    nivel: { type: Number, required: true, default: 1, min: 1 },
    garaje_id: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      default: () => new mongoose.Types.ObjectId(),
    },
    rescate_utilizado: { type: Boolean, required: true, default: false },
  },
  {
    collection: 'jugadores',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    versionKey: false,
  }
);

export const Jugador =
  (mongoose.models.Jugador as mongoose.Model<IJugador>) ||
  mongoose.model<IJugador>('Jugador', jugadorSchema);
