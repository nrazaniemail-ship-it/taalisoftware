import React from "react";
import ReactDOM from "react-dom/client";
import { ConfigProvider } from "antd";
import faIR from "antd/locale/fa_IR";
import "antd/dist/reset.css";
import "./styles/global.css";
import App from "./App";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ConfigProvider direction="rtl" locale={faIR}>
      <App />
    </ConfigProvider>
  </React.StrictMode>,
);
