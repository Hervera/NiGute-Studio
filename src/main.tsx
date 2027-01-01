// The entry point. index.html links the styles, so that the offline build can embed them.
import { createRoot } from "react-dom/client";
import { App } from "./app.tsx";

const start = () => createRoot(document.getElementById("root")!).render(<App />);
// Safari may run this before the styles, and with them the fonts, have loaded.
if (document.readyState === "complete") start();
else addEventListener("load", start, { once: true });
