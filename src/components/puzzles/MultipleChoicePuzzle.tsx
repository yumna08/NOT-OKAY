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

const OPTION_KEYS = ["A", "B", "C", "D", "E", "F"] as const;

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
      className="grid gap-3 md:grid-cols-2"
    >
      {options.map((option, idx) => {
        const isSelected = selectedSet.has(option.id);
        const keyChar = OPTION_KEYS[idx] ?? String(idx + 1);

        return (
          <button
            key={option.id}
            type="button"
            disabled={disabled}
            role={multiSelect ? "checkbox" : "radio"}
            aria-checked={isSelected}
            onClick={() => onToggle(option.id)}
            className={`group flex h-full w-full items-start gap-3 rounded-xl border p-4 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3CCDE] disabled:cursor-not-allowed disabled:opacity-65 ${
              isSelected
                ? "border-[#F3CCDE] bg-[#5B3765]/70 text-[#FBF7FA] shadow-[0_0_24px_rgba(214,168,196,0.22)]"
                : "border-[#63476A]/75 bg-[#160F1D]/90 text-[#D6A8C4] hover:border-[#BA88AE] hover:bg-[#2D1D35]/75 hover:text-[#FBF7FA]"
            }`}
          >
            <span
              aria-hidden="true"
              className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-bold transition-colors ${
                isSelected
                  ? "border-[#F3CCDE] bg-[#9E6899] text-[#FBF7FA]"
                  : "border-[#63476A] bg-[#211629] text-[#BA88AE] group-hover:border-[#BA88AE] group-hover:text-[#F3CCDE]"
              }`}
            >
              {isSelected ? <Check className="h-3.5 w-3.5" /> : keyChar}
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
      <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#BA88AE]">
        {multiSelect
          ? "Select all matching signal cards"
          : "Pick the winning card"}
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
