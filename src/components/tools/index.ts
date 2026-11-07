import type { ComponentType } from "react";
import { BenchProgramCalculator } from "./BenchProgramCalculator";
import { BenchTimelineCalculator } from "./BenchTimelineCalculator";
import { CreatineCalculator } from "./CreatineCalculator";
import { MaintenanceCaloriesCalculator } from "./MaintenanceCaloriesCalculator";
import { MuscleLossCalculator } from "./MuscleLossCalculator";
import { MusclePotentialCalculator } from "./MusclePotentialCalculator";
import { ProgressiveOverloadPlan } from "./ProgressiveOverloadPlan";
import { SmolovJrCalculator } from "./SmolovJrCalculator";
import { TrainingVolumeCalculator } from "./TrainingVolumeCalculator";
import { WarmupCalculator } from "./WarmupCalculator";
import { WendlerCalculator } from "./WendlerCalculator";
import { BenchPressCalculator } from "./BenchPressCalculator";
import { BodyRecompCalculator } from "./BodyRecompCalculator";
import { BulkingCalorieCalculator } from "./BulkingCalorieCalculator";
import { DotsCalculator } from "./DotsCalculator";
import { FfmiCalculator } from "./FfmiCalculator";
import { LeanBodyMassCalculator } from "./LeanBodyMassCalculator";
import { MacroCalculator } from "./MacroCalculator";
import { MaxLiftCalculator } from "./MaxLiftCalculator";
import { PercentChart } from "./PercentChart";
import { HowStrongAmITool } from "./StandardsChecker";
import { OneRepMaxCalculator } from "./OneRepMaxCalculator";
import { PlateCalculator } from "./PlateCalculator";
import { ProteinIntakeCalculator } from "./ProteinIntakeCalculator";
import { RpeCalculator } from "./RpeCalculator";

/** Tool page slug → its interactive calculator (each is a client component taking no props). */
export const TOOL_COMPONENTS: Record<string, ComponentType> = {
  "1rm-calculator": OneRepMaxCalculator,
  "bench-press-calculator": BenchPressCalculator,
  "rpe-calculator": RpeCalculator,
  "protein-intake-calculator": ProteinIntakeCalculator,
  "ffmi-calculator": FfmiCalculator,
  "dots-calculator": DotsCalculator,
  "bulking-calorie-calculator": BulkingCalorieCalculator,
  "lean-body-mass-calculator": LeanBodyMassCalculator,
  "body-recomposition-calculator": BodyRecompCalculator,
  "plate-calculator": PlateCalculator,
  "squat-deadlift-max-calculator": MaxLiftCalculator,
  "1rm-percentage-chart": PercentChart,
  "how-strong-am-i": HowStrongAmITool,
  "muscle-gain-macro-calculator": MacroCalculator,
  "bench-press-program": BenchProgramCalculator,
  "how-long-to-bench-225": BenchTimelineCalculator,
  "creatine-calculator": CreatineCalculator,
  "maintenance-calories-calculator": MaintenanceCaloriesCalculator,
  "muscle-loss-calculator": MuscleLossCalculator,
  "muscle-potential-calculator": MusclePotentialCalculator,
  "progressive-overload-plan": ProgressiveOverloadPlan,
  "smolov-jr-calculator": SmolovJrCalculator,
  "training-volume-calculator": TrainingVolumeCalculator,
  "warm-up-sets-calculator": WarmupCalculator,
  "531-calculator": WendlerCalculator,
};

export {
  BenchProgramCalculator,
  BenchTimelineCalculator,
  CreatineCalculator,
  MaintenanceCaloriesCalculator,
  MuscleLossCalculator,
  MusclePotentialCalculator,
  ProgressiveOverloadPlan,
  SmolovJrCalculator,
  TrainingVolumeCalculator,
  WarmupCalculator,
  WendlerCalculator,
  BenchPressCalculator,
  BodyRecompCalculator,
  BulkingCalorieCalculator,
  DotsCalculator,
  FfmiCalculator,
  HowStrongAmITool,
  LeanBodyMassCalculator,
  MacroCalculator,
  MaxLiftCalculator,
  OneRepMaxCalculator,
  PercentChart,
  PlateCalculator,
  ProteinIntakeCalculator,
  RpeCalculator,
};
