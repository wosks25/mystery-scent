import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { bootGame } from "./game/createGame";
import { startNetwork } from "./net/bridge";
import { App } from "./ui/App";
import "./index.css";

function Root() {
  useEffect(() => {
    startNetwork();
    bootGame();
  }, []);
  return <App />;
}

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <Root />
    </StrictMode>,
  );
}
