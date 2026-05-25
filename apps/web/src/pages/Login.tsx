import { Button, Card, Form, Input, Typography, message } from "antd";
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { getErrorMessage } from "../api";
import { useAuth } from "../user";

type LoginForm = { account: string; password: string };

export function LoginPage() {
  const { user, login } = useAuth();
  const nav = useNavigate();
  const [form] = Form.useForm<LoginForm>();

  useEffect(() => {
    if (user) nav("/", { replace: true });
  }, [nav, user]);

  async function submit() {
    const values = await form.validateFields();
    try {
      // 自动判断是工号还是手机号
      const isMobile = /^\d{11}$/.test(values.account);
      await login(isMobile ? { mobile: values.account, password: values.password } : { empNo: values.account, password: values.password });
      nav("/", { replace: true });
    } catch (e) {
      message.error(getErrorMessage(e));
    }
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
        background: "linear-gradient(135deg, #e0eafc 0%, #cfdef3 100%)",
        position: "relative",
        overflow: "hidden"
      }}
    >
      <div
        style={{
          position: "absolute",
          top: "-20%",
          left: "-10%",
          width: "50%",
          height: "50%",
          background: "radial-gradient(circle, rgba(255,255,255,0.8) 0%, rgba(255,255,255,0) 70%)",
          zIndex: 0
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: "-20%",
          right: "-10%",
          width: "60%",
          height: "60%",
          background: "radial-gradient(circle, rgba(22,119,255,0.1) 0%, rgba(22,119,255,0) 70%)",
          zIndex: 0
        }}
      />
      <Card
        style={{
          width: 420,
          zIndex: 1,
          boxShadow: "0 20px 40px rgba(0,0,0,0.08)",
          borderRadius: 16,
          border: "none"
        }}
        styles={{ body: { padding: "32px 32px 24px" } }}
      >
        <div style={{ textAlign: "center", marginBottom: 32 }}>
          <div
            style={{
              width: 56,
              height: 56,
              background: "linear-gradient(135deg, #1677ff 0%, #36cfc9 100%)",
              borderRadius: 16,
              margin: "0 auto 16px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#fff",
              fontSize: 28,
              fontWeight: "bold",
              boxShadow: "0 8px 16px rgba(22,119,255,0.2)"
            }}
          >
            OA
          </div>
          <Typography.Title level={3} style={{ margin: 0, color: "#1f2937" }}>
            施工企业OA系统
          </Typography.Title>
          <div style={{ color: "#6b7280", marginTop: 8, fontSize: 14 }}>
            欢迎登录，请开始您的工作
          </div>
        </div>
        <Form<LoginForm> form={form} layout="vertical" preserve={false} size="large" onFinish={() => void submit()}>
          <Form.Item name="account" rules={[{ required: true, message: "请输入工号或手机号" }]}>
            <Input placeholder="请输入工号或手机号" autoFocus />
          </Form.Item>
          <Form.Item name="password" rules={[{ required: true, message: "请输入密码" }]}>
            <Input.Password placeholder="请输入登录密码" />
          </Form.Item>
          <Button type="primary" block size="large" htmlType="submit" style={{ marginTop: 8, height: 44, borderRadius: 8 }}>
            登录
          </Button>
          <div style={{ marginTop: 20, textAlign: "center" }}>
            <span style={{ color: "#9ca3af", fontSize: 14 }}>没有账号？</span>
            <Button type="link" onClick={() => nav("/register")} style={{ padding: 0, fontSize: 14 }}>
              立即注册
            </Button>
          </div>
          <div style={{ marginTop: 24, padding: "12px 16px", background: "#f3f4f6", borderRadius: 8, fontSize: 13, color: "#4b5563", textAlign: "center" }}>
            <div style={{ fontWeight: 500 }}>体验账号说明</div>
            <div style={{ marginTop: 4 }}>管理员：<span style={{ color: "#1677ff" }}>A0001</span> | 密码：<span style={{ color: "#1677ff" }}>123456</span></div>
          </div>
        </Form>
      </Card>
    </div>
  );
}
