import { Schema, model, type HydratedDocument, type InferSchemaType } from "mongoose";
import { ROLES } from "@fullfill/shared";

const userSchema = new Schema(
  {
    username: { type: String, required: true, trim: true },
    // Lower-cased copy so "Maria" and "maria" can't both exist.
    usernameKey: { type: String, required: true, unique: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, required: true },
  },
  { timestamps: true },
);

userSchema.pre("validate", function () {
  if (this.username) this.usernameKey = this.username.toLowerCase();
});

export type UserFields = InferSchemaType<typeof userSchema>;
export type UserDoc = HydratedDocument<UserFields>;
export const User = model("User", userSchema);
