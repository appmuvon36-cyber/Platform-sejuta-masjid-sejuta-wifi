'use client';

import { apiErrorMessage } from '@/lib/api/messages';
import { useResource } from '@/lib/api/useResource';
import { listCities, listDistricts, listProvinces, listVillages, type AreaItem } from '@sejuta/api-client';

export interface AreaSelection {
  province_code: string;
  city_code: string;
  district_code: string;
  village_code: string;
}

export const EMPTY_AREA: AreaSelection = { province_code: '', city_code: '', district_code: '', village_code: '' };

type Level = keyof AreaSelection;

const LEVELS: { key: Level; label: string; placeholder: string }[] = [
  { key: 'province_code', label: 'Provinsi', placeholder: 'Pilih provinsi' },
  { key: 'city_code', label: 'Kabupaten/Kota', placeholder: 'Pilih kabupaten/kota' },
  { key: 'district_code', label: 'Kecamatan', placeholder: 'Pilih kecamatan' },
  { key: 'village_code', label: 'Kelurahan/Desa', placeholder: 'Pilih kelurahan/desa' },
];

const SELECT_CLASS =
  'w-full max-w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-xs font-semibold disabled:opacity-60';

/**
 * Province → city → district → village selects fed by the official
 * Kemendagri codes (GET /public/geography/*). Changing a level clears the
 * levels below it. `depth` stops the cascade early (eligibility areas may be
 * a whole city or district).
 */
export function AreaCascadeSelect({
  value,
  onChange,
  depth = 'village_code',
  required = false,
  idPrefix = 'area',
}: {
  value: AreaSelection;
  onChange: (next: AreaSelection, names: Partial<Record<Level, string>>) => void;
  depth?: Level;
  required?: boolean;
  idPrefix?: string;
}) {
  const provinces = useResource((signal) => listProvinces(signal), []);
  const cities = useResource((signal) => listCities(value.province_code, signal), [value.province_code], Boolean(value.province_code));
  const districts = useResource((signal) => listDistricts(value.city_code, signal), [value.city_code], Boolean(value.city_code));
  const villages = useResource((signal) => listVillages(value.district_code, signal), [value.district_code], Boolean(value.district_code));

  const options: Record<Level, AreaItem[]> = {
    province_code: provinces.data ?? [],
    city_code: value.province_code ? (cities.data ?? []) : [],
    district_code: value.city_code ? (districts.data ?? []) : [],
    village_code: value.district_code ? (villages.data ?? []) : [],
  };
  const loading: Record<Level, boolean> = {
    province_code: provinces.loading,
    city_code: cities.loading,
    district_code: districts.loading,
    village_code: villages.loading,
  };
  const error = provinces.error ?? cities.error ?? districts.error ?? villages.error;
  const depthIndex = LEVELS.findIndex((level) => level.key === depth);

  const select = (index: number, code: string) => {
    const next = { ...value };
    LEVELS.forEach((level, i) => {
      if (i === index) next[level.key] = code;
      if (i > index) next[level.key] = '';
    });
    const names: Partial<Record<Level, string>> = {};
    LEVELS.forEach((level) => {
      const match = options[level.key].find((item) => item.code === next[level.key]);
      if (match) names[level.key] = match.name;
    });
    onChange(next, names);
  };

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
        {LEVELS.slice(0, depthIndex + 1).map((level, index) => {
          const parentKey = index > 0 ? LEVELS[index - 1].key : null;
          const disabled = (parentKey !== null && !value[parentKey]) || loading[level.key];
          return (
            <div key={level.key} className="min-w-0">
              <label htmlFor={`${idPrefix}-${level.key}`} className="block text-xs font-bold text-[#102F60] dark:text-white mb-1.5">
                {level.label}
                {required && index === 0 ? ' *' : ''}
              </label>
              <select
                id={`${idPrefix}-${level.key}`}
                value={value[level.key]}
                onChange={(e) => select(index, e.target.value)}
                disabled={disabled}
                required={required}
                className={SELECT_CLASS}
              >
                <option value="">{loading[level.key] ? 'Memuat...' : level.placeholder}</option>
                {options[level.key].map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>
          );
        })}
      </div>
      {Boolean(error) && (
        <p className="text-[11px] text-red-700 dark:text-red-300">{apiErrorMessage(error, 'Data wilayah gagal dimuat.')}</p>
      )}
    </div>
  );
}
