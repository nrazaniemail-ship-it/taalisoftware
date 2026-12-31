import type { CSSProperties } from "react";
import { Card, Progress, Space, Typography } from "antd";
import { CheckCircleFilled } from "@ant-design/icons";
import { useNavigate } from "react-router";
import { clickableRow } from "../../design-system/clickableRow";
import { ARCHIVE_STEP, EVAL_STEP, PROJECT_STEP_TITLES, STEP_STATE_LABEL, stepPercent, type StepState } from "../../lib/projectSteps";

const { Text } = Typography;
const fa = (n: number) => n.toLocaleString("fa-IR");

/** Percent of one step card: the 360° step counts its filled forms, the others go by their state. */
export const percentOfStep = (i: number, state: StepState, eval360?: { done: number; total: number }, archiveDone?: number): number =>
  i === EVAL_STEP && eval360 ? stepPercent(state, eval360.done, eval360.total) : i === ARCHIVE_STEP && archiveDone !== undefined ? stepPercent(state, archiveDone, 3) : stepPercent(state);
/** How many of the three parts of the tenth step are done (generated, approved, saved). */
export const archiveDoneOf = (a?: { generatedAt?: string; approvedAt?: string; savedAt?: string } | null): number => [a?.generatedAt, a?.approvedAt, a?.savedAt].filter(Boolean).length;

/** One card per project step (ten steps). A green tick appears when the step is finished; a click opens the step's own page. */
export function StepCards({ projectId, steps, eval360, archive, style }: { projectId: string; steps: StepState[]; eval360?: { done: number; total: number }; archive?: { generatedAt?: string; approvedAt?: string; savedAt?: string } | null; style?: CSSProperties }) {
  const navigate = useNavigate();
  return (
    <div className="eval-cards" style={style}>
      {PROJECT_STEP_TITLES.map((t, i) => {
        const state = steps[i] ?? "wait", done = state === "finish", go = () => navigate(`/projects/${projectId}/steps/${i + 1}`);
        return (
          <Card key={t} size="small" hoverable className="eval-card" {...clickableRow(`گام ${fa(i + 1)}: ${t}`, go)}
            title={<Space size={6}>{done && <CheckCircleFilled style={{ color: "#52c41a" }} aria-label="انجام شد" />}<Text strong>{`گام ${fa(i + 1)}`}</Text></Space>}>
            <Space direction="vertical" size={6} style={{ width: "100%" }}>
              <Text>{t}</Text>
              <Progress size="small" percent={percentOfStep(i, state, eval360, archiveDoneOf(archive))} status={done ? "success" : "normal"} format={(v) => `${fa(v ?? 0)}٪`} />
              <Text type="secondary">{STEP_STATE_LABEL[state]}</Text>
            </Space>
          </Card>
        );
      })}
    </div>
  );
}
