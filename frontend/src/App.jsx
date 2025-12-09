import React, { useEffect, useState, useRef, useMemo } from 'react'
import mapboxgl from 'mapbox-gl'
import MapboxDraw from '@mapbox/mapbox-gl-draw'
import axios from 'axios'
import {
	AreaChart,
	Area,
	XAxis,
	YAxis,
	CartesianGrid,
	Tooltip,
	ResponsiveContainer,
} from 'recharts'
import { format } from 'date-fns'
import { ru } from 'date-fns/locale'
import {
	Sprout,
	Droplets,
	ThermometerSun,
	Ruler,
	Loader2,
	Plus,
	X,
	Map as MapIcon,
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'

// --- CONFIG ---
const API_URL = 'http://localhost:8000'
mapboxgl.accessToken =
	'pk.eyJ1IjoibWFjcXdlMWVxd2R3IiwiYSI6ImNtaXk1bjA2dTA5eXIzaHNkODFvaDY4MXAifQ.EbMVj59LK9XGOTtdKzkQSQ' // <-- ВСТАВЬ СВОЙ ТОКЕН

function App() {
	// --- STATE ---
	const mapContainer = useRef(null)
	const map = useRef(null)
	const draw = useRef(null) // Инструмент рисования

	const [fields, setFields] = useState([])
	const [selectedField, setSelectedField] = useState(null)
	const [analytics, setAnalytics] = useState(null)
	const [isLoadingAnalytics, setIsLoadingAnalytics] = useState(false)

	// Модалка создания
	const [isModalOpen, setIsModalOpen] = useState(false)
	const [newFieldGeometry, setNewFieldGeometry] = useState(null)
	const [formData, setFormData] = useState({ name: '', crop_type: 'wheat' })

	// --- INIT MAP ---
	useEffect(() => {
		if (map.current) return

		map.current = new mapboxgl.Map({
			container: mapContainer.current,
			style: 'mapbox://styles/mapbox/satellite-v9', // Спутник
			center: [38.975, 45.025], // Краснодар
			zoom: 12,
			projection: 'globe',
		})

		// Добавляем инструмент рисования
		draw.current = new MapboxDraw({
			displayControlsDefault: false,
			controls: {
				polygon: true,
				trash: true,
			},
			defaultMode: 'simple_select',
		})
		map.current.addControl(draw.current, 'top-right')

		map.current.on('load', () => {
			fetchFields()
		})

		// Слушаем событие: "Пользователь нарисовал фигуру"
		map.current.on('draw.create', e => {
			const geometry = e.features[0].geometry
			setNewFieldGeometry(geometry)
			setIsModalOpen(true) // Открываем форму
		})

		// Удаляем нарисованное, если модалку закрыли без сохранения
		map.current.on('draw.delete', () => {
			setNewFieldGeometry(null)
		})
	}, [])

	// --- API ACTIONS ---

	// 1. Получить список полей и нарисовать их
	const fetchFields = async () => {
		try {
			const res = await axios.get(`${API_URL}/fields/`)
			setFields(res.data)
			renderFieldsOnMap(res.data)
		} catch (e) {
			console.error(e)
		}
	}

	// 2. Получить аналитику (Погода + Влага)
	const fetchAnalytics = async field => {
		setSelectedField(field)
		setAnalytics(null)
		setIsLoadingAnalytics(true)
		try {
			const res = await axios.get(`${API_URL}/fields/${field.id}/analytics`)
			setAnalytics(res.data)
		} catch (e) {
			console.error(e)
		} finally {
			setIsLoadingAnalytics(false)
		}
	}

	// 3. Создать поле
	const handleCreateField = async e => {
		e.preventDefault()
		if (!newFieldGeometry) return

		try {
			const payload = {
				name: formData.name,
				crop_type: formData.crop_type,
				geometry: newFieldGeometry, // GeoJSON с карты
			}

			const res = await axios.post(`${API_URL}/fields/`, payload)

			// Успех
			setIsModalOpen(false)
			setFormData({ name: '', crop_type: 'wheat' })
			draw.current.deleteAll() // Очищаем рисовалку

			// Обновляем карту
			await fetchFields()
			// Сразу выбираем созданное поле
			fetchAnalytics(res.data)
		} catch (e) {
			alert('Ошибка при создании поля')
			console.error(e)
		}
	}

	// --- MAP HELPERS ---
	const renderFieldsOnMap = fieldsList => {
		if (!map.current) return

		fieldsList.forEach(field => {
			const id = `field-${field.id}`
			if (map.current.getSource(id)) return

			// Источник
			map.current.addSource(id, { type: 'geojson', data: field.geometry })

			// Заливка
			map.current.addLayer({
				id: `${id}-fill`,
				type: 'fill',
				source: id,
				paint: {
					'fill-color': '#4ade80', // green-400
					'fill-opacity': 0.3,
				},
			})

			// Обводка
			map.current.addLayer({
				id: `${id}-line`,
				type: 'line',
				source: id,
				paint: {
					'line-color': '#fff',
					'line-width': 2,
				},
			})

			// Клик
			map.current.on('click', `${id}-fill`, () => fetchAnalytics(field))

			// Курсор
			map.current.on(
				'mouseenter',
				`${id}-fill`,
				() => (map.current.getCanvas().style.cursor = 'pointer')
			)
			map.current.on(
				'mouseleave',
				`${id}-fill`,
				() => (map.current.getCanvas().style.cursor = '')
			)
		})
	}

	// Отмена создания
	const cancelCreation = () => {
		setIsModalOpen(false)
		draw.current.deleteAll()
		setNewFieldGeometry(null)
	}

	const startDrawing = () => {
		draw.current.changeMode('draw_polygon')
	}

	// --- RENDER ---
	return (
		<div className='flex h-screen w-screen bg-slate-900 font-sans text-slate-100 overflow-hidden relative'>
			{/* ЛЕВАЯ ПАНЕЛЬ: АНАЛИТИКА */}
			<aside className='w-[420px] h-full glass-panel z-20 flex flex-col border-r border-slate-700/50 absolute left-0 top-0 pointer-events-auto shadow-2xl'>
				{/* Header */}
				<div className='p-6 border-b border-slate-700/50'>
					<h1 className='text-2xl font-bold flex items-center gap-3 bg-gradient-to-r from-green-400 to-emerald-600 bg-clip-text text-transparent'>
						<Sprout className='text-green-500' /> AgroFlow AI
					</h1>
					<p className='text-xs text-slate-400 mt-1'>
						Система мониторинга влажности почвы
					</p>
				</div>

				{/* Content */}
				<div className='flex-1 overflow-y-auto p-6 scrollbar-thin'>
					{!selectedField ? (
						<div className='flex flex-col items-center justify-center h-full text-slate-500 opacity-60'>
							<MapIcon size={48} className='mb-4' />
							<p>Выберите поле на карте</p>
							<p className='text-sm'>или создайте новое</p>
						</div>
					) : (
						<div className='space-y-6 animate-in fade-in slide-in-from-left-4 duration-500'>
							{/* Заголовок поля */}
							<div>
								<h2 className='text-2xl font-bold text-white'>
									{selectedField.name}
								</h2>
								<div className='flex items-center gap-2 mt-2'>
									<span className='px-2 py-0.5 rounded text-xs font-semibold bg-slate-700 text-slate-300 uppercase'>
										{selectedField.crop_type}
									</span>
									<span className='text-xs text-slate-500'>
										ID: {selectedField.id.slice(0, 8)}...
									</span>
								</div>
							</div>

							{isLoadingAnalytics ? (
								<div className='flex justify-center py-10'>
									<Loader2 className='animate-spin text-green-500' size={32} />
								</div>
							) : analytics ? (
								<>
									{/* Главный виджет: Влажность */}
									<div className='relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700 p-6 shadow-lg'>
										<div className='flex justify-between items-start z-10 relative'>
											<span className='text-slate-400 text-sm font-medium flex items-center gap-2'>
												<Droplets size={16} className='text-blue-500' />{' '}
												Влажность почвы
											</span>
											<span
												className={`px-2 py-1 rounded-full text-xs font-bold uppercase ${
													analytics.analytics.status === 'ok'
														? 'bg-green-500/20 text-green-400'
														: analytics.analytics.status === 'warning'
														? 'bg-orange-500/20 text-orange-400'
														: 'bg-red-500/20 text-red-400'
												}`}
											>
												{analytics.analytics.status}
											</span>
										</div>

										<div className='mt-4 flex items-baseline gap-2 z-10 relative'>
											<span className='text-6xl font-bold text-white tracking-tight'>
												{analytics.analytics.moisture_percent}%
											</span>
											<span className='text-slate-400 text-sm'>
												/ {analytics.analytics.water_mm} мм
											</span>
										</div>

										{/* Декоративная капля на фоне */}
										<Droplets className='absolute -bottom-4 -right-4 text-blue-500/10 w-32 h-32 rotate-12' />
									</div>

									{/* Рекомендация */}
									<div className='p-4 rounded-xl bg-slate-800/50 border border-slate-700/50'>
										<p className='text-sm leading-relaxed text-slate-200'>
											<span className='text-green-400 font-bold mr-2'>
												Совет:
											</span>
											{analytics.analytics.recommendation}
										</p>
									</div>

									{/* График */}
									<div className='pt-4 border-t border-slate-800'>
										<h3 className='text-sm font-medium text-slate-400 mb-4 flex items-center gap-2'>
											<ThermometerSun size={16} /> Динамика температуры
										</h3>
										<div className='h-48 w-full'>
											<ResponsiveContainer width='100%' height='100%'>
												<AreaChart data={analytics.weather_history}>
													<defs>
														<linearGradient
															id='colorTemp'
															x1='0'
															y1='0'
															x2='0'
															y2='1'
														>
															<stop
																offset='5%'
																stopColor='#f59e0b'
																stopOpacity={0.3}
															/>
															<stop
																offset='95%'
																stopColor='#f59e0b'
																stopOpacity={0}
															/>
														</linearGradient>
													</defs>
													<CartesianGrid
														strokeDasharray='3 3'
														stroke='#1e293b'
														vertical={false}
													/>
													<XAxis
														dataKey='dt'
														tickFormatter={str =>
															format(new Date(str), 'd MMM', { locale: ru })
														}
														stroke='#64748b'
														fontSize={10}
														axisLine={false}
														tickLine={false}
													/>
													<YAxis
														stroke='#64748b'
														fontSize={10}
														axisLine={false}
														tickLine={false}
														unit='°'
													/>
													<Tooltip
														contentStyle={{
															backgroundColor: '#0f172a',
															borderColor: '#334155',
															color: '#fff',
															borderRadius: '8px',
														}}
														labelFormatter={l =>
															format(new Date(l), 'd MMMM yyyy', { locale: ru })
														}
													/>
													<Area
														type='monotone'
														dataKey='temp'
														stroke='#f59e0b'
														strokeWidth={2}
														fill='url(#colorTemp)'
													/>
												</AreaChart>
											</ResponsiveContainer>
										</div>
									</div>
								</>
							) : null}
						</div>
					)}
				</div>

				{/* Footer Actions */}
				<div className='p-6 border-t border-slate-700/50 bg-slate-900/50'>
					<button
						onClick={startDrawing}
						className='w-full flex items-center justify-center gap-2 bg-green-600 hover:bg-green-500 text-white py-3 rounded-xl font-semibold transition-all shadow-lg shadow-green-900/20 active:scale-95'
					>
						<Plus size={20} /> Добавить поле
					</button>
					<p className='text-center text-[10px] text-slate-500 mt-2'>
						Нажмите кнопку, затем обведите контур на карте
					</p>
				</div>
			</aside>

			{/* КАРТА */}
			<div ref={mapContainer} className='absolute inset-0 z-0 bg-slate-900' />

			{/* МОДАЛКА СОЗДАНИЯ */}
			<AnimatePresence>
				{isModalOpen && (
					<motion.div
						initial={{ opacity: 0 }}
						animate={{ opacity: 1 }}
						exit={{ opacity: 0 }}
						className='absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm'
					>
						<motion.div
							initial={{ scale: 0.9, y: 20 }}
							animate={{ scale: 1, y: 0 }}
							exit={{ scale: 0.9, y: 20 }}
							className='bg-slate-800 p-8 rounded-2xl shadow-2xl w-96 border border-slate-700'
						>
							<div className='flex justify-between items-center mb-6'>
								<h2 className='text-xl font-bold text-white'>Новое поле</h2>
								<button
									onClick={cancelCreation}
									className='text-slate-400 hover:text-white'
								>
									<X size={20} />
								</button>
							</div>

							<form onSubmit={handleCreateField} className='space-y-4'>
								<div>
									<label className='block text-sm font-medium text-slate-400 mb-1'>
										Название
									</label>
									<input
										type='text'
										required
										autoFocus
										placeholder='Например: Участок у реки'
										className='w-full bg-slate-900 border border-slate-600 rounded-lg p-3 text-white focus:ring-2 focus:ring-green-500 outline-none transition-all'
										value={formData.name}
										onChange={e =>
											setFormData({ ...formData, name: e.target.value })
										}
									/>
								</div>

								<div>
									<label className='block text-sm font-medium text-slate-400 mb-1'>
										Культура
									</label>
									<select
										className='w-full bg-slate-900 border border-slate-600 rounded-lg p-3 text-white focus:ring-2 focus:ring-green-500 outline-none'
										value={formData.crop_type}
										onChange={e =>
											setFormData({ ...formData, crop_type: e.target.value })
										}
									>
										<option value='wheat'>🌾 Пшеница (Wheat)</option>
										<option value='corn'>🌽 Кукуруза (Corn)</option>
										<option value='soy'>🌱 Соя (Soy)</option>
									</select>
								</div>

								<div className='pt-2 flex gap-3'>
									<button
										type='button'
										onClick={cancelCreation}
										className='flex-1 py-3 bg-slate-700 hover:bg-slate-600 text-white rounded-lg font-medium transition-colors'
									>
										Отмена
									</button>
									<button
										type='submit'
										className='flex-1 py-3 bg-green-600 hover:bg-green-500 text-white rounded-lg font-bold shadow-lg shadow-green-900/20 transition-all'
									>
										Создать
									</button>
								</div>
							</form>
						</motion.div>
					</motion.div>
				)}
			</AnimatePresence>
		</div>
	)
}

export default App
