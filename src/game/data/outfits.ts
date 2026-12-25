import type { FighterId, MasterId, MasterOutfitId, OutfitId, Triple } from "../types";

/** The materials whose colours an outfit can change. */
export type DyedMaterial =
  "Hoodie" | "Joggers" | "Sneakers" | "Skin" | "Shirt" | "Arms" | "Jeans" | "Trainers";

/** A pattern number for the shader in outfits/dye.ts, then up to four colours. */
export type Dye = readonly [pattern: number, ...colours: string[]];

export interface Outfit {
  owner: FighterId;
  name: string;
  price: number;
  about: string;
  dye?: Partial<Record<DyedMaterial, Dye>>;
  /** The whole outfit in another dye: turns its hue by so many degrees, then more or less colour, and light. */
  redye?: Triple;
  /** Makes a material shinier: multiplies its roughness. */
  gloss?: Partial<Record<DyedMaterial, number>>;
  /** How far a hat presses his curls towards his head. */
  hatPress?: number;
}

/** What a second set of clothes costs for a master. */
const SECOND_DYE = 200;

const ROBES: Record<
  MasterId,
  readonly [own: string, about: string, second: string, aboutSecond: string, redye: Triple]
> = {
  zhang: [
    "Mountain robe",
    "Hemp, washed by forty winters on Mount Wudang.",
    "Walnut robe",
    "Dyed with walnut shells, for the months when the leaves fall.",
    [172, 0.95, 0.92],
  ],
  yim: [
    "Plum jacket",
    "Closes at the side, with white cuffs that show every punch.",
    "Indigo jacket",
    "The same cut in indigo, from her father’s cloth.",
    [246, 1.05, 1],
  ],
  wusong: [
    "Madder tunic",
    "Dark red, with a sash in the stripes of a certain tiger.",
    "Night tunic",
    "Deep blue. The tiger stripes are still there.",
    [205, 0.9, 0.95],
  ],
  yanqing: [
    "Sleeveless teal",
    "Short sleeves, so that nobody can hold on to them and everybody sees the tattoos.",
    "Sleeveless rust",
    "Rust red, for a contest at sunset.",
    [-158, 1, 0.95],
  ],
  hung: [
    "Indigo jacket",
    "Plain work clothes, a black wrap and eight brass rings.",
    "Madder jacket",
    "The same in dark red, for feast days.",
    [146, 1, 0.92],
  ],
  fong: [
    "White and red",
    "Light cotton that doesn’t slow him down.",
    "White and blue",
    "Light cotton with blue seams.",
    [208, 0.95, 0.98],
  ],
  fang: [
    "White crane",
    "White silk with black edges, like the wings of a crane.",
    "Night crane",
    "Slate silk. Only the sleeves give her away in the dark.",
    [200, 0.9, 0.34],
  ],
  wanglang: [
    "Green mantis",
    "The colour of the grass he waits in.",
    "Autumn mantis",
    "The colour of the same grass in October.",
    [-62, 1, 1.02],
  ],
};

const robes = Object.fromEntries(
  (Object.keys(ROBES) as MasterId[]).flatMap((owner) => {
    const [own, about, second, aboutSecond, redye] = ROBES[owner];
    return [
      [owner, { owner, name: own, price: 0, about }],
      [`${owner}2`, { owner, name: second, price: SECOND_DYE, about: aboutSecond, redye }],
    ];
  }),
) as Record<MasterOutfitId, Outfit>;

/** Outfits only change how a fighter looks, never how he fights. */
export const OUTFITS: Record<OutfitId, Outfit> = {
  ...robes,
  bear: {
    owner: "kid",
    name: "Bear hoodie",
    price: 0,
    about: "The one he came in. Still the best for hugs.",
  },
  dojo: {
    owner: "kid",
    name: "Dojo day",
    price: 150,
    about: "White suit, black belt and a headband with long tails.",
    dye: {
      Hoodie: [1, "#f2ede2", "#1b2138", "#1b2138", "#1b2138"],
      Joggers: [1, "#efe9dc", "#1b2138"],
      Sneakers: [1, "#f5f0e4", "#1b2138"],
    },
  },
  bee: {
    owner: "kid",
    name: "Bumblebee",
    price: 220,
    about: "Stripes, wobbly feelers and wings that buzz when he jumps.",
    dye: {
      Hoodie: [2, "#ffbf2e", "#2a2130", "#2a2130", "#2a2130"],
      Joggers: [1, "#332839", "#ffbf2e"],
      Sneakers: [1, "#ffcf52", "#2a2130"],
      Skin: [3, "#fff", "#3a2f42"],
    },
  },
  dino: {
    owner: "kid",
    name: "Little dino",
    price: 300,
    about: "A toothy hood, soft spikes and a tail that swings when he turns.",
    dye: {
      Hoodie: [3, "#4fae4a", "#d9efa0", "#2f8238", "#2f8238"],
      Joggers: [1, "#46a044", "#2f8238"],
      Sneakers: [1, "#8fd45f", "#2f8238"],
      Skin: [3, "#fff", "#4fae4a"],
    },
  },
  hero: {
    owner: "kid",
    name: "Captain Cozy",
    price: 400,
    about: "A cape, an eye mask and a star. Bedtime can wait.",
    dye: {
      Hoodie: [4, "#5b3bb5", "#ffc23d", "#ffc23d", "#fff2cf"],
      Joggers: [2, "#46309a", "#ffc23d"],
      Sneakers: [1, "#ffc23d", "#4a2fa0"],
      Skin: [2, "#2c1b66", "#ffc23d"],
    },
  },
  moon: {
    owner: "kid",
    name: "Moon walker",
    price: 520,
    about: "Space suit, air pack and a helmet that never fogs up.",
    dye: {
      Hoodie: [5, "#eceff4", "#8d98ab", "#f28a2e", "#5b6579"],
      Joggers: [3, "#e6eaf0", "#f28a2e"],
      Sneakers: [1, "#eef1f5", "#f28a2e"],
      Skin: [3, "#fff", "#d5dbe6"],
    },
  },
  king: {
    owner: "kid",
    name: "Pillow king",
    price: 650,
    about: "Crown, fluffy trim and a royal cape. Naps are now the law.",
    dye: {
      Hoodie: [6, "#b51f3a", "#fff6e6", "#fff6e6", "#ffc23d"],
      Joggers: [1, "#fff0d2", "#ffc23d"],
      Sneakers: [1, "#ffc23d", "#b51f3a"],
    },
  },
  tee: {
    owner: "grownup",
    name: "White tee",
    price: 0,
    about: "Clean tee, good jeans, ready for anything.",
  },
  slugger: {
    owner: "grownup",
    name: "Slugger",
    price: 150,
    about: "Pinstripes, a cap and high socks. Goes well with the bat.",
    hatPress: 0.13,
    dye: {
      Shirt: [1, "#f4f1e8", "#1d2f6b"],
      Arms: [1, "#22336e", "#d63b2b"],
      Jeans: [1, "#f1eee4", "#1d2f6b", "#d63b2b"],
      Trainers: [1, "#22262f", "#d63b2b"],
    },
  },
  builder: {
    owner: "grownup",
    name: "Builder",
    price: 220,
    about: "Hard hat, bright vest and a full tool belt. Safety first.",
    hatPress: 0.15,
    dye: {
      Shirt: [2, "#ff6f1a", "#31353f", "#e9edf2", "#f7d21e"],
      Arms: [3, "#fff", "#e0a33a", "#8a5a1c"],
      Jeans: [3, "#2a2e37", "#b9782f", "#f5a83f"],
      Trainers: [1, "#b9782f", "#5b3517"],
    },
  },
  biker: {
    owner: "grownup",
    name: "Biker",
    price: 300,
    about: "Black leather, black denim, black boots. The bike is parked outside.",
    gloss: { Shirt: 0.5 },
    dye: {
      Shirt: [3, "#2c2f3a", "#d5dbe4", "#c2342c", "#e9e6df"],
      Arms: [2, "#2c2f3a", "#1b1d25", "#3a3f4c"],
      Jeans: [2, "#343844", "#1d1f27", "#565c6b"],
      Trainers: [1, "#1f222a", "#3a3f4c"],
    },
  },
  captain: {
    owner: "grownup",
    name: "Captain Overtime",
    price: 400,
    about: "Cape, gauntlets and a bolt on the chest.",
    dye: {
      Shirt: [4, "#1f6f8f", "#ffc23d", "#17465f"],
      Arms: [2, "#1f6f8f", "#ffc23d", "#ffe9a8"],
      Jeans: [2, "#17465f", "#ffc23d", "#fff0c4"],
      Trainers: [1, "#ffc23d", "#17465f"],
    },
  },
  astro: {
    owner: "grownup",
    name: "Astronaut",
    price: 520,
    about: "Full suit, air pack and a clear visor, so he can still see through his glasses.",
    dye: {
      Shirt: [5, "#eceff4", "#8d98ab", "#f28a2e", "#5b6579"],
      Arms: [5, "#eceff4", "#c9d1dd", "#f28a2e"],
      Jeans: [5, "#e6eaf0", "#f28a2e", "#8d98ab"],
      Trainers: [1, "#eef1f5", "#f28a2e"],
    },
  },
  champ: {
    owner: "grownup",
    name: "Ring champion",
    price: 650,
    about: "Satin robe, gold trim and the big shiny belt.",
    gloss: { Shirt: 0.42, Jeans: 0.45 },
    dye: {
      Shirt: [6, "#b3182e", "#ffc23d"],
      Arms: [4, "#b3182e", "#ffc23d"],
      Jeans: [4, "#191a22", "#ffc23d", "#ffc23d"],
      Trainers: [1, "#b3182e", "#ffc23d"],
    },
  },
};

export const OUTFIT_IDS = Object.keys(OUTFITS) as OutfitId[];

/** When two of them would look the same, the second one puts something else on. */
export function toldApart(first: OutfitId, second: OutfitId): readonly [OutfitId, OutfitId] {
  if (first !== second) return [first, second];
  const { owner } = OUTFITS[second];
  return [first, OUTFIT_IDS.find((id) => id !== second && OUTFITS[id].owner === owner)!];
}
