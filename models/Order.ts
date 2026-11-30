import mongoose, { Schema, models } from "mongoose";

const OrderSchema = new Schema(
  {
    accountId: {
      type: Schema.Types.ObjectId,
      ref: "Account",
      required: true,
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

    side: {
      type: String,
      enum: ["BUY", "SELL"],
    },

    quantity: {
      type: Number,
      min: Number.MIN_VALUE,
    },

    filledQuantity: {
      type: Number,
      min: 0,
    },

    reservedQuantity: {
      type: Number,
      default: 0,
      min: 0,
    },

    reservedAmount: {
      type: Number,
      default: 0,
      min: 0,
    },

    orderType: {
      type: String,
      enum: ["MARKET", "LIMIT", "STOP", "STOP_LIMIT"],
      default: "MARKET",
      required: true,
    },

    limitPrice: {
      type: Number,
      min: Number.MIN_VALUE,
    },

    triggerPrice: {
      type: Number,
      min: Number.MIN_VALUE,
    },

    averageExecutionPrice: {
      type: Number,
      min: 0,
    },

    rejectionReason: {
      type: String,
      trim: true,
    },

    submittedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },

    qty: {
      type: Number,
      required: true,
    },

    price: {
      type: Number,
      required: true,
    },

    mode: {
      type: String,
      enum: ["BUY", "SELL"],
      required: true,
    },

    status: {
      type: String,
      enum: [
        "CREATED",
        "OPEN",
        "PARTIALLY_FILLED",
        "FILLED",
        "COMPLETED",
        "REJECTED",
        "CANCELLED",
      ],
      default: "COMPLETED",
    },

    product: {
      type: String,
      enum: ["MIS", "CNC"],
      default: "CNC",
    },

    exchange: {
      type: String,
      enum: ["NSE", "BSE"],
      default: "NSE",
    },
  },
  { timestamps: true }
);

OrderSchema.index({ accountId: 1, createdAt: -1 });
OrderSchema.index({ accountId: 1, status: 1 });

const Order = models.Order || mongoose.model("Order", OrderSchema);

export default Order;
