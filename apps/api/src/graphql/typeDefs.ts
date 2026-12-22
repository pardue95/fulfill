export const typeDefs = /* GraphQL */ `
  enum Role {
    MOTHER
    GIFTER
  }

  enum BabyGender {
    GIRL
    BOY
    SURPRISE
  }

  enum DatabaseStatus {
    connected
    connecting
    disconnected
    not_configured
  }

  type User {
    id: ID!
    username: String!
    "Only returned when you ask about yourself."
    email: String
    role: Role!
    wishlists: [Wishlist!]!
  }

  type Wishlist {
    id: ID!
    title: String!
    description: String!
    gender: BabyGender!
    owner: User!
    "True when the logged-in user owns this wishlist."
    isMine: Boolean!
    gifts: [Gift!]!
    giftCount: Int!
    unpurchasedCount: Int!
    createdAt: String!
  }

  type Gift {
    id: ID!
    title: String!
    description: String!
    imageUrl: String
    purchased: Boolean!
    "True when the logged-in user is the one who marked it purchased. Nobody else learns who bought what."
    purchasedByMe: Boolean!
  }

  type CatalogGift {
    id: ID!
    title: String!
    description: String!
    imageUrl: String
  }

  type Health {
    ok: Boolean!
    version: String!
    database: DatabaseStatus!
  }

  input SignUpInput {
    username: String!
    email: String!
    password: String!
    role: Role!
  }

  input WishlistInput {
    title: String!
    description: String
    gender: BabyGender!
  }

  input WishlistUpdateInput {
    title: String
    description: String
    gender: BabyGender
  }

  input GiftInput {
    title: String!
    description: String
    imageUrl: String
  }

  type Query {
    hello: String!
    health: Health!
    "The logged-in user, or null."
    me: User
    "Requires login."
    user(id: ID!): User
    "Anyone with a wishlist's id can view it."
    wishlist(id: ID!): Wishlist
    "All wishlists, newest first. Requires login."
    wishlists: [Wishlist!]!
    catalog: [CatalogGift!]!
  }

  type Mutation {
    signUp(input: SignUpInput!): User!
    logIn(email: String!, password: String!): User!
    logOut: Boolean!

    "Mothers only."
    createWishlist(input: WishlistInput!): Wishlist!
    updateWishlist(id: ID!, input: WishlistUpdateInput!): Wishlist!
    deleteWishlist(id: ID!): Boolean!

    addCatalogGift(wishlistId: ID!, catalogGiftId: ID!): Wishlist!
    addCustomGift(wishlistId: ID!, input: GiftInput!): Wishlist!
    removeGift(wishlistId: ID!, giftId: ID!): Wishlist!

    "Anyone logged in except the wishlist's owner. Only the person who marked a gift can unmark it."
    setGiftPurchased(wishlistId: ID!, giftId: ID!, purchased: Boolean!): Gift!
  }
`;
