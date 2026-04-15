import { User } from "../../pages/Users/useUsers";

interface UserAddressCardProps {
  user: User;
}

export default function UserAddressCard({ user }: UserAddressCardProps) {
  const cityName =
    user.user_details?.city?.city_name ||
    (user.user_details?.city_id ? `City #${user.user_details.city_id}` : "-");
  const stateName =
    user.user_details?.state?.state_name ||
    (user.user_details?.state_id ? `State #${user.user_details.state_id}` : "-");

  return (
    <div className="p-5 border border-gray-200 rounded-2xl dark:border-gray-800 lg:p-6">
      <div>
        <h4 className="text-lg font-semibold text-gray-800 dark:text-white/90 lg:mb-6">Address</h4>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-7 2xl:gap-x-32">
          <div className="lg:col-span-2">
            <p className="mb-2 text-xs leading-normal text-gray-500 dark:text-gray-400">Address Line 1</p>
            <p className="text-sm font-medium text-gray-800 dark:text-white/90">{user.user_details?.address1 || "-"}</p>
          </div>

          <div className="lg:col-span-2">
            <p className="mb-2 text-xs leading-normal text-gray-500 dark:text-gray-400">Address Line 2</p>
            <p className="text-sm font-medium text-gray-800 dark:text-white/90">{user.user_details?.address2 || "-"}</p>
          </div>

          <div>
            <p className="mb-2 text-xs leading-normal text-gray-500 dark:text-gray-400">City</p>
            <p className="text-sm font-medium text-gray-800 dark:text-white/90">{cityName}</p>
          </div>

          <div>
            <p className="mb-2 text-xs leading-normal text-gray-500 dark:text-gray-400">State</p>
            <p className="text-sm font-medium text-gray-800 dark:text-white/90">{stateName}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
