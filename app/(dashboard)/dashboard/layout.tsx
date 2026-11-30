// import TopBar from "@/components/dashboard/TopBar";
import WatchList from "@/components/dashboard/WatchList";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="h-screen flex flex-col bg-white">
      {/* <TopBar /> */}

      <div className="flex flex-1 overflow-hidden">
        {/* <aside className="w-[320px] border-r border-[#eee]">
          <WatchList />
        </aside> */}

        <main className="flex-1 overflow-y-auto p-8">
          {children}
        </main>
      </div>
    </div>
  );
}