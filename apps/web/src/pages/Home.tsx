import { Card, Col, Row, Space, Typography, Descriptions, Table, Tag, Empty, Spin, message, Button, Drawer, List, Badge } from "antd";
import { Link, useNavigate } from "react-router-dom";
import { TeamOutlined, UserOutlined, FileTextOutlined, ProjectOutlined, EyeOutlined, NotificationOutlined, RightOutlined } from "@ant-design/icons";
import { useAuth } from "../user";
import { useEffect, useState, useMemo } from "react";
import { api, getMyInfo, getMyCertificates, getMyProjects, getErrorMessage, getMessages } from "../api";
import type { Employee, EmployeeCertificate, Project, UploadedFile, HrOverview, Message } from "../types";

export function Home() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [loading, setLoading] = useState(false);
  const [certs, setCerts] = useState<EmployeeCertificate[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [notices, setNotices] = useState<Message[]>([]);
  
  // HR Overview Banner States
  const [overview, setOverview] = useState<HrOverview | null>(null);
  const [drill, setDrill] = useState<{ title: string; params: Record<string, string> } | null>(null);
  const [drillEmployees, setDrillEmployees] = useState<Employee[]>([]);

  async function fetchData() {
    setLoading(true);
    try {
      if (user?.role === "employee") {
        const [certList, projectList] = await Promise.all([
          getMyCertificates(),
          getMyProjects(),
        ]);
        setCerts(certList);
        setProjects(projectList);
      }
      
      if (user && user.role !== "admin") {
         const msgs = await getMessages({ type: "公告" });
         setNotices(msgs.slice(0, 5)); // show latest 5
      }
    } catch (err) {
      message.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void fetchData();
    if (user?.role === "hr" || user?.role === "boss") {
      api.get<HrOverview>("/api/hr/overview").then(res => setOverview(res.data)).catch(err => message.error(getErrorMessage(err)));
    }
  }, [user]);

  useEffect(() => {
    if (!drill) return;
    const query = new URLSearchParams(drill.params);
    api.get<Employee[]>(`/api/hr/overview/drill?${query.toString()}`)
      .then(res => setDrillEmployees(res.data))
      .catch(err => {
        setDrillEmployees([]);
        message.error(getErrorMessage(err));
      });
  }, [drill]);

  const hrCards = useMemo(() => {
    if (!overview) return [];
    return [
      { label: "在册人数", value: overview.inRoster, onClick: () => setDrill({ title: "在册人员", params: { rosterStatus: "在册" } }) },
      { label: "在岗人数", value: overview.onPost, onClick: () => setDrill({ title: "在岗人员", params: { rosterStatus: "在册", postStatus: "在岗" } }) },
      { label: "待岗人数", value: overview.waiting, onClick: () => setDrill({ title: "待岗人员", params: { rosterStatus: "在册", postStatus: "待岗" } }) },
      { label: "返聘人数", value: overview.rehire, onClick: () => setDrill({ title: "返聘人员", params: { rosterStatus: "在册", isRehire: "true" } }) },
      { label: "本月入职", value: overview.thisMonthHire, onClick: () => setDrill({ title: "本月入职人员", params: { changeType: "入职" } }) },
      { label: "本月转正", value: overview.thisMonthRegular, onClick: () => setDrill({ title: "本月转正人员", params: { changeType: "转正" } }) },
      { label: "本月离职", value: overview.thisMonthLeave, onClick: () => setDrill({ title: "本月离职人员", params: { changeType: "离职" } }) },
      { label: "本月退休", value: overview.thisMonthRetire, onClick: () => setDrill({ title: "本月退休人员", params: { changeType: "退休" } }) },
      { label: "内部调动人数", value: overview.thisMonthTransfer, onClick: () => setDrill({ title: "本月内部调动人员", params: { changeType: "内部调动" } }) }
    ];
  }, [overview]);

  if (loading) {
    return <div style={{ textAlign: 'center', padding: '50px' }}><Spin size="large" /></div>;
  }

  return (
    <div>
      <Typography.Title level={4} style={{ marginTop: 0 }}>
        系统首页
      </Typography.Title>
      
      {(user?.role === "hr" || user?.role === "boss") && overview && (
        <div
          style={{
            borderRadius: 12,
            padding: 16,
            marginBottom: 24,
            background: "linear-gradient(135deg, var(--oa-primary) 0%, #69b1ff 100%)",
            boxShadow: "0 10px 26px rgba(var(--oa-primary-rgb), 0.18)"
          }}
        >
          <Space direction="vertical" size={6} style={{ width: "100%" }}>
            <Space style={{ width: "100%", justifyContent: "space-between" }} align="baseline">
              <Typography.Title level={5} style={{ margin: 0, color: "#fff" }}>
                人事数据概览
              </Typography.Title>
              <div style={{ color: "rgba(255,255,255,0.9)", fontSize: 12 }}>点击指标可下钻到人员明细</div>
            </Space>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))",
                gap: 12,
                marginTop: 8
              }}
            >
              {hrCards.map((c) => (
                <div
                  key={c.label}
                  onClick={c.onClick}
                  className="hr-data-card"
                >
                  <div style={{ color: "rgba(255,255,255,0.9)", fontSize: 13 }}>{c.label}</div>
                  <div style={{ marginTop: 6, color: "#fff", fontSize: 26, fontWeight: 700, lineHeight: 1.1 }}>
                    {c.value}
                  </div>
                </div>
              ))}
            </div>
          </Space>
        </div>
      )}

      {user?.role !== "admin" && (
        <Card 
          title={<Space><NotificationOutlined /><span>最新企业公告</span></Space>} 
          extra={<Button type="link" onClick={() => nav("/messages")}>查看全部 <RightOutlined /></Button>}
          style={{ marginBottom: 24 }}
          styles={{ body: { padding: '0 24px' } }}
        >
          <List
            dataSource={notices}
            locale={{ emptyText: <Empty description="暂无公告" image={Empty.PRESENTED_IMAGE_SIMPLE} /> }}
            renderItem={(item) => (
              <List.Item 
                style={{ cursor: 'pointer', padding: '12px 0' }}
                onClick={() => nav("/messages")}
              >
                <List.Item.Meta
                  title={
                    <Space>
                      {!item.isRead && <Badge dot color="red" />}
                      <span style={{ fontWeight: item.isRead ? 'normal' : 'bold' }}>{item.title}</span>
                    </Space>
                  }
                  description={<Typography.Text type="secondary" ellipsis>{item.content}</Typography.Text>}
                />
                <div style={{ color: '#999', fontSize: 12 }}>
                  {new Date(item.createdAt).toLocaleString()}
                </div>
              </List.Item>
            )}
          />
        </Card>
      )}

      {user?.role === "employee" ? (
        <Row gutter={[16, 16]}>
          <Col xs={24} lg={12}>
            <Card title={<Space><FileTextOutlined /><span>持有的证书</span></Space>} styles={{ body: { padding: 0 } }}>
              <Table
                dataSource={certs}
                pagination={false}
                rowKey="id"
                size="small"
                columns={[
                  { title: '证书名称', dataIndex: 'type' },
                  { title: '类别', dataIndex: 'category' },
                  { title: '有效期至', dataIndex: 'expireDate', render: (d) => d || '-' },
                  {
                    title: '附件',
                    dataIndex: 'attachments',
                    render: (atts: UploadedFile[] | undefined) => {
                      if (!atts || atts.length === 0) return '-';
                      return (
                        <Space>
                          {atts.map((file) => (
                            <Button 
                              key={file.id} 
                              type="link" 
                              size="small" 
                              icon={<EyeOutlined />}
                              onClick={() => window.open(file.url, '_blank')}
                            >
                              查看
                            </Button>
                          ))}
                        </Space>
                      );
                    }
                  }
                ]}
                locale={{ emptyText: <Empty description="暂无证书" /> }}
              />
            </Card>
          </Col>

          <Col xs={24} lg={12}>
            <Card title={<Space><ProjectOutlined /><span>参与的项目</span></Space>} styles={{ body: { padding: 0 } }}>
              <Table
                dataSource={projects}
                pagination={false}
                rowKey="id"
                size="small"
                columns={[
                  { title: '项目名称', dataIndex: 'name' },
                  { title: '项目类型', dataIndex: 'projectCategory', render: (v, r) => v || r.projectType || '-' },
                  { title: '阶段', dataIndex: 'stage', render: (s: string | undefined) => s ? <Tag color="blue">{s}</Tag> : '-' },
                ]}
                locale={{ emptyText: <Empty description="暂无参与项目" /> }}
              />
            </Card>
          </Col>
        </Row>
      ) : (
        <>
          <Row gutter={[16, 16]}>
            {user?.role === "hr" ? (
              <Col xs={24} md={12} lg={8}>
                <Card title={<Space><TeamOutlined /><span>人事管理</span></Space>}>
                  <Space direction="vertical">
                    <Link to="/hr">人事总览 - 查看统计与报表</Link>
                    <Link to="/employees">员工花名册 - 维护基本信息</Link>
                    <Link to="/hr-certificates">人员证件 - 管理证书资料</Link>
                    <Link to="/hr-changes">人员异动 - 跟踪入转调离</Link>
                  </Space>
                </Card>
              </Col>
            ) : null}
            {user?.role === "manager" ? (
              <Col xs={24} md={12} lg={8}>
                <Card title={<Space><ProjectOutlined /><span>项目经理</span></Space>}>
                  <Space direction="vertical">
                    <Link to="/projects">项目管理 - 查看项目与附件</Link>
                  </Space>
                </Card>
              </Col>
            ) : null}
            {user?.role === "boss" ? (
              <Col xs={24} md={12} lg={8}>
                <Card title={<Space><ProjectOutlined /><span>董事长</span></Space>}>
                  <Space direction="vertical">
                    <Link to="/projects">项目管理 - 查看项目与附件</Link>
                  </Space>
                </Card>
              </Col>
            ) : null}
          </Row>
        </>
      )}

      <Drawer
        width={820}
        title={drill?.title}
        open={!!drill}
        onClose={() => {
          setDrill(null);
          setDrillEmployees([]);
        }}
      >
        <Space style={{ marginBottom: 8 }}>
          <span style={{ color: "#999" }}>点击总览卡片可下钻到人员明细</span>
        </Space>
        <Table
          rowKey="id"
          dataSource={drillEmployees}
          pagination={{ pageSize: 20 }}
          columns={[
            { title: "工号", dataIndex: "empNo", width: 120 },
            { title: "姓名", dataIndex: "name", width: 140 },
            { title: "在职状况", render: (_, r) => `${r.rosterStatus}${r.postStatus ? `/${r.postStatus}` : ""}${r.isRehire ? "/返聘" : ""}` },
            { title: "移动电话", dataIndex: "mobile" }
          ]}
        />
      </Drawer>
    </div>
  );
}
