import { ACT1_ART, ACT2_ART, ACT3_ART, PROLOGUE_ART } from '../assets/storyArt';
import type { OriginId } from './armory';

export interface CutsceneSlide {
  speaker: string;
  speakerTitle: string;
  speakerColor: string;
  text: string;
  art: string;
  panMode: 'zoomIn' | 'panRight' | 'panLeft' | 'zoomOut';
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
      },
      {
        speaker: 'ECHO OF SERAPHINA',
        speakerTitle: 'Memory Bound to Your Scarf',
        speakerColor: '#38e8ff',
        text: 'Kaelen... wake up. The viaducts have torn free into the cosmos. Three Great Wardens still guard the broken gears across the Sanctum, the Forge, and the Citadel. Without their shards, the Clock will shatter forever.',
        art: PROLOGUE_ART,
        panMode: 'panRight',
      },
      {
        speaker: 'KAELEN',
        speakerTitle: 'The Last Chronoblade',
        speakerColor: '#e2e8f0',
        text: 'My blade still remembers the lightning of the Seventh Hour. Before I cross the first threshold, I bind my soul to an Oath—let the Rift remember what I swear today.',
        art: PROLOGUE_ART,
        panMode: 'zoomOut',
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
    slides: [
      {
        speaker: 'VERDANT COLOSSUS',
        speakerTitle: 'Warden of the Sunken Vault',
        speakerColor: '#2dd4bf',
        text: 'WHO TREADS UPON THE DROWNED PAVING? MY RINGS WERE FORGED TO SEAL THE FIRST GEAR FROM THIEVES AND ARCHONS ALIKE. PROVE YOUR STEEL—OR SINK BENEATH THE TIDE.',
        art: ACT1_ART,
        panMode: 'zoomIn',
      },
      {
        speaker: 'KAELEN',
        speakerTitle: 'The Last Chronoblade',
        speakerColor: '#38e8ff',
        text: 'Its stone hide shrugs off careless strikes. I must read its rune rings, deflect its volleys, and shatter its Poise before the Vault collapses.',
        art: ACT1_ART,
        panMode: 'panLeft',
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
    slides: [
      {
        speaker: 'PYROCLAST',
        speakerTitle: 'Lord of the Seven Melted Crowns',
        speakerColor: '#fb923c',
        text: 'A Horologist-Knight... still clinging to dead clockwork? I melted six crowns in these rivers to forge a throne that does not age! Come—let us see if your scarf burns brighter than my ash!',
        art: ACT2_ART,
        panMode: 'zoomIn',
      },
      {
        speaker: 'ECHO OF SERAPHINA',
        speakerTitle: 'Memory Bound to Your Scarf',
        speakerColor: '#38e8ff',
        text: 'Careful, Kaelen! The foundry channels burn hot—use Gravity and Frost to turn his own magma against him, and break his molten guard!',
        art: ACT2_ART,
        panMode: 'panRight',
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
    slides: [
      {
        speaker: 'AETERNUS',
        speakerTitle: 'Archon of Fractured Time',
        speakerColor: '#f5b942',
        text: 'You crossed the drowning ruins and the ash-foundry, Kaelen—just to stand before me again. Do you still not see why I broke the Seventh Hour? Every tick steals everyone we love. Here, in my frozen second, nothing ever dies.',
        art: ACT3_ART,
        panMode: 'zoomIn',
      },
      {
        speaker: 'KAELEN',
        speakerTitle: 'The Last Chronoblade',
        speakerColor: '#38e8ff',
        text: 'A frozen tomb is not mercy, Aeternus. It is fear dressed in gold. Draw your twin blades—tomorrow belongs to the living!',
        art: ACT3_ART,
        panMode: 'zoomOut',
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
      },
      {
        speaker: 'ECHO OF SERAPHINA',
        speakerTitle: 'Memory Bound to Your Scarf',
        speakerColor: '#38e8ff',
        text: 'You did it, Kaelen. The sky-bridges are steadying—yet deeper Astral Rifts stir beyond Floor III, carrying Mythic Arms and forgotten timelines. Will you ascend into the Endless Rift?',
        art: PROLOGUE_ART,
        panMode: 'panRight',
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
    act: 'ACT I',
    title: 'The Sunken Emerald Sanctum',
    art: ACT1_ART,
    body: 'Once the outer observatory of the Covenant, the Sanctum drowned beneath celestial rain when gravity fractured. The Verdant Colossus—an ancient living monolith bound by cyan rune-rings—awakened to prevent any soul from claiming the First Escapement Gear.',
    unlockHint: 'Explore Floor I: Sunken Emerald Sanctum.',
  },
  {
    id: 'ch_act2',
    act: 'ACT II',
    title: 'The Obsidian Ember Forge',
    art: ACT2_ART,
    body: 'Beneath the fractured bridges lies the Foundry where the Covenant’s blades and clockwork springs were cast. Pyroclast seized the molten core, smelting six kings’ crowns into volcanic war-plate that burns eternal in the chasm.',
    unlockHint: 'Reach Floor II: Obsidian Ember Forge.',
  },
  {
    id: 'ch_act3',
    act: 'ACT III',
    title: 'The Astral Chrono-Citadel',
    art: ACT3_ART,
    body: 'Suspended inside a violet-teal nebula stands the Crown of Gears. Here Aeternus levitates between twin celestial blades, looping the final heartbeat of the Old World until a Chronoblade strong enough to break his Poise restores the flow of time.',
    unlockHint: 'Reach Floor III: Astral Chrono-Citadel.',
  },
];
