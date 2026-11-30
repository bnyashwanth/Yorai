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
  },
  { timestamps: true }
);

const Holding =
  models.Holding || mongoose.model("Holding", HoldingSchema);

export default Holding;
