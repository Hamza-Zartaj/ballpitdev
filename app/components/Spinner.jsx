export function Spinner() {
	return (
		<div className="flex justify-center items-center w-full min-h-screen" role="status" aria-label="Loading">
			<div className="animate-spin rounded-full h-12 w-12 border-4 border-Primary-800 border-t-Primary-500"></div>
		</div>
	);
}
