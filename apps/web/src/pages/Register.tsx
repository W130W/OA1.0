import { Button, Card, Form, Input, Typography, message } from "antd";
import { useNavigate } from "react-router-dom";
import { getErrorMessage } from "../api";
import { useAuth } from "../user";

type RegisterForm = { name: string; mobile: string; idCard: string; password: string };

export function RegisterPage() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [form] = Form.useForm<RegisterForm>();

  async function handleRegister() {
    const values = await form.validateFields();
    try {
      await register(values);
      message.success("注册成功，已自动登录");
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
            新用户注册
          </div>
        </div>
        <Form<RegisterForm> form={form} layout="vertical" preserve={false} size="large" onFinish={() => void handleRegister()}>
          <Form.Item name="name" rules={[{ required: true, message: "请输入姓名" }]}>
            <Input placeholder="真实姓名" autoFocus />
          </Form.Item>
          <Form.Item
            name="mobile"
            rules={[
              { required: true, message: "请输入手机号" },
              { pattern: /^\d{11}$/, message: "请输入11位手机号" }
            ]}
          >
            <Input placeholder="手机号（将作为登录账号）" />
          </Form.Item>
          <Form.Item
            name="idCard"
            rules={[
              { required: true, message: "请输入身份证号" },
              { pattern: /(^\d{15}$)|(^\d{18}$)|(^\d{17}(\d|X|x)$)/, message: "请输入有效的身份证号" }
            ]}
          >
            <Input placeholder="身份证号" />
          </Form.Item>
          <Form.Item
            name="password"
            rules={[
              { required: true, message: "请设置密码" },
              { min: 6, message: "密码至少6位" }
            ]}
          >
            <Input.Password placeholder="设置登录密码" />
          </Form.Item>
          
          <Button type="primary" block size="large" htmlType="submit" style={{ marginTop: 8, height: 44, borderRadius: 8 }}>
            确认注册
          </Button>
          <div style={{ marginTop: 20, textAlign: "center" }}>
            <span style={{ color: "#9ca3af", fontSize: 14 }}>已有账号？</span>
            <Button type="link" onClick={() => nav("/login")} style={{ padding: 0, fontSize: 14 }}>
              返回登录
            </Button>
          </div>
        </Form>
      </Card>
    </div>
  );
}