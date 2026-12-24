// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { ChevronLeft, ChevronRight, Minus, Plus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId } from "react";

import { ModalDialog } from "@/components/common/modal-dialog";
import { Button, ButtonSize, ButtonVariant } from "@/components/ia/button";
import { Card } from "@/components/ia/card";
import { ChipSelect } from "@/components/ia/filter-chip";
import { StatusBadge, StatusTone } from "@/components/ia/status-badge";
import {
  IskurEstimateInput,
  IskurEstimateLimitDialog,
  IskurEstimateProblem,
} from "@/components/student/iskur-estimate";
import { ISKUR_FIELD_CLASS } from "@/components/student/iskur-ui";
import type { IskurGroupTasksState } from "@/hooks/use-iskur-group-tasks";
import { useReportDuration } from "@/hooks/use-report-format";
import {
  IskurGroupTaskScope,
  type IskurGroupTask,
} from "@/interfaces/iskur-group-tasks";
import { groupTaskProgress } from "@/lib/iskur-group-tasks";
import {
  ISKUR_TASK_DESCRIPTION_MAX,
  ISKUR_TASK_KINDS,
  ISKUR_TASK_MIN_MINUTES,
  ISKUR_TASK_TITLE_MAX,
} from "@/lib/iskur-tasks";
import { formatReportDay } from "@/lib/peer-weekly-report";
import { errorMessage, httpUrlOrNull } from "@/lib/utils";

/**
 * Haftalık görevler: the coordinator's tasks of the week for units and teams, where each team stands on them, and
 * copying last week's. New tasks start from "Haftalık görev ver" on a unit or a team.
 */
export function IskurGroupTasksCard({
  state,
}: {
  state: IskurGroupTasksState;
}) {
  const t = useTranslations("iskurWorkspace.groupTasks");
  const titleId = useId();
  return (
    <Card labelledBy={titleId} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id={titleId} className="flex-1 type-title-card text-text-primary">
          {t("title")}
        </h2>
        <div className="flex items-center gap-1">
          <Button
            size={ButtonSize.Small}
            variant={ButtonVariant.Ghost}
            aria-label={t("previousWeek")}
            onClick={state.previousWeek}
          >
            <ChevronLeft aria-hidden className="size-4" />
          </Button>
          <p aria-live="polite" className="type-label-sm text-text-secondary">
            {state.weekLabel}
          </p>
          <Button
            size={ButtonSize.Small}
            variant={ButtonVariant.Ghost}
            aria-label={t("nextWeek")}
            onClick={state.nextWeek}
          >
            <ChevronRight aria-hidden className="size-4" />
          </Button>
        </div>
        {state.editable ? (
          <Button
            size={ButtonSize.Small}
            variant={ButtonVariant.Secondary}
            disabled={state.copying}
            aria-busy={state.copying}
            onClick={state.copyPreviousWeek}
          >
            {t("copyPreviousWeek")}
          </Button>
        ) : null}
      </div>
      <p className="type-body-sm text-text-secondary">{t("hint")}</p>
      <Body state={state} />
      {state.dialogTarget ? <IskurGroupTaskDialog state={state} /> : null}
      {state.overLimit ? (
        <IskurEstimateLimitDialog onClose={state.dismissOverLimit} />
      ) : null}
      {state.deleting ? (
        <DeleteDialog state={state} task={state.deleting} />
      ) : null}
    </Card>
  );
}

function Body({ state }: { state: IskurGroupTasksState }) {
  const t = useTranslations("iskurWorkspace.groupTasks");
  if (state.isLoading) {
    return (
      <p role="status" className="type-body-sm text-text-muted">
        {t("loading")}
      </p>
    );
  }
  if (state.loadError) {
    return (
      <p role="alert" className="type-body-sm text-status-error-text">
        {errorMessage(state.loadError, t("loadFailed"))}
      </p>
    );
  }
  return (
    <>
      {state.thisWeekError ? (
        // Without this week's answer the "Haftalık görev ver" buttons stay hidden; this says why.
        <p role="alert" className="type-body-sm text-status-error-text">
          {errorMessage(state.thisWeekError, t("loadFailed"))}
        </p>
      ) : null}
      {state.tasks.length === 0 ? (
        <p className="type-body-sm text-text-muted">
          {t(state.editable ? "empty" : "emptyPast")}
        </p>
      ) : (
        <ul aria-busy={state.loadingWeek} className="space-y-3">
          {state.tasks.map((task) => (
            <TaskRow key={task.id} state={state} task={task} />
          ))}
        </ul>
      )}
    </>
  );
}

function TaskRow({
  state,
  task,
}: {
  state: IskurGroupTasksState;
  task: IskurGroupTask;
}) {
  const t = useTranslations("iskurWorkspace.groupTasks");
  const tKind = useTranslations("iskurTask.kinds");
  const locale = useLocale();
  const duration = useReportDuration();
  const progress = groupTaskProgress(task);
  const due = task.dueDate ? formatReportDay(task.dueDate, locale) : null;
  return (
    <li className="space-y-2 rounded-2xl border border-border-default p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <p className="type-caption text-text-secondary">
            {task.scope === IskurGroupTaskScope.Team
              ? t("forTeam", {
                  team: task.teamName ?? "",
                  unit: task.unitName,
                })
              : t("forUnit", { unit: task.unitName })}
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
        {state.editable ? (
          <div className="flex gap-1">
            <Button
              size={ButtonSize.Small}
              variant={ButtonVariant.Tertiary}
              onClick={() => state.startEdit(task)}
            >
              {t("edit")}
            </Button>
            <Button
              size={ButtonSize.Small}
              variant={ButtonVariant.Tertiary}
              onClick={() => state.askDelete(task)}
            >
              {t("delete")}
            </Button>
          </div>
        ) : null}
      </div>
      <p className="type-label-sm text-text-secondary">
        {t("progress", { done: progress.done, total: progress.total })}
      </p>
      {task.teams.length === 0 ? (
        <p className="type-caption text-text-muted">{t("noTeams")}</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {task.teams.map((team) => {
            const output = team.done ? httpUrlOrNull(team.outputLink) : null;
            return (
              <li key={team.teamId}>
                <StatusBadge
                  tone={team.done ? StatusTone.Success : StatusTone.Neutral}
                >
                  {t(team.done ? "teamDone" : "teamOpen", {
                    team: team.teamName,
                    count: team.personTaskCount,
                  })}
                </StatusBadge>
                {output ? (
                  <a
                    href={output}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-2 type-caption text-text-accent underline"
                  >
                    {t("output")}
                  </a>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
}

/** "Haftalık görev ver" and "Düzenle": the unit or team and the week are fixed; the rest is the task. */
export function IskurGroupTaskDialog({
  state,
}: {
  state: IskurGroupTasksState;
}) {
  const t = useTranslations("iskurWorkspace.groupTasks");
  const tKind = useTranslations("iskurTask.kinds");
  const titleId = useId();
  const target = state.dialogTarget;
  if (!target) return null;
  const { form } = state;
  return (
    <ModalDialog labelledBy={titleId} onClose={state.close}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          state.submit();
        }}
      >
        <h2 id={titleId} className="type-h4 text-text-primary">
          {t(state.editing ? "editTitle" : "dialogTitle", {
            name: target.name,
          })}
        </h2>
        <p className="type-body-sm text-text-secondary">
          {t(
            target.scope === IskurGroupTaskScope.Unit
              ? "dialogUnitHint"
              : "dialogTeamHint",
            { week: state.weekLabel },
          )}
        </p>
        <label className="block space-y-2">
          <span className="type-label text-text-primary">{t("task")}</span>
          <input
            value={form.title}
            maxLength={ISKUR_TASK_TITLE_MAX}
            onChange={(event) => state.setTitle(event.target.value)}
            placeholder={t("taskPlaceholder")}
            className={ISKUR_FIELD_CLASS}
          />
        </label>
        <ChipSelect
          label={t("kind")}
          value={form.kind}
          options={ISKUR_TASK_KINDS.map((kind) => ({
            value: kind,
            label: tKind(kind),
          }))}
          onChange={state.setKind}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <span
              id={`${titleId}-estimate`}
              className="type-label text-text-primary"
            >
              {t("estimate")}
            </span>
            <div
              role="group"
              aria-labelledby={`${titleId}-estimate`}
              className="flex items-center gap-2"
            >
              <Button
                size={ButtonSize.Small}
                variant={ButtonVariant.Ghost}
                aria-label={t("less")}
                disabled={
                  form.estimatedMinutes == null ||
                  form.estimatedMinutes <= ISKUR_TASK_MIN_MINUTES
                }
                onClick={state.lessTime}
              >
                <Minus aria-hidden className="size-4" />
              </Button>
              <IskurEstimateInput
                minutes={form.estimatedMinutes}
                emptyText={t("noEstimate")}
                text={form.estimateText}
                unread={state.estimateUnread}
                problemId={`${titleId}-estimate-problem`}
                onType={state.typeEstimate}
                onLeave={state.settleEstimate}
              />
              <Button
                size={ButtonSize.Small}
                variant={ButtonVariant.Ghost}
                aria-label={t("more")}
                onClick={state.moreTime}
              >
                <Plus aria-hidden className="size-4" />
              </Button>
              {form.estimatedMinutes == null ? null : (
                <Button
                  size={ButtonSize.Small}
                  variant={ButtonVariant.Tertiary}
                  onClick={state.clearEstimate}
                >
                  {t("clearEstimate")}
                </Button>
              )}
            </div>
            <p className="type-caption text-text-muted">{t("estimateHint")}</p>
            {state.estimateUnread ? (
              <IskurEstimateProblem id={`${titleId}-estimate-problem`} />
            ) : null}
          </div>
          <label className="block space-y-2">
            <span className="type-label text-text-primary">{t("dueDate")}</span>
            <input
              type="date"
              value={form.dueDate}
              min={state.dueRange.min}
              max={state.dueRange.max}
              onChange={(event) => state.setDueDate(event.target.value)}
              className={ISKUR_FIELD_CLASS}
            />
          </label>
        </div>
        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            role="switch"
            checked={form.needsOutput}
            onChange={(event) => state.setNeedsOutput(event.target.checked)}
            className="size-5"
          />
          <span className="type-body-sm text-text-primary">
            {t("needsOutputField")}
          </span>
        </label>
        <label className="block space-y-2">
          <span className="type-label text-text-primary">
            {t("description")}
          </span>
          <textarea
            value={form.description}
            maxLength={ISKUR_TASK_DESCRIPTION_MAX}
            onChange={(event) => state.setDescription(event.target.value)}
            rows={3}
            className={ISKUR_FIELD_CLASS}
          />
        </label>
        <div className="flex justify-end gap-2">
          <Button
            size={ButtonSize.Small}
            variant={ButtonVariant.Ghost}
            disabled={state.saving}
            onClick={state.close}
          >
            {t("cancel")}
          </Button>
          <Button
            type="submit"
            size={ButtonSize.Small}
            disabled={!state.canSubmit}
            aria-busy={state.saving}
          >
            {t(state.editing ? "save" : "submit")}
          </Button>
        </div>
        <p className="type-caption text-text-muted">{t("footnote")}</p>
      </form>
    </ModalDialog>
  );
}

function DeleteDialog({
  state,
  task,
}: {
  state: IskurGroupTasksState;
  task: IskurGroupTask;
}) {
  const t = useTranslations("iskurWorkspace.groupTasks");
  const titleId = useId();
  return (
    <ModalDialog labelledBy={titleId} onClose={state.dismissDelete}>
      <h2 id={titleId} className="type-h4 text-text-primary">
        {t("deleteTitle", { title: task.title })}
      </h2>
      <p className="type-body-sm text-text-secondary">{t("deleteBody")}</p>
      <div className="flex justify-end gap-2">
        <Button
          size={ButtonSize.Small}
          variant={ButtonVariant.Ghost}
          disabled={state.isDeleting}
          onClick={state.dismissDelete}
        >
          {t("cancel")}
        </Button>
        <Button
          size={ButtonSize.Small}
          disabled={state.isDeleting}
          aria-busy={state.isDeleting}
          onClick={state.confirmDelete}
        >
          {t("confirmDelete")}
        </Button>
      </div>
    </ModalDialog>
  );
}
