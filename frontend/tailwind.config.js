/** @type {import('tailwindcss').Config} */
export default {
	content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
	theme: {
		extend: {
			colors: {
				agro: {
					dark: '#0f172a',
					panel: 'rgba(30, 41, 59, 0.85)',
					green: '#22c55e',
					accent: '#3b82f6',
				},
			},
		},
	},
	plugins: [],
}
