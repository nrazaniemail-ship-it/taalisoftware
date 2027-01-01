import { useCenter } from "../layout/CenterContext";

/**
 * A person's name; for assessors and lead assessors the latest rank earned in earlier cycles is shown as a superscript
 * at the right of the name (0 for somebody who has not been ranked yet).
 */
export default function PersonName({ userId, name, rankable = true }: { userId: string; name: string; rankable?: boolean }) {
  const { ranks } = useCenter();
  if (!rankable) return <>{name}</>;
  const rank = ranks[userId] ?? 0;
  return <span className="pname"><sup className="rank-sup" aria-hidden="true" title={rank ? `آخرین رتبه در دوره‌های قبل: ${rank.toLocaleString("fa-IR")}` : "هنوز رتبه‌ای کسب نکرده است"}>{rank.toLocaleString("fa-IR")}</sup>{name}</span>;
}
