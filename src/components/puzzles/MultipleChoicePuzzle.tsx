"use client";

import { Check } from "lucide-react";
import type { PublicPuzzle, PuzzleAnswerOption } from "@/types/puzzle";

interface ChoiceOptionListProps {
  options: readonly PuzzleAnswerOption[];
  multiSelect: boolean;
  selectedIds: readonly string[];
  disabled?: boolean;
  onToggle: (optionId: string) => void;
}

export function ChoiceOptionList({
  options,
  multiSelect,
  selectedIds,
  disabled = false,
  onToggle,
}: ChoiceOptionListProps) {
  const selectedSet = new Set(selectedIds);

  return (
    <div
      role={multiSelect ? "group" : "radiogroup"}
      aria-label="Puzzle answer choices"
      className="space-y-2.5"
    >
      {options.map((option) => {
        const isSelected = selectedSet.has(option.id);
        return (
          <button
            key={option.id}
            type="button"
            disabled={disabled}
            role={multiSelect ? "checkbox" : "radio"}
            aria-checked={isSelected}
            onClick={() => onToggle(option.id)}
            className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400 disabled:cursor-not-allowed disabled:opacity-65 ${
              isSelected
                ? "border-violet-500 bg-violet-500/15 text-white shadow-xs"
                : "border-slate-800 bg-slate-950/75 text-slate-200 hover:border-slate-700 hover:bg-slate-900"
            }`}
          >
            <span
              aria-hidden="true"
              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border transition-colors ${
                multiSelect ? "rounded-md" : "rounded-full"
              } ${
                isSelected
                  ? "border-violet-400 bg-violet-500 text-white"
                  : "border-slate-600 bg-slate-900"
              }`}
            >
              {isSelected && <Check className="h-3.5 w-3.5" />}
            </span>
            <span className="text-sm leading-relaxed">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}

interface MultipleChoicePuzzleProps {
  puzzle: PublicPuzzle;
  selectedIds: readonly string[];
  disabled?: boolean;
  onToggleOption: (optionId: string) => void;
}

export function MultipleChoicePuzzle({
  puzzle,
  selectedIds,
  disabled = false,
  onToggleOption,
}: MultipleChoicePuzzleProps) {
  const multiSelect = puzzle.questionType === "multi_select";

  return (
    <div className="space-y-3">
      <p className="text-xs font-medium text-sky-300">
        {multiSelect
          ? "Select all accurate answers that apply:"
          : "Select the single best answer:"}
      </p>
      <ChoiceOptionList
        options={puzzle.options}
        multiSelect={multiSelect}
        selectedIds={selectedIds}
        disabled={disabled}
        onToggle={onToggleOption}
      />
    </div>
  );
}
