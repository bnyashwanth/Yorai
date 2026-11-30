import mongoose, { Schema, models } from "mongoose";

const FundSchema = new Schema(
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
      unique: true,
      index: true,
    },

    availableMargin: {
      type: Number,
      default: 0,
    },

    usedMargin: {
      type: Number,
      default: 0,
    },

    availableCash: {
      type: Number,
      default: 0,
    },

    openingBalance: {
      type: Number,
      default: 0,
    },

    payin: {
      type: Number,
      default: 0,
    },
    payout: {
      type: Number,
      default: 0,
    },
    realizedPnL: {
      type: Number,
      default: 0,
    },
    charges: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

FundSchema.index(
  { accountId: 1 },
  {
    unique: true,
    partialFilterExpression: { accountId: { $type: "objectId" } },
  }
);

const Fund = models.Fund || mongoose.model("Fund", FundSchema);

export default Fund;
