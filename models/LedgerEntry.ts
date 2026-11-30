import mongoose, { Schema, models } from "mongoose";

const LedgerEntrySchema = new Schema(
  {
    accountId: {
      type: Schema.Types.ObjectId,
      ref: "Account",
      required: true,
    },
    type: {
      type: String,
      enum: [
        "DEPOSIT",
        "WITHDRAWAL",
        "ORDER_HOLD",
        "ORDER_RELEASE",
        "TRADE_DEBIT",
        "TRADE_CREDIT",
        "FEE",
        "REALIZED_PNL",
        "ADJUSTMENT",
      ],
      required: true,
    },
    amount: {
      type: Number,
      required: true,
    },
    currency: {
      type: String,
      default: "INR",
      required: true,
      uppercase: true,
      trim: true,
    },
    referenceType: {
      type: String,
      enum: ["ORDER", "EXECUTION", "FUND"],
      required: true,
    },
    referenceId: {
      type: Schema.Types.ObjectId,
      required: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      immutable: true,
      required: true,
    },
  },
  { timestamps: { createdAt: false, updatedAt: false } }
);

LedgerEntrySchema.index({ accountId: 1, createdAt: -1 });

LedgerEntrySchema.pre("save", function preventExistingEntryChanges() {
  if (!this.isNew) {
    throw new Error("Ledger entries are append-only.");
  }
});

LedgerEntrySchema.pre(
  "deleteOne",
  { document: true, query: false },
  function preventDocumentDeletion() {
    throw new Error("Ledger entries are append-only.");
  }
);

for (const operation of [
  "updateOne",
  "updateMany",
  "findOneAndUpdate",
  "findOneAndReplace",
  "replaceOne",
  "deleteOne",
  "deleteMany",
  "findOneAndDelete",
] as const) {
  LedgerEntrySchema.pre(operation, function preventLedgerMutation() {
    throw new Error("Ledger entries are append-only.");
  });
}

const LedgerEntry =
  models.LedgerEntry || mongoose.model("LedgerEntry", LedgerEntrySchema);

export default LedgerEntry;
