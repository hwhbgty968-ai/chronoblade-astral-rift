import { ACT1_ART, ACT2_ART, ACT3_ART, PROLOGUE_ART } from '../assets/storyArt';
import type { OriginId } from './armory';

export interface BossPowerDef {
  id: string;
  name: string;
  tag: 'SKILL' | 'POWER' | 'ABILITY' | 'ULTIMATE';
  color: string;
  desc: string;
  isUltimate?: boolean;
}

export type BossKindKey = 'boss_verdant' | 'boss_pyroclast' | 'boss_aeternus';

export const BOSS_POWER_CATALOG: Record<BossKindKey, BossPowerDef[]> = {
  boss_verdant: [
    {
      id: 'verdant_ring_barrage',
      name: 'RUNIC RING BARRAGE',
      tag: 'SKILL',
      color: '#38e8ff',
      desc: 'Detaches its 6 glowing cyan rune rings to launch twin-spiral arcane volleys across the sunken paving.',
    },
    {
      id: 'verdant_tidal_slam',
      name: 'SANCTUM TIDAL SLAM',
      tag: 'POWER',
      color: '#2dd4bf',
      desc: 'Hoists both mossy stone fists overhead and smashes the flagstones into an expanding cyan shockwave.',
    },
    {
      id: 'verdant_rune_geysers',
      name: 'DROWNED RUNE GEYSERS',
      tag: 'ABILITY',
      color: '#5eead4',
      desc: 'Carves glowing floor sigils beneath Kaelen that erupt into towering water-rune columns.',
    },
    {
      id: 'verdant_seal_prison',
      name: 'SIX-RING SEAL PRISON',
      tag: 'ULTIMATE',
      color: '#fde047',
      desc: 'Phase II+ Ultimate: Locks an orbiting 6-ring sanctuary cage and fires converging tide waves—break Poise to shatter!',
      isUltimate: true,
    },
  ],
  boss_pyroclast: [
    {
      id: 'pyro_meteor_rain',
      name: 'SEVEN-CROWN METEOR RAIN',
      tag: 'SKILL',
      color: '#fb923c',
      desc: 'Raises its molten greatsword to rain volcanic meteors across the Obsidian Forge deck.',
    },
    {
      id: 'pyro_crucible_cross',
      name: 'MOLTEN CRUCIBLE CROSS',
      tag: 'POWER',
      color: '#f97316',
      desc: 'Slams magma fault-lines across the arena in intersecting fiery cross patterns.',
    },
    {
      id: 'pyro_cinder_nova',
      name: 'CINDER VORTEX NOVA',
      tag: 'ABILITY',
      color: '#fde047',
      desc: 'Flares its furnace core to spiral blazing solar waves that ignite everything in range.',
    },
    {
      id: 'pyro_caldera_cataclysm',
      name: 'CALDERA CATACLYSM',
      tag: 'ULTIMATE',
      color: '#f43f5e',
      desc: 'Phase II+ Ultimate: Sweeps a colossal volcanic crossfire ring while summoning Ember Sparks!',
      isUltimate: true,
    },
  ],
  boss_aeternus: [
    {
      id: 'aeternus_blink_sever',
      name: 'SEVENTH HOUR BLINK-SEVER',
      tag: 'SKILL',
      color: '#f5b942',
      desc: 'Blinks behind Kaelen in golden lightning and unleashes a delayed Judgement Sever shockwave.',
    },
    {
      id: 'aeternus_clockhand_sweep',
      name: 'ASTROLABE CLOCKHAND SWEEP',
      tag: 'POWER',
      color: '#38e8ff',
      desc: 'Spins its giant golden astrolabe to fire sweeping clock-hand waves in alternating gold & cyan arcs.',
    },
    {
      id: 'aeternus_chrono_rings',
      name: 'CHRONO-FRACTURE RINGS',
      tag: 'ABILITY',
      color: '#c084fc',
      desc: 'Etches golden-cyan rift zones around Kaelen’s path that detonate in staggered temporal beats.',
    },
    {
      id: 'aeternus_world_stop',
      name: 'FROZEN SECOND · WORLD STOP',
      tag: 'ULTIMATE',
      color: '#fde047',
      desc: 'Phase II+ Ultimate: Chimes the Colossal Astral Clock to ignite 6 synchronized Seventh Hour Rift Sigils!',
      isUltimate: true,
    },
  ],
};

export interface CutsceneSlide {
  speaker: string;
  speakerTitle: string;
  speakerColor: string;
  text: string;
  art: string;
  panMode: 'zoomIn' | 'panRight' | 'panLeft' | 'zoomOut';
  ambientFx?: 'stardust' | 'rain_runes' | 'embers' | 'clockwork';
}

export interface CutsceneChoice {
  id: string;
  label: string;
  sublabel: string;
  color: string;
  originId?: OriginId;
  effect: 'origin' | 'ward_shield' | 'boss_fury' | 'furnace_mana' | 'poise_break' | 'continue';
}

export interface CutsceneScript {
  id: 'prologue' | 'act1_boss' | 'act2_boss' | 'act3_boss' | 'act3_victory';
  chapterTag: string;
  title: string;
  bossKind?: BossKindKey;
  slides: CutsceneSlide[];
  choices?: CutsceneChoice[];
}

export interface ChronicleEntry {
  id: string;
  act: string;
  title: string;
  art: string;
  body: string;
  unlockHint: string;
  bossKind?: BossKindKey;
  actIndex?: 0 | 1 | 2;
}

export const CUTSCENES: Record<CutsceneScript['id'], CutsceneScript> = {
  prologue: {
    id: 'prologue',
    chapterTag: 'PROLOGUE · THE SUNDERING OF THE SEVENTH HOUR',
    title: 'THE LAST CHRONOBLADE',
    slides: [
      {
        speaker: 'NARRATOR',
        speakerTitle: 'Annals of the Astral Covenant',
        speakerColor: '#f5b942',
        text: 'For a thousand years, the Great Astral Clock held the skies of Veyra in balance—turning seasons, tides, and memory alike. Then, at the stroke of the Seventh Hour, Archon Aeternus drove his twin blades into its heart.',
        art: PROLOGUE_ART,
        panMode: 'zoomIn',
        ambientFx: 'clockwork',
      },
      {
        speaker: 'ECHO OF SERAPHINA',
        speakerTitle: 'Memory Bound to Your Scarf',
        speakerColor: '#38e8ff',
        text: 'Kaelen... wake up. The sky-bridges have torn free into the cosmos. Three Great Wardens—the Verdant Colossus, Pyroclast, and Aeternus—guard the shattered escapement gears. Without their shards, the Clock will shatter forever.',
        art: ACT1_ART,
        panMode: 'panRight',
        ambientFx: 'rain_runes',
      },
      {
        speaker: 'KAELEN',
        speakerTitle: 'The Last Chronoblade',
        speakerColor: '#e2e8f0',
        text: 'My blade still remembers the lightning of the Seventh Hour. Before I cross the shattered viaduct toward the Astral Clockwork Portal, I bind my soul to an Oath—let the Rift remember what I swear today.',
        art: PROLOGUE_ART,
        panMode: 'zoomOut',
        ambientFx: 'stardust',
      },
    ],
    choices: [
      {
        id: 'choice_vengeance',
        label: 'Swear the Oath of the Shattered Blade',
        sublabel: '+14% Blade DMG · +10% Crit Chance · +20 Gold',
        color: '#fb7185',
        originId: 'oath_vengeance',
        effect: 'origin',
      },
      {
        id: 'choice_ward',
        label: 'Swear the Oath of the Last Warden',
        sublabel: '+25 Max HP · +1 Crimson Flask · +25% Parry Poise Break',
        color: '#34d399',
        originId: 'oath_ward',
        effect: 'origin',
      },
      {
        id: 'choice_horology',
        label: 'Swear the Oath of Forbidden Time',
        sublabel: '+20 Max Mana · +16% Cooldown Speed · +1 Skill Point',
        color: '#38e8ff',
        originId: 'oath_horology',
        effect: 'origin',
      },
    ],
  },

  act1_boss: {
    id: 'act1_boss',
    chapterTag: 'ACT I · THE SUNKEN EMERALD SANCTUM',
    title: 'AWAKENING OF THE VERDANT COLOSSUS',
    bossKind: 'boss_verdant',
    slides: [
      {
        speaker: 'VERDANT COLOSSUS',
        speakerTitle: 'Warden of the Sunken Vault',
        speakerColor: '#2dd4bf',
        text: 'WHO TREADS UPON THE DROWNED PAVING? MY SIX RUNIC RINGS WERE FORGED TO SEAL THE FIRST GEAR FROM THIEVES AND ARCHONS ALIKE. PROVE YOUR STEEL—OR SINK BENEATH THE TIDE.',
        art: ACT1_ART,
        panMode: 'zoomIn',
        ambientFx: 'rain_runes',
      },
      {
        speaker: 'KAELEN',
        speakerTitle: 'The Last Chronoblade',
        speakerColor: '#38e8ff',
        text: 'Its stone hide shrugs off careless strikes, and glowing runes burn across the wet flagstones. I must parry its Runic Ring Barrage, leap over Sanctum Tidal Slams, and shatter its Six-Ring Seal Prison!',
        art: ACT1_ART,
        panMode: 'panLeft',
        ambientFx: 'rain_runes',
      },
    ],
    choices: [
      {
        id: 'act1_salute',
        label: '"Stand with honor, Old Warden. I will free you."',
        sublabel: 'Begin duel with +35 Runic Shield',
        color: '#2dd4bf',
        effect: 'ward_shield',
      },
      {
        id: 'act1_defy',
        label: '"Step aside, relic—my blade breaks stone and time alike."',
        sublabel: 'Begin duel with +25 Mana & Empowered Crit Riposte',
        color: '#f5b942',
        effect: 'boss_fury',
      },
    ],
  },

  act2_boss: {
    id: 'act2_boss',
    chapterTag: 'ACT II · THE OBSIDIAN EMBER FORGE',
    title: 'THE SOVEREIGN OF MOLTEN ASH',
    bossKind: 'boss_pyroclast',
    slides: [
      {
        speaker: 'PYROCLAST',
        speakerTitle: 'Lord of the Seven Melted Crowns',
        speakerColor: '#fb923c',
        text: 'A Horologist-Knight... still clinging to dead clockwork? I melted six crowns in these rivers to forge a throne that does not age! Come—let us see if your scarf burns brighter than my ash!',
        art: ACT2_ART,
        panMode: 'zoomIn',
        ambientFx: 'embers',
      },
      {
        speaker: 'ECHO OF SERAPHINA',
        speakerTitle: 'Memory Bound to Your Scarf',
        speakerColor: '#38e8ff',
        text: 'Careful, Kaelen! Watch for his Seven-Crown Meteor Rain and Molten Crucible Cross—use Gravity and Frost to shatter his volcanic Poise!',
        art: ACT2_ART,
        panMode: 'panRight',
        ambientFx: 'embers',
      },
    ],
    choices: [
      {
        id: 'act2_draw',
        label: 'Channel the Furnace Heat into Your Blade',
        sublabel: 'Restore 100% Mana & gain +25 Fire-Tempered Shield',
        color: '#fb923c',
        effect: 'furnace_mana',
      },
      {
        id: 'act2_shatter',
        label: 'Focus on the Cracks in His Molten Crown',
        sublabel: 'Deal 35% instant Boss Poise damage when battle begins',
        color: '#fde047',
        effect: 'poise_break',
      },
    ],
  },

  act3_boss: {
    id: 'act3_boss',
    chapterTag: 'ACT III · THE ASTRAL CHRONO-CITADEL',
    title: 'AETERNUS, ARCHON OF FRACTURED TIME',
    bossKind: 'boss_aeternus',
    slides: [
      {
        speaker: 'AETERNUS',
        speakerTitle: 'Archon of Fractured Time',
        speakerColor: '#f5b942',
        text: 'You crossed the drowning ruins and the ash-foundry, Kaelen—just to stand before me again. Do you still not see why I broke the Seventh Hour? Every tick steals everyone we love. Here, in my frozen second, nothing ever dies.',
        art: ACT3_ART,
        panMode: 'zoomIn',
        ambientFx: 'clockwork',
      },
      {
        speaker: 'KAELEN',
        speakerTitle: 'The Last Chronoblade',
        speakerColor: '#38e8ff',
        text: 'A frozen tomb is not mercy, Aeternus. It is fear dressed in gold. Unleash your Astrolabe Clockhand Sweep and World Stop—tomorrow belongs to the living!',
        art: PROLOGUE_ART,
        panMode: 'zoomOut',
        ambientFx: 'clockwork',
      },
    ],
    choices: [
      {
        id: 'act3_aegis',
        label: 'Raise the Covenant Stance — Endure & Counter',
        sublabel: '+45 Astral Shield & +1 Crimson Flask Charge',
        color: '#38e8ff',
        effect: 'ward_shield',
      },
      {
        id: 'act3_overdrive',
        label: 'Unleash Full Chronoblade Resonance',
        sublabel: 'Full Mana, Guaranteed Crit Riposte & -35% Boss Poise',
        color: '#f5b942',
        effect: 'poise_break',
      },
    ],
  },

  act3_victory: {
    id: 'act3_victory',
    chapterTag: 'EPILOGUE · THE EIGHTH HOUR DAWNS',
    title: 'THE GREAT CLOCK TURNS AGAIN',
    slides: [
      {
        speaker: 'AETERNUS',
        speakerTitle: 'The Fallen Archon',
        speakerColor: '#f5b942',
        text: 'So... the hands move once more. Even through the pain of parting, your blade carried warmth I had forgotten. Take the Citadel’s Crown, Kaelen... and watch the endless rifts beyond.',
        art: ACT3_ART,
        panMode: 'zoomOut',
        ambientFx: 'clockwork',
      },
      {
        speaker: 'ECHO OF SERAPHINA',
        speakerTitle: 'Memory Bound to Your Scarf',
        speakerColor: '#38e8ff',
        text: 'You did it, Kaelen. The sky-bridges are steadying—yet deeper Astral Rifts stir beyond Floor III, carrying Mythic Arms and forgotten timelines. Will you ascend into the Endless Rift?',
        art: PROLOGUE_ART,
        panMode: 'panRight',
        ambientFx: 'stardust',
      },
    ],
    choices: [
      {
        id: 'epilogue_continue',
        label: 'Ascend into the Endless Astral Rift (Floor IV+)',
        sublabel: 'Keep all Custom Armor, Relics & Evolutions — Mythic Gear Awaits',
        color: '#fde047',
        effect: 'continue',
      },
    ],
  },
};

export const CHRONICLE_CHAPTERS: ChronicleEntry[] = [
  {
    id: 'ch_prologue',
    act: 'PROLOGUE',
    title: 'The Sundering of the Seventh Hour',
    art: PROLOGUE_ART,
    body: 'Veyra’s sky-citadels once revolved smoothly around the Great Astral Clock. When Archon Aeternus tried to freeze the moment of his grief, the Seventh Hour cracked—hurling temple viaducts into an endless starry abyss and splintering time into hostile rifts.',
    unlockHint: 'Unlocked from the beginning.',
  },
  {
    id: 'ch_act1',
    act: 'ACT I · BOSS',
    title: 'The Sunken Emerald Sanctum',
    art: ACT1_ART,
    body: 'Once the outer observatory of the Covenant, the Sanctum drowned beneath celestial rain when gravity fractured. The Verdant Colossus—an ancient living monolith bound by 6 glowing cyan rune-rings—awakened to prevent any soul from claiming the First Escapement Gear.',
    unlockHint: 'Floor I Boss: Verdant Colossus.',
    bossKind: 'boss_verdant',
    actIndex: 0,
  },
  {
    id: 'ch_act2',
    act: 'ACT II · BOSS',
    title: 'The Obsidian Ember Forge',
    art: ACT2_ART,
    body: 'Beneath the fractured bridges lies the Foundry where the Covenant’s blades and clockwork springs were cast. Pyroclast seized the molten core, smelting six kings’ crowns into volcanic war-plate that burns eternal in the chasm.',
    unlockHint: 'Floor II Boss: Pyroclast.',
    bossKind: 'boss_pyroclast',
    actIndex: 1,
  },
  {
    id: 'ch_act3',
    act: 'ACT III · BOSS',
    title: 'The Astral Chrono-Citadel',
    art: ACT3_ART,
    body: 'Suspended inside a violet-teal nebula stands the Crown of Gears. Here Aeternus levitates between twin celestial blades, looping the final heartbeat of the Old World until a Chronoblade strong enough to break his Poise restores the flow of time.',
    unlockHint: 'Floor III Boss: Aeternus.',
    bossKind: 'boss_aeternus',
    actIndex: 2,
  },
];
