-- Idempotent seed migration for Not Okay canonical curriculum missions.
-- Preserves exact mission IDs, slugs, titles, descriptions, difficulties,
-- estimated durations, and clue counts from src/features/echo/data/mission0*.ts.

INSERT INTO "missions" (
  "id",
  "slug",
  "title",
  "description",
  "difficulty",
  "estimated_duration",
  "total_clues",
  "sort_order"
)
VALUES
  (
    'mission-01',
    'the-hidden-identity',
    'The Hidden Identity',
    'Investigate two nearly identical EchoSpace accounts to uncover signs of online impersonation.',
    'beginner',
    '10-15 min',
    4,
    1
  ),
  (
    'mission-02',
    'the-privacy-trap',
    'The Privacy Trap',
    'Audit a fictional user''s profile, posts, and privacy settings to uncover unintended personal data exposure.',
    'beginner',
    '10-15 min',
    4,
    2
  ),
  (
    'mission-03',
    'the-digital-boundary',
    'The Digital Boundary',
    'Review fictional messaging conversations to distinguish respectful communication from boundary-violating behavior and identify safe protective responses.',
    'intermediate',
    '12-15 min',
    4,
    3
  )
ON CONFLICT ("id") DO UPDATE SET
  "slug" = EXCLUDED."slug",
  "title" = EXCLUDED."title",
  "description" = EXCLUDED."description",
  "difficulty" = EXCLUDED."difficulty",
  "estimated_duration" = EXCLUDED."estimated_duration",
  "total_clues" = EXCLUDED."total_clues",
  "sort_order" = EXCLUDED."sort_order",
  "updated_at" = now();
