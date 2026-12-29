"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";

import {
  answerProgramQuestion,
  getProgramQuestionOpen,
} from "@/lib/client/student-programs";
import { errorMessage } from "@/lib/utils";

export const PROGRAM_QUESTION_QUERY_KEY = ["me", "program-question"] as const;

/** The İŞKUR question after a first ODTÜ login; the answer puts the student into that program. */
export function useProgramQuestion() {
  const t = useTranslations("iskurQuestion");
  const queryClient = useQueryClient();
  const question = useQuery({
    queryKey: PROGRAM_QUESTION_QUERY_KEY,
    queryFn: getProgramQuestionOpen,
  });
  const [answer, setAnswer] = useState<boolean | null>(null);
  const save = useMutation({
    mutationFn: answerProgramQuestion,
    // Every student page reads the program they are in, so all of it is read again.
    onSuccess: () => queryClient.invalidateQueries(),
    // Answered in another tab, or placed by an admin meanwhile: then there is no question left.
    onError: () =>
      queryClient.invalidateQueries({ queryKey: PROGRAM_QUESTION_QUERY_KEY }),
  });
  return {
    open: question.data === true,
    answer,
    choose: (iskurStudent: boolean) => {
      save.reset();
      setAnswer(iskurStudent);
    },
    error: save.error ? errorMessage(save.error, t("failed")) : null,
    saving: save.isPending,
    submit: () => {
      if (answer !== null) save.mutate(answer);
    },
  };
}
