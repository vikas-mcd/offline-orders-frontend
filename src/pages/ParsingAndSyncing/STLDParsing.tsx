import React, { useEffect, useState } from 'react';
import axios from 'axios';

interface SyncStatus {
  business_date: string;
  is_synced: boolean;
  status: string | null;
}

interface Store {
  store_code: string;
  location_name: string;
  sync: SyncStatus[];
}

interface ParsingData {
  month_year: string;
  days: string[];
  stores: Store[];
}

const statusColor = (sync: SyncStatus) => {
  if (!sync.is_synced && sync.status === null) return 'bg-gray-300';
  if (sync.is_synced && sync.status === 'FAILED') return 'bg-red-400';
  if (sync.is_synced && sync.status === 'SUCCESS') return 'bg-green-400';
  return 'bg-gray-100';
};

const STLDParsing: React.FC = () => {
  const [data, setData] = useState<ParsingData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axios.post('/dashboard/stld-parsing', { month_year: '042026' })
      .then(res => setData(res.data))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div>Loading...</div>;
  if (!data) return <div>No data available</div>;

  return (
    <div className="flex h-full">
      {/* Store List */}
      <div className="min-w-[220px] border-r bg-white">
        <div className="font-bold p-2 border-b">Store</div>
        {data.stores.map(store => (
          <div key={store.store_code} className="p-2 border-b text-sm">
            <div className="font-semibold">{store.location_name}</div>
            <div className="text-xs text-gray-500">{store.store_code}</div>
          </div>
        ))}
      </div>
      {/* Date Columns */}
      <div className="overflow-x-auto w-full">
        <div className="flex">
          {/* Dates Header */}
          <div className="flex">
            {data.days.map(day => (
              <div key={day} className="min-w-[60px] p-2 border-b text-center font-bold text-xs border-r bg-gray-50">
                {day.slice(6,8)}/{day.slice(4,6)}
              </div>
            ))}
          </div>
        </div>
        {/* Store Rows */}
        {data.stores.map(store => (
          <div key={store.store_code} className="flex">
            {store.sync.map((sync) => (
              <div
                key={sync.business_date}
                className={`min-w-[60px] h-10 flex items-center justify-center border-r border-b ${statusColor(sync)}`}
                title={sync.status || 'Not Synced'}
              >
                {sync.status === 'FAILED' && <span>✗</span>}
                {sync.status === 'SUCCESS' && <span>✓</span>}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
};

export default STLDParsing;
