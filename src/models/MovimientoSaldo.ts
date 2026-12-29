import mongoose from 'mongoose';

export type TipoOperacionSaldo = 'DEBITO' | 'CREDITO';

export interface IMovimientoSaldo {
  _id: mongoose.Types.ObjectId;
  jugador_id: mongoose.Types.ObjectId;
  monto: number;
  operacion: TipoOperacionSaldo;
  concepto: string;
  saldo_anterior: number;
  nuevo_saldo: number;
  referencia_operacion?: string;
  created_at: Date;
}

const movimientoSaldoSchema = new mongoose.Schema<IMovimientoSaldo>(
  {
    jugador_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Jugador',
      required: true,
      index: true,
    },
    monto: { type: Number, required: true, min: 0.01 },
    operacion: { type: String, required: true, enum: ['DEBITO', 'CREDITO'] },
    concepto: { type: String, required: true, trim: true },
    saldo_anterior: { type: Number, required: true, min: 0 },
    nuevo_saldo: { type: Number, required: true, min: 0 },
    referencia_operacion: { type: String, required: false, trim: true },
  },
  {
    collection: 'movimientos_saldo',
    timestamps: { createdAt: 'created_at', updatedAt: false },
    versionKey: false,
  }
);

movimientoSaldoSchema.index(
  { jugador_id: 1, referencia_operacion: 1 },
  {
    unique: true,
    partialFilterExpression: { referencia_operacion: { $type: 'string' } },
  }
);

export const MovimientoSaldo =
  (mongoose.models.MovimientoSaldo as mongoose.Model<IMovimientoSaldo>) ||
  mongoose.model<IMovimientoSaldo>('MovimientoSaldo', movimientoSaldoSchema);
