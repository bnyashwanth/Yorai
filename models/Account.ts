import mongoose, { Schema, models } from "mongoose";

const AccountSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    name: {
      type: String,
      default: "Primary Paper Account",
      required: true,
    },
    type: {
      type: String,
      enum: ["SIMULATED", "BROKER"],
      default: "SIMULATED",
      required: true,
    },
    baseCurrency: {
      type: String,
      default: "INR",
      required: true,
    },
    status: {
      type: String,
      enum: ["ACTIVE", "SUSPENDED", "CLOSED"],
      default: "ACTIVE",
      required: true,
      index: true,
    },
  },
  { timestamps: true }
);

const Account = models.Account || mongoose.model("Account", AccountSchema);

export default Account;
