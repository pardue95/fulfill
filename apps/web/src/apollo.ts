import { ApolloClient, HttpLink, InMemoryCache } from "@apollo/client";

export function createApolloClient() {
  return new ApolloClient({
    // Same origin in production; proxied to the API by Vite in development.
    link: new HttpLink({ uri: "/graphql" }),
    cache: new InMemoryCache(),
  });
}
