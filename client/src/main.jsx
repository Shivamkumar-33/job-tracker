import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import App from "./App.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";
import { readSavedTheme } from "./utils/themeStorage.js";
import "./index.css";

function initializeTheme() {
  try {
    const theme = readSavedTheme();

    if (theme === "light" || theme === "dark") {
      document.documentElement.dataset.theme = theme;
    }
  } catch {
    // Fall back to the system theme when storage is unavailable.
  }
}

initializeTheme();

createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <AuthProvider>
      <App />
    </AuthProvider>
  </BrowserRouter>
);
