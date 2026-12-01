import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext.jsx";
import App from "./App.jsx";
import SpectrumRoot from "./spectrum/SpectrumRoot.jsx";
import "./styles/index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <SpectrumRoot>
        <AuthProvider>
          <App />
        </AuthProvider>
      </SpectrumRoot>
    </BrowserRouter>
  </React.StrictMode>
);
