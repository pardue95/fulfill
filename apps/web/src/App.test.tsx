import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { ChakraProvider, defaultSystem } from "@chakra-ui/react";
import { MockedProvider } from "@apollo/client/testing/react";
import { describe, expect, it } from "vitest";
import { HELLO } from "./queries";
import { routes } from "./routes";

const helloMock = {
  request: { query: HELLO },
  result: {
    data: { hello: "Hello from the FULLfill API", health: { ok: true, version: "0.1.0", database: "connected" } },
  },
};

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  return render(
    <ChakraProvider value={defaultSystem}>
      <MockedProvider mocks={[helloMock]}>
        <RouterProvider router={router} />
      </MockedProvider>
    </ChakraProvider>,
  );
}

describe("web app", () => {
  it("shows the API's answer on the home page", async () => {
    renderAt("/");
    expect(await screen.findByText("Hello from the FULLfill API")).toBeInTheDocument();
    expect(screen.getByText("healthy")).toBeInTheDocument();
    expect(screen.getByText("connected")).toBeInTheDocument();
  });

  it("shows a not-found page for unknown paths", () => {
    renderAt("/nowhere");
    expect(screen.getByRole("heading", { name: "Page not found" })).toBeInTheDocument();
  });
});
