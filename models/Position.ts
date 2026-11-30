import mongoose, { Schema, models } from "mongoose";

const PositionSchema = new Schema(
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

    product: {
      type: String,
      required: true,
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

    averagePrice: {
      type: Number,
      min: Number.MIN_VALUE,
    },

    realizedPnL: {
      type: Number,
      default: 0,
    },

    unrealizedPnL: {
      type: Number,
      default: 0,
    },

    lastPrice: {
      type: Number,
      min: Number.MIN_VALUE,
    },

    openedAt: {
      type: Date,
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

PositionSchema.index(
  { accountId: 1, instrumentId: 1, product: 1 },
  {
    unique: true,
    partialFilterExpression: { instrumentId: { $type: "objectId" } },
  }
);

const Position =
  models.Position || mongoose.model("Position", PositionSchema);

export default Position;
