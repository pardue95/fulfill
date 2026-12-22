import { z } from "zod";

const BABY_GENDERS = ["girl", "boy", "surprise"] as const;
const ROLES = ["mother", "gifter"] as const;

const trimmed = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .min(min, min === 1 ? `${label} can't be empty` : `${label} must be at least ${min} characters`)
    .max(max, `${label} must be at most ${max} characters`);

export const signUpInput = z.object({
  username: trimmed(3, 30, "Username").regex(
    /^[A-Za-z0-9_.-]+$/,
    "Username can only use letters, numbers, dots, dashes and underscores",
  ),
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address")),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(200, "Password must be at most 200 characters"),
  role: z.enum(ROLES),
});
export type SignUpInput = z.infer<typeof signUpInput>;

export const logInInput = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address")),
  password: z.string().min(1, "Enter your password").max(200),
});

export const wishlistInput = z.object({
  title: trimmed(1, 100, "Title"),
  description: trimmed(0, 500, "Description").default(""),
  gender: z.enum(BABY_GENDERS),
});
export type WishlistInput = z.infer<typeof wishlistInput>;

export const wishlistUpdate = wishlistInput.partial();

export const giftInput = z.object({
  title: trimmed(1, 100, "Gift name"),
  description: trimmed(0, 300, "Gift description").default(""),
  imageUrl: z
    .url({ protocol: /^https$/, message: "Image address must start with https://" })
    .max(2000)
    .optional(),
});
export type GiftInput = z.infer<typeof giftInput>;
