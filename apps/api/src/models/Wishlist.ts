import { Schema, model, type HydratedDocument, type InferSchemaType } from "mongoose";
import { BABY_GENDERS } from "@fullfill/shared";

// Gifts live inside their wishlist: one read shows a whole list, and a gift
// can't outlive or wander from the list it belongs to.
const giftSchema = new Schema(
  {
    title: { type: String, required: true },
    description: { type: String, default: "" },
    imageUrl: { type: String },
    catalogGift: { type: Schema.Types.ObjectId, ref: "CatalogGift" },
    purchasedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    purchasedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

const wishlistSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true },
    description: { type: String, default: "" },
    gender: { type: String, enum: BABY_GENDERS, required: true },
    gifts: { type: [giftSchema], default: [] },
  },
  {
    timestamps: true,
    // Every save checks that nobody else saved this list in between, so two
    // gifters can't both claim the same gift.
    optimisticConcurrency: true,
  },
);

export type WishlistFields = InferSchemaType<typeof wishlistSchema>;
export type WishlistDoc = HydratedDocument<WishlistFields>;
export type GiftDoc = WishlistDoc["gifts"][number];
export const Wishlist = model("Wishlist", wishlistSchema);
