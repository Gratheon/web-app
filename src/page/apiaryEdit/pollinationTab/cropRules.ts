import type { CropRule } from './crops'

// Sources give bloom periods in months or in words ("second half of July"),
// so all dates are approximate. The first matching rule wins.

/**
 * Bloom: the Estonian book by M. Riis and R. Karise, see crops.ts.
 * Own estimates: phacelia (assumes spring sowing), mixed clover and legumes.
 */
export const ESTONIA_CROPS: CropRule[] = [
	{ crop: 'seaBuckthorn', match: /^astelpaju/i, from: '05-01', to: '05-31' },
	{
		crop: 'currant',
		match: /^(must|punane|valge) sõstar/i,
		from: '05-15',
		to: '06-10',
	},
	{
		crop: 'winterRapeseed',
		match: /^tali(raps|rüps)/i,
		from: '05-21',
		to: '06-10',
	},
	{ crop: 'apple', match: /^õunapuu/i, from: '05-21', to: '05-31' },
	{ crop: 'strawberry', match: /^aedmaasika/i, from: '05-25', to: '06-15' },
	{ crop: 'lucerne', match: /^harilik lutsern/i, from: '06-01', to: '08-31' },
	{ crop: 'galega', match: /^ida-kitsehernes/i, from: '06-01', to: '07-31' },
	{ crop: 'phacelia', match: /^keerispea/i, from: '06-11', to: '07-31' },
	{ crop: 'whiteClover', match: /^valge ristik/i, from: '06-15', to: '07-20' },
	{ crop: 'alsikeClover', match: /^roosa ristik/i, from: '06-16', to: '07-16' },
	{ crop: 'redClover', match: /^punane ristik/i, from: '06-16', to: '07-07' },
	{
		crop: 'legumeMix',
		match:
			/^(ristik|muud liblikõielised|liblikõieliste ja kõrreliste segu|n siduv heint)/i,
		from: '06-16',
		to: '07-16',
	},
	{ crop: 'raspberry', match: /^vaarikas/i, from: '06-16', to: '07-10' },
	{ crop: 'fieldBean', match: /^(muu )?põlduba/i, from: '06-21', to: '07-10' },
	{ crop: 'buckwheat', match: /^tatar/i, from: '07-01', to: '08-31' },
	{ crop: 'whiteMustard', match: /^valge sinep/i, from: '07-01', to: '07-31' },
	{
		crop: 'springRapeseed',
		match: /^suvi(raps|rüps)/i,
		from: '07-16',
		to: '07-31',
	},
	{ crop: 'sweetClover', match: /^valge mesikas/i, from: '07-16', to: '09-15' },
]

/**
 * Bloom: Estonian dates, the climate is close. Lucerne, phacelia and buckwheat
 * agree with https://www.strops.lv/old-nektaraugu-katalogs.
 * Own estimate: flower mixes.
 */
export const LATVIA_CROPS: CropRule[] = [
	{
		crop: 'seaBuckthorn',
		match: /^smiltsērkšķis/i,
		from: '05-01',
		to: '05-31',
	},
	{
		crop: 'currant',
		match: /^(upenes|sarkanās un baltās jāņogas)/i,
		from: '05-15',
		to: '06-10',
	},
	{
		crop: 'winterRapeseed',
		match: /^(rapsis|ripsis), ziemas/i,
		from: '05-21',
		to: '06-10',
	},
	{ crop: 'apple', match: /^ābeles/i, from: '05-21', to: '05-31' },
	{ crop: 'strawberry', match: /^zemenes/i, from: '05-25', to: '06-15' },
	{ crop: 'lucerne', match: /^lucerna/i, from: '06-01', to: '08-31' },
	{
		crop: 'galega',
		match: /^austrumu galega/i,
		from: '06-01',
		to: '07-31',
	},
	{ crop: 'phacelia', match: /^facēlija/i, from: '06-11', to: '07-31' },
	{
		crop: 'whiteClover',
		match: /^baltais āboliņš/i,
		from: '06-15',
		to: '07-20',
	},
	{
		crop: 'alsikeClover',
		match: /^bastarda āboliņš/i,
		from: '06-16',
		to: '07-16',
	},
	{
		crop: 'redClover',
		match: /^sarkanais āboliņš/i,
		from: '06-16',
		to: '07-07',
	},
	{
		crop: 'legumeMix',
		match: /tauriņziežu maisījums, kurā tauriņzieži > 50/i,
		from: '06-16',
		to: '07-16',
	},
	{ crop: 'raspberry', match: /^avenes/i, from: '06-16', to: '07-10' },
	{ crop: 'fieldBean', match: /^lauka .*pupas/i, from: '06-21', to: '07-10' },
	{ crop: 'buckwheat', match: /^griķi/i, from: '07-01', to: '08-31' },
	{ crop: 'whiteMustard', match: /^baltā sinepe/i, from: '07-01', to: '07-31' },
	{
		crop: 'springRapeseed',
		match: /^(rapsis|ripsis), vasaras/i,
		from: '07-16',
		to: '07-31',
	},
	{ crop: 'sweetClover', match: /^amoliņš/i, from: '07-16', to: '09-15' },
	{
		crop: 'flowerMix',
		match: /^(citi kultivēti )?nektāraugi/i,
		from: '06-01',
		to: '08-31',
	},
]

/**
 * Bloom: "Biplantekalenderen", Aarhus University:
 * https://agro.au.dk/fileadmin/DJF/Agro/Projekter/Offentlig_bisygdomsbekaempelse/Kursusmateriale/1-Biplantekalenderen.pdf
 * Own estimate: flower mixes. Mixed clover uses clover dates.
 */
export const DENMARK_CROPS: CropRule[] = [
	{ crop: 'winterRapeseed', match: /^vinterraps/i, from: '05-01', to: '05-31' },
	{ crop: 'apple', match: /^æbler/i, from: '05-01', to: '05-31' },
	{ crop: 'pear', match: /^pærer/i, from: '05-01', to: '05-31' },
	{ crop: 'currant', match: /^(solbær|ribs)/i, from: '05-01', to: '05-31' },
	{ crop: 'springRapeseed', match: /^vårraps/i, from: '06-01', to: '06-30' },
	{ crop: 'raspberry', match: /^hindbær/i, from: '06-01', to: '07-31' },
	{ crop: 'buckwheat', match: /^boghvede/i, from: '06-01', to: '07-31' },
	{ crop: 'whiteMustard', match: /^gul sennep/i, from: '06-01', to: '07-31' },
	{
		crop: 'lucerne',
		match: /^(permanent )?lucerne/i,
		from: '07-01',
		to: '08-31',
	},
	{
		crop: 'legumeMix',
		match:
			/^(kløverfrø|kløver til slæt|(permanent )?kløvergræs|.*over 50 ?% (kløver|bælgpl))/i,
		from: '06-01',
		to: '07-31',
	},
	{ crop: 'fieldBean', match: /^hestebønner/i, from: '07-01', to: '07-31' },
	{ crop: 'sunflower', match: /^solsikke/i, from: '08-01', to: '08-31' },
	{
		crop: 'flowerMix',
		match: /^(bestøverbrak|blomsterbrak)/i,
		from: '06-01',
		to: '08-31',
	},
]

/**
 * Bloom: https://www.imkerpedia.nl/wiki/index.php/Drachtplanten, and
 * https://imkerpedia.nl/wiki/index.php/Koolzaad for winter rapeseed.
 * Own estimate: flower mixes. Mixed clover uses clover dates.
 */
export const NETHERLANDS_CROPS: CropRule[] = [
	{
		crop: 'winterRapeseed',
		match: /^koolzaad, winter/i,
		from: '04-01',
		to: '05-31',
	},
	{ crop: 'apple', match: /^appels/i, from: '04-01', to: '05-31' },
	{ crop: 'pear', match: /^peren/i, from: '04-01', to: '05-31' },
	{ crop: 'cherry', match: /^kersen/i, from: '04-01', to: '05-31' },
	{ crop: 'plum', match: /^pruimen/i, from: '04-01', to: '05-31' },
	{
		crop: 'currant',
		match: /^bessen, (rode|zwarte)/i,
		from: '04-01',
		to: '05-31',
	},
	{ crop: 'blueberry', match: /^bessen, blauwe/i, from: '05-01', to: '07-31' },
	{
		crop: 'strawberry',
		match: /^aardbeien open grond/i,
		from: '05-01',
		to: '07-31',
	},
	{ crop: 'raspberry', match: /^frambozen/i, from: '05-01', to: '07-31' },
	{ crop: 'caraway', match: /^karwij/i, from: '05-01', to: '06-30' },
	{
		crop: 'fieldBean',
		match: /^bonen, (veld|tuin)-/i,
		from: '05-01',
		to: '06-30',
	},
	{
		crop: 'whiteMustard',
		match: /^(gele mosterd|mosterd, gele)/i,
		from: '05-01',
		to: '07-31',
	},
	{
		crop: 'phacelia',
		match: /^(facelia|phacelia)/i,
		from: '05-01',
		to: '09-30',
	},
	{ crop: 'redClover', match: /^klaver, rode/i, from: '05-01', to: '10-31' },
	{ crop: 'whiteClover', match: /^klaver, witte/i, from: '05-01', to: '10-31' },
	{ crop: 'legumeMix', match: /^klaver/i, from: '05-01', to: '10-31' },
	{ crop: 'lucerne', match: /^luzerne/i, from: '06-01', to: '09-30' },
	{ crop: 'buckwheat', match: /^boekweit/i, from: '06-01', to: '08-31' },
	{ crop: 'sunflower', match: /^zonnebloem/i, from: '07-01', to: '10-31' },
	{ crop: 'flowerMix', match: /^drachtplanten/i, from: '06-01', to: '08-31' },
]

/**
 * Matched by RPG crop codes. Bloom: https://www.mellifere.com/plantes/index.php,
 * except winter rapeseed (https://www.agrifind.fr/alertes/pratiques-agronomiques/preserver-les-pollinisateurs/)
 * and own estimates based on
 * https://dadant.ru/fr/outils/calendrier-des-floraisons.html for sainfoin,
 * buckwheat and lavender. Mixed clover uses clover dates.
 */
export const FRANCE_CROPS: CropRule[] = [
	{ crop: 'peach', match: /^PVT$/, from: '02-01', to: '03-31' },
	{ crop: 'cherry', match: /^CBT$/, from: '03-01', to: '04-30' },
	{ crop: 'plum', match: /^PRU$/, from: '03-01', to: '04-30' },
	{ crop: 'strawberry', match: /^FRA$/, from: '03-01', to: '06-30' },
	{ crop: 'winterRapeseed', match: /^CZH$/, from: '03-15', to: '05-15' },
	{ crop: 'sainfoin', match: /^SAI$/, from: '05-01', to: '06-30' },
	{ crop: 'lucerne', match: /^LUZ$/, from: '05-01', to: '08-31' },
	{
		crop: 'legumeMix',
		match: /^(TRE|MLG|MLC|LOT)$/,
		from: '05-01',
		to: '09-30',
	},
	{ crop: 'chestnut', match: /^CTG$/, from: '06-01', to: '07-31' },
	{ crop: 'lavender', match: /^LAV$/, from: '06-01', to: '07-31' },
	{ crop: 'sunflower', match: /^TRN$/, from: '07-01', to: '08-31' },
	{ crop: 'buckwheat', match: /^SRS$/, from: '07-01', to: '08-31' },
]
