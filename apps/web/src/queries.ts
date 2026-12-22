import { gql, type TypedDocumentNode } from "@apollo/client";

export interface HelloData {
  hello: string;
  health: { ok: boolean; version: string; database: string };
}

// Phase 1 types this by hand; GraphQL Code Generator replaces it in phase 3.
export const HELLO: TypedDocumentNode<HelloData> = gql`
  query Hello {
    hello
    health {
      ok
      version
      database
    }
  }
`;
