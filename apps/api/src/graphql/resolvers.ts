import mongoose, { type Types } from "mongoose";
import { GraphQLError } from "graphql";
import { LIMITS, giftInput, logInInput, signUpInput, wishlistInput, wishlistUpdate } from "@fullfill/shared";
import { CatalogGift, User, Wishlist, type GiftDoc, type UserDoc, type WishlistDoc } from "../models/index.js";
import { DUMMY_HASH, hashPassword, verifyPassword } from "../auth/password.js";
import { endSession, startSession } from "../auth/session.js";
import { AttemptLimiter } from "../auth/rateLimit.js";
import { health } from "../health.js";
import { requireUser, type Context } from "./context.js";
import { badInput, checkId, forbidden, notFound, parseInput, tooManyAttempts } from "./errors.js";

// 10 log-in or sign-up attempts per address per 15 minutes.
export const authLimiter = new AttemptLimiter(10, 15 * 60 * 1000);

const sameId = (a: Types.ObjectId | string | null | undefined, b: string | null | undefined) =>
  a != null && b != null && String(a) === b;

async function findWishlist(id: string): Promise<WishlistDoc> {
  const wishlist = await Wishlist.findById(checkId(id, "wishlist"));
  if (!wishlist) throw notFound("wishlist");
  return wishlist;
}

async function findOwnWishlist(id: string, ctx: Context): Promise<WishlistDoc> {
  const me = requireUser(ctx);
  const wishlist = await findWishlist(id);
  if (!sameId(wishlist.owner, me.id)) throw forbidden("You can only change your own wishlists.");
  return wishlist;
}

const isDuplicateKey = (err: unknown) =>
  typeof err === "object" && err !== null && (err as { code?: unknown }).code === 11000;

/** Retries a read-change-save when someone else saved the same wishlist in between. */
async function withRetry<T>(work: () => Promise<T>): Promise<T> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await work();
    } catch (err) {
      if (!(err instanceof mongoose.Error.VersionError)) throw err;
    }
  }
  throw new GraphQLError("This wishlist was changing while you saved. Please try again.", {
    extensions: { code: "CONFLICT" },
  });
}

export const resolvers = {
  Role: { MOTHER: "mother", GIFTER: "gifter" },
  BabyGender: { GIRL: "girl", BOY: "boy", SURPRISE: "surprise" },

  User: {
    email: (user: UserDoc, _args: unknown, ctx: Context) => (sameId(user._id, ctx.user?.id) ? user.email : null),
    wishlists: (user: UserDoc) => Wishlist.find({ owner: user._id }).sort({ createdAt: -1 }).exec(),
  },

  Wishlist: {
    owner: async (wishlist: WishlistDoc) => {
      const owner = await User.findById(wishlist.owner);
      if (!owner) throw notFound("user");
      return owner;
    },
    isMine: (wishlist: WishlistDoc, _args: unknown, ctx: Context) => sameId(wishlist.owner, ctx.user?.id),
    giftCount: (wishlist: WishlistDoc) => wishlist.gifts.length,
    unpurchasedCount: (wishlist: WishlistDoc) => wishlist.gifts.filter((gift) => !gift.purchasedBy).length,
    createdAt: (wishlist: WishlistDoc) => wishlist.createdAt.toISOString(),
  },

  Gift: {
    purchased: (gift: GiftDoc) => gift.purchasedBy != null,
    purchasedByMe: (gift: GiftDoc, _args: unknown, ctx: Context) => sameId(gift.purchasedBy, ctx.user?.id),
  },

  Query: {
    hello: () => "Hello from the FULLfill API",
    health: () => {
      const status = health();
      return { ...status, database: status.database.replace("-", "_") };
    },
    me: (_: unknown, _args: unknown, ctx: Context) => (ctx.user ? User.findById(ctx.user.id).exec() : null),
    user: (_: unknown, { id }: { id: string }, ctx: Context) => {
      requireUser(ctx);
      return User.findById(checkId(id, "user")).exec();
    },
    wishlist: async (_: unknown, { id }: { id: string }) =>
      mongoose.isValidObjectId(id) ? Wishlist.findById(id).exec() : null,
    wishlists: (_: unknown, _args: unknown, ctx: Context) => {
      requireUser(ctx);
      return Wishlist.find().sort({ createdAt: -1 }).limit(200).exec();
    },
    catalog: () => CatalogGift.find().sort({ title: 1 }).exec(),
  },

  Mutation: {
    signUp: async (_: unknown, { input }: { input: unknown }, ctx: Context) => {
      if (!authLimiter.allow(`signup:${ctx.ip}`)) throw tooManyAttempts();
      const { username, email, password, role } = parseInput(signUpInput, input);
      try {
        const user = await User.create({ username, email, role, passwordHash: await hashPassword(password) });
        await startSession(ctx.res, { id: user.id, role: user.role }, ctx.session);
        ctx.user = { id: user.id, role: user.role };
        return user;
      } catch (err) {
        if (isDuplicateKey(err)) {
          // Database servers word duplicate-key errors differently, so ask which one is taken.
          throw (await User.exists({ email }))
            ? badInput("That email already has an account. Try logging in.", "email")
            : badInput("That username is taken.", "username");
        }
        throw err;
      }
    },

    logIn: async (_: unknown, args: { email: string; password: string }, ctx: Context) => {
      const { email, password } = parseInput(logInInput, args);
      const limitKey = `login:${ctx.ip}:${email}`;
      if (!authLimiter.allow(limitKey)) throw tooManyAttempts();

      const user = await User.findOne({ email }).select("+passwordHash");
      const ok = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
      if (!user || !ok) throw badInput("Email or password is incorrect.");

      authLimiter.reset(limitKey);
      await startSession(ctx.res, { id: user.id, role: user.role }, ctx.session);
      ctx.user = { id: user.id, role: user.role };
      return user;
    },

    logOut: (_: unknown, _args: unknown, ctx: Context) => {
      endSession(ctx.res, ctx.session);
      ctx.user = null;
      return true;
    },

    createWishlist: async (_: unknown, { input }: { input: unknown }, ctx: Context) => {
      const me = requireUser(ctx);
      if (me.role !== "mother") throw forbidden("Only expecting mothers can create wishlists.");
      const fields = parseInput(wishlistInput, input);
      if ((await Wishlist.countDocuments({ owner: me.id })) >= LIMITS.wishlistsPerUser) {
        throw badInput(`You can have at most ${LIMITS.wishlistsPerUser} wishlists.`);
      }
      return Wishlist.create({ ...fields, owner: me.id });
    },

    updateWishlist: (_: unknown, { id, input }: { id: string; input: unknown }, ctx: Context) =>
      withRetry(async () => {
        const wishlist = await findOwnWishlist(id, ctx);
        const changes = parseInput(wishlistUpdate, input);
        for (const [field, value] of Object.entries(changes)) {
          if (value !== undefined) wishlist.set(field, value);
        }
        return wishlist.save();
      }),

    deleteWishlist: async (_: unknown, { id }: { id: string }, ctx: Context) => {
      const wishlist = await findOwnWishlist(id, ctx);
      await wishlist.deleteOne();
      return true;
    },

    addCatalogGift: async (_: unknown, args: { wishlistId: string; catalogGiftId: string }, ctx: Context) => {
      const item = await CatalogGift.findById(checkId(args.catalogGiftId, "catalog gift"));
      if (!item) throw notFound("catalog gift");
      return withRetry(async () => {
        const wishlist = await findOwnWishlist(args.wishlistId, ctx);
        if (wishlist.gifts.length >= LIMITS.giftsPerWishlist) {
          throw badInput(`A wishlist can hold at most ${LIMITS.giftsPerWishlist} gifts.`);
        }
        wishlist.gifts.push({
          title: item.title,
          description: item.description,
          imageUrl: item.imageUrl,
          catalogGift: item._id,
        });
        return wishlist.save();
      });
    },

    addCustomGift: (_: unknown, { wishlistId, input }: { wishlistId: string; input: unknown }, ctx: Context) =>
      withRetry(async () => {
        const wishlist = await findOwnWishlist(wishlistId, ctx);
        const fields = parseInput(giftInput, input);
        if (wishlist.gifts.length >= LIMITS.giftsPerWishlist) {
          throw badInput(`A wishlist can hold at most ${LIMITS.giftsPerWishlist} gifts.`);
        }
        wishlist.gifts.push(fields);
        return wishlist.save();
      }),

    removeGift: (_: unknown, { wishlistId, giftId }: { wishlistId: string; giftId: string }, ctx: Context) =>
      withRetry(async () => {
        const wishlist = await findOwnWishlist(wishlistId, ctx);
        const gift = wishlist.gifts.id(checkId(giftId, "gift"));
        if (!gift) throw notFound("gift");
        gift.deleteOne();
        return wishlist.save();
      }),

    setGiftPurchased: (
      _: unknown,
      { wishlistId, giftId, purchased }: { wishlistId: string; giftId: string; purchased: boolean },
      ctx: Context,
    ) =>
      withRetry(async () => {
        const me = requireUser(ctx);
        const wishlist = await findWishlist(wishlistId);
        if (sameId(wishlist.owner, me.id)) throw forbidden("You can't mark gifts on your own wishlist.");
        const gift = wishlist.gifts.id(checkId(giftId, "gift"));
        if (!gift) throw notFound("gift");

        const markedByMe = sameId(gift.purchasedBy, me.id);
        if (gift.purchasedBy && !markedByMe) {
          throw forbidden(
            purchased ? "Someone else has already bought this gift." : "Only the person who marked this gift can undo it.",
          );
        }
        if (purchased !== markedByMe) {
          gift.purchasedBy = purchased ? new mongoose.Types.ObjectId(me.id) : null;
          gift.purchasedAt = purchased ? new Date() : null;
          await wishlist.save();
        }
        return gift;
      }),
  },
};
