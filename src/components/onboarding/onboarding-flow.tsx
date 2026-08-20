"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { BookOpen, Check, Shield, Timer } from "lucide-react";
import { useMemo, useState, useTransition } from "react";

import { PetAvatar, SPECIES_LABEL } from "@/components/pet/pet-avatar";
import { Button } from "@/components/ui/button";
import { completeOnboarding } from "@/features/onboarding/actions";
import type { FocusGoal, PetSpecies } from "@/generated/prisma/enums";
import { cn } from "@/lib/utils";

type Lang = "en" | "ru";

const INITIATION_STEPS: Record<
  Lang,
  ReadonlyArray<{
    step: number;
    icon: typeof Timer;
    title: string;
    body: string;
    action: string;
  }>
> = {
  en: [
    {
      step: 1,
      icon: Timer,
      title: "Focus over noise.",
      body: "This is not a social network. This is a workspace. Your primary goal is deep, uninterrupted work.",
      action: "Next",
    },
    {
      step: 2,
      icon: BookOpen,
      title: "Earn your reflection.",
      body: "Track your time using the offline-proof timer. Complete 120 minutes of focus in a single day to unlock your Elite Focus Diary. If you need total isolation, engage Deep Space Mode.",
      action: "Understood",
    },
    {
      step: 3,
      icon: Shield,
      title: "Accountability is absolute.",
      body: "Maintain a 3-day streak to unlock Matchmaking. Join a Focus Squad, but beware: if you miss your daily goal, your squad freezes. Your partner will decide whether to forgive you or break the contract.",
      action: "I accept the rules",
    },
  ],
  ru: [
    {
      step: 1,
      icon: Timer,
      title: "Фокус важнее шума.",
      body: "Это не соцсеть. Это рабочее пространство. Твоя главная цель — глубокая, непрерывная работа без отвлечений.",
      action: "Далее",
    },
    {
      step: 2,
      icon: BookOpen,
      title: "Заслужи отражение.",
      body: "Веди время офлайн-таймером. 120 минут фокуса за день открывают Elite Focus Diary. Нужна полная изоляция — включи режим Deep Space.",
      action: "Понятно",
    },
    {
      step: 3,
      icon: Shield,
      title: "Ответственность абсолютна.",
      body: "Держи стрик 3 дня, чтобы открыть Matchmaking. Вступи в Focus Squad — но если сорвёшь дневную цель, сквад заморозится. Партнёр решит: простить тебя или разорвать контракт.",
      action: "Принимаю правила",
    },
  ],
};

const GOAL_LABELS: Record<Lang, Record<FocusGoal, string>> = {
  en: {
    STUDY: "Study",
    CODING: "Coding",
    WORK: "Work",
    READING: "Reading",
    PERSONAL: "Personal",
  },
  ru: {
    STUDY: "Учёба",
    CODING: "Код",
    WORK: "Работа",
    READING: "Чтение",
    PERSONAL: "Личное",
  },
};

const SPECIES_LABEL_I18N: Record<Lang, Record<PetSpecies, string>> = {
  en: SPECIES_LABEL,
  ru: {
    CAT: "Кот",
    FOX: "Лиса",
    BEAR: "Медведь",
    BUNNY: "Кролик",
  },
};

const COPY: Record<
  Lang,
  {
    goalTitle: string;
    companionTitle: string;
    companionBody: string;
    continue: string;
    saving: string;
    back: string;
    error: string;
  }
> = {
  en: {
    goalTitle: "What are you focusing on?",
    companionTitle: "Choose your companion.",
    companionBody:
      "You will not walk this path alone. Choose your focus companion. They will grow as you put in the hours.",
    continue: "Continue",
    saving: "saving…",
    back: "Back",
    error: "Something went wrong",
  },
  ru: {
    goalTitle: "На чём ты фокусируешься?",
    companionTitle: "Выбери спутника.",
    companionBody:
      "Ты не пройдёшь этот путь в одиночку. Выбери компаньона фокуса — он будет расти вместе с твоими часами.",
    continue: "Продолжить",
    saving: "сохранение…",
    back: "Назад",
    error: "Что-то пошло не так",
  },
};

const GOALS: FocusGoal[] = ["STUDY", "CODING", "WORK", "READING", "PERSONAL"];
const COMPANIONS: PetSpecies[] = ["CAT", "FOX", "BEAR", "BUNNY"];
const LAST_STEP = 5;

type Step = 1 | 2 | 3 | 4 | 5;

function detectInitialLang(): Lang {
  if (typeof navigator === "undefined") {
    return "ru";
  }

  return navigator.language.toLowerCase().startsWith("ru") ? "ru" : "en";
}

function OptionRow({
  label,
  selected,
  onSelect,
}: {
  label: string;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        "h-12 w-full justify-between rounded-2xl px-4 text-base",
        selected && "border-foreground bg-muted",
      )}
    >
      {label}
      {selected ? <Check aria-hidden /> : null}
    </Button>
  );
}

function LangToggle({
  lang,
  onChange,
}: {
  lang: Lang;
  onChange: (lang: Lang) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Language"
      className="inline-flex rounded-full bg-muted/60 p-1"
    >
      {(["ru", "en"] as const).map((value) => (
        <button
          key={value}
          type="button"
          onClick={() => onChange(value)}
          aria-pressed={lang === value}
          className={cn(
            "rounded-full px-3 py-1 text-xs uppercase tracking-wide transition-colors",
            lang === value
              ? "bg-background text-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {value}
        </button>
      ))}
    </div>
  );
}

export function OnboardingFlow({
  initialStep = 1,
  initialGoal = null,
}: {
  initialStep?: Step;
  initialGoal?: FocusGoal | null;
}) {
  const reduceMotion = useReducedMotion();
  const [lang, setLang] = useState<Lang>(detectInitialLang);
  const [currentStep, setCurrentStep] = useState<Step>(initialStep);
  const [goal, setGoal] = useState<FocusGoal | null>(initialGoal);
  const [petSpecies, setPetSpecies] = useState<PetSpecies | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, startSaving] = useTransition();

  const copy = COPY[lang];
  const initiationSteps = INITIATION_STEPS[lang];
  const goalLabels = GOAL_LABELS[lang];
  const speciesLabels = SPECIES_LABEL_I18N[lang];

  const transition = reduceMotion
    ? { duration: 0 }
    : { duration: 0.35, ease: "easeOut" as const };
  const offset = reduceMotion ? 0 : 8;
  const initiation =
    currentStep <= 3
      ? (initiationSteps[currentStep - 1] ?? initiationSteps[0])
      : null;
  const Icon = initiation?.icon;

  const motionKey = useMemo(
    () => `${currentStep}-${lang}`,
    [currentStep, lang],
  );

  const goNext = () => {
    if (currentStep < 3) {
      setCurrentStep((step) => (step + 1) as Step);
      return;
    }

    if (currentStep === 3) {
      setCurrentStep(4);
    }
  };

  const chooseGoal = (value: FocusGoal) => {
    setGoal(value);
    setCurrentStep(5);
  };

  const submit = () => {
    if (!goal || !petSpecies) {
      return;
    }

    startSaving(async () => {
      const result = await completeOnboarding({ goal, petSpecies });

      if (result && !result.ok) {
        setError(result.error ?? copy.error);
      }
    });
  };

  return (
    <div className="flex w-full max-w-sm flex-col items-center">
      <div className="mb-8 flex w-full justify-end">
        <LangToggle lang={lang} onChange={setLang} />
      </div>

      <AnimatePresence mode="wait">
        <motion.section
          key={motionKey}
          initial={{ opacity: 0, y: offset }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -offset }}
          transition={transition}
          className="flex w-full flex-col items-center"
        >
          {initiation && Icon ? (
            <div className="flex min-h-[22rem] w-full flex-col items-center justify-center gap-8 text-center">
              <Icon
                aria-hidden
                className="size-6 text-muted-foreground"
                strokeWidth={1.5}
              />
              <div className="flex flex-col gap-4">
                <h1 className="text-xl font-medium tracking-tight">
                  {initiation.title}
                </h1>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {initiation.body}
                </p>
              </div>
            </div>
          ) : currentStep === 4 ? (
            <div className="flex w-full flex-col gap-8">
              <h1 className="text-center text-xl font-medium tracking-tight">
                {copy.goalTitle}
              </h1>
              <div className="flex flex-col gap-2">
                {GOALS.map((value) => (
                  <OptionRow
                    key={value}
                    label={goalLabels[value]}
                    selected={value === goal}
                    onSelect={() => chooseGoal(value)}
                  />
                ))}
              </div>
            </div>
          ) : (
            <div className="flex w-full flex-col gap-8">
              <div className="flex flex-col gap-4 text-center">
                <h1 className="text-xl font-medium tracking-tight">
                  {copy.companionTitle}
                </h1>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {copy.companionBody}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {COMPANIONS.map((species) => {
                  const selected = species === petSpecies;

                  return (
                    <button
                      key={species}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setPetSpecies(species)}
                      className={cn(
                        "flex flex-col items-center gap-3 rounded-[1.75rem] bg-background px-4 py-5 text-sm outline-none ring-1 ring-border/50 transition-colors focus-visible:ring-ring/50",
                        selected && "bg-muted ring-foreground",
                      )}
                    >
                      <PetAvatar species={species} />
                      {speciesLabels[species]}
                    </button>
                  );
                })}
              </div>

              {error ? (
                <p role="alert" className="text-center text-sm text-destructive">
                  {error}
                </p>
              ) : null}
            </div>
          )}
        </motion.section>
      </AnimatePresence>

      <div className="mt-12 flex w-full flex-col items-center gap-8">
        <ol className="flex items-center gap-2" aria-label="Onboarding progress">
          {Array.from({ length: LAST_STEP }, (_, index) => {
            const step = (index + 1) as Step;

            return (
              <li
                key={step}
                aria-current={step === currentStep ? "step" : undefined}
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  step === currentStep ? "bg-foreground" : "bg-border",
                )}
              />
            );
          })}
        </ol>

        <div className="flex w-full flex-col items-center gap-2">
          {currentStep <= 3 && initiation ? (
            <Button size="cta" onClick={goNext}>
              {initiation.action}
            </Button>
          ) : null}

          {currentStep === 5 ? (
            <Button
              size="cta"
              disabled={!goal || !petSpecies || isSaving}
              onClick={submit}
            >
              {isSaving ? copy.saving : copy.continue}
            </Button>
          ) : null}

          {currentStep > 1 ? (
            <Button
              type="button"
              variant="ghost"
              className="text-muted-foreground"
              onClick={() =>
                setCurrentStep((step) => (step - 1) as Step)
              }
            >
              {copy.back}
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
