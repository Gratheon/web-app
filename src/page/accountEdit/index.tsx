import React, { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'

import { gql, useMutation, useQuery } from '@/api'
import VisualForm from '@/shared/visualForm'
import Loader from '@/shared/loader'
import ErrorMsg from '@/shared/messageError'
import Button from '@/shared/button'
import type { User } from '@/models/user'
import { getUser, updateUser } from '@/models/user'
import T from '@/shared/translate'
import InfoIcon from '@/shared/infoIcon'

import style from './style.module.less'
import PagePaddedCentered from '@/shared/pagePaddedCentered'
import DangerZone from './danger_zone'
import HiveTransfers from './hiveTransfers'
import Card from '@/shared/pagePaddedCentered/card'
import { formatDateTimeByLocale, getBrowserLocale } from '@/shared/dateLocale'
import { LANGUAGE_NAMES, SUPPORTED_LANGUAGES } from '@/config/languages'
import {
	getDefaultTemperatureUnitForLocale,
	getPreferredTemperatureUnit,
	TEMPERATURE_UNITS,
	type TemperatureUnit,
} from '@/shared/temperatureUnit'
import {
	getThemePreference,
	setThemePreference,
	THEME_PREFERENCES,
	type ThemePreference,
} from '@/theme'

const DETECTION_CONFIDENCE_OPTIONS = [40, 50, 60, 70, 80, 90]

type DetectionKey =
	| 'bees'
	| 'drones'
	| 'queens'
	| 'queenCups'
	| 'varroa'
	| 'varroaBottom'
type DetectionPercents = Record<DetectionKey, number>

const DETECTION_ITEMS: Array<{ key: DetectionKey; label: string }> = [
	{ key: 'bees', label: 'Bees' },
	{ key: 'drones', label: 'Drones' },
	{ key: 'queens', label: 'Queens' },
	{ key: 'queenCups', label: 'Queen cups' },
	{ key: 'varroa', label: 'Varroa' },
	{ key: 'varroaBottom', label: 'Varroa (bottom board)' },
]

const THEME_LABELS: Record<ThemePreference, string> = {
	light: 'Light',
	dark: 'Dark',
	system: 'Same as device',
}

const LOCALE_OPTIONS = [
	'en-US',
	'en-GB',
	'de-DE',
	'es-ES',
	'et-EE',
	'fr-FR',
	'lv-LV',
	'lt-LT',
	'hu-HU',
	'uk-UA',
	'it-IT',
	'ro-RO',
	'pl-PL',
	'pt-PT',
	'ru-RU',
	'tr-TR',
	'ja-JP',
	'zh-CN',
	'ar-SA',
	'hi-IN',
	'bn-BD',
]

export default function AccountEdit() {
	let [user, setUser] = useState<User>({})
	let [saving, setSaving] = useState<boolean>(false)
	const [detectionConfidencePercents, setDetectionConfidencePercents] =
		useState<DetectionPercents>({
			bees: 60,
			drones: 60,
			queens: 60,
			queenCups: 60,
			varroa: 60,
			varroaBottom: 60,
		})
	const [
		initialDetectionConfidencePercents,
		setInitialDetectionConfidencePercents,
	] = useState<DetectionPercents>({
		bees: 60,
		drones: 60,
		queens: 60,
		queenCups: 60,
		varroa: 60,
		varroaBottom: 60,
	})
	const [theme, setTheme] = useState<ThemePreference>(getThemePreference)
	const [sensitivityInitialized, setSensitivityInitialized] = useState(false)

	function onInput(e: any) {
		const { name, value } = e.target

		setUser((prevState) => {
			const nextUser = {
				...prevState,
				[name]: value,
			}

			// WHY: US users expect Fahrenheit by locale; for all other locales Celsius remains default.
			// Explicit temperature unit changes still override this automatic locale-derived default.
			if (name === 'locale') {
				nextUser.temperatureUnit = getDefaultTemperatureUnitForLocale(value)
			}

			return nextUser
		})
	}

	function onThemeInput(e: any) {
		const nextTheme = e.target.value as ThemePreference
		setTheme(nextTheme)
		setThemePreference(nextTheme)
	}

	let { loading, data } = useQuery(gql`
		query user {
			user {
				... on User {
					id
					email
					first_name
					last_name
					lang
					locale
					temperatureUnit
					date_expiration
					date_added
					hasSubscription
					isSubscriptionExpired
					billingPlan
				}

				... on Error {
					code
				}
			}
			detectionSettings {
				confidencePercents {
					bees
					drones
					queens
					queenCups
					varroa
					varroaBottom
				}
			}
		}
	`)

	let userStored = useLiveQuery(() => getUser(), [], null)

	let [updateAccount, { error }] = useMutation(gql`
		mutation updateUser($user: UserUpdateInput!) {
			updateUser(user: $user) {
				... on User {
					email
				}

				... on Error {
					code
				}
			}
		}
	`)

	let [
		setDetectionConfidencePercentsMutation,
		{ error: detectionSettingsError },
	] = useMutation(gql`
		mutation setDetectionConfidencePercents(
			$confidencePercents: DetectionConfidencePercentsInput!
		) {
			setDetectionConfidencePercents(confidencePercents: $confidencePercents) {
				confidencePercents {
					bees
					drones
					queens
					queenCups
					varroa
					varroaBottom
				}
			}
		}
	`)

	async function onSubmit(e: React.ChangeEvent) {
		e.preventDefault()

		setSaving(true)
		await updateAccount({
			user: {
				first_name: user?.first_name,
				last_name: user?.last_name,
				lang: user?.lang,
				locale: user?.locale,
				temperatureUnit: getPreferredTemperatureUnit(user),
			},
		})

		if (
			JSON.stringify(detectionConfidencePercents) !==
			JSON.stringify(initialDetectionConfidencePercents)
		) {
			await setDetectionConfidencePercentsMutation({
				confidencePercents: detectionConfidencePercents,
			})
			setInitialDetectionConfidencePercents(detectionConfidencePercents)
		}

		await updateUser({
			...userStored,
			...user,
			temperatureUnit: getPreferredTemperatureUnit(user),
		})
		setSaving(false)
	}
	if (userStored && !user.id) {
		const locale = userStored?.locale || getBrowserLocale()
		setUser({
			...userStored,
			locale,
			temperatureUnit:
				userStored?.temperatureUnit ||
				getDefaultTemperatureUnitForLocale(locale),
		})
	}

	useEffect(() => {
		if (sensitivityInitialized) return

		const serverConfidence = data?.detectionSettings?.confidencePercents
		if (!serverConfidence) return

		const normalized = {
			bees: Number(serverConfidence.bees) || 60,
			drones: Number(serverConfidence.drones) || 60,
			queens: Number(serverConfidence.queens) || 60,
			queenCups: Number(serverConfidence.queenCups) || 60,
			varroa: Number(serverConfidence.varroa) || 60,
			varroaBottom: Number(serverConfidence.varroaBottom) || 60,
		}
		setInitialDetectionConfidencePercents(normalized)
		setDetectionConfidencePercents(normalized)
		setSensitivityInitialized(true)
	}, [data?.detectionSettings?.confidencePercents, sensitivityInitialized])

	if (!user || !userStored || loading) {
		return <Loader />
	}

	const localePreview = formatDateTimeByLocale(
		new Date('2026-12-31T21:45:00Z'),
		{ dateStyle: 'full', timeStyle: 'short' },
		user.locale
	)

	return (
		<PagePaddedCentered className={style.accountPage}>
			<h2>
				<T>Account</T>
			</h2>
			<ErrorMsg error={error || detectionSettingsError} />
			<Card className={style.accountFormCard}>
				<div className={style.flexRow}>
					<VisualForm
						className={style.visualForm}
						onSubmit={onSubmit}
						submit={
							<Button type="submit" color="green" loading={saving}>
								<T>Save</T>
							</Button>
						}
					>
						<div>
							<label className={style.labelWide} htmlFor="first_name">
								<span className={style.labelWithInfo}>
									<T ctx="this is a label for the person full name">Name</T>
									<InfoIcon size={14}>
										<p style={{ margin: 0 }}>
											<T>
												Used to personalize your account and identify you when
												collaborating with others.
											</T>
										</p>
									</InfoIcon>
								</span>
							</label>
							<input
								name="first_name"
								id="first_name"
								className={style.inputFirst}
								placeholder="First name"
								autoFocus
								value={user.first_name}
								onInput={onInput}
							/>
							<input
								name="last_name"
								id="last_name"
								className={style.inputLast}
								placeholder="Last name"
								autoFocus
								value={user.last_name}
								onInput={onInput}
							/>
						</div>
						<div>
							<label htmlFor="email">
								<span className={style.labelWithInfo}>
									<T>Email</T>
									<InfoIcon size={14}>
										<p style={{ margin: 0 }}>
											<T>
												Your unique sign-in identifier. We use it for
												authentication and account-related notifications.
											</T>
										</p>
									</InfoIcon>
								</span>
							</label>
							<input
								name="email"
								id="email"
								className={style.inputEmail}
								disabled={true}
								value={user.email}
							/>
						</div>
						<div>
							<label htmlFor="lang">
								<span className={style.labelWithInfo}>
									<T>Language</T>
									<InfoIcon size={14}>
										<p style={{ margin: 0 }}>
											<T>
												Sets the language for menus, buttons, and other text in
												the web app.
											</T>
										</p>
									</InfoIcon>
								</span>
							</label>
							<select name="lang" value={user.lang || 'en'} onInput={onInput}>
								{SUPPORTED_LANGUAGES.map((lang) => (
									<option key={lang} value={lang}>
										{LANGUAGE_NAMES[lang]}
									</option>
								))}
							</select>
						</div>
						<div className={style.localeSection}>
							<label htmlFor="locale">
								<span className={style.labelWithInfo}>
									<T>Locale</T>
									<InfoIcon size={14}>
										<p style={{ margin: 0 }}>
											<T>
												Controls regional formatting for dates, numbers, and
												other culture-specific display preferences across the
												app.
											</T>
										</p>
									</InfoIcon>
								</span>
							</label>
							<div className={style.localeFields}>
								<select
									name="locale"
									id="locale"
									value={user.locale || getBrowserLocale()}
									onInput={onInput}
								>
									{LOCALE_OPTIONS.map((locale) => (
										<option key={locale} value={locale}>
											{locale}
										</option>
									))}
								</select>
								<div className={style.localePreview}>
									<T>Date format preview</T>: {localePreview}
								</div>
							</div>
						</div>
						<div>
							<label className={style.labelWide} htmlFor="temperatureUnit">
								<span className={style.labelWithInfo}>
									<T>Temperature unit</T>
									<InfoIcon size={14}>
										<p style={{ margin: 0 }}>
											<T>
												How hive sensor temperatures are shown in charts,
												reports, and alerts.
											</T>
										</p>
									</InfoIcon>
								</span>
							</label>
							<select
								name="temperatureUnit"
								id="temperatureUnit"
								value={getPreferredTemperatureUnit(user)}
								onInput={onInput}
							>
								{TEMPERATURE_UNITS.map((unit: TemperatureUnit) => (
									<option key={unit} value={unit}>
										{unit === 'fahrenheit' ? 'Fahrenheit (°F)' : 'Celsius (°C)'}
									</option>
								))}
							</select>
						</div>
						<div>
							<label className={style.labelWide} htmlFor="theme">
								<span className={style.labelWithInfo}>
									<T>Theme</T>
									<InfoIcon size={14}>
										<p style={{ margin: 0 }}>
											<T>
												Changes app colors right away. The choice is stored only
												in this browser.
											</T>
										</p>
									</InfoIcon>
								</span>
							</label>
							<select
								name="theme"
								id="theme"
								value={theme}
								onInput={onThemeInput}
							>
								{THEME_PREFERENCES.map((preference) => (
									<option key={preference} value={preference}>
										<T>{THEME_LABELS[preference]}</T>
									</option>
								))}
							</select>
						</div>
					</VisualForm>
				</div>
			</Card>
			<Card>
				<div className={style.detectionSettingsBlock}>
					<h3>
						<T>AI detection sensitivity</T>
					</h3>
					<p className={style.detectionSettingsHelp}>
						<T>
							Minimum confidence for image detections. Higher values are
							stricter; lower values find more objects.
						</T>
					</p>
					<div className={style.detectionSettingsGrid}>
						{DETECTION_ITEMS.map((item) => (
							<div key={item.key} className={style.detectionSettingsRow}>
								<div className={style.detectionSettingsLabel}>
									<T>{item.label}</T>
								</div>
								<div className={style.detectionSettingsOptions}>
									{DETECTION_CONFIDENCE_OPTIONS.map((value) => {
										const selected =
											detectionConfidencePercents[item.key] === value
										return (
											<button
												key={`${item.key}-${value}`}
												type="button"
												className={
													selected
														? `${style.confidenceChip} ${style.confidenceChipSelected}`
														: style.confidenceChip
												}
												onClick={() =>
													setDetectionConfidencePercents((prev) => ({
														...prev,
														[item.key]: value,
													}))
												}
												aria-pressed={selected}
											>
												{value}%
											</button>
										)
									})}
								</div>
							</div>
						))}
					</div>
				</div>
			</Card>

			<HiveTransfers />

			<Card className={style.trustCard}>
				<div className={style.trustBlock}>
					<h3>
						<T>Your trust matters</T>
					</h3>
					<p className={style.trustIntro}>
						<T>
							We respect your hive data and optimize Gratheon for work in the
							field.
						</T>
					</p>
					<ul className={style.trustPoints}>
						<li>
							<T>Your data stays yours; we do not sell personal information.</T>
						</li>
						<li>
							<T>
								We use your data only to run features and keep your account
								secure.
							</T>
						</li>
						<li>
							<T>Built for fast loads and smooth mobile inspections.</T>
						</li>
					</ul>
					<div className={style.legalLinks}>
						<a
							href="https://gratheon.com/terms"
							target="_blank"
							rel="noopener noreferrer"
						>
							<T ctx="link in account profile">Terms of Use</T>
						</a>
						<span className={style.legalLinksSeparator} aria-hidden="true">
							·
						</span>
						<a
							href="https://gratheon.com/privacy"
							target="_blank"
							rel="noopener noreferrer"
						>
							<T ctx="link in account profile">Privacy policy</T>
						</a>
					</div>
				</div>
			</Card>

			<DangerZone />
		</PagePaddedCentered>
	)
}
