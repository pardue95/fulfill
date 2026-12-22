import type { RouteObject } from "react-router";
import { Home } from "./pages/Home";
import { NotFound } from "./pages/NotFound";

export const routes: RouteObject[] = [
  { path: "/", element: <Home /> },
  { path: "*", element: <NotFound /> },
];
