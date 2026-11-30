import mongoose, { Schema, models } from "mongoose";

const ExecutionSchema = new Schema(
  {
    accountId: {
      type: Schema.Types.ObjectId,
      ref: "Account",
      required: true,
    },
    orderId: {
      type: Schema.Types.ObjectId,
      ref: "Order",
      required: true,
      index: true,
    },
    instrumentId: {
      type: Schema.Types.ObjectId,
      ref: "Instrument",
      required: true,
      index: true,
    },
    symbol: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    side: {
      type: String,
      enum: ["BUY", "SELL"],
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: Number.MIN_VALUE,
    },
    price: {
      type: Number,
      required: true,
      min: Number.MIN_VALUE,
    },
    fees: {
      type: Number,
      default: 0,
      min: 0,
      required: true,
    },
    executedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
    source: {
      type: String,
      enum: ["SIMULATOR", "BROKER"],
      default: "SIMULATOR",
      required: true,
    },
    metadata: Schema.Types.Mixed,
  },
  { timestamps: true }
);

ExecutionSchema.index({ accountId: 1, orderId: 1 });
ExecutionSchema.index({ accountId: 1, executedAt: -1 });

const Execution = models.Execution || mongoose.model("Execution", ExecutionSchema);

export default Execution;
