import mongoose, { Schema, models } from "mongoose";

const InstrumentSchema = new Schema(
  {
    symbol: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    exchange: {
      type: String,
      enum: ["NSE", "BSE"],
      default: "NSE",
      required: true,
    },
    type: {
      type: String,
      enum: ["EQUITY", "INDEX"],
      default: "EQUITY",
      required: true,
    },
    currency: {
      type: String,
      default: "INR",
      required: true,
      uppercase: true,
      trim: true,
    },
    basePrice: {
      type: Number,
      required: true,
      min: Number.MIN_VALUE,
    },
    tickSize: {
      type: Number,
      default: 0.05,
      min: Number.MIN_VALUE,
      required: true,
    },
    lotSize: {
      type: Number,
      default: 1,
      min: 1,
      validate: Number.isInteger,
      required: true,
    },
    status: {
      type: String,
      enum: ["ACTIVE", "HALTED"],
      default: "ACTIVE",
      required: true,
      index: true,
    },
  },
  { timestamps: true }
);

const Instrument = models.Instrument || mongoose.model("Instrument", InstrumentSchema);

export default Instrument;
