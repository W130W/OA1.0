import { 
  Card, 
  Typography, 
  Form, 
  Input, 
  Select, 
  DatePicker, 
  Upload, 
  Button, 
  Alert, 
  Space, 
  message 
} from "antd";
import type { UploadFile, UploadProps } from "antd";
import { UploadOutlined, InfoCircleOutlined } from "@ant-design/icons";
import { useState } from "react";
import { getErrorMessage, submitMyCertificate, uploadFile } from "../api";
import { useNavigate } from "react-router-dom";
import type { EmployeeCertificate, UploadedFile } from "../types";
import type { Dayjs } from "dayjs";

const { Title, Text } = Typography;

type CertificateFormValues = {
  category: EmployeeCertificate["category"];
  type: string;
  number?: string;
  issueDate?: Dayjs;
  expireDate?: Dayjs;
  remark?: string;
};

export function CertificateUploadPage() {
  const [form] = Form.useForm<CertificateFormValues>();
  const [fileList, setFileList] = useState<Array<UploadFile<UploadedFile>>>([]);
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  const onFinish = async (values: CertificateFormValues) => {
    if (fileList.length === 0) {
      message.error("请先上传证件扫描件");
      return;
    }

    setSubmitting(true);
    try {
      const attachments = fileList.map((f) => f.response).filter(Boolean) as UploadedFile[];
      await submitMyCertificate({
        ...values,
        issueDate: values.issueDate?.format("YYYY-MM-DD"),
        expireDate: values.expireDate?.format("YYYY-MM-DD"),
        attachments
      });
      message.success("证件上传成功");
      navigate("/");
    } catch (err) {
      message.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const uploadProps: UploadProps<UploadedFile> = {
    name: "file",
    multiple: false,
    fileList,
    beforeUpload: (file) => {
      const isAllowed = ["image/jpeg", "image/png", "application/pdf"].includes(file.type);
      if (!isAllowed) {
        message.error("仅支持 JPG, PNG, PDF 格式");
        return Upload.LIST_IGNORE;
      }
      const isLt2M = file.size / 1024 / 1024 < 2;
      if (!isLt2M) {
        message.error("文件大小不能超过 2MB");
        return Upload.LIST_IGNORE;
      }
      return true;
    },
    customRequest: async (options) => {
      const { file, onSuccess, onError } = options;
      try {
        const res = await uploadFile(file as File);
        onSuccess?.(res);
      } catch (err) {
        onError?.(err as Error);
      }
    },
    onChange: (info) => {
      setFileList(info.fileList);
    }
  };

  return (
    <div style={{ maxWidth: 800, margin: "0 auto" }}>
      <Title level={4}>证件上传</Title>
      
      <Alert
        message="上传要求"
        description={
          <ul style={{ paddingLeft: 20, margin: 0 }}>
            <li>格式：JPG、PNG、PDF 优先，禁止模糊拍照、镜像、倒置</li>
            <li>大小：单张2MB以内，过大压缩再上传</li>
            <li>清晰度：文字、公章、编号必须清晰可辨认</li>
          </ul>
        }
        type="info"
        showIcon
        icon={<InfoCircleOutlined />}
        style={{ marginBottom: 24 }}
      />

      <Card>
        <Form
          form={form}
          layout="vertical"
          onFinish={onFinish}
          initialValues={{ category: "岗位类" }}
        >
          <Space size="large" style={{ display: "flex" }}>
            <Form.Item
              name="category"
              label="证书类别"
              rules={[{ required: true }]}
              style={{ flex: 1 }}
            >
              <Select options={[
                { label: "注册类", value: "注册类" },
                { label: "岗位类", value: "岗位类" },
                { label: "职称类", value: "职称类" },
              ]} />
            </Form.Item>

            <Form.Item
              name="type"
              label="证书名称"
              rules={[{ required: true, message: "请输入证书名称" }]}
              style={{ flex: 2 }}
            >
              <Input placeholder="如：二级建造师、安全员B证等" />
            </Form.Item>
          </Space>

          <Form.Item
            name="number"
            label="证书编号"
          >
            <Input placeholder="请输入证书编号" />
          </Form.Item>

          <Space size="large" style={{ display: "flex" }}>
            <Form.Item
              name="issueDate"
              label="发证日期"
              style={{ flex: 1 }}
            >
              <DatePicker style={{ width: "100%" }} />
            </Form.Item>

            <Form.Item
              name="expireDate"
              label="有效期至"
              style={{ flex: 1 }}
            >
              <DatePicker style={{ width: "100%" }} />
            </Form.Item>
          </Space>

          <Form.Item
            name="remark"
            label="备注说明"
          >
            <Input.TextArea rows={2} placeholder="如有特殊说明请在此填写" />
          </Form.Item>

          <Form.Item
            label="证件扫描件/照片"
            required
            extra={<Text type="secondary">支持 JPG, PNG, PDF 格式，2MB以内</Text>}
          >
            <Upload {...uploadProps}>
              <Button icon={<UploadOutlined />} disabled={fileList.length >= 1}>
                选择文件并上传
              </Button>
            </Upload>
          </Form.Item>

          <Form.Item style={{ marginTop: 32, marginBottom: 0 }}>
            <Button type="primary" htmlType="submit" size="large" block loading={submitting}>
              提交证件
            </Button>
          </Form.Item>
        </Form>
      </Card>
    </div>
  );
}
