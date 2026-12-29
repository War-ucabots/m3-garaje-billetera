import mongoose from 'mongoose';

export interface IRobot {
  _id: mongoose.Types.ObjectId;
  jugador_id: mongoose.Types.ObjectId;
  nombre_robot: string;
  chasis_pieza_id: mongoose.Types.ObjectId;
  armas_ids: mongoose.Types.ObjectId[];
  escudo_id: mongoose.Types.ObjectId | null;
  hp_actual: number;
  hp_max: number;
  created_at: Date;
  updated_at: Date;
}

const robotSchema = new mongoose.Schema<IRobot>(
  {
    jugador_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Jugador',
      required: true,
      index: true,
    },
    nombre_robot: { type: String, required: true, trim: true },
    chasis_pieza_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Pieza',
      required: true,
    },
    armas_ids: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Pieza' }],
      required: true,
      default: [],
      validate: {
        validator: (arr: mongoose.Types.ObjectId[]) => arr.length <= 2,
        message: 'Un robot puede equipar máximo 2 armas.',
      },
    },
    escudo_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Pieza',
      required: false,
      default: null,
    },
    hp_actual: { type: Number, required: true, min: 0, max: 100 },
    hp_max: { type: Number, required: true, default: 100 },
  },
  {
    collection: 'robots',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    versionKey: false,
  }
);

export const Robot =
  (mongoose.models.Robot as mongoose.Model<IRobot>) ||
  mongoose.model<IRobot>('Robot', robotSchema);
