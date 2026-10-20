// Start and end photos for each exercise in src/inform/exercise_pool.py, keyed by
// its exact name. From free-exercise-db (github.com/yuhonas/free-exercise-db,
// Unlicense), resized into public/exercises/<id>-0.jpg and <id>-1.jpg. Some are
// the closest match rather than the same move (the two-leg Leg Press for
// Single-leg press). Burpees has no entry there, so it shows no photo.
const EXERCISE_PHOTO_IDS: Record<string, string> = {
  "Single-arm dumbbell row": "One-Arm_Dumbbell_Row",
  "Single-arm overhead press": "Dumbbell_One-Arm_Shoulder_Press",
  "Single-arm wrist curl": "Seated_One-Arm_Dumbbell_Palms-Up_Wrist_Curl",
  "Bulgarian split squat": "Split_Squat_with_Dumbbells",
  "Single-leg press": "Leg_Press",
  "Single-leg calf raise": "Calf_Raise_On_A_Dumbbell",
  "Barbell back squat": "Barbell_Squat",
  "Bench press": "Barbell_Bench_Press_-_Medium_Grip",
  Deadlift: "Barbell_Deadlift",
  "Overhead press": "Standing_Military_Press",
  "Pull-up": "Pullups",
  "Barbell row": "Bent_Over_Barbell_Row",
  "Rowing sprint intervals": "Rowing_Stationary",
  "Battle ropes": "Battling_Ropes",
  "Jump rope intervals": "Rope_Jumping",
};

export function exercisePhotos(name: string): [string, string] | null {
  const id = EXERCISE_PHOTO_IDS[name];
  return id ? [`/exercises/${id}-0.jpg`, `/exercises/${id}-1.jpg`] : null;
}

export const EXERCISE_PHOTO_NAMES = Object.keys(EXERCISE_PHOTO_IDS);
