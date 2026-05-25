import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { preMessage } from "rc-util/es/warning";
import { ConfigProvider } from "antd";
import "antd/dist/reset.css";
import "./index.css";
import App from "./App.tsx";

preMessage((msg) => {
  if (msg.includes("Warning: There may be circular references")) return null;
  return msg;
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ConfigProvider
      theme={{
        token: {
          colorPrimary: "#1677ff",
          colorInfo: "#1677ff",
          colorSuccess: "#52c41a",
          colorWarning: "#faad14",
          colorError: "#ff4d4f",
          borderRadius: 8,
          fontSize: 14
        },
        components: {
          Layout: {
            bodyBg: "#f5f7fa",
            siderBg: "#ffffff",
            headerBg: "#ffffff"
          },
          Menu: {
            itemSelectedBg: "rgba(22, 119, 255, 0.12)",
            itemSelectedColor: "#1677ff",
            itemHoverColor: "#1677ff"
          }
        }
      }}
    >
      <App />
    </ConfigProvider>
  </StrictMode>
)
