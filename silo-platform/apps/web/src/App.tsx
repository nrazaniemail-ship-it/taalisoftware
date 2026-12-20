// UNTESTED SKELETON. First Phase-0 task: npm install, check peer dependencies (Refine vs antd major),
// then `npm run build`. Resource names match the data model in docs/ (counties, facilities, sites, ...).
import { Refine } from "@refinedev/core";
import routerProvider from "@refinedev/react-router";
import dataProvider from "@refinedev/simple-rest";
import { ConfigProvider } from "antd";
import faIR from "antd/locale/fa_IR";
import { BrowserRouter } from "react-router";

const resources = ["counties", "facilities", "sites", "mills", "ports", "scenarios", "runs"].map((name) => ({ name, list: `/${name}` }));

export default function App() {
  return (
    <BrowserRouter>
      <ConfigProvider direction="rtl" locale={faIR}>
        <Refine dataProvider={dataProvider("/api")} routerProvider={routerProvider} resources={resources} />
      </ConfigProvider>
    </BrowserRouter>
  );
}
