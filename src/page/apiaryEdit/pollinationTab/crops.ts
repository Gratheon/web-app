export type MonthDay = `${number}-${number}`

export type Crop = {
	id: string
	name: string
	color: string
	/** Typical bloom period in Estonia, inclusive, as MM-DD */
	from: MonthDay
	to: MonthDay
	/** Honey productivity, kg/ha. Missing when the source has no figure */
	honey?: string
	/** Start of the crop name declared to PRIA, lowercase, without undersowing */
	match: RegExp
}

/**
 * Bloom periods and honey productivity come from M. Riis, R. Karise,
 * "Mesilaste korjetaimed ja taimede tolmeldamine mesilaste abil" (2015):
 * https://mesinikud.ee/MPvoldikud/mesilaste_korjetaimed_ja_taimede_tolmeldamine_mesilaste_abil_2015.pdf
 * The book gives periods in words ("second half of July"), so dates are
 * approximate. Exceptions, which are our own estimates: phacelia dates assume
 * spring sowing, and mixed clover and legume fields use clover dates.
 */
export const CROPS: Crop[] = [
	{
		id: 'sea-buckthorn',
		name: 'Sea buckthorn',
		color: '#ef6c00',
		from: '05-01',
		to: '05-31',
		honey: '40–50',
		match: /^astelpaju/,
	},
	{
		id: 'currant',
		name: 'Currant',
		color: '#6d4c41',
		from: '05-15',
		to: '06-10',
		match: /^(must|punane|valge) sõstar/,
	},
	{
		id: 'winter-rapeseed',
		name: 'Winter rapeseed',
		color: '#fbc02d',
		from: '05-21',
		to: '06-10',
		honey: '50',
		match: /^tali(raps|rüps)/,
	},
	{
		id: 'apple',
		name: 'Apple tree',
		color: '#f06292',
		from: '05-21',
		to: '05-31',
		honey: '15–35',
		match: /^õunapuu/,
	},
	{
		id: 'strawberry',
		name: 'Strawberry',
		color: '#d32f2f',
		from: '05-25',
		to: '06-15',
		honey: '0.3–0.8',
		match: /^aedmaasika/,
	},
	{
		id: 'lucerne',
		name: 'Lucerne',
		color: '#5e35b1',
		from: '06-01',
		to: '08-31',
		honey: '25',
		match: /^harilik lutsern/,
	},
	{
		id: 'galega',
		name: 'Fodder galega',
		color: '#7986cb',
		from: '06-01',
		to: '07-31',
		honey: '60–102',
		match: /^ida-kitsehernes/,
	},
	{
		id: 'phacelia',
		name: 'Phacelia',
		color: '#1e88e5',
		from: '06-11',
		to: '07-31',
		honey: '120–300',
		match: /^keerispea/,
	},
	{
		id: 'white-clover',
		name: 'White clover',
		color: '#26a69a',
		from: '06-15',
		to: '07-20',
		honey: '100',
		match: /^valge ristik/,
	},
	{
		id: 'alsike-clover',
		name: 'Alsike clover',
		color: '#ec407a',
		from: '06-16',
		to: '07-16',
		honey: '120',
		match: /^roosa ristik/,
	},
	{
		id: 'red-clover',
		name: 'Red clover',
		color: '#ad1457',
		from: '06-16',
		to: '07-07',
		// Up to 120 is produced, but honey bees reach only this part of it
		honey: '6–12',
		match: /^punane ristik/,
	},
	{
		id: 'legume-mix',
		name: 'Clover and legume mix',
		color: '#66bb6a',
		from: '06-16',
		to: '07-16',
		match:
			/^(ristik|muud liblikõielised|liblikõieliste ja kõrreliste segu|n siduv heint)/,
	},
	{
		id: 'raspberry',
		name: 'Raspberry',
		color: '#c2185b',
		from: '06-16',
		to: '07-10',
		honey: '70–100',
		match: /^vaarikas/,
	},
	{
		id: 'field-bean',
		name: 'Field bean',
		color: '#00838f',
		from: '06-21',
		to: '07-10',
		honey: '46',
		match: /^(muu )?põlduba/,
	},
	{
		id: 'buckwheat',
		name: 'Buckwheat',
		color: '#a1887f',
		from: '07-01',
		to: '08-31',
		honey: '70–90',
		match: /^tatar/,
	},
	{
		id: 'white-mustard',
		name: 'White mustard',
		color: '#c0ca33',
		from: '07-01',
		to: '07-31',
		honey: '100',
		match: /^valge sinep/,
	},
	{
		id: 'spring-rapeseed',
		name: 'Spring rapeseed',
		color: '#ffa000',
		from: '07-16',
		to: '07-31',
		honey: '50',
		match: /^suvi(raps|rüps)/,
	},
	{
		id: 'sweet-clover',
		name: 'Sweet clover',
		color: '#8e24aa',
		from: '07-16',
		to: '09-15',
		honey: '200',
		match: /^valge mesikas/,
	},
]

/** Finds a nectar crop by the name declared to PRIA, null for other crops */
export function findCrop(declaredName: string): Crop | null {
	const name = declaredName.trim().toLowerCase()
	return CROPS.find((crop) => crop.match.test(name)) ?? null
}

export function isBlooming(crop: Crop, day: MonthDay): boolean {
	return crop.from <= day && day <= crop.to
}
