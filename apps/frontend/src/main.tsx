import React from "react";
import ReactDOM from "react-dom/client";
import "antd/dist/reset.css";
import "./styles/global.css";
import App from "./App";
import AppearanceProvider from "./lib/AppearanceProvider";
import ErrorBoundary from "./components/common/ErrorBoundary";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <AppearanceProvider>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </AppearanceProvider>
  </React.StrictMode>,
);
