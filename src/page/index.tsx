import React, { Suspense, useEffect } from 'react'
import { Navigate, Routes, Route, useNavigate, useParams } from 'react-router'

import { isLoggedIn } from '../user'
import styles from './index.module.less'
import {
	saveRedirectAfterLogin,
	takeRedirectAfterLogin,
} from '@/shared/redirectAfterLogin'

import ProfessionalTierGate from '@/shared/professionalTierGate'
import HobbyistTierGate from '@/shared/hobbyistTierGate'

const Menu = React.lazy(() => import('../shared/menu'))
const MinimizedUploadProgress = React.lazy(
	() => import('../shared/minimizedUploadProgress')
)
const AIAdvisorDrawer = React.lazy(() => import('../shared/aiAdvisorDrawer'))

const ApiaryCreate = React.lazy(() => import('./apiaryCreate'))
const ApiaryEditForm = React.lazy(() => import('./apiaryEdit'))
const ApiaryView = React.lazy(() => import('./apiaryView'))
const ApiaryList = React.lazy(() => import('./apiaryList'))
const ApiaryMapPage = React.lazy(() => import('./apiaryMap'))
const HiveCreateForm = React.lazy(() => import('./hiveCreate'))
const HiveEditView = React.lazy(() => import('./hiveEdit'))
const CanvasEditView = React.lazy(
	() => import('./hiveEdit/frame/canvasEditView')
)
const HiveGeneralEditPage = React.lazy(() => import('./hiveGeneralEdit'))
const AccountEdit = React.lazy(() => import('./accountEdit'))
const AccountBilling = React.lazy(() => import('./accountBilling'))
const AccountTokens = React.lazy(() => import('./accountTokens'))
const AccountAuth = React.lazy(() => import('./accountAuth'))
const AccountRegister = React.lazy(() => import('./accountRegister'))
const AccountForgotPassword = React.lazy(
	() => import('./accountForgotPassword')
)
const AccountResetPassword = React.lazy(() => import('./accountResetPassword'))
const InspectionsPage = React.lazy(() => import('./inspections'))
const PhotoInspectionPage = React.lazy(
	() => import('./inspections/photoInspection')
)
const FieldHivesPage = React.lazy(() => import('./inspections/fieldHives'))
const FieldInspectionPage = React.lazy(() => import('./fieldInspection'))
const InspectionShare = React.lazy(() => import('./inspectionShare'))
const AlertConfig = React.lazy(() => import('./alertConfig'))
const HiveTransferPage = React.lazy(() => import('./hiveTransfer'))
const TimeView = React.lazy(() => import('./time'))
const ComparePage = React.lazy(() => import('./compare'))
const CalendarPage = React.lazy(() => import('./calendar'))
const AIAdvisorPage = React.lazy(() => import('./aiAdvisor'))
const DesignSystemPage = React.lazy(() => import('./designSystem'))
const DevicesPage = React.lazy(() => import('./devices'))
const DevicesCreatePage = React.lazy(() => import('./devicesCreate'))
const DeviceViewPage = React.lazy(() => import('./deviceView'))
const DeviceEditPage = React.lazy(() => import('./deviceEdit'))
const WarehousePage = React.lazy(() => import('./warehouse'))
const WarehouseHarvestsPage = React.lazy(() => import('./warehouse/harvests'))
const WarehouseItemViewPage = React.lazy(() => import('./warehouse/itemView'))
const WarehouseQueensPage = React.lazy(() => import('./warehouse/queens'))
const WarehouseQueenDetectorPage = React.lazy(
	() => import('./warehouse/queenDetector')
)
const WarehouseQueensCreatePage = React.lazy(
	() => import('./warehouse/queensCreate')
)
const WarehouseBoxSystemsPage = React.lazy(
	() => import('./warehouse/boxSystems')
)
const WarehouseBoxSystemCreatePage = React.lazy(
	() => import('./warehouse/boxSystemCreate')
)
const WarehouseBoxSystemEditPage = React.lazy(
	() => import('./warehouse/boxSystemEdit')
)

function LoggedInPage({ children, fullScreen = false }) {
	const navigate = useNavigate()
	const loggedIn = isLoggedIn()

	useEffect(() => {
		if (!loggedIn) {
			// store the current location so we can redirect back after login
			saveRedirectAfterLogin(window.location.pathname)
			navigate('/account/authenticate', { replace: true })
			return
		}

		// WHY here too: registration and Google login reload the app on a fixed page
		const path = takeRedirectAfterLogin()
		if (path && path !== window.location.pathname) {
			navigate(path, { replace: true })
		}
	}, [navigate, loggedIn])

	if (!loggedIn) return null

	return fullScreen ? children : <PageWithMenu>{children}</PageWithMenu>
}

function OldFieldInspectionRedirect() {
	const { apiaryId, hiveId } = useParams()
	return <Navigate to={`/inspections/field/${apiaryId}/${hiveId}`} replace />
}

function PageWithMenu({ children }) {
	const [isSidebarCollapsed, setSidebarCollapsed] = React.useState(false)

	return (
		<div
			className={
				isSidebarCollapsed
					? `${styles.pageShell} ${styles.pageShellCollapsed}`
					: styles.pageShell
			}
			data-sidebar-collapsed={isSidebarCollapsed ? 'true' : 'false'}
		>
			<Menu
				isLoggedIn={isLoggedIn()}
				isSidebarCollapsed={isSidebarCollapsed}
				onSidebarToggle={() => setSidebarCollapsed((collapsed) => !collapsed)}
			/>
			<MinimizedUploadProgress />
			<AIAdvisorDrawer />
			<div className={styles.mainColumn}>
				<div className={styles.content}>{children}</div>
			</div>
		</div>
	)
}

function LoggedOutPage({ children }) {
	const navigate = useNavigate()

	if (isLoggedIn()) {
		useEffect(() => {
			// redirect to last attempt as anonymous user
			navigate(takeRedirectAfterLogin() || '/apiaries', { replace: true })
		}, [navigate])
		return null
	}

	return children
}

function RouteFallback() {
	return (
		<div style={{ minHeight: '100vh', background: 'var(--surface, white)' }} />
	)
}

export default function Page() {
	return (
		<Suspense fallback={<RouteFallback />}>
			<Routes>
				<Route
					path="/account/authenticate"
					element={
						<LoggedOutPage>
							<AccountAuth />
						</LoggedOutPage>
					}
				/>
				<Route
					path="/account/register"
					element={
						<LoggedOutPage>
							<AccountRegister />
						</LoggedOutPage>
					}
				/>
				<Route
					path="/account/forgot-password"
					element={
						<LoggedOutPage>
							<AccountForgotPassword />
						</LoggedOutPage>
					}
				/>
				<Route
					path="/account/reset-password"
					element={
						<LoggedOutPage>
							<AccountResetPassword />
						</LoggedOutPage>
					}
				/>

				{/* Public reference page so contributors can inspect shared UI components without app data. */}
				<Route path="/design-system" element={<DesignSystemPage />} />

				<Route
					path="/calendar"
					element={
						<LoggedInPage>
							<CalendarPage />
						</LoggedInPage>
					}
				/>
				<Route
					path="/inspections"
					element={
						<LoggedInPage>
							<InspectionsPage />
						</LoggedInPage>
					}
				/>
				<Route
					path="/inspections/photos"
					element={
						<LoggedInPage>
							<PhotoInspectionPage />
						</LoggedInPage>
					}
				/>
				<Route
					path="/inspections/field"
					element={
						<LoggedInPage>
							<FieldHivesPage />
						</LoggedInPage>
					}
				/>
				<Route
					path="/inspections/field/:apiaryId/:hiveId"
					element={
						<LoggedInPage fullScreen>
							<FieldInspectionPage />
						</LoggedInPage>
					}
				/>
				<Route
					path="/inspections/new"
					element={<Navigate to="/inspections" replace />}
				/>
				<Route
					path="/insights"
					element={
						<LoggedInPage>
							<ProfessionalTierGate blockWheel>
								<TimeView />
							</ProfessionalTierGate>
						</LoggedInPage>
					}
				/>
				<Route
					path="/insights/compare"
					element={
						<LoggedInPage>
							<ProfessionalTierGate>
								<ComparePage />
							</ProfessionalTierGate>
						</LoggedInPage>
					}
				/>
				<Route
					path="/devices"
					element={
						<LoggedInPage>
							<ProfessionalTierGate>
								<DevicesPage />
							</ProfessionalTierGate>
						</LoggedInPage>
					}
				/>
				<Route
					path="/devices/add"
					element={
						<LoggedInPage>
							<ProfessionalTierGate>
								<DevicesCreatePage />
							</ProfessionalTierGate>
						</LoggedInPage>
					}
				/>
				<Route
					path="/devices/:id/edit"
					element={
						<LoggedInPage>
							<ProfessionalTierGate>
								<DeviceEditPage />
							</ProfessionalTierGate>
						</LoggedInPage>
					}
				/>
				<Route
					path="/devices/:id"
					element={
						<LoggedInPage>
							<ProfessionalTierGate>
								<DeviceViewPage />
							</ProfessionalTierGate>
						</LoggedInPage>
					}
				/>
				<Route
					path="/warehouse"
					element={
						<LoggedInPage>
							<HobbyistTierGate>
								<WarehousePage />
							</HobbyistTierGate>
						</LoggedInPage>
					}
				/>
				<Route
					path="/warehouse/harvests"
					element={
						<LoggedInPage>
							<HobbyistTierGate>
								<WarehouseHarvestsPage />
							</HobbyistTierGate>
						</LoggedInPage>
					}
				/>
				<Route
					path="/warehouse/queens"
					element={
						<LoggedInPage>
							<HobbyistTierGate>
								<WarehouseQueensPage />
							</HobbyistTierGate>
						</LoggedInPage>
					}
				/>
				<Route
					path="/warehouse/queens/detect"
					element={
						<LoggedInPage>
							<WarehouseQueenDetectorPage />
						</LoggedInPage>
					}
				/>
				<Route
					path="/warehouse/queens/create"
					element={
						<LoggedInPage>
							<HobbyistTierGate>
								<WarehouseQueensCreatePage />
							</HobbyistTierGate>
						</LoggedInPage>
					}
				/>
				<Route
					path="/warehouse/box-systems"
					element={
						<LoggedInPage>
							<HobbyistTierGate>
								<WarehouseBoxSystemsPage />
							</HobbyistTierGate>
						</LoggedInPage>
					}
				/>
				<Route
					path="/warehouse/box-systems/create"
					element={
						<LoggedInPage>
							<HobbyistTierGate>
								<WarehouseBoxSystemCreatePage />
							</HobbyistTierGate>
						</LoggedInPage>
					}
				/>
				<Route
					path="/warehouse/box-systems/:id"
					element={
						<LoggedInPage>
							<HobbyistTierGate>
								<WarehouseBoxSystemEditPage />
							</HobbyistTierGate>
						</LoggedInPage>
					}
				/>
				<Route
					path="/warehouse/:moduleType"
					element={
						<LoggedInPage>
							<HobbyistTierGate>
								<WarehouseItemViewPage />
							</HobbyistTierGate>
						</LoggedInPage>
					}
				/>

				<Route
					path="/apiaries/create"
					element={
						<LoggedInPage>
							<ApiaryCreate />
						</LoggedInPage>
					}
				/>
				<Route
					path="/apiaries/map"
					element={
						<LoggedInPage>
							<ProfessionalTierGate>
								<ApiaryMapPage />
							</ProfessionalTierGate>
						</LoggedInPage>
					}
				/>
				<Route
					path="/apiaries/:id"
					element={
						<LoggedInPage>
							<ApiaryView />
						</LoggedInPage>
					}
				/>
				<Route
					path="/apiaries/edit/:id/:tab?/:hiveId?"
					element={
						<LoggedInPage>
							<ApiaryEditForm />
						</LoggedInPage>
					}
				/>
				<Route
					path="/"
					element={
						<LoggedInPage>
							<ApiaryList />
						</LoggedInPage>
					}
				/>
				<Route
					path="/apiaries/"
					element={
						<LoggedInPage>
							<ApiaryList />
						</LoggedInPage>
					}
				/>

				<Route
					path="/apiaries/:id/hives/add"
					element={
						<LoggedInPage>
							<HiveCreateForm />
						</LoggedInPage>
					}
				/>

				<Route
					path="/apiaries/:apiaryId/hives/:hiveId/edit"
					element={
						<LoggedInPage>
							<HiveGeneralEditPage />
						</LoggedInPage>
					}
				/>
				<Route
					path="/apiaries/:apiaryId/hives/:hiveId"
					element={
						<LoggedInPage>
							<HiveEditView />
						</LoggedInPage>
					}
				/>
				<Route
					path="/apiaries/:apiaryId/hives/:hiveId/inspect"
					element={
						<LoggedInPage>
							<OldFieldInspectionRedirect />
						</LoggedInPage>
					}
				/>
				<Route
					path="/apiaries/:apiaryId/hives/:hiveId/treatments/"
					element={
						<LoggedInPage>
							<HiveEditView />
						</LoggedInPage>
					}
				/>
				<Route
					path="/apiaries/:apiaryId/hives/:hiveId/inspections/"
					element={
						<LoggedInPage>
							<HiveEditView />
						</LoggedInPage>
					}
				/>
				<Route
					path="/apiaries/:apiaryId/hives/:hiveId/metrics/"
					element={
						<LoggedInPage>
							<HiveEditView />
						</LoggedInPage>
					}
				/>
				<Route
					path="/ai-advisor"
					element={
						<LoggedInPage>
							<AIAdvisorPage />
						</LoggedInPage>
					}
				/>

				<Route
					path="/apiaries/:apiaryId/hives/:hiveId/box/:boxId"
					element={
						<LoggedInPage>
							<HiveEditView />
						</LoggedInPage>
					}
				/>
				<Route
					path="/apiaries/:apiaryId/hives/:hiveId/box/:boxId/frame/:frameId"
					element={
						<LoggedInPage>
							<HiveEditView />
						</LoggedInPage>
					}
				/>
				<Route
					path="/apiaries/:apiaryId/hives/:hiveId/box/:boxId/frame/:frameId/:frameSideId"
					element={
						<LoggedInPage>
							<HiveEditView />
						</LoggedInPage>
					}
				/>
				<Route
					path="/apiaries/:apiaryId/hives/:hiveId/box/:boxId/frame/:frameId/:frameSideId/canvas-edit"
					element={
						<LoggedInPage>
							<CanvasEditView />
						</LoggedInPage>
					}
				/>

				<Route
					path="/apiaries/:apiaryId/hives/:hiveId/inspections/:inspectionId"
					element={
						<LoggedInPage>
							<HiveEditView />
						</LoggedInPage>
					}
				/>

				{/* Render InspectionShare directly without the standard Menu */}
				<Route
					path="/apiaries/:apiaryId/hives/:hiveId/inspections/:inspectionId/share/:shareToken"
					element={<InspectionShare />}
				/>

				<Route
					path="/hive-transfer/:token"
					element={
						<LoggedInPage>
							<HiveTransferPage />
						</LoggedInPage>
					}
				/>

				<Route
					path="/account"
					element={
						<LoggedInPage>
							<AccountEdit />
						</LoggedInPage>
					}
				/>
				<Route
					path="/account/billing"
					element={
						<LoggedInPage>
							<AccountBilling />
						</LoggedInPage>
					}
				/>
				<Route
					path="/account/billing/:stripeStatus"
					element={
						<LoggedInPage>
							<AccountBilling />
						</LoggedInPage>
					}
				/>
				<Route
					path="/account/tokens"
					element={
						<LoggedInPage>
							<AccountTokens />
						</LoggedInPage>
					}
				/>
				<Route
					path="/account/:stripeStatus"
					element={
						<LoggedInPage>
							<AccountBilling />
						</LoggedInPage>
					}
				/>

				<Route
					path="/alert-config"
					element={
						<LoggedInPage>
							<ProfessionalTierGate>
								<AlertConfig section="history" />
							</ProfessionalTierGate>
						</LoggedInPage>
					}
				/>
				<Route
					path="/alert-config/channels"
					element={
						<LoggedInPage>
							<ProfessionalTierGate>
								<AlertConfig section="channels" />
							</ProfessionalTierGate>
						</LoggedInPage>
					}
				/>
				<Route
					path="/alert-config/rules"
					element={
						<LoggedInPage>
							<ProfessionalTierGate>
								<AlertConfig section="rules" />
							</ProfessionalTierGate>
						</LoggedInPage>
					}
				/>
			</Routes>
		</Suspense>
	)
}
