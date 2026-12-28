export type MonthDay = `${number}-${number}`

type CropInfo = {
	name: string
	color: string
	wikidata: `Q${number}`
	/** Honey productivity, kg/ha. Missing when the source has no figure */
	honey?: string
}

/**
 * Honey productivity comes from M. Riis, R. Karise, "Mesilaste korjetaimed ja
 * taimede tolmeldamine mesilaste abil" (2015):
 * https://mesinikud.ee/MPvoldikud/mesilaste_korjetaimed_ja_taimede_tolmeldamine_mesilaste_abil_2015.pdf
 */
export const CROPS = {
	seaBuckthorn: {
		name: 'Sea buckthorn',
		color: '#ef6c00',
		wikidata: 'Q165378',
		honey: '40–50',
	},
	currant: { name: 'Currant', color: '#6d4c41', wikidata: 'Q22691' },
	winterRapeseed: {
		name: 'Winter rapeseed',
		color: '#fbc02d',
		wikidata: 'Q177932',
		honey: '50',
	},
	springRapeseed: {
		name: 'Spring rapeseed',
		color: '#ffa000',
		wikidata: 'Q177932',
		honey: '50',
	},
	apple: {
		name: 'Apple tree',
		color: '#f06292',
		wikidata: 'Q18674606',
		honey: '15–35',
	},
	pear: { name: 'Pear tree', color: '#9ccc65', wikidata: 'Q434' },
	cherry: { name: 'Cherry tree', color: '#e57373', wikidata: 'Q165137' },
	plum: { name: 'Plum tree', color: '#7e57c2', wikidata: 'Q44120' },
	peach: { name: 'Peach tree', color: '#ff8a65', wikidata: 'Q13189' },
	chestnut: { name: 'Sweet chestnut', color: '#8d6e63', wikidata: 'Q22699' },
	strawberry: {
		name: 'Strawberry',
		color: '#d32f2f',
		wikidata: 'Q13158',
		honey: '0.3–0.8',
	},
	raspberry: {
		name: 'Raspberry',
		color: '#c2185b',
		wikidata: 'Q12252383',
		honey: '70–100',
	},
	blueberry: { name: 'Blueberry', color: '#3949ab', wikidata: 'Q468695' },
	lucerne: {
		name: 'Lucerne',
		color: '#5e35b1',
		wikidata: 'Q156106',
		honey: '25',
	},
	galega: {
		name: 'Fodder galega',
		color: '#7986cb',
		wikidata: 'Q3744787',
		honey: '60–102',
	},
	phacelia: {
		name: 'Phacelia',
		color: '#1e88e5',
		wikidata: 'Q158942',
		honey: '120–300',
	},
	whiteClover: {
		name: 'White clover',
		color: '#26a69a',
		wikidata: 'Q148675',
		honey: '100',
	},
	alsikeClover: {
		name: 'Alsike clover',
		color: '#ec407a',
		wikidata: 'Q159745',
		honey: '120',
	},
	// Up to 120 is produced, but honey bees reach only this part of it
	redClover: {
		name: 'Red clover',
		color: '#ad1457',
		wikidata: 'Q156635',
		honey: '6–12',
	},
	sweetClover: {
		name: 'Sweet clover',
		color: '#8e24aa',
		wikidata: 'Q158596',
		honey: '200',
	},
	legumeMix: {
		name: 'Clover and legume mix',
		color: '#66bb6a',
		wikidata: 'Q101538',
	},
	sainfoin: { name: 'Sainfoin', color: '#d81b60', wikidata: 'Q157933' },
	fieldBean: {
		name: 'Field bean',
		color: '#00838f',
		wikidata: 'Q131342',
		honey: '46',
	},
	buckwheat: {
		name: 'Buckwheat',
		color: '#a1887f',
		wikidata: 'Q132734',
		honey: '70–90',
	},
	whiteMustard: {
		name: 'White mustard',
		color: '#c0ca33',
		wikidata: 'Q146202',
		honey: '100',
	},
	sunflower: { name: 'Sunflower', color: '#ff6f00', wikidata: 'Q171497' },
	lavender: { name: 'Lavender', color: '#9575cd', wikidata: 'Q171892' },
	caraway: { name: 'Caraway', color: '#90a4ae', wikidata: 'Q26811' },
	flowerMix: {
		name: 'Flower mix for pollinators',
		color: '#00acc1',
		wikidata: 'Q857678',
	},
} satisfies Record<string, CropInfo>

export type CropId = keyof typeof CROPS

/** How a country names a nectar crop and when it blooms there, inclusive */
export type CropRule = {
	crop: CropId
	match: RegExp
	from: MonthDay
	to: MonthDay
}

export type Crop = CropInfo & { id: CropId; from: MonthDay; to: MonthDay }

/** Finds a nectar crop by its declared name or code, null for other crops */
export function findCrop(rules: CropRule[], declared: string): Crop | null {
	const rule = rules.find(({ match }) => match.test(declared.trim()))
	if (!rule) return null
	return { ...CROPS[rule.crop], id: rule.crop, from: rule.from, to: rule.to }
}

export function getWikipediaUrl(crop: Crop, lang: string): string {
	const wikis = [...new Set([lang, 'en'])].map((code) => `${code}wiki`)
	return `https://www.wikidata.org/wiki/Special:GoToLinkedPage/${wikis.join(',')}/${crop.wikidata}`
}

export function isBlooming(crop: Crop, day: MonthDay): boolean {
	return crop.from <= day && day <= crop.to
}
