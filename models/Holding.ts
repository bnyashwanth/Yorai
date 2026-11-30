import mongoose, { Schema, models } from "mongoose";

const HoldingSchema = new Schema(
  {
    accountId: {
      type: Schema.Types.ObjectId,
      ref: "Account",
      required: true,
      index: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    instrumentId: {
      type: Schema.Types.ObjectId,
      ref: "Instrument",
    },

    symbol: {
      type: String,
      uppercase: true,
      trim: true,
    },

    quantity: {
      type: Number,
      min: Number.MIN_VALUE,
    },

    reservedQuantity: {
      type: Number,
      default: 0,
      min: 0,
    },

    averageCost: {
      type: Number,
      min: Number.MIN_VALUE,
    },

    currentPrice: {
      type: Number,
      min: Number.MIN_VALUE,
    },

    marketValue: {
      type: Number,
      min: 0,
    },

    realizedPnL: {
      type: Number,
      default: 0,
    },

    unrealizedPnL: {
      type: Number,
      default: 0,
    },

    qty: {
      type: Number,
      required: true,
    },

    avg: {
      type: Number,
      required: true,
    },

    price: {
      type: Number,
      required: true,
    },

    net: {
      type: String,
      required: true,
    },

    day: {
      type: String,
      required: true,
    },

    isLoss: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

HoldingSchema.index(
  { accountId: 1, instrumentId: 1 },
  {
    unique: true,
    partialFilterExpression: { instrumentId: { $type: "objectId" } },
  }
);

const Holding =
  models.Holding || mongoose.model("Holding", HoldingSchema);

export default Holding;
