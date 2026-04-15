import { User } from "../../pages/Users/useUsers";

interface UserMetaCardProps {
  user: User;
}

export default function UserMetaCard({ user }: UserMetaCardProps) {
  const fullName =
    user.name ||
    `${user.user_details?.firstname || ""} ${user.user_details?.lastname || ""}`.trim() ||
    "-";
  const cityName = user.user_details?.city?.city_name;
  const stateName = user.user_details?.state?.state_name;
  const location = [cityName, stateName].filter(Boolean).join(", ") || "-";
  const avatar = user.user_details?.image || "/images/user/owner.png";
  const bio = user.user_details?.bio || "-";

  return (
    <div className="p-5 border border-gray-200 rounded-2xl dark:border-gray-800 lg:p-6">
      <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-col items-center w-full gap-6 xl:flex-row">
          <div className="w-20 h-20 overflow-hidden border border-gray-200 rounded-full dark:border-gray-800">
            <img src={avatar} alt="user" className="h-full w-full object-cover" />
          </div>
          <div>
            <h4 className="mb-2 text-lg font-semibold text-center text-gray-800 dark:text-white/90 xl:text-left">
              {fullName}
            </h4>
            <div className="flex flex-col items-center gap-1 text-center xl:flex-row xl:gap-3 xl:text-left">
              <p className="text-sm text-gray-500 dark:text-gray-400">{bio}</p>
              <div className="hidden h-3.5 w-px bg-gray-300 dark:bg-gray-700 xl:block"></div>
              <p className="text-sm text-gray-500 dark:text-gray-400">{location}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
