/** The centred phone-width column every screen except the landing page sits in. */
export default function AppShell({ children }) {
  return (
    <div className="w-full flex justify-center sm:min-h-screen bg-zinc-100">
      <div className="relative flex w-full max-w-[528px] flex-col bg-white sm:shadow-sm overflow-hidden">
        {children}
      </div>
    </div>
  );
}
