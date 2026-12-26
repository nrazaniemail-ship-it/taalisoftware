import { useEffect, useMemo } from "react";
import { Alert, Button, Space } from "antd";
import { useNavigate, useParams } from "react-router";
import { ArrowRightOutlined } from "@ant-design/icons";
import Evaluation from "./org/Evaluation";
import { setEvalContext } from "./org/evalBase";
import { setCenterMode } from "../lib/legacyDecl";
import { ensureCenterEvaluation } from "../lib/centerEvalLink";
import { useCenter } from "../components/layout/CenterContext";
import { useAuth } from "../auth/AuthProvider";
import { apiRequest } from "../lib/api";
import { useState } from "react";

interface Line { project: { id: string; title: string } }

/** «ارزیابی» of one project for an assessor / lead assessor: the same evaluation screens as the Club, limited to this person's own evaluation of this project. */
export default function MyEvaluation() {
  const { projectId = "" } = useParams();
  const navigate = useNavigate();
  const { user } = useCenter();
  const { accessToken } = useAuth();
  const [title, setTitle] = useState<string | null>(null);
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    if (!user) return;
    let live = true;
    apiRequest<{ tasks: Line[]; history: Line[] }>(`/center/directory/${user.id}/profile`, accessToken).then((p) => {
      const line = [...p.tasks, ...p.history].find((x) => x.project.id === projectId);
      if (!live) return;
      if (line) setTitle(line.project.title); else setDenied(true);
    }).catch(() => { if (live) setDenied(true); });
    return () => { live = false; };
  }, [user, accessToken, projectId]);

  const evalId = useMemo(() => (title && user ? ensureCenterEvaluation(projectId, user.id, title, user.fullName) : null), [title, user, projectId]);
  useEffect(() => {
    if (!evalId) return;
    setCenterMode(true);
    setEvalContext(`/my-eval/${projectId}`, evalId);
    return () => { setCenterMode(false); setEvalContext(); };
  }, [evalId, projectId]);

  if (denied) return <Alert type="error" showIcon message="این پروژه جزو پروژه‌های شما نیست." />;
  if (!evalId) return null;
  // the module-level context must be set before the screens render
  setEvalContext(`/my-eval/${projectId}`, evalId);
  return (
    <Space direction="vertical" style={{ width: "100%" }}>
      <Button icon={<ArrowRightOutlined />} onClick={() => navigate(`/my-project/${projectId}`)}>بازگشت به کارت پروژه</Button>
      <Evaluation />
    </Space>
  );
}
