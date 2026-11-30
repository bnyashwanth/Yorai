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

const Position =
  models.Position || mongoose.model("Position", PositionSchema);

export default Position;
