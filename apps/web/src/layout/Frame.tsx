import {
  AuditOutlined,
  HomeOutlined,
  LogoutOutlined,
  NotificationOutlined,
  SearchOutlined,
  TeamOutlined,
  HistoryOutlined,
  UploadOutlined,
  ProjectOutlined,
  FileProtectOutlined,
  UserOutlined,
  BellOutlined
} from "@ant-design/icons";
import { AutoComplete, Button, Input, Layout, Menu, Space, Typography, message, Drawer, Descriptions, Tag, Form, Select, Spin, Breadcrumb, Badge } from "antd";
import type { MenuProps } from "antd";
import { useEffect, useMemo, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { api, getErrorMessage, getMyInfo, getMessages } from "../api";
import type { Department, Employee } from "../types";
import { type AuthUser, useAuth } from "../user";

const { Header, Content, Sider } = Layout;

type NavItem = {
  key: string;
  icon?: React.ReactNode;
  label: React.ReactNode;
  children?: NavItem[];
};

export function Frame() {
  const location = useLocation();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [searchOptions, setSearchOptions] = useState<{ value: string; label: React.ReactNode }[]>([]);
  const [managerHasManagedProject, setManagerHasManagedProject] = useState(false);
  const { user, logout } = useAuth();
  const nav = useNavigate();
  
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [myInfo, setMyInfo] = useState<Employee | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [form] = Form.useForm();

  const deptMap = useMemo(() => new Map(departments.map((d) => [d.id, d])), [departments]);

  const role = (user?.role || "employee") satisfies AuthUser["role"];
  const isHr = role === "hr" || role === "boss";

  useEffect(() => {
    if (drawerOpen && !myInfo && user?.role !== "admin" && user?.role !== "boss") {
      getMyInfo().then(setMyInfo).catch(err => message.error(getErrorMessage(err)));
    }
  }, [drawerOpen, myInfo, user]);

  useEffect(() => {
    if (user && user.role !== "admin") {
      getMessages({ isRead: false }).then(msgs => setUnreadCount(msgs.length)).catch(() => setUnreadCount(0));
      const timer = setInterval(() => {
        getMessages({ isRead: false }).then(msgs => setUnreadCount(msgs.length)).catch(() => {});
      }, 30000);
      return () => clearInterval(timer);
    }
  }, [user, location.pathname]);

  useEffect(() => {
    if (drawerOpen && myInfo) {
      form.setFieldsValue(myInfo);
    } else {
      setIsEditing(false);
    }
  }, [drawerOpen, myInfo, form]);

  const handleSaveInfo = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);
      const res = await api.put<Employee>(`/api/employees/${myInfo!.id}`, values);
      setMyInfo(res.data);
      setIsEditing(false);
      message.success("个人信息已更新");
    } catch (err) {
      if (err instanceof Error || (typeof err === "object" && err !== null && "errorFields" in err)) {
        if ("errorFields" in (err as any)) return; // form validation error
      }
      message.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    if (role !== "manager" || !user?.id) {
      setManagerHasManagedProject(false);
      return;
    }
    void (async () => {
      try {
        const res = await api.get<Array<{ projectManager?: string }>>("/api/my/projects");
        setManagerHasManagedProject(res.data.some((p) => p.projectManager === user.id));
      } catch {
        setManagerHasManagedProject(false);
      }
    })();
  }, [role, user?.id]);

  const allowKeys = useMemo(() => {
    if (role === "admin") return new Set<string>(["/account-management"]);
    if (role === "hr")
      return new Set<string>([
        "/hr",
        "/employees",
        "/hr-certificates",
        "/hr-changes",
        "/projects",
        "/certificates-ledger",
        "/approvals",
        "/messages"
      ]);
    if (role === "boss")
      return new Set<string>([
        "/",
        "/hr",
        "/employees",
        "/hr-certificates",
        "/hr-changes",
        "/projects",
        "/certificate-upload",
        "/my-bids",
        "/licenses-company",
        "/certificates-ledger",
        "/approvals",
        "/messages"
      ]);
    if (role === "manager")
      return new Set<string>([
        "/",
        "/employees",
        ...(managerHasManagedProject ? ["/bids-management"] : []),
        "/certificate-upload",
        "/projects",
        "/licenses-company",
        "/certificates-ledger",
        "/approvals",
        "/messages"
      ]);
    return new Set<string>(["/", "/my-bids", "/certificate-upload", "/projects", "/certificates-ledger", "/approvals", "/messages"]);
  }, [managerHasManagedProject, role]);

  const menuItems = useMemo<NavItem[]>(() => {
    if (role === "admin") {
      return [
        { key: "/account-management", icon: <TeamOutlined />, label: "账号管理" }
      ];
    }

    const allItems: NavItem[] = [
      { key: "/", icon: <HomeOutlined />, label: "首页" },
      { key: "/approvals", icon: <AuditOutlined />, label: "审批中心" },
      { key: "/messages", icon: <NotificationOutlined />, label: "消息中心" },
      {
        key: "market",
        icon: <ProjectOutlined />,
        label: "市场信息",
        children: [
          { key: "/projects", label: "项目管理" },
          { key: "/bids-management", label: "投标管理" }
        ]
      },
      {
        key: "license-management",
        icon: <FileProtectOutlined />,
        label: "证照管理",
        children: [
          { key: "/licenses-company", label: "企业证照大厅" },
          { key: "/certificates-ledger", label: "人员证书台账" }
        ]
      },
      { key: "/certificate-upload", icon: <UploadOutlined />, label: "证件上传" },
      { key: "/my-bids", icon: <HistoryOutlined />, label: "投标记录" },
      {
        key: "hr-management",
        icon: <TeamOutlined />,
        label: role === "manager" ? "人员信息" : "人事管理",
        children: [
          { key: "/hr", label: "人事信息总览" },
          { key: "/employees", label: "员工花名册" },
          { key: "/hr-certificates", label: "证件信息管理" },
          { key: "/hr-changes", label: "人员异动管理" }
        ]
      }
    ];

    const filterItems = (items: NavItem[]): NavItem[] => {
      return items
        .map((item) => {
          if (item.children) {
            const filteredChildren = filterItems(item.children);
            if (filteredChildren.length > 0) {
              return { ...item, children: filteredChildren };
            }
            return null;
          }
          return allowKeys.has(item.key) ? item : null;
        })
        .filter((i) => i !== null);
    };

    return filterItems(allItems);
  }, [allowKeys, role]);

  const selectedKey = useMemo(() => {
    const matchPath = (pathname: string, key: string) => {
      if (!key.startsWith("/")) return false;
      return pathname === key || pathname.startsWith(`${key}/`);
    };
    const findSelectedKey = (items: NavItem[]): string | undefined => {
      for (const item of items) {
        if (item.key === "/" && location.pathname === "/") return "/";
        if (item.key !== "/" && matchPath(location.pathname, String(item.key))) return item.key;
        if (item.children) {
          const childKey = findSelectedKey(item.children);
          if (childKey) return childKey;
        }
      }
      return undefined;
    };
    return findSelectedKey(menuItems) || (menuItems[0]?.key ?? "/");
  }, [menuItems, location.pathname]);

  const openKeys = useMemo(() => {
    const matchPath = (pathname: string, key: string) => {
      if (!key.startsWith("/")) return false;
      return pathname === key || pathname.startsWith(`${key}/`);
    };
    const keys: string[] = [];
    const findOpenKeys = (items: NavItem[]) => {
      for (const item of items) {
        if (item.children) {
          if (item.children.some((c) => matchPath(location.pathname, String(c.key)))) {
            keys.push(item.key);
          }
          findOpenKeys(item.children);
        }
      }
    };
    findOpenKeys(menuItems);
    return keys;
  }, [menuItems, location.pathname]);

  useEffect(() => {
    if (!isHr) {
      setDepartments([]);
      return;
    }
    void (async () => {
      try {
        const depts = await api.get<Department[]>("/api/departments");
        setDepartments(depts.data);
      } catch (e) {
        setDepartments([]);
        message.error(getErrorMessage(e));
      }
    })();
  }, [isHr]);

  async function onSearch(q: string) {
    if (!isHr) return;
    const kw = q.trim();
    if (!kw) {
      setSearchOptions([]);
      return;
    }
    try {
      const res = await api.get<Array<{ id: string; empNo: string; name: string; departmentId?: string }>>(
        `/api/employees?q=${encodeURIComponent(kw)}`
      );
      setSearchOptions(
        res.data.slice(0, 8).map((e) => ({
          value: e.id,
          label: (
            <Space>
              <span>{e.name}</span>
              <span style={{ color: "#999" }}>{e.empNo}</span>
              <span style={{ color: "#999" }}>
                {e.departmentId ? deptMap.get(e.departmentId)?.name || "" : ""}
              </span>
            </Space>
          )
        }))
      );
    } catch {
      setSearchOptions([]);
    }
  }

  const breadcrumbItems = useMemo(() => {
    const matchPath = (pathname: string, key: string) => {
      if (!key.startsWith("/")) return false;
      return pathname === key || pathname.startsWith(`${key}/`);
    };

    const findPath = (items: NavItem[], currentPath: NavItem[] = []): NavItem[] | null => {
      for (const item of items) {
        if (item.key === "/" && location.pathname === "/") return [...currentPath, item];
        if (item.key !== "/" && matchPath(location.pathname, String(item.key))) {
          if (item.children) {
            const found = findPath(item.children, [...currentPath, item]);
            if (found) return found;
          }
          return [...currentPath, item];
        }
        if (item.children) {
          const found = findPath(item.children, [...currentPath, item]);
          if (found) return found;
        }
      }
      return null;
    };

    const matched = findPath(menuItems) || [];
    const list = matched.map(m => ({ title: m.label }));
    
    // Add "详情" for dynamic detail pages like /projects/:id
    if (location.pathname.split("/").length > 2 && matched.length > 0) {
       list.push({ title: "详情" });
    }
    return list;
  }, [menuItems, location.pathname]);

  function roleLabel(r: AuthUser["role"]) {
    if (r === "admin") return "超级管理员";
    if (r === "boss") return "董事长";
    if (r === "manager") return "项目经理";
    if (r === "hr") return "人事";
    return "普通员工";
  }

  return (
    <Layout style={{ minHeight: "100vh", background: "#f5f7fa" }}>
      <Sider width={220} theme="light" style={{ borderRight: "1px solid #f0f0f0" }}>
        <div style={{ padding: 16 }}>
          <Typography.Title level={5} style={{ margin: 0, color: "var(--oa-primary)" }}>
            施工企业OA
          </Typography.Title>
          <div style={{ marginTop: 12, color: "#666", fontSize: 12 }}>
            <div>
              当前账号：{user ? `${user.name}（${user.empNo}）` : "-"}
            </div>
            <div style={{ marginTop: 4 }}>
              角色：{user ? roleLabel(user.role) : "-"}
            </div>
            <div style={{ marginTop: 4 }}>
              部门：{user?.departmentId ? deptMap.get(user.departmentId)?.name || "-" : "-"}
            </div>
          </div>
        </div>
        <Menu
          mode="inline"
          selectedKeys={[selectedKey]}
          defaultOpenKeys={openKeys}
          items={menuItems as unknown as MenuProps["items"]}
          style={{ borderInlineEnd: 0 }}
          onClick={({ key }: { key: string }) => {
            const k = String(key);
            if (k.startsWith("/")) nav(k);
          }}
        />
      </Sider>
      <Layout style={{ background: "transparent" }}>
        <Header
          style={{
            background: "#fff",
            padding: "0 16px",
            display: "flex",
            alignItems: "center",
            height: 56,
            boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
            borderBottom: "2px solid rgba(var(--oa-primary-rgb), 0.18)",
            position: "sticky",
            top: 0,
            zIndex: 10
          }}
        >
          {isHr ? (
            <AutoComplete
              style={{ width: 420 }}
              options={searchOptions}
              onSearch={(v: string) => void onSearch(v)}
              onSelect={(employeeId: string) => {
                nav(`/employees?focus=${encodeURIComponent(String(employeeId))}`);
                setSearchOptions([]);
              }}
            >
              <Input
                placeholder="全局搜索：姓名/工号/电话/部门"
                allowClear
                prefix={<SearchOutlined />}
              />
            </AutoComplete>
          ) : <div />}
          <div style={{ flex: 1 }} />
            <Space size="middle">
              {user?.role !== "admin" && (
                <Badge count={unreadCount} size="small" offset={[-4, 4]}>
                  <Button
                    type="text"
                    icon={<BellOutlined style={{ fontSize: 18 }} />}
                    onClick={() => nav("/messages")}
                  />
                </Badge>
              )}
              {user?.role !== "admin" && user?.role !== "boss" && (
                <Button
                  icon={<UserOutlined />}
                  onClick={() => setDrawerOpen(true)}
                >
                  个人信息
                </Button>
              )}
              <Button
              icon={<LogoutOutlined />}
              onClick={() => {
                void (async () => {
                  await logout();
                  nav("/login", { replace: true });
                })();
              }}
            >
              退出
            </Button>
          </Space>
        </Header>
        <Content style={{ padding: "16px 24px 24px", background: "transparent" }}>
          <div style={{ maxWidth: 1280, margin: "0 auto" }}>
            {breadcrumbItems.length > 0 && (
              <Breadcrumb items={breadcrumbItems} style={{ marginBottom: 16 }} />
            )}
            <Outlet />
          </div>
        </Content>
      </Layout>

      <Drawer
        title={
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>个人信息</span>
            {myInfo && !isEditing && (
              <Button type="primary" size="small" onClick={() => setIsEditing(true)}>
                编辑
              </Button>
            )}
          </div>
        }
        placement="right"
        width={400}
        onClose={() => setDrawerOpen(false)}
        open={drawerOpen}
        extra={
          isEditing && (
            <Space>
              <Button onClick={() => {
                setIsEditing(false);
                form.setFieldsValue(myInfo);
              }} disabled={saving}>取消</Button>
              <Button type="primary" onClick={handleSaveInfo} loading={saving}>保存</Button>
            </Space>
          )
        }
      >
        {/* Hidden Form to keep form instance connected when not editing */}
        <Form form={form} layout="vertical" style={{ display: isEditing ? 'block' : 'none' }}>
          <Form.Item label="姓名" name="name" rules={[{ required: true }]}>
            <Input disabled />
          </Form.Item>
          <Form.Item label="工号" name="empNo" rules={[{ required: true }]}>
            <Input disabled />
          </Form.Item>
          <Form.Item label="性别" name="gender">
            <Select options={[
              { label: '男', value: '男' },
              { label: '女', value: '女' }
            ]} />
          </Form.Item>
          <Form.Item label="民族" name="ethnicity">
            <Input placeholder="例如：汉族" />
          </Form.Item>
          <Form.Item label="婚姻状况" name="maritalStatus">
            <Select options={[
              { label: '未婚', value: '未婚' },
              { label: '已婚', value: '已婚' }
            ]} />
          </Form.Item>
          <Form.Item label="政治面貌" name="politicalStatus">
            <Select options={[
              { label: '群众', value: '群众' },
              { label: '共青团员', value: '共青团员' },
              { label: '中共党员', value: '中共党员' },
              { label: '其他', value: '其他' }
            ]} />
          </Form.Item>
          <Form.Item label="学历" name="education">
            <Input placeholder="例如：本科" />
          </Form.Item>
          <Form.Item label="专业" name="major">
            <Input placeholder="例如：计算机科学与技术" />
          </Form.Item>
          <Form.Item label="手机号" name="mobile">
            <Input placeholder="请输入手机号" />
          </Form.Item>
        </Form>

        {myInfo ? (
          !isEditing && (
            <Descriptions column={1} size="middle" bordered>
              <Descriptions.Item label="姓名">{myInfo.name}</Descriptions.Item>
              <Descriptions.Item label="工号">{myInfo.empNo}</Descriptions.Item>
              <Descriptions.Item label="性别">{myInfo.gender || '-'}</Descriptions.Item>
              <Descriptions.Item label="民族">{myInfo.ethnicity || '-'}</Descriptions.Item>
              <Descriptions.Item label="婚姻状况">{myInfo.maritalStatus || '-'}</Descriptions.Item>
              <Descriptions.Item label="政治面貌">{myInfo.politicalStatus || '-'}</Descriptions.Item>
              <Descriptions.Item label="学历">{myInfo.education || '-'}</Descriptions.Item>
              <Descriptions.Item label="专业">{myInfo.major || '-'}</Descriptions.Item>
              <Descriptions.Item label="手机号">{myInfo.mobile || '-'}</Descriptions.Item>
              <Descriptions.Item label="角色">{myInfo.jobTitle || '员工'}</Descriptions.Item>
              <Descriptions.Item label="入职日期">{myInfo.joinDate || '-'}</Descriptions.Item>
              <Descriptions.Item label="在册状态">
                <Tag color={myInfo.rosterStatus === '在册' ? 'green' : 'red'}>
                  {myInfo.rosterStatus}
                </Tag>
              </Descriptions.Item>
            </Descriptions>
          )
        ) : (
          !isEditing && (
            <div style={{ textAlign: 'center', color: '#999', marginTop: 40 }}>
            {(user?.role === 'admin' || user?.role === 'boss') ? '当前角色无个人信息' : <Spin />}
          </div>
          )
        )}
      </Drawer>
    </Layout>
  );
}
