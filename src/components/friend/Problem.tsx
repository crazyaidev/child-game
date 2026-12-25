import type { OnlineProblem, OnlineState } from "@/game/ui-state";
import { Icon } from "../ui/Icon";
import s from "./Problem.module.css";
import { explain } from "./words";

export const Problem = ({
  problem,
  friend,
}: {
  problem: OnlineProblem;
  friend: OnlineState["friend"];
}) => (
  <p className={s.problem} role="alert">
    <Icon name={problem === "left" ? "leave" : "noSignal"} size={24} />
    {explain(problem, friend)}
  </p>
);
