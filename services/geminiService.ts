
import { GoogleGenAI, Type } from "@google/genai";
import { FabricCategory, CollectionContext, CollectionConfig, PatternPlan, TrendInspiration, PatternFormat, OutputResolution, AiImageRequestPayload } from "../types";
import { textileStyles } from "../data/textileStyles";
import { devModeService, DevModeSkipError, DevModeCancelledError } from "./devModeService";
import { devLogger } from "./devLogger";

export { DevModeSkipError, DevModeCancelledError };

export function isCreditExhaustedError(err: any): boolean {
  if (!err) return false;
  const str = (typeof err === 'string' ? err : `${err.message || ''} ${err.status || ''} ${err.code || ''} ${JSON.stringify(err)}`).toLowerCase();
  return (
    str.includes('402') ||
    str.includes('prepayment credits are depleted') ||
    str.includes('prepayment credits') ||
    str.includes('resource_exhausted') ||
    str.includes('billing#prepay') ||
    str.includes('ai.studio/projects')
  );
}

export function notifyCreditExhaustion(err: any) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('aistudio:credit_exhausted', {
      detail: {
        message: 'Your Google AI Studio credits have been exhausted (402 RESOURCE_EXHAUSTED).',
        originalError: err
      }
    }));
  }
}

/**
 * Intelligent offline/fallback plan generator used when API limits or 402 errors occur.
 * Ensures the user always receives a complete, cohesive collection blueprint with rich motifs.
 */
export function generateFallbackPlannedPrompts(
  context: CollectionContext,
  config: CollectionConfig
): PatternPlan[] {
  const isIllustration = config.outputType === 'illustration';
  const blueprintType = config.blueprintType || (config.onlyElements ? 'elements' : 'balanced');
  const activeTheme = config.theme === 'custom' ? (config.customTheme || 'Artisan Concept') : (config.theme || context.theme || 'Quilt Collection');
  const styleName = config.selectedStyle 
    ? (textileStyles.find(s => s.id === config.selectedStyle)?.name || config.selectedStyle)
    : (context.style || 'Textile Art Nouveau');
  
  const paletteSummary = [
    ...context.palette.mainColors.map(c => c.name),
    context.palette.accentColor?.name
  ].filter(Boolean).join(', ');

  const balancedSequence = [
    FabricCategory.HERO,
    FabricCategory.SECONDARY,
    FabricCategory.GEOMETRIC,
    FabricCategory.NOVELTY,
    FabricCategory.SECONDARY,
    config.includeElements ? FabricCategory.ELEMENTS : FabricCategory.HERO,
    FabricCategory.HERO,
    FabricCategory.GEOMETRIC
  ];

  const packSize = config.packSize || 4;
  const plans: PatternPlan[] = [];

  for (let i = 0; i < packSize; i++) {
    let cat = FabricCategory.HERO;
    if (blueprintType === 'hero') cat = FabricCategory.HERO;
    else if (blueprintType === 'geometric') cat = FabricCategory.GEOMETRIC;
    else if (blueprintType === 'secondary') cat = FabricCategory.SECONDARY;
    else if (blueprintType === 'novelty') cat = FabricCategory.NOVELTY;
    else if (blueprintType === 'elements' || config.onlyElements) cat = FabricCategory.ELEMENTS;
    else {
      cat = balancedSequence[i % balancedSequence.length];
    }

    let motif = "";
    let desc = "";

    switch (cat) {
      case FabricCategory.HERO:
        motif = isIllustration
          ? `Central Focal Story Scene: dominant narrative focus of "${activeTheme}" in ${styleName} style`
          : `Hero Focal Print: majestic central motifs of "${activeTheme}"`;
        desc = isIllustration
          ? `Primary narrative composition of the collection. Large narrative center with organic vignette edges depicting "${activeTheme}". Rich textural details in ${styleName} aesthetic with balanced palette (${paletteSummary}).`
          : `Large-scale pattern repeat with bold focal motifs of "${activeTheme}". Dynamic foreground composition in ${styleName} aesthetic with harmonic tonal shifts (${paletteSummary}).`;
        break;

      case FabricCategory.SECONDARY:
        motif = isIllustration
          ? `Secondary Narrative Motif: coordinating botanical vignettes and accents for "${activeTheme}"`
          : `Coordinating Secondary Floral: balanced medium-scale repeat pattern`;
        desc = isIllustration
          ? `Balancing narrative cluster in medium scale. Intertwining botanical flourishes and thematic details of "${activeTheme}" in ${styleName} style supporting the hero motif.`
          : `Medium-scale coordinating print with fluid rhythmic repetition. Elegant blossoms and stylized flourishes of "${activeTheme}" in palette (${paletteSummary}).`;
        break;

      case FabricCategory.GEOMETRIC:
        motif = isIllustration
          ? `Ornamental Cartouche & Medallions: architectural frame motifs for "${activeTheme}"`
          : `Geometric Blender: rhythmic grid texture and harmonious micro-pattern`;
        desc = isIllustration
          ? `Symmetrical decorative vignette. Refined geometric borders, filigree arches, and ornamental medallions styled after ${styleName} with "${activeTheme}" motifs.`
          : `Rhythmic background blender pattern. Small-to-medium lattice repeat harmonizing with the color palette (${paletteSummary}) to contrast larger prints.`;
        break;

      case FabricCategory.NOVELTY:
        motif = isIllustration
          ? `Thematic Accent: playful mini vignettes and charm elements for "${activeTheme}"`
          : `Novelty Accent Print: characterful symbols and conversational miniatures`;
        desc = isIllustration
          ? `Playful accent composition with charming vignettes and miniature narrative symbols of "${activeTheme}" in the spirit of ${styleName} illustration.`
          : `Lively conversational pattern with scattered signature motifs of "${activeTheme}". Ideal for patchwork quilt blocks and decorative trims.`;
        break;

      case FabricCategory.ELEMENTS:
        motif = `Isolated Spot Motifs: signature graphic elements of "${activeTheme}" on clean background`;
        desc = `Set of crisp standalone decorative motifs for "${activeTheme}" on clean background with negative space for patchwork appliqué and quilting. Aesthetic: ${styleName}.`;
        break;
    }

    plans.push({
      id: `plan-${i}`,
      category: cat,
      suggestedMotif: motif,
      description: desc
    });
  }

  return plans;
}

export function generateFallbackTrendInspiration(
  theme: string,
  style: string
): TrendInspiration {
  const safeTheme = theme || "Artisan Textile Heritage";
  const safeStyle = style || "Contemporary Craft";
  return {
    overview: `The theme "${safeTheme}" interpreted in "${safeStyle}" style holds enduring appeal in modern quilting, textile art, and premium surface design, combining artisanal craftsmanship with expressive color harmonies.`,
    historicalContext: `Rooted in master textile printing and folk ornamental traditions, "${safeStyle}" brings tactile authenticity to "${safeTheme}", creating a distinctive heirloom signature.`,
    motifs: [
      `Focal narrative story scenes for "${safeTheme}"`,
      `Coordinating botanical entwinements and bouquets`,
      `Ornamental borders, lattices, and cartouches in ${safeStyle} style`,
      `Rhythmic micro-textures and geometric blender accents`
    ],
    links: [
      { title: "Textile Arts & Pattern History", uri: "https://en.wikipedia.org/wiki/Textile_arts" },
      { title: "Traditions of Quilting & Surface Design", uri: "https://en.wikipedia.org/wiki/Quilting" }
    ]
  };
}

export function generateFallbackContext(config: CollectionConfig): CollectionContext {
  const activeTheme = config.theme === 'custom' ? (config.customTheme || 'Artisan Concept') : (config.theme || 'Botanical Garden');
  const styleMeta = config.selectedStyle ? textileStyles.find(s => s.id === config.selectedStyle) : null;
  const activeStyle = styleMeta ? styleMeta.name : 'Contemporary Artisan Textile';

  return {
    theme: activeTheme,
    style: activeStyle,
    harmonyExplanation: "Harmonious palette of earthy botanical tones with vibrant golden ochre and terracotta accents.",
    palette: {
      mainColors: [
        { hex: "#2C402E", name: "Forest Pine", description: "Deep noble woodland green tone" },
        { hex: "#8A5A36", name: "Warm Terracotta", description: "Earthy baked clay warmth" },
        { hex: "#F3EAD8", name: "Creamy Linen", description: "Soft neutral unbleached fabric ground" }
      ],
      supportingColors: [
        { hex: "#5C765E", name: "Sage Green", description: "Calm coordinating botanical shade" },
        { hex: "#C79D6D", name: "Golden Ochre", description: "Luminous harvest wheat tone" },
        { hex: "#3B2E2A", name: "Dark Walnut", description: "Rich contrast outline tone for fine contours" }
      ],
      accentColor: {
        hex: "#D96B43",
        name: "Coral Sunset",
        description: "Expressive vibrant focal highlight"
      },
      softVersion: ["#4A5E4C", "#A27A59", "#FAF5EC", "#79927B", "#D8B48B", "#544541", "#E58E6E"],
      boldVersion: ["#1F3021", "#724727", "#EDE0C8", "#476149", "#B58957", "#2D211E", "#C4562D"]
    }
  };
}

const getApiKey = (): string => {
  try {
    const key = process.env.GEMINI_API_KEY || process.env.API_KEY;
    if (key && key !== "undefined") return key;
  } catch (e) {
    // Falls through to fallback
  }
  return "AIzaSy_ProxyKeyToBypassConstructorCheck";
};

const getAiClient = (): GoogleGenAI => {
  return new GoogleGenAI({
    apiKey: getApiKey(),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
};

/**
 * Helper to call generateContent with a strict timeout so requests cannot hang indefinitely,
 * logging real-time heartbeats to the console.
 */
async function callModelWithTimeout(
  ai: GoogleGenAI,
  model: string,
  contents: any,
  config: any,
  requestId: string,
  timeoutMs = 40000
): Promise<any> {
  let timerId: any;
  devLogger.startHeartbeat(requestId, model, timeoutMs);

  const timeoutPromise = new Promise<never>((_, reject) => {
    timerId = setTimeout(() => {
      devLogger.stopHeartbeat(requestId);
      reject(new Error(`Timeout (${timeoutMs / 1000}s): Gemini model "${model}" did not respond in time.`));
    }, timeoutMs);
  });

  try {
    const result = await Promise.race([
      ai.models.generateContent({
        model,
        contents,
        config
      }),
      timeoutPromise
    ]);
    clearTimeout(timerId);
    devLogger.stopHeartbeat(requestId);
    return result;
  } catch (err) {
    clearTimeout(timerId);
    devLogger.stopHeartbeat(requestId);
    throw err;
  }
}

/**
 * Executes image generation with Developer Mode interception, comprehensive console logging, and fallback models.
 */
async function executeImageGeneration(
  rawPayload: AiImageRequestPayload
): Promise<string> {
  const ai = getAiClient();
  const devSettings = devModeService.getSettings();
  
  // Clean, deduplicated initial model list
  const initialModels = Array.from(new Set([
    rawPayload.model,
    ...(rawPayload.modelsToAttempt || ['gemini-nano-banana-2.1', 'gemini-3-pro-image', 'gemini-3.1-flash-image', 'gemini-3.1-flash-lite-image'])
  ].filter(Boolean)));

  // Log request initiation to console with full details, palette swatches, and prompt
  devLogger.logStart({
    id: rawPayload.id,
    title: rawPayload.title,
    category: rawPayload.meta?.category,
    motif: rawPayload.meta?.specificMotif,
    model: rawPayload.model,
    modelsToAttempt: initialModels,
    resolution: rawPayload.imageConfig?.imageSize,
    aspectRatio: rawPayload.imageConfig?.aspectRatio,
    prompt: rawPayload.prompt,
    palette: rawPayload.meta?.palette,
    devModeEnabled: devSettings.isEnabled,
    interceptEnabled: devSettings.interceptRequests,
    skipIntercept: rawPayload.skipIntercept,
    startTime: Date.now()
  });

  // Intercept if Developer Mode is active (allows user to inspect & modify full prompt, model, resolution)
  const request = await devModeService.interceptRequest(rawPayload);
  
  const startTime = Date.now();
  const logId = devModeService.logRequestStart(request);

  // Models to attempt: prioritize model chosen by developer, with clean deduplicated fallbacks
  const modelsToAttempt = Array.from(new Set([
    request.model,
    ...(request.modelsToAttempt || []),
    'gemini-nano-banana-2.1',
    'gemini-3-pro-image',
    'gemini-3.1-flash-image',
    'gemini-3.1-flash-lite-image'
  ].filter(Boolean)));

  let lastError: any = null;
  let imageUrl = '';
  const attemptErrors: Array<{ model: string; error: any }> = [];

  for (let i = 0; i < modelsToAttempt.length; i++) {
    const currentModel = modelsToAttempt[i];
    const attemptStart = Date.now();
    const timeoutMs = currentModel === 'gemini-3.1-flash-lite-image' ? 30000 : 45000;

    try {
      devLogger.logModelAttempt(
        i,
        modelsToAttempt.length,
        currentModel,
        request.imageConfig?.imageSize || 'standard',
        request.imageConfig?.aspectRatio || '1:1',
        timeoutMs
      );

      const imageConfig: { aspectRatio: string; imageSize?: "1K" | "2K" | "4K" } = {
        aspectRatio: request.imageConfig?.aspectRatio || "1:1"
      };
      if (currentModel !== 'gemini-3.1-flash-lite-image') {
        imageConfig.imageSize = request.imageConfig?.imageSize === '4K' ? "4K" : (request.imageConfig?.imageSize === '2K' ? "2K" : "1K");
      }

      // Format contents parts: if text prompt was edited in request, update text part
      const parts = request.contents?.parts?.map(p => {
        if (p.text !== undefined) {
          return { text: request.prompt };
        }
        return p;
      }) || [{ text: request.prompt }];

      // Execute with real-time heartbeat and timeout to prevent hanging on overloaded API
      const response = await callModelWithTimeout(
        ai,
        currentModel,
        { parts: parts as any },
        { imageConfig },
        request.id,
        timeoutMs
      );

      const resParts = response.candidates?.[0]?.content?.parts || [];
      for (const part of resParts) {
        if (part.inlineData) {
          imageUrl = `data:image/png;base64,${part.inlineData.data}`;
          break;
        }
      }

      if (imageUrl) {
        const duration = Date.now() - attemptStart;
        devLogger.logAttemptSuccess(request.id, currentModel, duration, imageUrl.length);
        devModeService.logRequestSuccess(logId, imageUrl, Date.now() - startTime);
        break;
      } else {
        throw new Error(`Empty image data returned from model ${currentModel}`);
      }
    } catch (err: any) {
      lastError = err;
      const duration = Date.now() - attemptStart;
      attemptErrors.push({ model: currentModel, error: err });
      const nextModel = i < modelsToAttempt.length - 1 ? modelsToAttempt[i + 1] : undefined;
      devLogger.logAttemptFailure(request.id, currentModel, duration, err, i < modelsToAttempt.length - 1, nextModel);
    }
  }

  if (!imageUrl) {
    const totalDuration = Date.now() - startTime;
    devLogger.logAllFailed(request.id, totalDuration, attemptErrors);

    if (isCreditExhaustedError(lastError)) {
      notifyCreditExhaustion(lastError);
    }
    const errorMsg = `Failed to generate image across ${modelsToAttempt.length} model attempts. Last error: ${lastError?.message || lastError}`;
    devModeService.logRequestError(logId, errorMsg, totalDuration);
    throw new Error(errorMsg);
  }

  return imageUrl;
}


/**
 * Generates a set of planned pattern or illustration descriptions based on the collection context and desired pack size.
 */
export const generatePlannedPrompts = async (
  context: CollectionContext,
  config: CollectionConfig
): Promise<PatternPlan[]> => {
  try {
    return await withRetry(async () => {
    const ai = getAiClient();
    const isIllustration = config.outputType === 'illustration';
    const includeCharacters = config.includeCharacters !== false;
    
    const characterInstruction = isIllustration
      ? (includeCharacters
          ? `\nCHARACTER PREFERENCE: MUST INCLUDE CHARACTERS / ANIMALS! Feature expressive storybook characters, animals, birds, or fairytale figures interacting naturally with the scene and surrounding flora.`
          : `\nCHARACTER PREFERENCE: STRICTLY NO CHARACTERS / NO LIVING CREATURES! Do NOT include any people, animals, birds, insects, or fairytale beings. The compositions must feature purely flora, botanical bouquets, garden arrangements, architectural vignettes, still-life objects, or scenic decorative clusters WITHOUT any living creatures.`)
      : '';

    const blueprintType = config.blueprintType || (config.onlyElements ? 'elements' : 'balanced');
    
    let structureRule = "";
    if (isIllustration) {
      if (blueprintType === 'hero') {
        structureRule = `STRICT REQUIREMENT: ALL ${config.packSize} story motifs MUST be HERO Story Scenes (${FabricCategory.HERO}). Design grand, elaborate, focal narrative compositions with breathtaking centerpieces.`;
      } else if (blueprintType === 'geometric') {
        structureRule = `STRICT REQUIREMENT: ALL ${config.packSize} story motifs MUST be GEOMETRIC & ORNAMENTAL story motifs (${FabricCategory.GEOMETRIC}). Design ornate decorative vignettes featuring architectural portals, baroque filigree cartouches, geometric framing, mandalas, and symmetrical story medallions.`;
      } else if (blueprintType === 'secondary') {
        structureRule = `STRICT REQUIREMENT: ALL ${config.packSize} story motifs MUST be SECONDARY Story Motifs (${FabricCategory.SECONDARY}). Coordinating scenic moments, charming floral vignettes, and harmonious narrative clusters.`;
      } else if (blueprintType === 'novelty') {
        structureRule = `STRICT REQUIREMENT: ALL ${config.packSize} story motifs MUST be NOVELTY & ACCENT Story Clusters (${FabricCategory.NOVELTY}). Whimsical conversational moments, playful character vignettes, and thematic novelty clusters.`;
      } else if (blueprintType === 'elements') {
        structureRule = `STRICT REQUIREMENT: ALL ${config.packSize} story motifs MUST be ISOLATED SPOT ELEMENTS (${FabricCategory.ELEMENTS}). Individual standalone spot motifs with clean negative space around each element.`;
      } else {
        structureRule = `Structure for ${config.packSize} story motifs:
        * Item 1: HERO Story Scene (${FabricCategory.HERO} - Grandest focal narrative composition with key ${includeCharacters ? 'characters/creatures and lush flora' : 'botanical and architectural arrangements'}).
        * Item 2: SECONDARY Story Motif (${FabricCategory.SECONDARY} - Coordinating scenic moment with matching style and colorway).
        * Item 3: GEOMETRIC / ORNAMENTAL Story Vignette (${FabricCategory.GEOMETRIC} - Decorative filigree, archways, and medallions).
        * Item 4: NOVELTY & ACCENT Story Cluster (${FabricCategory.NOVELTY} - Whimsical coordinating thematic vignette).
        ${config.packSize > 4 ? `* Item 5: SECONDARY Story Motif (${FabricCategory.SECONDARY})` : ''}
        ${config.packSize > 5 ? `* Item 6: HERO Story Scene (${FabricCategory.HERO})` : ''}
        * Any remaining items: balanced variety of Hero, Secondary, Novelty, and Geometric motifs.`;
      }
    } else {
      if (blueprintType === 'hero') {
        structureRule = `CRITICAL REQUIREMENT: ALL ${config.packSize} prints in this collection MUST be large-scale focal HERO prints (${FabricCategory.HERO}). Do NOT generate blenders or small coordinates. Every single print should be an intricate, show-stopping hero centerpiece with rich thematic motifs, dynamic composition, deep narrative visual interest, and unique focal concepts.`;
      } else if (blueprintType === 'geometric') {
        structureRule = `CRITICAL REQUIREMENT: ALL ${config.packSize} prints in this collection MUST be GEOMETRIC patterns (${FabricCategory.GEOMETRIC}). Focus on diverse, sophisticated geometric structures matching the style and palette: interlocking trellis, Moroccan tiles, stripes, gingham, houndstooth, argyle, diamond grids, herringbone, hexagonal lattices, architectural geometric filigree, and textured geometric blenders.`;
      } else if (blueprintType === 'secondary') {
        structureRule = `CRITICAL REQUIREMENT: ALL ${config.packSize} prints in this collection MUST be SECONDARY floral & coordinate prints (${FabricCategory.SECONDARY}). Medium-scale, balanced repeating motifs, harmonious florals, foliage, and coordinated prints.`;
      } else if (blueprintType === 'novelty') {
        structureRule = `CRITICAL REQUIREMENT: ALL ${config.packSize} prints in this collection MUST be NOVELTY prints (${FabricCategory.NOVELTY}). Playful conversational prints, themed whimsical motifs, mini narrative icons, and charming conversationals.`;
      } else if (blueprintType === 'elements') {
        structureRule = `CRITICAL REQUIREMENT: ALL ${config.packSize} prints in this collection MUST be ISOLATED ELEMENTS prints (${FabricCategory.ELEMENTS}). Clipart-style sheets of distinct individual motifs arranged on a clean, solid background with generous negative space.`;
      } else {
        structureRule = `COLLECTION STRUCTURE RULES (SEAMLESS PATTERNS):
        - Distribute categories across the ${config.packSize} prints:
          * Item 1: HERO print (${FabricCategory.HERO} - Large scale, focal point)
          * Item 2: SECONDARY floral print (${FabricCategory.SECONDARY} - Medium scale coordinate)
          * Item 3: GEOMETRIC coordinate (${FabricCategory.GEOMETRIC} - Lattice, tiles, stripes, or blenders)
          * Item 4: NOVELTY conversational print (${FabricCategory.NOVELTY} - Themed whimsical motifs)
          ${config.packSize > 4 ? `* Item 5: SECONDARY floral or coordinate print (${FabricCategory.SECONDARY})` : ''}
          ${config.packSize > 5 ? (config.includeElements ? `* Item 6: ISOLATED ELEMENTS print (${FabricCategory.ELEMENTS})` : `* Item 6: HERO print (${FabricCategory.HERO})`) : ''}
          * Any remaining items: balanced mix of HERO, SECONDARY, and GEOMETRIC prints.
        - NO SOLID TEXTURES. ALL prints must be patterned.`;
      }
    }

    const isRepeatedSheet = !isIllustration && config.patternFormat === 'sheet';

    const systemInstruction = isIllustration ? `
      Act as a Senior Surface Pattern Designer & Textile Illustrator. 
      Your goal is to plan a cohesive collection of ${config.packSize} STANDALONE FOCAL STORY SCENE MOTIFS (focal narrative illustrations designed for pattern creation).
      Based on the provided Theme and Style, design coordinated narrative scene motifs that depict cohesive story moments (e.g. ${includeCharacters ? 'characters or woodland animals in lush botanical settings' : 'botanical vignettes, architectural gates, still-life and floral arrangements'}). Each piece is specifically designed to be the central hero illustration used directly to build patterns, placement prints, or quilt blocks.
      ${characterInstruction}
      
      CRITICAL DESIGN RULES (FOCAL STORY MOTIFS FOR PATTERNS):
      - Each piece is ONE UNIFIED STORY SCENE (not a bunch of detached, scattered stickers, and NOT a framed rectangular boxed painting with hard cropped edges).
      - It features organic, natural vignette contours with comfortable negative breathing room around the central story cluster on the collection ground color.
      - Designers can easily use this illustration as a standalone placement graphic, or repeat and arrange it into a seamless pattern layout.
      - ${structureRule}
    ` : isRepeatedSheet ? `
      Act as a Lead Textile Product Manager. 
      Your goal is to plan a cohesive fabric collection.
      Based on the provided Theme and Style, you must design a variety of printed fabric sheets with repeated patterns that work together in a quilt or garment.
      
      CRITICAL FORMAT (REPEATED PATTERN SHEET):
      - Every item in this collection is a REPEATED PATTERN SHEET (full textile yardage with repeated pattern) — an image displaying the pattern tile repeated multiple times across the canvas (3x3 to 5x5 repeating units), NOT a single isolated tile.
      - ${structureRule}
    ` : `
      Act as a Lead Textile Product Manager. 
      Your goal is to plan a cohesive fabric collection.
      Based on the provided Theme and Style, you must design a variety of patterns that work together in a quilt or garment.
      
      CRITICAL FORMAT (SINGLE PATTERN TILE):
      - Each item is a single seamless repeat tile unit.
      - ${structureRule}
    `;

    let themeGuidance = "";
    if (config.theme && config.theme !== 'none') {
      const activeTheme = config.theme === 'custom' ? (config.customTheme || 'custom theme') : config.theme;
      if (includeCharacters) {
        themeGuidance = `
        SELECTED THEME: ${activeTheme}
        You MUST base all pieces, story scenes, suggested motifs, and descriptions strictly on this chosen theme: "${activeTheme}"!
        For example:
        - If "christmas", design festive story scene motifs (e.g. vintage red truck carrying a snow-dusted Christmas tree, a cozy bunny delivering gifts by a glowing lantern, an intricate holiday pine wreath with birds and ribbons).
        - If "halloween", design spooky story scene motifs (e.g. whimsical witch cat brewing a bubbling potion with enchanted flora, a haunted Victorian gazebo with bats, a pumpkin cart decorated with fall blooms).
        - If "autumn", design golden harvest story scene motifs (e.g. a hedgehog wheeling a basket of apples surrounded by oak leaves, a woodland squirrel tea party on a mossy tree stump).
        - If "springtime", design blooming garden story scene motifs (e.g. a songbird family nesting in blooming magnolia branches, an ornate watering can overflowing with wildflowers and bumblebees).
        - If "oceanic", design deep underwater story scene motifs (e.g. an octopus holding an antique key surrounded by coral reefs, a sea turtle gliding among kelp and sea stars).
        - If "royal", design opulent baroque story scene motifs with golden filigree, crests, and lush velvet florals.
        - If "celestial", design dreamy astrological story scene motifs with sleeping crescent moons, star charts, and floating nebulae.
        `;
      } else {
        themeGuidance = `
        SELECTED THEME: ${activeTheme} (STRICTLY NO CHARACTERS / NO LIVING CREATURES)
        You MUST base all pieces, story scenes, suggested motifs, and descriptions strictly on this chosen theme: "${activeTheme}", but WITHOUT any characters, people, animals, birds, or creatures!
        For example:
        - If "christmas", design festive botanical and still-life scenes (e.g. lush snowy pine wreath with velvet ribbon and glowing lantern, decorated fireplace hearth with pine garlands, cozy vintage armchair with knitted blanket and steaming cup).
        - If "halloween", design atmospheric botanical and gothic object scenes (e.g. carved glowing pumpkins nestled in black velvet roses and potion bottles, Gothic wrought-iron archway with spiderweb lace and candelabra).
        - If "autumn", design golden harvest botanical scenes (e.g. rustic wooden basket overflowing with heirloom pumpkins, gourds, dried oak leaves, and wheat bundles).
        - If "springtime", design sun-drenched botanical scenes (e.g. ornate vintage watering can overflowing with blooming peonies, botanical greenhouse shelf with terracotta pots and seedlings).
        - If "oceanic", design maritime still life scenes (e.g. antique brass telescope, nautical chart, sea glass, and branching corals).
        - If "royal", design baroque architectural crests, gold leaf filigree, and opulent damask floral bouquets.
        - If "celestial", design astrological astrolabes, moon phases, armillary spheres, and celestial cartography.
        `;
      }
    }

      const categoryInstructions = blueprintType === 'hero'
        ? `Choose strictly "${FabricCategory.HERO}" for ALL items`
        : blueprintType === 'geometric'
        ? `Choose strictly "${FabricCategory.GEOMETRIC}" for ALL items`
        : blueprintType === 'secondary'
        ? `Choose strictly "${FabricCategory.SECONDARY}" for ALL items`
        : blueprintType === 'novelty'
        ? `Choose strictly "${FabricCategory.NOVELTY}" for ALL items`
        : blueprintType === 'elements' || config.onlyElements
        ? `Choose strictly "${FabricCategory.ELEMENTS}" for ALL items`
        : (isIllustration 
            ? `Assign diverse categories across the ${config.packSize} items:
               - Item 1: "${FabricCategory.HERO}" (Major focal story scene)
               - Item 2: "${FabricCategory.SECONDARY}" (Secondary scenic motif)
               - Item 3: "${FabricCategory.GEOMETRIC}" (Ornamental geometric vignette)
               - Item 4: "${FabricCategory.NOVELTY}" (Playful novelty cluster)
               - Any remaining items: cycle through Hero, Secondary, Novelty, Geometric.` 
            : `Assign diverse fabric collection categories across the ${config.packSize} items:
               - Item 1: "${FabricCategory.HERO}" (Large focal print)
               - Item 2: "${FabricCategory.SECONDARY}" (Medium floral or coordinate)
               - Item 3: "${FabricCategory.GEOMETRIC}" (Geometric blender or lattice)
               - Item 4: "${FabricCategory.NOVELTY}" (Themed conversational print)
               ${config.packSize > 4 ? `- Item 5: "${FabricCategory.SECONDARY}" (Floral coordinate)` : ''}
               ${config.packSize > 5 ? `- Item 6: "${config.includeElements ? FabricCategory.ELEMENTS : FabricCategory.HERO}"` : ''}
               - Any remaining items: balanced variety of Hero, Secondary, Geometric, Novelty.
               CRITICAL: Do NOT default all items to Geometric! Every collection requires distinct Hero, Secondary, Geometric, and Novelty pieces.`);

      const prompt = `
      Output Mode: ${isIllustration 
        ? 'Unified Focal Story Scene Motifs for Pattern Creation (single narrative cluster with organic vignette boundaries, NOT seamless tiles, NOT scattered sticker clipart, NOT hard-boxed paintings)' 
        : isRepeatedSheet
          ? 'Fabric Sheets with Repeated Patterns (each design is an all-over printed fabric yardage sheet displaying the pattern tile repeated multiple times across the surface, NOT a single tile)'
          : 'Single Seamless Repeating Fabric Pattern Tiles (each design is one repeat tile unit)'}
      Theme Context: ${context.theme}
      Style Context: ${context.style}
      Blueprint Type: ${blueprintType}
      ${themeGuidance}
      ${characterInstruction}
      Pack Size: ${config.packSize}
      
      GENERATE ${config.packSize} items. 
      For each, provide:
      1. category: ${categoryInstructions}
      2. suggestedMotif: A specific central motif / story scene subject for this piece.
      3. description: A visual brief describing the design (subject, composition, color interplay, motifs, and narrative mood${isRepeatedSheet ? ' as an all-over repeated print across a fabric sheet' : ''}).
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: [{ text: prompt }],
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            plans: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  category: { type: Type.STRING, enum: [FabricCategory.HERO, FabricCategory.SECONDARY, FabricCategory.ELEMENTS, FabricCategory.GEOMETRIC, FabricCategory.NOVELTY] },
                  suggestedMotif: { type: Type.STRING },
                  description: { type: Type.STRING }
                },
                required: ["category", "suggestedMotif", "description"]
              }
            }
          },
          required: ["plans"]
        }
      }
    });

    const text = response.text;
    if (!text) throw new Error("Empty response from AI for pattern planning");
    const result = parseCleanStructuredJson<any>(text);
    
    const balancedSequence = [
      FabricCategory.HERO,
      FabricCategory.SECONDARY,
      FabricCategory.GEOMETRIC,
      FabricCategory.NOVELTY,
      FabricCategory.SECONDARY,
      config.includeElements ? FabricCategory.ELEMENTS : FabricCategory.HERO,
      FabricCategory.HERO,
      FabricCategory.GEOMETRIC
    ];

    return result.plans.map((p: any, i: number) => {
      // Robust category normalization
      let finalCategory = normalizeFabricCategory(p.category);
      if (blueprintType === 'hero') finalCategory = FabricCategory.HERO;
      else if (blueprintType === 'geometric') finalCategory = FabricCategory.GEOMETRIC;
      else if (blueprintType === 'secondary') finalCategory = FabricCategory.SECONDARY;
      else if (blueprintType === 'novelty') finalCategory = FabricCategory.NOVELTY;
      else if (blueprintType === 'elements') finalCategory = FabricCategory.ELEMENTS;
      else if (blueprintType === 'balanced') {
        // Prevent Gemini from collapsing all items to Geometric in balanced mode
        if (p.category === FabricCategory.GEOMETRIC && i === 0) {
          finalCategory = FabricCategory.HERO;
        } else if (p.category === FabricCategory.GEOMETRIC && i === 1) {
          finalCategory = FabricCategory.SECONDARY;
        } else if (!p.category) {
          finalCategory = balancedSequence[i % balancedSequence.length];
        }
      }

      return {
        id: `plan-${i}`,
        category: finalCategory,
        suggestedMotif: p.suggestedMotif,
        description: p.description
      };
    }) as PatternPlan[];
  });
  } catch (err: any) {
    console.warn("generatePlannedPrompts failed, generating intelligent fallback plans:", err?.message || err);
    if (isCreditExhaustedError(err)) {
      notifyCreditExhaustion(err);
    }
    return generateFallbackPlannedPrompts(context, config);
  }
};

/**
 * Normalizes any category string into a valid FabricCategory enum
 */
export function normalizeFabricCategory(cat: any): FabricCategory {
  if (!cat) return FabricCategory.HERO;

  // 1. Direct enum match
  if (Object.values(FabricCategory).includes(cat as FabricCategory)) {
    return cat as FabricCategory;
  }

  const str = String(cat).toLowerCase().trim();
  
  // 2. Strict exact match / primary startsWith
  if (str === 'hero print' || str === 'hero' || str.startsWith('hero')) return FabricCategory.HERO;
  if (str === 'secondary floral' || str === 'secondary' || str.startsWith('second') || str.includes('floral')) return FabricCategory.SECONDARY;
  if (str === 'novelty' || str.startsWith('novel')) return FabricCategory.NOVELTY;
  if (str === 'isolated elements' || str === 'elements' || str.includes('elem') || str.includes('clip') || str.includes('isolat')) return FabricCategory.ELEMENTS;
  if (str === 'geometric' || str.includes('geom')) return FabricCategory.GEOMETRIC;

  // 3. Fallback checks
  if (str.includes('hero')) return FabricCategory.HERO;
  if (str.includes('novel')) return FabricCategory.NOVELTY;

  return FabricCategory.HERO;
}

/**
 * Safely parses JSON by removing markdown block wrappers and correcting stray citation marks 
 * injected by Search Grounding which normally break JSON validation (e.g. [1], [2], .[1], etc.)
 */
function parseCleanStructuredJson<T>(text: string): T {
  let cleaned = text.trim();
  
  // Strip markdown code block wrappers
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:json)?\n?/i, "").replace(/\n?```$/, "").trim();
  }
  
  try {
    return JSON.parse(cleaned) as T;
  } catch (err: any) {
    console.warn("QuiltFlow: Primary JSON parse failed, applying sanitization...", err);
    
    // Remove typical citation superscript symbols which make strings/JSON malformed
    cleaned = cleaned.replace(/[¹²³⁴⁵⁶⁷⁸⁹⁰]+/g, "");
    
    // Remove typical bracketed citation references, e.g. [1], [15, 23], [12]
    cleaned = cleaned.replace(/\[\d+(?:,\s*\d+)*\]/g, "");
    
    // Remove stray lone periods or colons with trailing dots that break arrays/objects
    cleaned = cleaned.replace(/:\s*\.(?=\s*[\["{]|\d)/g, ":");
    cleaned = cleaned.replace(/,\s*\.(?=\s*[\]}])/g, "");
    
    try {
      return JSON.parse(cleaned) as T;
    } catch (innerErr: any) {
      console.error("QuiltFlow: JSON sanitization failed. Raw text was:\n", text);
      throw new Error(`Failed to parse response: ${innerErr.message || innerErr}`);
    }
  }
}

/**
 * Utility for exponential backoff retries on rate-limited requests.
 */
async function withRetry<T>(fn: () => Promise<T>, maxRetries = 3, initialDelay = 3000): Promise<T> {
  let lastError: any;
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error: any) {
      lastError = error;
      const errorStr = JSON.stringify(error);
      const isRateLimit = errorStr.includes('429') || error?.status === 429 || error?.code === 429 || error?.message?.includes('quota');
      
      if (isRateLimit && i < maxRetries - 1) {
        const delay = initialDelay * Math.pow(2, i);
        console.warn(`QuiltFlow: Rate limit hit. Retrying in ${delay}ms... (Attempt ${i + 1}/${maxRetries})`);
        await new Promise(resolve => setTimeout(resolve, delay));
        continue;
      }
      throw error;
    }
  }
  throw lastError;
}

/**
 * Analyzes a reference image to extract style and palette using the 
 * Professional Colorist workflow.
 */
export const analyzeReferenceImage = async (
  base64Image: string,
  selectedStyleId?: string,
  theme?: string,
  customTheme?: string
): Promise<CollectionContext> => {
  return withRetry(async () => {
    const ai = getAiClient();
    
    const systemInstruction = `
      Act as a professional colorist and textile designer.
      Analyze the provided fabric/mood board image to create a harmonious color palette.
 
      WORKFLOW:
      1. Identify the 3 main dominant colors.
      2. Identify 3 secondary/supporting shades.
      3. Identify 1 optional accent color.
      4. Consider saturation, temperature, and overall style.
      5. Use color harmony principles (Analogous, Complementary, Triadic, or Split-Complementary).
      6. Balance warm and cool tones.
    `;

    let themeConstraint = "";
    if (theme && theme !== 'none') {
      const selectedTheme = theme === 'custom' ? (customTheme || 'custom concept') : theme;
      themeConstraint = `
        THEME CONSTRAINT:
        The core theme of this fabric collection must be: "${selectedTheme}".
        Ensure all analyzed color names, descriptions, and the generated collection theme / style descriptions are cohesively harmonized or interpreted to match "${selectedTheme}".
        For example:
        - If "christmas", find holiday associations with the image's colors (e.g., holly red, velvet pine, winter snow) and steer the mood towards cosy winter festival.
        - If "halloween", use spooky descriptions (e.g., midnight shadow, pumpkin glaze, goblin green, phantom mist) and emphasize spooky gothic moods.
        - If "autumn", focus on harvest names (e.g., russet leaf, squash gold, timber brown, cider spice).
        - If "springtime", focus on gentle blossom/garden descriptors.
        - If "oceanic", focus on marine or beach descriptors (e.g., deep abyss, shell pink, aquamarine, seafoam).
        - If "royal", focus on regal majesty (e.g., royal crown sapphire, imperial gold, emerald velvet).
        - If "celestial", focus on cosmic starry skies (e.g., nebula purple, dark stellar space, moonshine gold).
        
        Ensure that the generated "theme" field nicely incorporates a poetic title relating directly to "${selectedTheme}".
      `;
    }

    let styleAnalysisPrompt = "Analyze this image and provide the collection context in JSON format.";
    if (selectedStyleId) {
      const styleMeta = textileStyles.find(s => s.id === selectedStyleId);
      if (styleMeta) {
        styleAnalysisPrompt = `
          Analyze this reference image for colors, but STYLISTICALLY blend or re-interpret it to fit the classical style: "${styleMeta.name}".
          
          Style details to fuse:
          - Era/History: ${styleMeta.era}
          - Origin: ${styleMeta.origin}
          - Core Description: ${styleMeta.description}
          - Typical Motifs: ${styleMeta.motifs.join(', ')}
          - Guide the resulting Theme and Style description to align with "${styleMeta.name}".
          - Extract 3 main colors, 3 supporting colors, and 1 accent color from the uploaded image, but describe the harmony and style using "${styleMeta.name}" rules.
        `;
      }
    }

    if (themeConstraint) {
      styleAnalysisPrompt += `\n\n${themeConstraint}`;
    }

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: [
        {
          parts: [
            { inlineData: { data: base64Image.split(',')[1], mimeType: 'image/jpeg' } },
            { text: styleAnalysisPrompt }
          ]
        }
      ],
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            style: { type: Type.STRING },
            theme: { type: Type.STRING },
            harmonyExplanation: { type: Type.STRING },
            palette: {
              type: Type.OBJECT,
              properties: {
                mainColors: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: { hex: { type: Type.STRING }, name: { type: Type.STRING }, description: { type: Type.STRING } },
                    required: ["hex", "name", "description"]
                  }
                },
                supportingColors: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: { hex: { type: Type.STRING }, name: { type: Type.STRING }, description: { type: Type.STRING } },
                    required: ["hex", "name", "description"]
                  }
                },
                accentColor: {
                  type: Type.OBJECT,
                  properties: { hex: { type: Type.STRING }, name: { type: Type.STRING }, description: { type: Type.STRING } },
                  required: ["hex", "name", "description"]
                },
                softVersion: { type: Type.ARRAY, items: { type: Type.STRING } },
                boldVersion: { type: Type.ARRAY, items: { type: Type.STRING } }
              },
              required: ["mainColors", "supportingColors", "accentColor", "softVersion", "boldVersion"]
            }
          },
          required: ["style", "theme", "harmonyExplanation", "palette"]
        }
      }
    });

    const text = response.text;
    if (!text) throw new Error("Empty response from AI");
    return parseCleanStructuredJson<CollectionContext>(text);
  });
};

/**
 * Generates a collection context (palette, style, theme) based on text configuration.
 */
export const createContextFromText = async (config: CollectionConfig): Promise<CollectionContext> => {
  try {
    return await withRetry(async () => {
    const ai = getAiClient();
    
    const systemInstruction = "Act as a professional textile designer. Create a cohesive collection context based on the provided parameters.";
    
    let styleConstraint = "";
    if (config.selectedStyle) {
      const styleMeta = textileStyles.find(s => s.id === config.selectedStyle);
      if (styleMeta) {
        styleConstraint = `
          STYLE CONSTRAINT:
          You MUST base this fabric collection on the historical/design style: "${styleMeta.name}".
          - Era/History: ${styleMeta.era}
          - Origin: ${styleMeta.origin}
          - Aesthetic Description: ${styleMeta.description}
          - Core Motifs: ${styleMeta.motifs.join(', ')}
          - Key Visual Attributes: ${styleMeta.keyAttributes}
          - Intended Vibe: ${styleMeta.vibe}

          In your response, ensure the "style" field explicitly reflects the "${styleMeta.name}" style.
        `;
      }
    }

    let themeConstraint = "";
    if (config.theme && config.theme !== 'none') {
      const selectedTheme = config.theme === 'custom' ? (config.customTheme || 'custom concept') : config.theme;
      themeConstraint = `
        THEME CONSTRAINT:
        The core theme of this fabric collection must be: "${selectedTheme}".
        Ensure all color palettes, motifs, and patterns generated are cohesively matched to this theme.
        For example:
        - If "christmas", use classic or rustic festive colors (reds, greens, golds) and motifs like holly, evergreens, ornaments, snowflakes, or stockings.
        - If "halloween", use spooky themes (purples, oranges, black) and motifs like cobwebs, jack-o'-lanterns, black cats, eerie branches, witches' hats, or candelabras.
        - If "autumn", use harvest/autumnal colors (russet, ochre, forest green) and motifs like turning leaves, pumpkins, acorns, squirrels, or harvest crops.
        - If "springtime", use pastel blossoms, daffodils, tulip gardens, butterflies, and gentle skies.
        - If "oceanic", use deep ocean blues, teals, seafoam, and corals, seashells, waves, fishes, and anchors.
        - If "royal", use royal regency jewel tones, fleur-de-lis, crowns, and ornate elegant monograms.
        - If "celestial", use cosmic indigo/gold, stars, constellations, crescent moons, and orbital paths.
        
        Ensure that the generated "theme" field nicely incorporates a poetic title relating to "${selectedTheme}".
      `;
    }

    const prompt = `
      Instructions: ${config.customInstructions || 'Create a beautiful, cohesive fabric collection with professional textile aesthetics.'}

      ${styleConstraint}
      ${themeConstraint}

      TASKS:
      1. Define a poetic and accurate "style" for this fabric line (incorporating the selected style parameters).
      2. Curate a professional 7-color palette (3 main, 3 supporting, 1 accent).
      3. Generate a "Soft/Muted" and "Bold/Vivid" variation of the palette.
      4. Explain the color harmony used (e.g. split-complementary, nature-inspired).
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: [{ text: prompt }],
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            style: { type: Type.STRING },
            theme: { type: Type.STRING },
            harmonyExplanation: { type: Type.STRING },
            palette: {
              type: Type.OBJECT,
              properties: {
                mainColors: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: { hex: { type: Type.STRING }, name: { type: Type.STRING }, description: { type: Type.STRING } },
                    required: ["hex", "name", "description"]
                  }
                },
                supportingColors: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: { hex: { type: Type.STRING }, name: { type: Type.STRING }, description: { type: Type.STRING } },
                    required: ["hex", "name", "description"]
                  }
                },
                accentColor: {
                  type: Type.OBJECT,
                  properties: { hex: { type: Type.STRING }, name: { type: Type.STRING }, description: { type: Type.STRING } },
                  required: ["hex", "name", "description"]
                },
                softVersion: { type: Type.ARRAY, items: { type: Type.STRING } },
                boldVersion: { type: Type.ARRAY, items: { type: Type.STRING } }
              },
              required: ["mainColors", "supportingColors", "accentColor", "softVersion", "boldVersion"]
            }
          },
          required: ["style", "theme", "harmonyExplanation", "palette"]
        }
      }
    });

    const text = response.text;
    if (!text) throw new Error("Empty response from AI");
    return parseCleanStructuredJson<CollectionContext>(text);
  });
  } catch (err: any) {
    console.warn("createContextFromText failed, using fallback context:", err?.message || err);
    if (isCreditExhaustedError(err)) {
      notifyCreditExhaustion(err);
    }
    return generateFallbackContext(config);
  }
};

/**
 * Compiles the exact full text prompt that will be sent to the Gemini AI model
 * for a specific motif or pattern, including all styling, layout, theme, and palette rules.
 */
export function buildCompiledPatternPrompt(
  context: CollectionContext,
  category: FabricCategory,
  specificMotif: string = "",
  paletteOverride?: string[],
  customInstructions?: string,
  outputType: 'pattern' | 'illustration' = 'pattern',
  includeCharacters: boolean = true,
  patternFormat: 'tile' | 'sheet' = 'tile'
): string {
  const isIllustration = outputType === 'illustration';
  const isRepeatedSheet = !isIllustration && patternFormat === 'sheet';
  
  const categoryPrompts: Record<FabricCategory, string> = isIllustration ? (
    includeCharacters ? {
      [FabricCategory.HERO]: "A breathtaking focal story scene illustration for pattern creation. A unified, charming narrative cluster featuring main story characters/animals and intricate botanical surroundings. Organic natural vignette edges with clean breathing space around the motif.",
      [FabricCategory.SECONDARY]: "A coordinating narrative story vignette for pattern layout. Beautiful storytelling composition, harmonious botanical and character elements with soft organic contours.",
      [FabricCategory.ELEMENTS]: "A charming focal story cluster with unified composition and organic negative space.",
      [FabricCategory.GEOMETRIC]: "An ornate decorative story motif with balanced geometric filigree and thematic storytelling elements.",
      [FabricCategory.NOVELTY]: `A delightful narrative story scene motif featuring ${specificMotif || 'playful characters and themed storytelling'}. Perfect single focal illustration for pattern creation.`
    } : {
      [FabricCategory.HERO]: "A breathtaking focal botanical and architectural story motif for pattern creation. A unified, opulent cluster featuring rich botanical flora, decorative elements, and architectural flourishes. STRICTLY NO CHARACTERS, NO PEOPLE, NO ANIMALS, NO LIVING CREATURES. Organic natural vignette edges with clean breathing space around the motif.",
      [FabricCategory.SECONDARY]: "A coordinating botanical and still-life story vignette for pattern layout. Beautiful floral arrangements and decorative objects with soft organic contours. STRICTLY NO CHARACTERS OR ANIMALS.",
      [FabricCategory.ELEMENTS]: "A charming focal botanical cluster with unified composition and organic negative space. STRICTLY NO CHARACTERS.",
      [FabricCategory.GEOMETRIC]: "An ornate decorative story motif with balanced geometric filigree, architectural crests, and floral elements. STRICTLY NO CHARACTERS.",
      [FabricCategory.NOVELTY]: `A delightful thematic story scene motif featuring ${specificMotif || 'themed decorative objects, architectural vignettes, and botanicals'}. STRICTLY NO CHARACTERS, ANIMALS, OR CREATURES.`
    }
  ) : isRepeatedSheet ? {
    [FabricCategory.HERO]: "A magnificent full fabric sheet displaying a continuous repeated pattern with recurring large-scale hero floral and focal prints. The image displays the pattern tile repeated multiple times across the entire fabric sheet in an all-over repeating layout.",
    [FabricCategory.SECONDARY]: "A beautiful full fabric sheet covered in a continuous repeated pattern with balanced medium-scale floral and coordinate prints. The pattern tile is repeated multiple times across rows and columns over the full fabric sheet.",
    [FabricCategory.ELEMENTS]: "A printed fabric yardage sheet showcasing a continuous repeat pattern of isolated motifs and elements arranged in a neat repeating grid across the entire fabric sheet.",
    [FabricCategory.GEOMETRIC]: "A crisp full fabric sheet displaying a repeated geometric pattern across the entire surface. The geometric tile unit is multiplied and repeated seamlessly in a regular grid across the whole fabric sheet.",
    [FabricCategory.NOVELTY]: `A charming novelty printed fabric sheet covered in repeated conversational motifs featuring ${specificMotif || 'playful motifs like bees or birds'}. The pattern tile is repeated multiple times across the entire sheet.`
  } : {
    [FabricCategory.HERO]: "A stunning, large-scale seamless focal print tile with intricate detail, high contrast, and clear focal points. Single repeat unit.",
    [FabricCategory.SECONDARY]: "A beautiful medium-scale floral and geometric seamless pattern tile. Balanced composition and clear motifs. Single repeat unit.",
    [FabricCategory.ELEMENTS]: "A collection of beautiful, high-detail isolated motifs and elements arranged on a clean, solid, high-contrast background. Like a sticker sheet or clipart collection. Elements are distinct and not touching.",
    [FabricCategory.GEOMETRIC]: "A precise seamless geometric pattern tile with sharp lines, vector-like quality, perfect symmetry, and uniform spacing. Modern and clean. Single repeat unit.",
    [FabricCategory.NOVELTY]: `A charming seamless novelty conversational print tile featuring ${specificMotif || 'small motifs like bees or birds'}. Clear silhouettes and playful composition. Single repeat unit.`
  };

  const paletteHexes = paletteOverride 
    ? paletteOverride.join(', ')
    : [
        ...(context.palette?.mainColors?.map(c => c.hex) || []),
        ...(context.palette?.supportingColors?.map(c => c.hex) || []),
        context.palette?.accentColor?.hex
      ].filter(Boolean).join(', ');

  const styleModifier = paletteOverride ? "Strictly use the specific hex codes provided for ALL colors." : "";
  const customContext = customInstructions ? `Designer Vision: ${customInstructions}. ` : "";
  
  const characterSpec = isIllustration
    ? (includeCharacters 
        ? "- CHARACTERS: INCLUDE EXPRESSIVE CHARACTERS / ANIMALS. Beautifully rendered figures or creatures interacting naturally with the scene."
        : "- CHARACTERS: STRICTLY NO CHARACTERS, NO HUMANS, NO ANIMALS, NO BIRDS, NO LIVING BEINGS. Focus exclusively on botany, flora, architecture, still-life, and objects.")
    : "";

  const styleDescription = `Style Aesthetics: ${context.style || 'Textile Art'}. Theme: ${context.theme || 'Floral'}. Palette Hex Codes: ${paletteHexes || 'Coordinated harmony'}. ${styleModifier} ${customContext}`;
  
  const isElements = !isIllustration && category === FabricCategory.ELEMENTS;
  
  const layoutSpec = isIllustration
    ? `- COMPOSITION: UNIFIED FOCAL STORY SCENE MOTIF (focal narrative illustration for pattern design). A single, cohesive narrative scene cluster (${includeCharacters ? 'characters and flora interacting in a story moment' : 'botanical and architectural story composition without creatures'}).
       - BOUNDARIES: Organic vignette contours with clean, solid background space around the motif (NO hard rectangular box frame, NO cropped landscape horizon, NO scattered random clipart stickers).
       - PURPOSE: Tailored specifically as a hero story illustration ready to be incorporated into surface pattern layouts, quilt centers, and textile repeats.`
    : isRepeatedSheet
      ? `- FORMAT: FULL FABRIC SHEET WITH REPEATED PATTERN (FABRIC YARDAGE WITH REPEATED PRINT).
         - MANDATORY INSTRUCTION: DO NOT GENERATE A SINGLE TILE UNIT. You MUST generate an image of a complete fabric sheet / textile yardage that contains the repeated pattern tile across the entire canvas.
         - REPEAT MULTIPLICATION: The canvas MUST display multiple repeating units (at least 3x3 to 5x5 recurring tile repetitions) in a seamless grid or half-drop repeat across the entire canvas.
         - VISUAL APPEARANCE: Flat-lay top-down view of printed fabric showing the continuous repeated pattern. The exact same motif units recur rhythmically and identically across rows and columns, showing finished printed fabric yardage with repeated pattern tiles.`
      : (isElements 
          ? "- LAYOUT: MOTIFS ARE ISOLATED. Plenty of clean space between individual elements. No overlapping. Clean solid background." 
          : "- FORMAT: SINGLE SEAMLESS PATTERN TILE (SINGLE SEAMLESS REPEAT TILE).\n- TILES: Perfectly seamless tileable texture repeat unit. Whatever exits one side must enter the opposite side at the exact same coordinate.");

  const edgeSpec = isIllustration
    ? "- EDGES: Organic free-flowing borders with natural breathing room around the central motif cluster."
    : isRepeatedSheet
      ? "- EDGES: Continuous repeated pattern flowing 100% edge-to-edge across the entire sheet with no outer borders or frames."
      : (isElements ? "Elements should be contained within the frame." : "Elements go 100% edge-to-edge.");

  return `
    ${categoryPrompts[category] || categoryPrompts[FabricCategory.HERO]} ${styleDescription}. 
    
    TECHNICAL SPECIFICATIONS:
    - QUALITY: High-definition, hyper-crisp details, masterclass professional artwork.
    ${layoutSpec}
    ${characterSpec}
    - TEXTURE: Clean, vibrant colors. No digital noise, no film grain, no blur, no compression artifacts.
    ${edgeSpec}
    - STYLE: Avoid muddy colors or messy brushstrokes. Ensure motifs and scenic elements are distinct and well-defined.
    
    FINAL GOAL: A masterpiece of textile design suitable for professional use (${
      isIllustration 
        ? 'focal story motif for pattern building, quilt centers & placement prints' 
        : isRepeatedSheet 
          ? 'printed fabric sheet containing repeated pattern tiles across the entire canvas (NOT a single tile)' 
          : 'single seamless pattern repeat tile'
    }).
  `.trim();
}

/**
 * Generates a single seamless fabric pattern, repeated pattern sheet, or standalone illustration based on context.
 */
export const generatePattern = async (
  context: CollectionContext,
  category: FabricCategory,
  specificMotif: string = "",
  resolution: OutputResolution = '2K',
  paletteOverride?: string[],
  customInstructions?: string,
  outputType: 'pattern' | 'illustration' = 'pattern',
  includeCharacters: boolean = true,
  patternFormat: 'tile' | 'sheet' = 'tile',
  isDirectPrompt: boolean = false,
  targetModel?: string,
  skipIntercept: boolean = false
): Promise<string> => {
  return withRetry(async () => {
    // If customInstructions is already a fully formed master prompt (e.g. from developer mode, motif editor or direct edit)
    const isDirectFullPrompt = isDirectPrompt || Boolean(
      customInstructions && (
        customInstructions.includes('TECHNICAL SPECIFICATIONS') || 
        customInstructions.includes('FINAL GOAL:') || 
        customInstructions.includes('Style Aesthetics:') || 
        (customInstructions.length > 180 && (
          customInstructions.includes('A breathtaking') || 
          customInstructions.includes('A magnificent') || 
          customInstructions.includes('A stunning') || 
          customInstructions.includes('A beautiful') ||
          customInstructions.includes('seamless') ||
          customInstructions.includes('repeat')
        ))
      )
    );

    const finalPrompt = isDirectFullPrompt
      ? customInstructions.trim()
      : buildCompiledPatternPrompt(
          context,
          category,
          specificMotif,
          paletteOverride,
          customInstructions,
          outputType,
          includeCharacters,
          patternFormat
        );

    const chosenModel = targetModel || 'gemini-nano-banana-2.1';
    const modelsToAttempt = targetModel 
      ? [targetModel, 'gemini-nano-banana-2.1', 'gemini-3-pro-image', 'gemini-3.1-flash-image', 'gemini-3.1-flash-lite-image'].filter((v, i, a) => a.indexOf(v) === i)
      : [
          'gemini-nano-banana-2.1',
          'gemini-3-pro-image',
          'gemini-3.1-flash-image',
          'gemini-3.1-flash-lite-image'
        ];

    const requestPayload: AiImageRequestPayload = {
      id: `req-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
      type: 'pattern',
      title: `${category} - ${specificMotif || (outputType === 'illustration' ? 'Story Illustration' : patternFormat === 'sheet' ? 'Repeated Sheet' : 'Pattern Tile')}`,
      model: chosenModel,
      modelsToAttempt,
      prompt: finalPrompt,
      skipIntercept,
      imageConfig: {
        aspectRatio: "1:1",
        imageSize: resolution
      },
      contents: {
        parts: [{ text: finalPrompt }]
      },
      meta: {
        category,
        theme: context.theme,
        style: context.style,
        palette: paletteOverride || [
          ...context.palette.mainColors.map(c => c.hex),
          ...context.palette.supportingColors.map(c => c.hex),
          context.palette.accentColor?.hex
        ].filter(Boolean) as string[],
        outputType,
        patternFormat,
        specificMotif
      },
      timestamp: Date.now()
    };

    return await executeImageGeneration(requestPayload);
  });
};

/**
 * Generates a seamless line art black-and-white vector-ready illustration of a pattern or standalone art.
 */
export const generateLineArtPattern = async (
  context: CollectionContext,
  patternPrompt: string,
  category: FabricCategory,
  resolution: OutputResolution = '2K',
  customInstructions?: string,
  outputType: 'pattern' | 'illustration' = 'pattern',
  includeCharacters: boolean = true,
  patternFormat: 'tile' | 'sheet' = 'tile'
): Promise<string> => {
  return withRetry(async () => {
    const ai = getAiClient();
    const isIllustration = outputType === 'illustration';
    const isRepeatedSheet = !isIllustration && patternFormat === 'sheet';
    
    const isElements = !isIllustration && category === FabricCategory.ELEMENTS;
    const styleModifier = customInstructions ? `Designer Vision: ${customInstructions}. ` : "";

    const characterSpec = isIllustration
      ? (includeCharacters 
          ? "- CHARACTERS: INCLUDE EXPRESSIVE CHARACTERS / ANIMALS. Clean black outline contours of characters or creatures interacting naturally in the scene."
          : "- CHARACTERS: STRICTLY NO CHARACTERS, NO HUMANS, NO ANIMALS, NO BIRDS, NO LIVING CREATURES. Focus exclusively on botany, floral bouquets, architectural elements, and objects in clean monochrome lines.")
      : "";

    const layoutSpec = isIllustration
      ? `- COMPOSITION: UNIFIED FOCAL STORY SCENE OUTLINE (focal narrative coloring line art for pattern creation). A single, cohesive narrative line art composition with organic vignette contours and clear negative space around it.
         - PROHIBITION: NO hard rectangular border frames, NO scattered random clipart stickers. It is a single unified storytelling motif.
         - FRAMING: Clean focal vignette composition ready for vector image tracing and pattern assembly.`
      : isRepeatedSheet
        ? `- FORMAT: REPEATED PATTERN SHEET (CONTOUR OUTLINES). A complete textile sheet displaying multiple repeating tile units of clean black outlines across rows and columns on a pure white background (NOT a single isolated tile).`
        : (isElements 
            ? "- LAYOUT: MOTIFS ARE ISOLATED. Plentiful clean white space between individual outlines. No overlaps. Uniform solid white background." 
            : "- TILES: Perfectly seamless tileable outline texture. Whatever exits one side must enter the opposite side at the exact same coordinate.");

    const edgeSpec = isIllustration
      ? "- EDGES: Organic free-flowing contours with breathable margins around the central story motif."
      : isRepeatedSheet
        ? "- EDGES: Continuous repeating outline pattern going 100% edge-to-edge across the entire sheet."
        : "- EDGES: No borders, no vignettes, no padding. Elements go 100% edge-to-edge.";

    const finalPrompt = `
      A clean line art vector-ready illustration of ${
        isIllustration 
          ? 'a unified focal story scene motif for pattern building' 
          : isRepeatedSheet
            ? 'a printed fabric sheet with a repeated pattern across the entire canvas (multiple tile repeats in rows and columns, NOT a single tile)'
            : 'a seamless pattern tile'
      }. Minimalist black outline on a pure white background, fine line weight. Perfect symmetry, no artifacts, high contrast. Clean black and white coloring page style, optimized for vector tracing in Adobe Illustrator.
      
      THEME & SUBJECT MATTER:
      - Category: ${category}
      - Details: ${patternPrompt}
      - Style Inspiration: ${context.style}
      - Theme: ${context.theme}
      - ${styleModifier}

      TECHNICAL LINE ART SPECIFICATIONS:
      - COLORS: strictly 100% monochrome. Solid black lines on a solid pure white background (HEX #FFFFFF). No colors, no grayscale, no shading, no gradient fills, no shadows, no airbrushing or textures.
      - QUALITY: High contrast, pristine, razor-sharp black contours. Optimized specifically for vector Image Trace in Adobe Illustrator.
      ${layoutSpec}
      ${characterSpec}
      ${edgeSpec}
      
      FINAL GOAL: A clean, masterclass black and white outline coloring page style ${
        isIllustration 
          ? 'focal story motif' 
          : isRepeatedSheet 
            ? 'sheet with repeated pattern' 
            : 'tile'
      } suitable for vector tracing.
    `.trim();

    const requestPayload: AiImageRequestPayload = {
      id: `req-lineart-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
      type: 'lineart',
      title: `Line Art: ${category} - ${patternPrompt.slice(0, 30)}...`,
      model: 'gemini-nano-banana-2.1',
      modelsToAttempt: [
        'gemini-nano-banana-2.1',
        'gemini-3-pro-image',
        'gemini-3.1-flash-image',
        'gemini-3.1-flash-lite-image'
      ],
      prompt: finalPrompt,
      imageConfig: {
        aspectRatio: "1:1",
        imageSize: resolution
      },
      contents: {
        parts: [{ text: finalPrompt }]
      },
      meta: {
        category,
        theme: context.theme,
        style: context.style,
        outputType,
        patternFormat
      },
      timestamp: Date.now()
    };

    return await executeImageGeneration(requestPayload);
  });
};

/**
 * Uses gemini-3.7-flash with Google Search Grounding to research historical trends
 * and textile history matching the collection theme and style.
 */
export const searchTrendInspiration = async (
  theme: string,
  style: string
): Promise<TrendInspiration> => {
  try {
    return await withRetry(async () => {
    const ai = getAiClient();
    
    const systemInstruction = `
      Act as an expert textile historian and trend analyst.
      Research the historical and current design trends related to the requested theme and style.
      You MUST provide a structured JSON response.
      CRITICAL WARNING: The response MUST be valid JSON conforming exactly to the responseSchema. Do NOT include footnote index markers, citation digits (like [1] or ¹), or search tags inside the keys, values, or lists of the JSON structure itself. Keep the text pure and clean so that it can be successfully parsed.
    `;

    const searchQuery = `Provide historical context, design motif trends, and heritage notes for a textile line featuring ${theme} and ${style} style. No footnotes inside JSON fields.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: [{ text: searchQuery }],
      config: {
        systemInstruction,
        tools: [{ googleSearch: {} }],
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            overview: { 
              type: Type.STRING, 
              description: "A comprehensive overview of this textile trend, current demand, and its place in quilting culture." 
            },
            historicalContext: { 
              type: Type.STRING, 
              description: "The historical context, heritage roots, or origins of these design motifs in fashion or home decor." 
            },
            motifs: { 
              type: Type.ARRAY, 
              items: { type: Type.STRING },
              description: "A list of 3-5 iconic motifs or design elements that define this aesthetic."
            }
          },
          required: ["overview", "historicalContext", "motifs"]
        }
      }
    });

    const text = response.text;
    if (!text) throw new Error("Empty response from trend analyzer");
    
    const jsonResult = parseCleanStructuredJson<any>(text);

    // Extract grounding link citations to populate our TrendInspiration links field
    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const links = chunks
      .map((c: any) => {
        if (c.web) {
          return {
            title: c.web.title || "Design Trend Source",
            uri: c.web.uri || "",
          };
        }
        return null;
      })
      .filter((l: any) => l && l.uri) as { title: string; uri: string }[];

    return {
      overview: jsonResult.overview,
      historicalContext: jsonResult.historicalContext,
      motifs: jsonResult.motifs,
      links: links.slice(0, 5) // Limit to 5 sources
    };
  });
  } catch (err: any) {
    console.warn("searchTrendInspiration failed, using fallback trend inspiration:", err?.message || err);
    if (isCreditExhaustedError(err)) {
      notifyCreditExhaustion(err);
    }
    return generateFallbackTrendInspiration(theme, style);
  }
};

/**
 * Repairs / Inpaints an erased or masked area of a pattern/tile using Gemini generative image editing.
 * Takes the composite erased image (or original image + mask data URL) and generates seamless infill.
 */
export const repairPatternWithInfill = async (
  baseImageBase64: string,
  maskBase64: string,
  promptInstructions: string,
  context: CollectionContext,
  category: FabricCategory,
  resolution: OutputResolution = '2K',
  isOffsetMode: boolean = true
): Promise<string> => {
  return withRetry(async () => {
    const ai = getAiClient();
    
    const paletteHexes = [
      ...context.palette.mainColors.map(c => c.hex),
      ...context.palette.supportingColors.map(c => c.hex),
      context.palette.accentColor?.hex
    ].filter(Boolean).join(', ');

    const seamFocus = isOffsetMode
      ? "CRITICAL TEXTILE REQUIREMENT: This image is an offset repeat tile where the outer perimeter seams have been wrapped to the center horizontal and vertical axes (+ cross). Your task is to seamlessly inpaint and blend the erased/masked area so there is ZERO visible seam or distortion across the center crosshair. All botanical, geometric, or decorative motifs crossing the seam must connect smoothly, fluidly, and naturally with surrounding motifs."
      : "Inpaint the marked/erased area with high artistic fidelity, seamlessly continuing the adjacent motifs, background texture, and color harmony.";

    const inpaintingPrompt = `
      Perform professional textile pattern inpainting and seamless generative fill on the provided image.
      
      TASK OBJECTIVE:
      - Fill and repair the erased/masked region of this fabric tile image.
      - ${seamFocus}
      - ${promptInstructions || 'Seamlessly blend the motifs, background, and lines across the erased area so all elements flow naturally with the existing design.'}
      
      DESIGN & STYLE CONSTRAINTS:
      - Style: ${context.style}
      - Theme: ${context.theme}
      - Strict Color Palette Hex Codes: ${paletteHexes}
      - Category: ${category}
      - Seamless continuity: Motifs that were cut or erased must be naturally completed or replaced with harmonious organic elements (leaves, blossoms, geometric scrolls, coordinates).
      - Maintain identical line weight, texture, lighting, background tone, and visual resolution across the entire square tile.
      - DO NOT alter untouched regions outside the mask.
      
      OUTPUT: High-resolution, hyper-clean, seamless fabric pattern tile.
    `.trim();

    const cleanBaseData = baseImageBase64.includes('base64,') ? baseImageBase64.split('base64,')[1] : baseImageBase64;
    const cleanMaskData = maskBase64.includes('base64,') ? maskBase64.split('base64,')[1] : maskBase64;

    const parts: any[] = [
      {
        inlineData: {
          data: cleanBaseData,
          mimeType: 'image/png'
        }
      }
    ];

    if (cleanMaskData && cleanMaskData !== cleanBaseData) {
      parts.push({
        inlineData: {
          data: cleanMaskData,
          mimeType: 'image/png'
        }
      });
    }

    parts.push({ text: inpaintingPrompt });

    const requestPayload: AiImageRequestPayload = {
      id: `req-infill-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
      type: 'infill',
      title: `Seamless Seam Repair: ${category}`,
      model: 'gemini-nano-banana-2.1',
      modelsToAttempt: [
        'gemini-nano-banana-2.1',
        'gemini-3-pro-image',
        'gemini-3.1-flash-image',
        'gemini-3.1-flash-lite-image'
      ],
      prompt: inpaintingPrompt,
      skipIntercept: true, // Direct execution for interactive seam repair in modal
      imageConfig: {
        aspectRatio: "1:1",
        imageSize: resolution === '4K' ? '2K' : resolution
      },
      contents: {
        parts
      },
      meta: {
        category,
        theme: context.theme,
        style: context.style,
        isOffsetMode
      },
      timestamp: Date.now()
    };

    return await executeImageGeneration(requestPayload);
  });
};

