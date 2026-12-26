import {z} from 'zod';

/** Icon names available in the built-in SVG icon set. */
export const ICON_NAMES = [
  'bus',
  'cup',
  'bike',
  'bank',
  'car',
  'shirt',
  'jar',
  'house',
  'gamepad',
  'clock',
  'wallet',
  'cap',
  'trophy',
  'heart',
  'coin',
  'user',
  'phone',
  'gift',
  'sparkles',
  'chart',
  'book',
  'target',
  'shield',
  'flame',
] as const;

export const IconNameSchema = z.enum(ICON_NAMES);
export type IconName = z.infer<typeof IconNameSchema>;

export const TONES = ['white', 'green', 'red', 'gold', 'blue'] as const;
export const ToneSchema = z.enum(TONES);
export type Tone = z.infer<typeof ToneSchema>;

const TagSchema = z.object({
  text: z.string(),
  tone: ToneSchema.default('white'),
});

const LineListSchema = z
  .union([z.string(), z.array(z.string())])
  .transform((v) => (Array.isArray(v) ? v : [v]));

/* ------------------------------------------------------------------ */
/* Visual building blocks                                              */
/* ------------------------------------------------------------------ */

const IconVisualSchema = z.object({
  type: z.literal('icon'),
  icon: IconNameSchema.default('sparkles'),
  label: z.string().optional(),
  tag: TagSchema.optional(),
  badge: z.string().optional(),
  glow: ToneSchema.optional(),
  size: z.number().min(120).max(620).default(380),
  tilt: z.number().min(-20).max(20).default(0),
});

const ReceiptVisualSchema = z.object({
  type: z.literal('receipt'),
  title: z.string().default('EXPENSES'),
  rows: z
    .array(
      z.object({
        label: z.string(),
        value: z.string(),
        tone: ToneSchema.default('red'),
      }),
    )
    .min(1),
  total: z.object({
    label: z.string().default('Total'),
    value: z.string(),
    tone: ToneSchema.default('red'),
  }),
});

const BarsVisualSchema = z.object({
  type: z.literal('bars'),
  label: z.string().optional(),
  prefix: z.string().default(''),
  bars: z
    .array(
      z.object({
        label: z.string(),
        value: z.number(),
        tone: ToneSchema.optional(),
      }),
    )
    .min(1),
  highlight: z.union([z.literal('last'), z.literal('none'), z.number().int()]).default('last'),
  accent: ToneSchema.default('green'),
});

const ChecklistVisualSchema = z.object({
  type: z.literal('checklist'),
  header: z.string().optional(),
  items: z
    .array(
      z.object({
        text: z.string(),
        tone: ToneSchema.default('green'),
      }),
    )
    .min(1),
});

const JarsVisualSchema = z.object({
  type: z.literal('jars'),
  header: z.string().optional(),
  jars: z
    .array(
      z.object({
        label: z.string(),
        tone: ToneSchema.default('green'),
        fill: z.number().min(0).max(1).default(0.55),
      }),
    )
    .min(1)
    .max(4),
});

const JarVisualSchema = z.object({
  type: z.literal('jar'),
  label: z.string().optional(),
  amountText: z.string(),
  fill: z.number().min(0).max(1).default(0.75),
  tone: ToneSchema.default('green'),
  bonus: TagSchema.optional(),
  goal: z
    .object({
      icon: IconNameSchema,
      label: z.string(),
      note: z.string().optional(),
    })
    .optional(),
});

const BalanceVisualSchema = z.object({
  type: z.literal('balance'),
  left: z.object({
    value: z.string(),
    label: z.string(),
    tone: ToneSchema.default('white'),
  }),
  right: z.object({
    value: z.string(),
    label: z.string(),
    tone: ToneSchema.default('red'),
  }),
  /** -1 = left side heavy, 0 = balanced, 1 = right side heavy */
  tilt: z.number().min(-1).max(1).default(0.85),
});

const CompareVisualSchema = z.object({
  type: z.literal('compare'),
  left: z.object({
    title: z.string(),
    icon: IconNameSchema.default('coin'),
    text: LineListSchema,
    tone: ToneSchema.default('red'),
  }),
  right: z.object({
    title: z.string(),
    icon: IconNameSchema.default('coin'),
    text: LineListSchema,
    tone: ToneSchema.default('green'),
  }),
  bottomIcon: IconNameSchema.optional(),
});

const ChoiceVisualSchema = z.object({
  type: z.literal('choice'),
  options: z
    .array(
      z.object({
        key: z.string(),
        text: z.string(),
        tone: ToneSchema.optional(),
        correct: z.boolean().default(false),
      }),
    )
    .min(1)
    .max(4),
  /** seconds until the correct answer lights up */
  revealDelay: z.number().nonnegative().default(1.0),
});

const ProgressVisualSchema = z.object({
  type: z.literal('progress'),
  label: z.string(),
  value: z.number().min(0).max(1),
  valueLabel: z.string(),
  tone: ToneSchema.default('green'),
  days: z
    .array(
      z.object({
        label: z.string(),
        active: z.boolean().default(false),
      }),
    )
    .default([]),
});

const QuoteVisualSchema = z.object({
  type: z.literal('quote'),
  lines: z
    .array(
      z.object({
        text: z.string(),
        tone: ToneSchema.default('white'),
        size: z.number().positive().optional(),
      }),
    )
    .min(1),
  sub: z.string().optional(),
});

const StatVisualSchema = z.object({
  type: z.literal('stat'),
  value: z.number(),
  prefix: z.string().default(''),
  suffix: z.string().default(''),
  decimals: z.number().int().min(0).max(2).default(0),
  label: z.string(),
  sub: z.string().optional(),
  tone: ToneSchema.default('green'),
});

const ItemsVisualSchema = z.object({
  type: z.literal('items'),
  columns: z.union([z.literal(2), z.literal(3), z.literal(4)]).default(4),
  items: z
    .array(
      z.object({
        icon: IconNameSchema.default('sparkles'),
        label: z.string().optional(),
        value: z.string().optional(),
        tone: ToneSchema.default('green'),
      }),
    )
    .min(1)
    .max(8),
});

const OutroVisualSchema = z.object({
  type: z.literal('outro'),
  handle: z.string().optional(),
  topics: z.array(z.string()).default([]),
  followText: z.string().default('Subscribe'),
  avatar: z.string().optional(),
});

const SquareSchema = z.string().regex(/^[a-h][1-8]$/, 'Expected a chess square like e4');

const ChessLastMoveSchema = z.object({
  from: SquareSchema,
  to: SquareSchema,
});

const ChessHighlightSchema = z.object({
  square: SquareSchema,
  tone: ToneSchema.default('red'),
  kind: z.enum(['ring', 'fill']).default('ring'),
});

const ChessArrowSchema = z.object({
  from: SquareSchema,
  to: SquareSchema,
  tone: ToneSchema.default('red'),
  width: z.number().min(6).max(30).default(15),
});

/** A timed position inside a single chess scene (for multi-move sequences). */
const ChessFrameSchema = z.object({
  /** Seconds from the start of the scene when this position should appear. */
  at: z.number().nonnegative().default(0),
  fen: z.string(),
  lastMove: ChessLastMoveSchema.optional(),
  highlights: z.array(ChessHighlightSchema).default([]),
  arrows: z.array(ChessArrowSchema).default([]),
  moveLabel: z.string().optional(),
  stamp: z.string().optional(),
});

const ChessVisualSchema = z.object({
  type: z.literal('chess'),
  /** Position after the last move, in Forsyth–Edwards Notation. */
  fen: z.string(),
  orientation: z.enum(['white', 'black']).default('white'),
  /** Squares tinted for the most recent move. */
  lastMove: ChessLastMoveSchema.optional(),
  /** Extra square callouts (danger rings, key pieces, etc.). */
  highlights: z.array(ChessHighlightSchema).default([]),
  /** Tactical arrows drawn over the board. */
  arrows: z.array(ChessArrowSchema).default([]),
  /** Optional timed sequence of positions; overrides the fields above per frame. */
  frames: z.array(ChessFrameSchema).min(1).optional(),
  players: z
    .object({
      top: z
        .object({
          name: z.string(),
          rating: z.number().int().optional(),
          country: z.string().optional(),
        })
        .optional(),
      bottom: z
        .object({
          name: z.string(),
          rating: z.number().int().optional(),
          country: z.string().optional(),
        })
        .optional(),
    })
    .optional(),
  /** Small notation pill in the player bar, e.g. "27.hxg6+!". */
  moveLabel: z.string().optional(),
  moveTone: ToneSchema.default('gold'),
  /** Bold stamp across the board edge, e.g. "CHECKMATE". */
  stamp: z.string().optional(),
  stampTone: ToneSchema.default('red'),
});

const RankingVisualSchema = z.object({
  type: z.literal('ranking'),
  title: z.string(),
  entities: z
    .array(
      z.object({
        name: z.string(),
        flag: z.string().optional(),
        color: z.string().default('#4f7cac'),
        values: z
          .array(
            z.object({
              year: z.number().int(),
              value: z.number(),
            }),
          )
          .min(1),
      }),
    )
    .min(1),
  /** Right-side commentary keyed by milestone year. */
  steps: z
    .array(
      z.object({
        year: z.number().int(),
        text: z.string(),
      }),
    )
    .default([]),
  disclaimer: z.string().optional(),
  unit: z.string().optional(),
  maxBars: z.number().int().min(3).max(15).default(10),
});

export const VisualSchema = z.discriminatedUnion('type', [
  IconVisualSchema,
  ReceiptVisualSchema,
  BarsVisualSchema,
  ChecklistVisualSchema,
  JarsVisualSchema,
  JarVisualSchema,
  BalanceVisualSchema,
  CompareVisualSchema,
  ChoiceVisualSchema,
  ProgressVisualSchema,
  QuoteVisualSchema,
  StatVisualSchema,
  ItemsVisualSchema,
  OutroVisualSchema,
  ChessVisualSchema,
  RankingVisualSchema,
]);

export type Visual = z.infer<typeof VisualSchema>;
export type VisualType = Visual['type'];
export type IconVisual = z.infer<typeof IconVisualSchema>;
export type ReceiptVisual = z.infer<typeof ReceiptVisualSchema>;
export type BarsVisual = z.infer<typeof BarsVisualSchema>;
export type ChecklistVisual = z.infer<typeof ChecklistVisualSchema>;
export type JarsVisual = z.infer<typeof JarsVisualSchema>;
export type JarVisual = z.infer<typeof JarVisualSchema>;
export type BalanceVisual = z.infer<typeof BalanceVisualSchema>;
export type CompareVisual = z.infer<typeof CompareVisualSchema>;
export type ChoiceVisual = z.infer<typeof ChoiceVisualSchema>;
export type ProgressVisual = z.infer<typeof ProgressVisualSchema>;
export type QuoteVisual = z.infer<typeof QuoteVisualSchema>;
export type StatVisual = z.infer<typeof StatVisualSchema>;
export type ItemsVisual = z.infer<typeof ItemsVisualSchema>;
export type OutroVisual = z.infer<typeof OutroVisualSchema>;
export type ChessVisual = z.infer<typeof ChessVisualSchema>;
export type RankingVisual = z.infer<typeof RankingVisualSchema>;

/* ------------------------------------------------------------------ */
/* Script                                                              */
/* ------------------------------------------------------------------ */

const CaptionSchema = z.union([
  z.string(),
  z.object({
    text: z.string(),
    /** seconds from the start of the scene */
    at: z.number().nonnegative(),
  }),
]);

const SceneSchema = z.object({
  id: z.string().optional(),
  /** scene length in seconds */
  duration: z.number().positive(),
  kicker: z.string().optional(),
  headline: z.string().default(''),
  accent: ToneSchema.default('white'),
  /** background spotlight colour; defaults to `accent` or green */
  glow: ToneSchema.optional(),
  visual: VisualSchema,
  captions: z.array(CaptionSchema).default([]),
  note: z.string().optional(),
  /** optional audio file inside public/ (e.g. "audio/scene-01.wav") */
  voiceover: z.string().optional(),
});

const MetaSchema = z.object({
  title: z.string().default('Untitled episode'),
  host: z.object({
    handle: z.string(),
    displayName: z.string().optional(),
    avatar: z.string().optional(),
  }),
  topics: z.array(z.string()).default([]),
});

export const SettingsSchema = z.object({
  fps: z.number().int().positive().default(30),
  width: z.number().int().positive().default(1080),
  height: z.number().int().positive().default(1920),
  captionMode: z.enum(['word', 'phrase']).default('word'),
  showLiveOverlay: z.boolean().default(true),
  watermark: z.string().default('Boring Cents'),
  watermarkHandle: z.string().optional(),
  showProgress: z.boolean().default(true),
  /** seconds of the end-card splash that covers the screen at the very end */
  splashSeconds: z.number().nonnegative().default(1.4),
  music: z
    .object({
      src: z.string(),
      volume: z.number().min(0).max(1).default(0.18),
    })
    .optional(),
  /** Narration engine used by `npm run narrate`: "kokoro" (neural), "say" (macOS) or omitted for auto */
  voiceoverEngine: z.enum(['kokoro', 'say', 'auto', 'none']).optional(),
  /** Kokoro voice name, e.g. af_heart, af_bella, am_michael, bm_george */
  kokoroVoice: z.string().default('af_heart'),
  /** Kokoro speaking speed (1 = natural, 1.05–1.15 = livelier) */
  kokoroSpeed: z.number().min(0.5).max(1.6).default(1.05),
  /** Kokoro language code */
  kokoroLang: z.string().default('en-us'),
  /** Legacy macOS `say` settings (fallback engine) */
  narrator: z.string().default('Samantha'),
  narratorRate: z.number().positive().default(180),
});

export const ScriptSchema = z
  .object({
    meta: MetaSchema,
    settings: SettingsSchema.optional(),
    scenes: z.array(SceneSchema).min(1),
  })
  .transform((s) => ({
    meta: s.meta,
    settings: s.settings ?? SettingsSchema.parse({}),
    scenes: s.scenes,
  }));

export type Script = z.infer<typeof ScriptSchema>;
export type ScriptInput = z.input<typeof ScriptSchema>;
export type Scene = Script['scenes'][number];
export type Settings = Script['settings'];
export type Meta = Script['meta'];

export const parseScript = (input: unknown): Script => ScriptSchema.parse(input);

/** Format a Zod error into a compact, readable message. */
export const formatScriptError = (error: unknown): string => {
  if (error instanceof z.ZodError) {
    return error.issues
      .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('\n');
  }
  return error instanceof Error ? error.message : String(error);
};
