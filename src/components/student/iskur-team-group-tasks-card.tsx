// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useLocale, useTranslations } from "next-intl";
import { useId } from "react";

import { ModalDialog } from "@/components/common/modal-dialog";
import { Button, ButtonSize, ButtonVariant } from "@/components/ia/button";
import { Card } from "@/components/ia/card";
import { StatusBadge, StatusTone } from "@/components/ia/status-badge";
import { ISKUR_FIELD_CLASS } from "@/components/student/iskur-ui";
import type { IskurTeamGroupTasksState } from "@/hooks/use-iskur-team-group-tasks";
import { useReportDuration } from "@/hooks/use-report-format";
import {
  IskurGroupTaskScope,
  type IskurTeamGroupTask,
} from "@/interfaces/iskur-group-tasks";
import { ISKUR_NOTE_MAX } from "@/lib/iskur-tasks";
import { formatReportDay } from "@/lib/peer-weekly-report";
import { errorMessage, httpUrlOrNull } from "@/lib/utils";

/**
 * Koordinatörün bu haftaki görevleri on Ekibim: what the coordinator gave the team or its unit for the week shown.
 * Leaders turn a task into a person task and mark it done for their team; members read. A week without any stays
 * quiet.
 */
export function IskurTeamGroupTasksCard({
  state,
  onConvert,
}: {
  state: IskurTeamGroupTasksState;
  /** Leaders only: fills the Görev ata form from the task. */
  onConvert: ((task: IskurTeamGroupTask) => void) | null;
}) {
  const t = useTranslations("iskurTeam.groupTasks");
  const titleId = useId();
  if (state.loadError) {
    return (
      <p role="alert" className="type-body-sm text-status-error-text">
        {errorMessage(state.loadError, t("loadFailed"))}
      </p>
    );
  }
  if (state.isLoading || state.tasks.length === 0) return null;
  return (
    <Card labelledBy={titleId} className="space-y-4">
      <div className="space-y-1">
        <h2 id={titleId} className="type-title-card text-text-primary">
          {state.isThisWeek
            ? t("title")
            : t("titleForWeek", { week: state.weekLabel })}
        </h2>
        <p className="type-body-sm text-text-secondary">
          {t(onConvert ? "hintLeader" : "hintMember")}
        </p>
      </div>
      <ul aria-busy={state.loadingWeek} className="space-y-3">
        {state.tasks.map((task) => (
          <TaskRow
            key={task.id}
            state={state}
            task={task}
            onConvert={onConvert}
          />
        ))}
      </ul>
      {state.completing ? (
        <DoneDialog state={state} task={state.completing} />
      ) : null}
    </Card>
  );
}

function TaskRow({
  state,
  task,
  onConvert,
}: {
  state: IskurTeamGroupTasksState;
  task: IskurTeamGroupTask;
  onConvert: ((task: IskurTeamGroupTask) => void) | null;
}) {
  const t = useTranslations("iskurTeam.groupTasks");
  const tKind = useTranslations("iskurTask.kinds");
  const locale = useLocale();
  const duration = useReportDuration();
  const due = task.dueDate ? formatReportDay(task.dueDate, locale) : null;
  const output = task.done ? httpUrlOrNull(task.outputLink) : null;
  return (
    <li className="space-y-2 rounded-2xl border border-border-default p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <p className="type-caption text-text-secondary">
            {t(task.scope === IskurGroupTaskScope.Unit ? "forUnit" : "forTeam")}
            {task.createdByName
              ? ` · ${t("from", { name: task.createdByName })}`
              : null}
          </p>
          <h3 className="type-label text-text-primary">{task.title}</h3>
          <p className="type-caption text-text-muted">
            {[
              tKind(task.kind),
              task.estimatedMinutes == null
                ? null
                : t("estimateGuide", {
                    duration: duration(task.estimatedMinutes),
                  }),
              due ? t("due", { day: `${due.weekday} ${due.date}` }) : null,
              task.needsOutput ? t("needsOutput") : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {task.description ? (
            <p className="type-body-sm text-text-secondary">
              {task.description}
            </p>
          ) : null}
        </div>
        <StatusBadge tone={task.done ? StatusTone.Success : StatusTone.Neutral}>
          {t(task.done ? "done" : "open")}
        </StatusBadge>
      </div>
      <p className="type-caption text-text-secondary">
        {t("personTasks", { count: task.personTaskCount })}
        {task.done && task.completedByName
          ? ` · ${t("doneBy", { name: task.completedByName })}`
          : null}
      </p>
      {task.done && (output || task.outputNote) ? (
        <p className="type-body-sm text-text-secondary">
          {output ? (
            <a
              href={output}
              target="_blank"
              rel="noopener noreferrer"
              className="text-text-accent underline"
            >
              {t("output")}
            </a>
          ) : null}
          {output && task.outputNote ? " · " : null}
          {task.outputNote}
        </p>
      ) : null}
      {state.canManage ? (
        <div className="flex flex-wrap gap-2">
          {onConvert ? (
            <Button
              size={ButtonSize.Small}
              variant={ButtonVariant.Secondary}
              onClick={() => onConvert(task)}
            >
              {t("convert")}
            </Button>
          ) : null}
          {task.done ? (
            <Button
              size={ButtonSize.Small}
              variant={ButtonVariant.Tertiary}
              disabled={state.reopening}
              aria-busy={state.reopening}
              onClick={() => state.reopen(task)}
            >
              {t("reopen")}
            </Button>
          ) : (
            <Button
              size={ButtonSize.Small}
              variant={ButtonVariant.Tertiary}
              onClick={() => state.startDone(task)}
            >
              {t("markDone")}
            </Button>
          )}
        </div>
      ) : null}
    </li>
  );
}

function DoneDialog({
  state,
  task,
}: {
  state: IskurTeamGroupTasksState;
  task: IskurTeamGroupTask;
}) {
  const t = useTranslations("iskurTeam.groupTasks");
  const titleId = useId();
  return (
    <ModalDialog labelledBy={titleId} onClose={state.closeDone}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          state.submitDone();
        }}
      >
        <h2 id={titleId} className="type-h4 text-text-primary">
          {t("doneTitle", { title: task.title })}
        </h2>
        <p className="type-body-sm text-text-secondary">
          {t(task.needsOutput ? "doneHintRequired" : "doneHint")}
        </p>
        <label className="block space-y-2">
          <span className="type-label text-text-primary">
            {t("outputLink")}
          </span>
          <input
            type="url"
            value={state.doneForm.outputLink}
            maxLength={ISKUR_NOTE_MAX}
            placeholder={t("outputLinkPlaceholder")}
            onChange={(event) => state.setOutputLink(event.target.value)}
            aria-invalid={state.linkInvalid}
            aria-describedby={state.linkInvalid ? `${titleId}-link` : undefined}
            className={ISKUR_FIELD_CLASS}
          />
          {state.linkInvalid ? (
            <span
              id={`${titleId}-link`}
              className="block type-caption text-status-error-text"
            >
              {t("linkInvalid")}
            </span>
          ) : null}
        </label>
        <label className="block space-y-2">
          <span className="type-label text-text-primary">
            {t("outputNote")}
          </span>
          <textarea
            value={state.doneForm.outputNote}
            maxLength={ISKUR_NOTE_MAX}
            rows={3}
            onChange={(event) => state.setOutputNote(event.target.value)}
            className={ISKUR_FIELD_CLASS}
          />
        </label>
        <div className="flex justify-end gap-2">
          <Button
            size={ButtonSize.Small}
            variant={ButtonVariant.Ghost}
            disabled={state.submittingDone}
            onClick={state.closeDone}
          >
            {t("cancel")}
          </Button>
          <Button
            type="submit"
            size={ButtonSize.Small}
            disabled={!state.canSubmitDone}
            aria-busy={state.submittingDone}
          >
            {t("confirmDone")}
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}
