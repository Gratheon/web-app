import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { gql, useMutation } from '@/api'

import Map from '@/shared/map'
import ErrorMsg from '@/shared/messageError'
import Button from '@/shared/button'
import T, { useTranslation } from '@/shared/translate'
import metrics from '@/metrics'
import { apiaryTypes, type ApiaryType } from '@/models/apiary'

import style from './style.module.less'
import LocationMarker from '@/icons/locationMarker'

export default function ApiaryEditForm() {
	let navigate = useNavigate()
	let [name, setName] = useState('')
	let [lat, setLat] = useState(0)
	let [lng, setLng] = useState(0)
	let [type, setType] = useState<ApiaryType>(apiaryTypes.STATIC)
	let [locateRequest, setLocateRequest] = useState(0)
	let [locationSet, setLocationSet] = useState(false)
	let tName = useTranslation('Name')

	let [addApiary, { error, data }] = useMutation(gql`
		mutation addApiary($apiary: ApiaryInput!) {
			addApiary(apiary: $apiary) {
				id
				name
				type
				lat
				lng
			}
		}
	`)

	function onSubmit(e) {
		e.preventDefault()

		addApiary({
			apiary: {
				name,
				type,
				lat: `${lat}`,
				lng: `${lng}`,
			},
		})
	}

	if (data) {
		metrics.trackApiaryCreated()
		navigate('/apiaries', { replace: true })

		return <div>Saved!</div>
	}

	let errorMsg

	if (error) {
		errorMsg = <ErrorMsg error={error} />
	}

	return (
		<div>
			{errorMsg}

			<div className={style.apiary}>
				<form onSubmit={onSubmit} className={style.form}>
					<h2 className={style.title}>
						<T ctx="this is a headline to create new apiary form">New apiary</T>
					</h2>

					<input
						name="name"
						id="name"
						placeholder={tName}
						className={style.nameInput}
						autoFocus
						value={name}
						onInput={(e: any) => {
							setName(e.target.value)
						}}
					/>

					<select
						name="type"
						id="type"
						value={type}
						className={style.typeSelect}
						onChange={(e: any) => {
							setType(e.target.value as ApiaryType)
						}}
					>
						<option value={apiaryTypes.STATIC}>
							<T>Static apiary</T>
						</option>
						<option value={apiaryTypes.MOBILE}>
							<T>Mobile apiary</T>
						</option>
					</select>

					<Button type="submit" color="green">
						<T>Create</T>
					</Button>
					<Button
						onClick={() => {
							setLocateRequest((count) => count + 1)
						}}
					>
						<LocationMarker />

						<T>Locate me</T>
					</Button>
				</form>
				{!locationSet && (
					<p className={style.locationHint} role="status">
						<T>
							Set the apiary location: drag the marker on the map or press
							"Locate me"
						</T>
					</p>
				)}
			</div>

			<Map
				lat={lat}
				lng={lng}
				locateRequest={locateRequest}
				onMarkerSet={(coords) => {
					setLocationSet(true)
					setLat(coords.lat)
					setLng(coords.lng)
				}}
			/>
		</div>
	)
}
