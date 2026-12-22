import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { CatalogGift } from "../src/models/index.js";
import { authLimiter } from "../src/graphql/resolvers.js";
import { gql, signUp, startTestApp, type Agent } from "./helpers.js";

let testApp: Awaited<ReturnType<typeof startTestApp>>;

beforeAll(async () => {
  testApp = await startTestApp();
});
afterAll(async () => {
  await testApp.stop();
});
beforeEach(() => {
  // Each test signs up several users from the same address.
  (authLimiter as unknown as { attempts: Map<string, number[]> }).attempts.clear();
});

const CREATE = `mutation($input: WishlistInput!) { createWishlist(input: $input) { id title gender giftCount } }`;
const ADD_CUSTOM = `mutation($w: ID!, $input: GiftInput!) { addCustomGift(wishlistId: $w, input: $input) { gifts { id title } } }`;
const MARK = `mutation($w: ID!, $g: ID!, $p: Boolean!) { setGiftPurchased(wishlistId: $w, giftId: $g, purchased: $p) { purchased purchasedByMe } }`;
const VIEW = `query($id: ID!) { wishlist(id: $id) { title isMine giftCount unpurchasedCount owner { username email } gifts { id title purchased purchasedByMe } } }`;

/** A mother with one wishlist of two gifts, plus two logged-in gifters. */
async function registryWithGifts() {
  const mother = testApp.client();
  const gifter = testApp.client();
  const gifter2 = testApp.client();
  await signUp(mother, "MOTHER");
  await signUp(gifter, "GIFTER");
  await signUp(gifter2, "GIFTER");

  const created = await gql(mother, CREATE, { input: { title: "Baby Garcia", gender: "GIRL" } });
  const wishlistId: string = created.data!.createWishlist.id;
  await gql(mother, ADD_CUSTOM, { w: wishlistId, input: { title: "Crib" } });
  const added = await gql(mother, ADD_CUSTOM, { w: wishlistId, input: { title: "Stroller" } });
  const [crib, stroller] = added.data!.addCustomGift.gifts.map((g: { id: string }) => g.id);
  return { mother, gifter, gifter2, wishlistId, crib: crib as string, stroller: stroller as string };
}

describe("accounts", () => {
  it("signs up with a secure session cookie and remembers who you are", async () => {
    const client = testApp.client();
    const res = await gql(
      client,
      `mutation { signUp(input: { username: "Maria", email: "Maria@Example.com ", password: "long enough pw", role: MOTHER }) { username email role } }`,
    );
    expect(res.data!.signUp).toEqual({ username: "Maria", email: "maria@example.com", role: "MOTHER" });
    expect(res.cookie).toMatch(/fullfill_session=.+; Max-Age=604800; Path=\/; HttpOnly; SameSite=Lax/);

    const me = await gql(client, `{ me { username role } }`);
    expect(me.data!.me).toEqual({ username: "Maria", role: "MOTHER" });
  });

  it("stores the password hashed, never as typed", async () => {
    const client = testApp.client();
    await signUp(client, "GIFTER", "hashcheck");
    const { User } = await import("../src/models/index.js");
    const user = await User.findOne({ usernameKey: "hashcheck" }).select("+passwordHash");
    expect(user!.passwordHash).toMatch(/^scrypt\$/);
    expect(user!.passwordHash).not.toContain("correct horse battery");
  });

  it("rejects a duplicate email or username, ignoring letter case", async () => {
    await signUp(testApp.client(), "GIFTER", "dupe");
    const sameEmail = await gql(
      testApp.client(),
      `mutation { signUp(input: { username: "other", email: "DUPE@example.com", password: "long enough pw", role: GIFTER }) { id } }`,
    );
    expect(sameEmail.error).toMatchObject({ code: "BAD_USER_INPUT", message: expect.stringMatching(/already has an account/) });
    const sameName = await gql(
      testApp.client(),
      `mutation { signUp(input: { username: "Dupe", email: "x@example.com", password: "long enough pw", role: GIFTER }) { id } }`,
    );
    expect(sameName.error?.message).toMatch(/username is taken/);
  });

  it("validates sign-up input", async () => {
    const res = await gql(
      testApp.client(),
      `mutation { signUp(input: { username: "ok_name", email: "ok@example.com", password: "short", role: GIFTER }) { id } }`,
    );
    expect(res.error).toMatchObject({ code: "BAD_USER_INPUT", message: "Password must be at least 8 characters" });
  });

  it("logs in, and gives the same answer for a wrong email and a wrong password", async () => {
    await signUp(testApp.client(), "GIFTER", "loginuser");
    const LOGIN = `mutation($e: String!, $p: String!) { logIn(email: $e, password: $p) { username } }`;
    const good = testApp.client();
    const ok = await gql(good, LOGIN, { e: "loginuser@example.com", p: "correct horse battery" });
    expect(ok.data!.logIn.username).toBe("loginuser");
    expect((await gql(good, `{ me { username } }`)).data!.me.username).toBe("loginuser");

    const wrongPw = await gql(testApp.client(), LOGIN, { e: "loginuser@example.com", p: "wrong password" });
    const wrongEmail = await gql(testApp.client(), LOGIN, { e: "nobody@example.com", p: "wrong password" });
    expect(wrongPw.error?.message).toBe("Email or password is incorrect.");
    expect(wrongEmail.error?.message).toBe(wrongPw.error?.message);
  });

  it("limits repeated log-in attempts", async () => {
    const client = testApp.client();
    const LOGIN = `mutation { logIn(email: "victim@example.com", password: "guess") { id } }`;
    for (let i = 0; i < 10; i++) await gql(client, LOGIN);
    const blocked = await gql(client, LOGIN);
    expect(blocked.error?.code).toBe("TOO_MANY_REQUESTS");
  });

  it("logs out by clearing the cookie", async () => {
    const client = testApp.client();
    await signUp(client, "GIFTER");
    const out = await gql(client, `mutation { logOut }`);
    expect(out.cookie).toMatch(/fullfill_session=; Max-Age=0/);
    expect((await gql(client, `{ me { id } }`)).data!.me).toBeNull();
  });

  it("ignores a forged session cookie", async () => {
    const client = testApp.client();
    const res = await client
      .post("/graphql")
      .set("content-type", "application/json")
      .set("cookie", "fullfill_session=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4Iiwicm9sZSI6Im1vdGhlciJ9.bad")
      .send({ query: "{ me { id } }" });
    expect(res.body.data.me).toBeNull();
  });
});

describe("wishlists", () => {
  it("lets only mothers create wishlists, and only when logged in", async () => {
    const gifter = testApp.client();
    await signUp(gifter, "GIFTER");
    const asGifter = await gql(gifter, CREATE, { input: { title: "Mine", gender: "BOY" } });
    expect(asGifter.error).toMatchObject({ code: "FORBIDDEN", message: "Only expecting mothers can create wishlists." });

    const anonymous = await gql(testApp.client(), CREATE, { input: { title: "Mine", gender: "BOY" } });
    expect(anonymous.error?.code).toBe("UNAUTHENTICATED");
  });

  it("creates, updates and deletes your own wishlist", async () => {
    const mother = testApp.client();
    await signUp(mother, "MOTHER");
    const created = await gql(mother, CREATE, { input: { title: "  Baby Lee  ", gender: "SURPRISE" } });
    expect(created.data!.createWishlist).toMatchObject({ title: "Baby Lee", gender: "SURPRISE", giftCount: 0 });
    const id = created.data!.createWishlist.id;

    const updated = await gql(mother, `mutation($id: ID!) { updateWishlist(id: $id, input: { title: "Baby Lee!" }) { title gender } }`, { id });
    expect(updated.data!.updateWishlist).toEqual({ title: "Baby Lee!", gender: "SURPRISE" });

    const mine = await gql(mother, `{ me { wishlists { id } } }`);
    expect(mine.data!.me.wishlists).toEqual([{ id }]);

    expect((await gql(mother, `mutation($id: ID!) { deleteWishlist(id: $id) }`, { id })).data!.deleteWishlist).toBe(true);
    expect((await gql(mother, VIEW, { id })).data!.wishlist).toBeNull();
  });

  it("stops anyone else from changing a wishlist", async () => {
    const { gifter, wishlistId, crib } = await registryWithGifts();
    const otherMother = testApp.client();
    await signUp(otherMother, "MOTHER");

    for (const client of [gifter, otherMother]) {
      const attempts = [
        gql(client, ADD_CUSTOM, { w: wishlistId, input: { title: "Junk" } }),
        gql(client, `mutation($w: ID!, $g: ID!) { removeGift(wishlistId: $w, giftId: $g) { id } }`, { w: wishlistId, g: crib }),
        gql(client, `mutation($w: ID!) { updateWishlist(id: $w, input: { title: "Hacked" }) { id } }`, { w: wishlistId }),
        gql(client, `mutation($w: ID!) { deleteWishlist(id: $w) }`, { w: wishlistId }),
      ];
      for (const res of await Promise.all(attempts)) {
        expect(res.error).toMatchObject({ code: "FORBIDDEN", message: "You can only change your own wishlists." });
      }
    }
    expect((await gql(gifter, VIEW, { id: wishlistId })).data!.wishlist.title).toBe("Baby Garcia");
  });

  it("adds gifts from the catalog, copying the item onto the wishlist", async () => {
    const item = await CatalogGift.create({ title: "Bouncer seat", description: "Gentle vibration" });
    const mother = testApp.client();
    await signUp(mother, "MOTHER");
    const w = (await gql(mother, CREATE, { input: { title: "List", gender: "BOY" } })).data!.createWishlist.id;
    const ADD = `mutation($w: ID!, $c: ID!) { addCatalogGift(wishlistId: $w, catalogGiftId: $c) { gifts { title description } } }`;
    await gql(mother, ADD, { w, c: item.id });
    const twice = await gql(mother, ADD, { w, c: item.id });
    expect(twice.data!.addCatalogGift.gifts).toEqual([
      { title: "Bouncer seat", description: "Gentle vibration" },
      { title: "Bouncer seat", description: "Gentle vibration" },
    ]);
    const catalog = await gql(mother, `{ catalog { title } }`);
    expect(catalog.data!.catalog).toContainEqual({ title: "Bouncer seat" });
  });

  it("removes a gift from your own wishlist", async () => {
    const { mother, wishlistId, stroller } = await registryWithGifts();
    const res = await gql(mother, `mutation($w: ID!, $g: ID!) { removeGift(wishlistId: $w, giftId: $g) { gifts { title } } }`, {
      w: wishlistId,
      g: stroller,
    });
    expect(res.data!.removeGift.gifts).toEqual([{ title: "Crib" }]);
  });

  it("validates gift input", async () => {
    const { mother, wishlistId } = await registryWithGifts();
    const res = await gql(mother, ADD_CUSTOM, { w: wishlistId, input: { title: "Lamp", imageUrl: "http://insecure.example.com/x.png" } });
    expect(res.error).toMatchObject({ code: "BAD_USER_INPUT", message: "Image address must start with https://" });
  });

  it("treats a malformed or unknown id as not found", async () => {
    const mother = testApp.client();
    await signUp(mother, "MOTHER");
    expect((await gql(mother, VIEW, { id: "not-an-id" })).data!.wishlist).toBeNull();
    const res = await gql(mother, ADD_CUSTOM, { w: "64b000000000000000000000", input: { title: "x" } });
    expect(res.error?.code).toBe("NOT_FOUND");
  });
});

describe("marking gifts as purchased", () => {
  it("lets a gifter mark a gift, and only that gifter undo it", async () => {
    const { gifter, gifter2, wishlistId, crib } = await registryWithGifts();

    const marked = await gql(gifter, MARK, { w: wishlistId, g: crib, p: true });
    expect(marked.data!.setGiftPurchased).toEqual({ purchased: true, purchasedByMe: true });

    const stolen = await gql(gifter2, MARK, { w: wishlistId, g: crib, p: false });
    expect(stolen.error?.message).toBe("Only the person who marked this gift can undo it.");
    const doubled = await gql(gifter2, MARK, { w: wishlistId, g: crib, p: true });
    expect(doubled.error?.message).toBe("Someone else has already bought this gift.");

    const undone = await gql(gifter, MARK, { w: wishlistId, g: crib, p: false });
    expect(undone.data!.setGiftPurchased).toEqual({ purchased: false, purchasedByMe: false });
  });

  it("doesn't let a mother mark gifts on her own list", async () => {
    const { mother, wishlistId, crib } = await registryWithGifts();
    const res = await gql(mother, MARK, { w: wishlistId, g: crib, p: true });
    expect(res.error).toMatchObject({ code: "FORBIDDEN", message: "You can't mark gifts on your own wishlist." });
  });

  it("needs a login to mark a gift", async () => {
    const { wishlistId, crib } = await registryWithGifts();
    const res = await gql(testApp.client(), MARK, { w: wishlistId, g: crib, p: true });
    expect(res.error?.code).toBe("UNAUTHENTICATED");
  });

  it("shows everyone what's bought, but never who bought it", async () => {
    const { mother, gifter, gifter2, wishlistId, crib } = await registryWithGifts();
    await gql(gifter, MARK, { w: wishlistId, g: crib, p: true });

    const asOther = (await gql(gifter2, VIEW, { id: wishlistId })).data!.wishlist;
    expect(asOther).toMatchObject({ isMine: false, giftCount: 2, unpurchasedCount: 1 });
    expect(asOther.gifts[0]).toMatchObject({ title: "Crib", purchased: true, purchasedByMe: false });

    const asMother = (await gql(mother, VIEW, { id: wishlistId })).data!.wishlist;
    expect(asMother).toMatchObject({ isMine: true, unpurchasedCount: 1 });
    expect(asMother.gifts[0]).toMatchObject({ purchased: true, purchasedByMe: false });

    const anonymous = (await gql(testApp.client(), VIEW, { id: wishlistId })).data!.wishlist;
    expect(anonymous.gifts[0]).toMatchObject({ purchased: true, purchasedByMe: false });
  });

  // Needs a database that updates one document atomically, as MongoDB does. Set
  // TEST_DB_NOT_ATOMIC=1 when testing against a stand-in that doesn't (such as FerretDB on SQLite).
  it.skipIf(process.env.TEST_DB_NOT_ATOMIC === "1")("lets exactly one of two gifters win when they click at the same moment", async () => {
    const { gifter, gifter2, wishlistId, stroller } = await registryWithGifts();
    const results = await Promise.all([
      gql(gifter, MARK, { w: wishlistId, g: stroller, p: true }),
      gql(gifter2, MARK, { w: wishlistId, g: stroller, p: true }),
    ]);
    const winners = results.filter((r) => r.data?.setGiftPurchased?.purchasedByMe);
    expect(winners).toHaveLength(1);
    expect(results.filter((r) => r.error?.message === "Someone else has already bought this gift.")).toHaveLength(1);
  });
});

describe("privacy", () => {
  it("shows your own email, never anyone else's", async () => {
    const { mother, gifter, wishlistId } = await registryWithGifts();
    const asGifter = (await gql(gifter, VIEW, { id: wishlistId })).data!.wishlist;
    expect(asGifter.owner.email).toBeNull();
    const asMother = (await gql(mother, VIEW, { id: wishlistId })).data!.wishlist;
    expect(asMother.owner.email).toMatch(/@example\.com$/);
  });

  it("requires a login to list wishlists or look up a user", async () => {
    const anonymous = testApp.client();
    expect((await gql(anonymous, `{ wishlists { id } }`)).error?.code).toBe("UNAUTHENTICATED");
    expect((await gql(anonymous, `{ user(id: "64b000000000000000000000") { id } }`)).error?.code).toBe(
      "UNAUTHENTICATED",
    );
  });

  it("reports a connected database in the health check", async () => {
    const res = await testApp.client().get("/healthz");
    expect(res.body).toMatchObject({ ok: true, database: "connected" });
  });
});
