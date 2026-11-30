import mongoose, { Schema, models } from "mongoose";

const FundSchema = new Schema(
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
  },
  { timestamps: true }
);

const Fund = models.Fund || mongoose.model("Fund", FundSchema);

export default Fund;
