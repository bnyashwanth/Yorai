import { Building, Mail, ShieldCheck, User } from "lucide-react";
import { requireAuthenticatedAccount } from "@/lib/auth/session";

export default async function ProfilePage() {
  const { user, account } = await requireAuthenticatedAccount();
  const initials = user.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return (
    <div className="bg-white pb-10">
      <h2 className="text-[22px] font-medium text-[#424242] mb-6">
        Account &amp; Profile
      </h2>

      <div className="flex flex-col md:flex-row gap-8">
        <div className="w-full md:w-1/3">
          <div className="border border-[#eee] rounded-md p-6 text-center">
            <div className="w-24 h-24 bg-[#f3f7ff] text-[#387ed1] text-2xl rounded-full flex items-center justify-center font-medium mx-auto mb-4">
              {initials}
            </div>
            <h3 className="text-xl font-medium text-[#424242]">{user.name}</h3>
            <p className="text-sm text-[#9b9b9b] mb-4">{account.name}</p>

            <div className="inline-flex items-center space-x-1 px-3 py-1 bg-green-50 text-[#4caf50] rounded-full text-xs font-medium">
              <ShieldCheck size={14} />
              <span>{account.status}</span>
            </div>
          </div>

          <div className="border border-[#eee] rounded-md p-6 mt-6">
            <h4 className="text-sm font-medium text-[#424242] mb-4">
              Trading Account
            </h4>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-[#9b9b9b]">Type</span>
                <span className="text-[#424242]">{account.type}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#9b9b9b]">Base currency</span>
                <span className="text-[#424242]">{account.baseCurrency}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="w-full md:w-2/3 border border-[#eee] rounded-md p-8">
          <h3 className="text-lg font-medium text-[#424242] mb-6 border-b border-[#eee] pb-4">
            Personal Details
          </h3>

          <div className="space-y-6">
            <div className="flex items-start space-x-4">
              <User size={18} className="text-[#9b9b9b] mt-1" />
              <div>
                <p className="text-xs text-[#9b9b9b] mb-1">Name</p>
                <p className="text-sm text-[#424242] font-medium">{user.name}</p>
              </div>
            </div>

            <div className="flex items-start space-x-4">
              <Mail size={18} className="text-[#9b9b9b] mt-1" />
              <div>
                <p className="text-xs text-[#9b9b9b] mb-1">Email Address</p>
                <p className="text-sm text-[#424242] font-medium">{user.email}</p>
              </div>
            </div>
          </div>

          <h3 className="text-lg font-medium text-[#424242] mb-6 mt-10 border-b border-[#eee] pb-4">
            Account Details
          </h3>

          <div className="flex items-start space-x-4">
            <Building size={18} className="text-[#9b9b9b] mt-1" />
            <div>
              <p className="text-xs text-[#9b9b9b] mb-1">Account ID</p>
              <p className="text-sm text-[#424242] font-medium">
                {account._id.toString()}
              </p>
              <p className="text-xs text-[#9b9b9b] mt-1">{account.name}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
