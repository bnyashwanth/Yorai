import Link from "next/link";

export default function DashboardPage() {
  return (
    <div className="max-w-[1000px] w-full pt-0 pl-10 pr-10">
      
      {/* Sub Navigation */}
      <div className="flex gap-8 border-b border-[#eee] mb-8">
        <div className="py-3 border-b-2 border-[#f36616] text-[#f36616] font-medium text-[13px] cursor-pointer">
          Dashboard
        </div>
        <div className="py-3 text-[#444] hover:text-[#f36616] text-[13px] cursor-pointer transition-colors">
          Stock screener
        </div>
      </div>

      {/* Greeting */}
      <h1 className="text-[26px] font-normal text-[#444] mb-12">
        Hi, B N Yashwanth
      </h1>

      {/* Balances Section */}
      <div className="flex items-start border-b border-[#eee] pb-12 mb-12">
        
        {/* Equity Column */}
        <div className="flex-1 border-r border-[#eee] pr-12">
          <div className="flex items-center gap-2 mb-8">
            <svg className="w-5 h-5 text-[#444]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M11 3.055A9.001 9.001 0 1020.945 13H11V3.055z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z" /></svg>
            <h2 className="text-[17px] font-normal text-[#444]">Equity</h2>
          </div>
          
          <div className="flex gap-16">
            <div>
              <div className="text-[42px] font-light text-[#444] leading-none mb-2">0</div>
              <div className="text-[13px] text-[#9b9b9b]">Margin available</div>
            </div>
            
            <div className="flex flex-col justify-center gap-4 text-[13px]">
              <div className="flex justify-between w-40">
                <span className="text-[#9b9b9b]">Margins used</span>
                <span className="text-[#444]">0</span>
              </div>
              <div className="flex justify-between w-40">
                <span className="text-[#9b9b9b]">Opening balance</span>
                <span className="text-[#444]">0</span>
              </div>
              <Link href="#" className="text-[#387ed1] hover:text-[#2d66a9] flex items-center gap-1.5 mt-2 transition-colors">
                <div className="w-[5px] h-[5px] rounded-full border border-[#387ed1]"></div>
                View statement
              </Link>
            </div>
          </div>
        </div>

        {/* Commodity Column */}
        <div className="flex-1 pl-12">
          <div className="flex items-center gap-2 mb-8">
            <svg className="w-5 h-5 text-[#444]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm-1-13h2v6h-2zm0 8h2v2h-2z" /></svg>
            <h2 className="text-[17px] font-normal text-[#444]">Commodity</h2>
          </div>
          
          <div className="flex gap-16">
            <div>
              <div className="text-[42px] font-light text-[#444] leading-none mb-2">0</div>
              <div className="text-[13px] text-[#9b9b9b]">Margin available</div>
            </div>
            
            <div className="flex flex-col justify-center gap-4 text-[13px]">
              <div className="flex justify-between w-40">
                <span className="text-[#9b9b9b]">Margins used</span>
                <span className="text-[#444]">0</span>
              </div>
              <div className="flex justify-between w-40">
                <span className="text-[#9b9b9b]">Opening balance</span>
                <span className="text-[#444]">0</span>
              </div>
              <Link href="#" className="text-[#387ed1] hover:text-[#2d66a9] flex items-center gap-1.5 mt-2 transition-colors">
                <div className="w-[5px] h-[5px] rounded-full border border-[#387ed1]"></div>
                View statement
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Empty State & Referral Section */}
      <div className="flex items-start justify-between">
        
        {/* Main Empty State */}
        <div className="flex-1 flex flex-col items-center justify-center text-center mt-4">
          <svg className="w-24 h-24 text-[#e0e0e0] mb-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
          <p className="text-[#9b9b9b] text-[15px] max-w-md leading-relaxed mb-8">
            You don&apos;t have any stocks in your DEMAT yet. Get started with absolutely free equity investments.
          </p>
          <button className="bg-[#387ed1] hover:bg-[#2d66a9] text-white px-8 py-2.5 rounded font-medium text-[15px] transition-colors">
            Start investing
          </button>
        </div>

        {/* Referral Card */}
        <div className="w-[280px] bg-[#fafafa] border border-[#f0f0f0] rounded overflow-hidden p-6 relative ml-12">
          {/* Faint dotted border styling matching the screenshot card */}
          <div className="absolute inset-0 border-[1.5px] border-dashed border-[#e8e8e8] m-1 rounded-sm pointer-events-none"></div>
          
          <div className="relative z-10">
            <h3 className="text-[20px] font-medium text-[#444] leading-tight mb-3">
              Refer your<br />friends & family
            </h3>
            <p className="text-[13px] text-[#666] leading-relaxed mb-6">
              Earn 10% of their brokerage plus 300 reward points
            </p>
            <button className="bg-[#387ed1] hover:bg-[#2d66a9] text-white px-5 py-2 rounded text-[13px] font-medium transition-colors">
              Know more
            </button>
            
            {/* Simple CSS representation of the gift box illustration */}
            <div className="absolute -bottom-2 -right-4 w-28 h-28 opacity-90 transform rotate-[-15deg]">
              <div className="absolute bottom-4 right-8 w-16 h-16 bg-[#ffb74d] rounded-sm"></div>
              <div className="absolute bottom-4 right-14 w-4 h-16 bg-[#387ed1]"></div>
              <div className="absolute bottom-10 right-4 w-24 h-4 bg-[#387ed1]"></div>
              <div className="absolute top-2 right-12 w-6 h-6 bg-[#ffb74d] rounded-full"></div>
              <div className="absolute top-4 right-6 w-6 h-6 bg-[#ffb74d] rounded-full"></div>
            </div>
          </div>
        </div>
      </div>
      
    </div>
  );
}
