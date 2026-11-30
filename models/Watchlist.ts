import mongoose, { Schema, models } from "mongoose";

const WatchlistSchema = new Schema(
  {
    accountId: {
      type: Schema.Types.ObjectId,
      ref: "Account",
      required: true,
      unique: true,
    },
    instrumentIds: {
      type: [{ type: Schema.Types.ObjectId, ref: "Instrument" }],
      default: [],
    },
  },
  { timestamps: true }
);

const Watchlist = models.Watchlist || mongoose.model("Watchlist", WatchlistSchema);

export default Watchlist;
