export interface TextileStyle {
  id: string;
  name: string;
  era: string;
  origin: string;
  description: string;
  motifs: string[];
  keyAttributes: string;
  vibe: string;
  accentBg: string; // Tailwind class
  accentText: string; // Tailwind class
}

export const textileStyles: TextileStyle[] = [
  {
    id: 'chintz',
    name: 'Chintz',
    era: '17th - 18th Century',
    origin: 'India / Britain',
    description: 'Traditionally glazed calico fabrics adorned with grand, detailed floral trees, exotic birds, and winding branches on light-colored background fields.',
    motifs: ['Exotic birds', 'Peonies', 'Tree of life branches', 'Winding vines', 'Pomegranates'],
    keyAttributes: 'Glazed finish feel, hand-painted details, spacious pale background, colorful bird-and-flower pairings.',
    vibe: 'Sophisticated elegance, heirloom luxury, English country cottage house look.',
    accentBg: 'bg-rose-50 border-rose-200',
    accentText: 'text-rose-700'
  },
  {
    id: 'toile_de_jouy',
    name: 'Toile de Jouy',
    era: 'Late 18th Century',
    origin: 'Jouy-en-Josas, France',
    description: 'High-contrast, incredibly fine monochrome copperplate engravings showing romanticized pastoral scenes, classical myths, and historical ruins on cream-white linen.',
    motifs: ['Picnics by the river', 'Classical columns', 'Shepherds and sheep', 'Swings', 'Cherubs'],
    keyAttributes: 'Single-color print (usually ink blue, ruby red, or charcoal), fine cross-hatching shade lines, airy layout.',
    vibe: 'Romantic nostalgia, sophisticated vintage, French provincial cottage charm.',
    accentBg: 'bg-indigo-50 border-indigo-200',
    accentText: 'text-indigo-700'
  },
  {
    id: 'william_morris',
    name: 'William Morris (Arts & Crafts)',
    era: 'Late 19th Century',
    origin: 'Great Britain',
    description: 'Richly layered, meticulously hand-printed repeats championing honest craftsmanship, climbing vines, dense botanical foliage, and natural indigo/madder colors.',
    motifs: ['Strawberry thieves', 'Acanthus leaves', 'Pimpernels', 'Thrushes', 'Snaking willow branches'],
    keyAttributes: 'Millefleur background grids, flat nested botanical shapes, highly complex mirrored repeats, earthy tones.',
    vibe: 'Organic warmth, medieval complexity, rich folk heritage.',
    accentBg: 'bg-emerald-50 border-emerald-200',
    accentText: 'text-emerald-700'
  },
  {
    id: 'art_deco',
    name: 'Art Deco',
    era: '1920s - 1930s',
    origin: 'Paris, France',
    description: 'Glamorous, futuristic, and industrial aesthetics characterized by sharp geometric facets, stepped angles, sleek aerodynamic lines, and luxurious metallic contrasts.',
    motifs: ['Egyptian sunbursts', 'Ziggurats & stepped pyramids', 'Stylized bird wings', 'Repeating fan arches', 'Chevron chevrons'],
    keyAttributes: 'Perfect symmetrical balance, crisp gold-and-black contrast styling, stylized nature lines.',
    vibe: 'Great Gatsby elegance, theatrical luxury, jazz-age metropolitan sleekness.',
    accentBg: 'bg-amber-100 border-amber-300',
    accentText: 'text-amber-800'
  },
  {
    id: 'art_nouveau',
    name: 'Art Nouveau',
    era: '1890 - 1910',
    origin: 'Europe',
    description: 'A decadent organic style celebrating the beauty of nature through flowing, sinuous whiplash lines, climbing stems, and mystical feminine silhouettes.',
    motifs: ['Curls of peacock feathers', 'Water lilies', 'Dragonfly wings', 'Slender vine tendrils', 'Wavy long hair'],
    keyAttributes: 'Asymmetrical sinuous curves, soft pastel and gold leaf tones, dreamy organic growth loops.',
    vibe: 'Bohemian dreamscape, ethereal fantasy, ornamental nature.',
    accentBg: 'bg-teal-50 border-teal-200',
    accentText: 'text-teal-700'
  },
  {
    id: 'damask',
    name: 'Damask',
    era: 'Middle Ages',
    origin: 'Damascus, Syria',
    description: 'Ornate, formal reversible patterns where positive and negative space weave a dense tapestry of symmetrical stylized floral medallions and royal scrollwork.',
    motifs: ['Symmetrical acanthus scrolls', 'Pineapple medallions', 'Fleur-de-lis', 'Crowns', 'Stylized lilies'],
    keyAttributes: 'Muffled tone-on-tone luster, highly structured grid symmetry, opulent regal framing.',
    vibe: 'Aristocratic grandeur, neoclassical weight, formal ceremony.',
    accentBg: 'bg-stone-150 border-stone-300',
    accentText: 'text-stone-800'
  },
  {
    id: 'batik',
    name: 'Batik',
    era: 'Ancient Times',
    origin: 'Java, Indonesia',
    description: 'A deeply spiritual wax-resist dyeing method creating intricate hand-drawn botanical or geometric patterns with beautiful cracked veins where dye seeped through.',
    motifs: ['Kawung palm fruit circles', 'Garuda wings', 'Cracked-line wax textures', 'Frangipani blooms', 'Spiraling sea clouds'],
    keyAttributes: 'Intense organic texture, layered indigo and brown madder dyes, soft hand-drawn inconsistencies.',
    vibe: 'Tropical heritage, warm earthiness, rustic authentic craftsmanship.',
    accentBg: 'bg-amber-50 border-amber-200',
    accentText: 'text-amber-700'
  },
  {
    id: 'shibori',
    name: 'Shibori',
    era: '8th Century',
    origin: 'Heian-period Japan',
    description: 'Unstudied, minimalist indigo-dyeing technique that relies on binding, folding, and clamping fabric to create stunning soft bleed marks and structural blue fields.',
    motifs: ['Asanoha hemp leaves', 'Kanoko spiderweb tie rings', 'Ethereal mountain mist run-offs', 'Woodgrain ripples'],
    keyAttributes: 'Gradient indigo bleeds, high contrast deep blue and stark white, organic tie-marks.',
    vibe: 'Zen minimalism, modern organic, tactile calm.',
    accentBg: 'bg-cyan-50 border-cyan-200',
    accentText: 'text-cyan-800'
  },
  {
    id: 'ikat',
    name: 'Ikat',
    era: 'Ancient Silk Road',
    origin: 'Global (Asia / South America)',
    description: 'A spectacular weave where individual threads are tightly tied and dyed before weaving, yielding a signature blurry, painterly edge across repeating geometric grids.',
    motifs: ['Sagging geometric diamonds', 'Flaming chevron zig-zags', 'Indigenous tribal shields', 'Blurry floral starbursts'],
    keyAttributes: 'Distinctive feathered or shifted margins, bold color vibrations, thick linear rhythmic grids.',
    vibe: 'Global wanderlust, vibrant texture, hand-loom heritage.',
    accentBg: 'bg-violet-50 border-violet-200',
    accentText: 'text-violet-700'
  },
  {
    id: 'liberty_floral',
    name: 'Liberty (Ditsy Floral)',
    era: '1875 - Present',
    origin: 'London, England',
    description: 'Charming, closely packed miniature wildflowers, sweet woodland herbs, and whimsical botanical details printed on fluid, high-thread-count tana lawns.',
    motifs: ['Daisies and buttercups', 'Tiny forget-me-nots', 'Densely grouped bluebells', 'Miniature wild berries'],
    keyAttributes: 'Micro scale floral density, vibrant multicolored fields, virtually zero background space visibility.',
    vibe: 'Cottagecore whimsy, English country joy, joyful playfulness.',
    accentBg: 'bg-lime-50 border-lime-200',
    accentText: 'text-lime-700'
  },
  {
    id: 'paisley',
    name: 'Paisley',
    era: '16th Century Persia',
    origin: 'Persia (Iran) / Paisley, Scotland',
    description: 'Waving, tear-drop shaped bent-leaf outlines (the "Buta") packed with intricate internal floral gardens, framed by meticulous scrolling borders.',
    motifs: ['Drooping tear-drop botanicals', 'Arabesque climbing trails', 'Teeny internal florets', 'Lotus roots'],
    keyAttributes: 'Intricately filled teardrops, interlocking concentric curves, rich jewel-toned options.',
    vibe: 'Bohemian wanderer, exotic heritage, cozy warmth.',
    accentBg: 'bg-fuchsia-50 border-fuchsia-200',
    accentText: 'text-fuchsia-700'
  },
  {
    id: 'gingham_plaid',
    name: 'Gingham',
    era: '18th Century',
    origin: 'Guanajuato, Mexico / Europe',
    description: 'Fresh, cheery checkerboard grids formed by equal bands of color crossing on a plain white field, offering a clean graphic repeat.',
    motifs: ['Grid blocks', 'Overlapping checks', 'Picnic cross-hatches', 'Stripe borders'],
    keyAttributes: 'Simple two-color checkerboards, high legibility, clean visual scale, cozy domestic framing.',
    vibe: 'Cozy farmhouse, sweet retro picnic, crisp simplicity.',
    accentBg: 'bg-sky-50 border-sky-200',
    accentText: 'text-sky-700'
  },
  {
    id: 'jacobean',
    name: 'Jacobean Crewel',
    era: 'Early 17th Century',
    origin: 'England',
    description: 'Ornate wool embroidery designs depicting a fantastical "Tree of Life" with bizarre, stylized flowers and fantasy animals, rendered with detailed foliage fills.',
    motifs: ['Fantastical composite flowers', 'Fat garden snails', 'Plump exotic fruit pods', 'Deer on grassy hummocks', 'Textured caterpillar squiggles'],
    keyAttributes: 'Heavy stylized botanical trunks, highly textured internal thread fills, whimsical species mixtures.',
    vibe: 'Folkloric fantasy, eccentric antique warmth, historic embroidery look.',
    accentBg: 'bg-orange-50 border-orange-200',
    accentText: 'text-orange-700'
  },
  {
    id: 'mid_century_modern',
    name: 'Mid-Century Modern',
    era: '1950s - 1960s',
    origin: 'United States / Scandinavia',
    description: 'Playful atomic age prints highlighting abstracted sculptural pods, curved boomerangs, retro starbursts, and organic kidney shapes.',
    motifs: ['Atomic starburst needles', 'Bent organic boomerangs', 'Sleek stylized seed pods', 'Abstract overlapping pebbles'],
    keyAttributes: 'Dynamic offbeat angles, earthy retro teals/oranges/mustards, clean floating silhouettes.',
    vibe: 'Retro optimism, Scandinavian cool, playful abstraction.',
    accentBg: 'bg-yellow-50 border-yellow-200',
    accentText: 'text-yellow-700'
  },
  {
    id: 'chinoiserie',
    name: 'Chinoiserie',
    era: '18th Century',
    origin: 'Europe / East Asia',
    description: 'Elegant, romantic European interpretations of Chinese garden estates, featuring weeping willows, architectural pagodas, herons, and delicate cloud ribbons.',
    motifs: ['Lattice pagodas', 'Graceful herons', 'Prunus blossoms', 'Swirling longevity ribbons', 'Bonsai tables'],
    keyAttributes: 'Graceful fine brushwork details, asymmetric branch layouts, delicate pastel or royal blue colors.',
    vibe: 'Regal refinement, picturesque wonder, tea-room tranquility.',
    accentBg: 'bg-sky-50 border-sky-200',
    accentText: 'text-sky-800'
  },
  {
    id: 'bauhaus',
    name: 'Bauhaus',
    era: '1919 - 1933',
    origin: 'Germany',
    description: 'Bold avant-garde abstractions treating fabric as a canvas for industrial grids, primary color-blocking, crisp angles, and mathematically intersecting circles.',
    motifs: ['Intersecting circles', 'Primary stripe blocks', 'Clean structural diagonals', 'Mathematical checkerboards'],
    keyAttributes: 'Strong black outlines, highly simplified primary palettes, absolute geometric functionality.',
    vibe: 'High-concept modernism, bold structural power, intellectual design.',
    accentBg: 'bg-red-50 border-red-200',
    accentText: 'text-red-700'
  },
  {
    id: 'madras_plaid',
    name: 'Madras Plaid',
    era: '19th Century',
    origin: 'Madras (Chennai), India',
    description: 'Sun-kissed, lightweight plaids crafted in uneven, bright intersecting bands of color that historically bleed into one another during washing.',
    motifs: ['Asymmetrical multi-color plaids', 'Sun-bleached checks', 'Patchwork blocks'],
    keyAttributes: 'Saturated preppy colors, bleeding check margins, summery breezy layout repeats.',
    vibe: 'Preppy sunshine, coastal relaxation, country club style.',
    accentBg: 'bg-orange-50 border-orange-200',
    accentText: 'text-orange-700'
  },
  {
    id: 'seigaiha_sashiko',
    name: 'Sashiko & Seigaiha',
    era: 'Edo-period Japan',
    origin: 'Japan',
    description: 'Structured repeating wave fans (Seigaiha) and geometric running-stitch embroidery squares (Sashiko) historically used for reinforcing indigo workers garments.',
    motifs: ['Overlapping concentric waves', 'Stitch grids', 'Intersecting hexagons', 'Delicate grid knotting'],
    keyAttributes: 'Stitched dash-line textures, indigo-dye contrast look, infinite fluid wave repeats.',
    vibe: 'Meditative peace, historical utility, quiet resilience.',
    accentBg: 'bg-indigo-50 border-indigo-200',
    accentText: 'text-indigo-800'
  },
  {
    id: 'baroque',
    name: 'Baroque',
    era: '17th - Early 18th Century',
    origin: 'Italy / France',
    description: 'A theatrical style packed with dramatic intensity, extravagant gilded curves, heavy velvet colors, opulent floral garlands, and symmetrically coiled acanthus vine scrolls.',
    motifs: ['Gilded acanthus scrolls', 'Heavy flower swags', 'Symmetrical cornucopias', 'Ornate gold trumpets', 'Royal cartouches'],
    keyAttributes: 'Extravagant golden scrollwork, deep royal jewel backgrounds, high decorative contrast, C4 symmetry.',
    vibe: 'Aristocratic grandeur, theatrical palace drama, opulent historical luxury.',
    accentBg: 'bg-amber-100 border-amber-300',
    accentText: 'text-amber-800 font-bold'
  }
];
