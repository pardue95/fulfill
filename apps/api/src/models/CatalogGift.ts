import { Schema, model, type HydratedDocument, type InferSchemaType } from "mongoose";

// The shared list of suggested gifts that mothers pick from.
const catalogGiftSchema = new Schema(
  {
    title: { type: String, required: true, unique: true },
    description: { type: String, default: "" },
    imageUrl: { type: String },
  },
  { timestamps: true },
);

export type CatalogGiftDoc = HydratedDocument<InferSchemaType<typeof catalogGiftSchema>>;
export const CatalogGift = model("CatalogGift", catalogGiftSchema);
